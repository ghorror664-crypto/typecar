import type {FrameAward} from '../../../lib/pilot-rules';
import {env} from "cloudflare:workers";
import {
  adoptLegacyRoom, existingRoom, newRoomKey, normalizeRoomCode, passages, randomRoomCode,
  RACE_MS, ROOM_EXPIRY, roomAvatar, roomKeyHash, roomPage, roomSnapshot, roomText
} from "../../../lib/room-server";
import {lookupPilot, readPublicPilot, recordPilotResult} from "../../../lib/pilot-server";
import {calculateWpm,minTestAccuracy,maxRankedWpm,frames} from "../../../lib/pilot-rules";

import {roomCarColors} from "../../../lib/race-colors";
import {defaultRoomFormat,freshRoomCourse,readRoomFormat} from "../../../lib/room-course";
import {settleTimedRoom} from "../../../lib/room-timed-results";
import type {RoomMemberProfile} from "../../../lib/room-types";

const db = () => (env as unknown as {DB:D1Database}).DB;
const raceBodyMax=14_000;
const headers = {"Cache-Control":"no-store"};
const fail=(error:string,status=400)=>Response.json({error},{status,headers});
const ok=(body:object)=>Response.json(body,{headers});
const isId=(v:unknown):v is string=>typeof v==="string" && /^[a-f0-9-]{36}$/i.test(v);
type PlayerAuth={id:string;pilot_id:string|null;eligible_round:number;active_round:number;pos:number;finish:number;updates:number;accuracy:number|null};

export async function GET(req:Request) {
  const url=new URL(req.url), code=normalizeRoomCode(url.searchParams.get("code"));
  if(!code)return fail("Xona topilmadi. Kodni tekshiring.",404);
  const store=db(),now=Date.now(),id=url.searchParams.get("id");
  const {limit,offset}=roomPage(url.searchParams.get("limit"),url.searchParams.get("offset"));
  const legacy=!id&&!url.searchParams.has("limit")&&!offset;
  const snapshot=()=>roomSnapshot(store,code,now,isId(id)?id:"",limit,offset,legacy);
  let room=await snapshot() ?? (await adoptLegacyRoom(store,code,now)?await snapshot():null);
  if(room?.roundFormat.mode==="time"&&room.phase==="results"&&!room.timedSettled&&now>=room.endsAt){
    await settleTimedRoom(store,code,room.round,now);
    room=await snapshot()??room;
  }
  return room?ok(room):fail("Xona topilmadi. Kodni tekshiring.",404);
}

export async function POST(req:Request) {
  // A legitimate packet is short (a passage prefix plus authenticated session).
  const contentLength=req.headers.get("content-length");
  if(contentLength&&Number(contentLength)>raceBodyMax)return fail("So‘rov juda katta.",413);
  let b:Record<string,unknown>;
  try {
    const raw=await readSmallBody(req);
    if(raw===null)return fail("So‘rov juda katta.",413);
    const v:unknown=JSON.parse(raw);
    if(!v||typeof v!=="object"||Array.isArray(v))return fail("So‘rov noto‘g‘ri.");
    b=v as Record<string,unknown>;
  } catch {return fail("So‘rov noto‘g‘ri.");}
  const action=b.action;
  if(action!=="create"&&action!=="join"&&action!=="start"&&action!=="type"&&action!=="leave"&&action!=="kick"&&action!=="profile")return fail("Noma’lum so‘rov.");
  const code=normalizeRoomCode(b.code),store=db(),now=Date.now();
  const {limit}=roomPage(b.limit);
  const legacy=b.limit===undefined&&b.compact!==true;
  const responseRoom=async (c:string,id:string)=>roomSnapshot(store,c,Date.now(),id,limit,0,legacy);

  if(action==="create"||action==="join"){
    if(action==="join"&&(!code||!await existingRoom(store,code,now)))return fail("Xona topilmadi. Kodni tekshiring.",404);
    const id=crypto.randomUUID(),key=newRoomKey(),hash=await roomKeyHash(key);
    const profileSupplied=b.pilotId!==undefined||b.pilotKey!==undefined;
    const pilot=profileSupplied?await lookupPilot(store,b.pilotId,b.pilotKey):null;
    if(profileSupplied&&!pilot)return fail("Profil topilmadi. Sahifani qayta oching.",403);
    const name=roomText(pilot?.name??b.name);
    const avatar=pilot?.avatar??roomAvatar(b.avatar);
    const frame=pilot?.frame??null;

    if(action==="create"){
      // Bound cleanup work without limiting a live room's participant count.
      await store.prepare("DELETE FROM tc_rooms WHERE code IN (SELECT code FROM tc_rooms WHERE expires_at<=?1 LIMIT 8)").bind(now).run();
      for(let attempt=0;attempt<8;attempt++){
        const newCode=randomRoomCode();
        const statements=[
          store.prepare(`INSERT OR IGNORE INTO tc_rooms(code,created_by,expires_at,passage)
            SELECT ?1,?2,?3,?4 WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE code=?1 AND expires>?5)`)
            .bind(newCode,id,now+ROOM_EXPIRY,passages[0],now),
          store.prepare(`INSERT INTO tc_room_players(id,code,key_hash,name,avatar,frame,pilot_id,eligible_round,car_color)
            SELECT ?1,?2,?3,?4,?5,?6,?7,1,?8 FROM tc_rooms WHERE code=?2 AND created_by=?1`)
            .bind(id,newCode,hash,name,avatar,frame,pilot?.id??null,roomCarColors[crypto.getRandomValues(new Uint8Array(1))[0]%roomCarColors.length]),
        ];
        const write=await store.batch(statements);
        if(write[0].meta.changes)return ok({room:await responseRoom(newCode,id),id,key});
      }
      return fail("Xona yaratilmadi. Yana urinib ko‘ring.",503);
    }
    const joined=await store.prepare(`
      WITH used AS (
        SELECT car_color,COUNT(*) AS n FROM tc_room_players WHERE code=?2 AND left_at=0 GROUP BY car_color
      )
      INSERT INTO tc_room_players(id,code,key_hash,name,avatar,frame,pilot_id,eligible_round,car_color)
      SELECT ?1,?2,?3,?4,?5,?6,?7,round+1,(
        SELECT palette.value FROM json_each(?9) AS palette LEFT JOIN used ON used.car_color=palette.value
        ORDER BY COALESCE(used.n,0),random() LIMIT 1
      ) FROM tc_rooms WHERE code=?2 AND expires_at>?8
    `).bind(id,code,hash,name,avatar,frame,pilot?.id??null,now,JSON.stringify(roomCarColors)).run();
    if(!joined.meta.changes)return fail("Xona topilmadi. Kodni tekshiring.",404);
    return ok({room:await responseRoom(code!,id),id,key});
  }

  if(!code)return fail("Xona topilmadi. Kodni tekshiring.",404);
  if(!isId(b.key))return fail("Xonaga qayta kiring.",403);
  const room=await existingRoom(store,code,now);
  if(!room)return fail("Xona topilmadi. Kodni tekshiring.",404);
  const hash=await roomKeyHash(b.key);
  const findPlayer=()=>store.prepare(`SELECT id,pilot_id,eligible_round,active_round,pos,finish,updates,accuracy
    FROM tc_room_players WHERE code=?1 AND key_hash=?2 AND left_at=0`)
    .bind(code,hash).first<PlayerAuth>();
  const player=await findPlayer();
  if(!player||isId(b.id)&&player.id!==b.id)return fail("Xonaga qayta kiring.",403);

  if(action==="profile"||action==="kick"){
    if(!isId(b.targetId))return fail("Pilot topilmadi.",404);
    if(action==="profile"){
      const target=await store.prepare(`SELECT id,pilot_id,name,avatar,frame,active_round,finish,pos,accuracy FROM tc_room_players
        WHERE code=?1 AND id=?2 AND left_at=0 AND EXISTS (
          SELECT 1 FROM tc_room_players WHERE code=?1 AND id=?3 AND left_at=0
        )`).bind(code,b.targetId,player.id).first<{id:string;pilot_id:string|null;name:string;avatar:string|null;frame:string|null;active_round:number;finish:number;pos:number;accuracy:number|null}>();
      if(!target)return fail("Bu pilot xonada yo‘q.",404);
      const [info,results]=await Promise.all([
        target.pilot_id?readPublicPilot(store,target.pilot_id):null,
        target.pilot_id?store.prepare(`SELECT wpm, CASE WHEN event_id LIKE 'room:%' THEN 'room' ELSE 'test' END AS mode
          FROM typecar_pilot_results WHERE pilot_id=? ORDER BY wpm DESC,created_at DESC LIMIT 3`).bind(target.pilot_id).all<{wpm:number;mode:"test"|"room"}>():null,
      ]);
      const member:RoomMemberProfile={name:target.name,avatar:info?.avatar??target.avatar,frame:info?.frame??target.frame,
        ...(info?.photoUrl?{photoUrl:info.photoUrl}:{}),bestWpm:info?.bestWpm||null,verifiedBestWpm:info?.frameWpm||null,guest:!info,
        earnedFrames:info?frames.filter(f=>f.min>0&&f.min<=info.frameWpm).map(f=>f.id):[],
        topResults:results?.results??[],
        roundResult:target.active_round===room.round&&((room.race_mode==="time"&&now>=room.ends_at&&target.pos>0)||target.finish>room.start_at)
          ?{wpm:calculateWpm(target.pos,Math.max(1000,(room.race_mode==="time"?room.ends_at:target.finish)-room.start_at)),accuracy:target.accuracy}:null};
      return ok({member});
    }
    if(player.id===b.targetId)return fail("O‘zingiz uchun «Chiqish» tugmasidan foydalaning.");
    // Check authority in the write so a concurrent host transfer cannot approve a stale removal.
    const kicked=await store.prepare(`UPDATE tc_room_players SET left_at=?1,removed_by_host=1
      WHERE code=?2 AND id=?3 AND left_at=0 AND EXISTS (SELECT 1 FROM tc_rooms WHERE code=?2 AND expires_at>?1)
        AND (SELECT id FROM tc_room_players WHERE code=?2 AND left_at=0 ORDER BY seq LIMIT 1)=?4
    `).bind(now,code,b.targetId,player.id).run();
    if(!kicked.meta.changes){
      const activeHost=await store.prepare("SELECT id FROM tc_room_players WHERE code=?1 AND left_at=0 ORDER BY seq LIMIT 1").bind(code).first<{id:string}>();
      if(activeHost?.id!==player.id)return fail("Pilotni faqat xona egasi chiqara oladi.",403);
      return fail("Bu pilot xonada yo‘q.",404);
    }
    return ok({room:await responseRoom(code,player.id)});
  }

  if(action==="leave"){
    const results=await store.batch([
      store.prepare("UPDATE tc_room_players SET left_at=?1 WHERE code=?2 AND id=?3 AND left_at=0").bind(now,code,player.id),
      store.prepare(`UPDATE tc_rooms SET expires_at=MIN(expires_at,?1)
        WHERE code=?2 AND NOT EXISTS (SELECT 1 FROM tc_room_players WHERE code=?2 AND left_at=0)`).bind(now,code),
    ]);
    if(!results[0].meta.changes)return fail("Xonaga qayta kiring.",403);
    return ok({room:await responseRoom(code,player.id)});
  }

  if(action==="start"){
    const format=b.mode===undefined&&b.amount===undefined
      ?readRoomFormat(room.race_mode,room.race_amount)??defaultRoomFormat
      :readRoomFormat(b.mode,b.amount);
    if(!format)return fail("So‘z soni yoki vaqtni tanlang.");
    if(room.race_mode==="time"&&room.round>0&&room.timed_settled_round<room.round&&now>=room.ends_at)
      await settleTimedRoom(store,code,room.round,now);
    const duration=format.mode==="time"?format.amount*1000:Math.max(RACE_MS,format.amount*6000);
    const begin=now+(legacy?3000:5500); // New clients reserve 2.5s for all browsers to receive the shared 3–2–1.
    // The room row changes once per round. Membership eligibility is evaluated
    // against the round at the instant each join is inserted.
    const race=await store.prepare(`
      UPDATE tc_rooms SET start_at=?1,ends_at=?2,round=round+1,passage=?3,expires_at=?4,race_mode=?9,race_amount=?10
      WHERE code=?5 AND expires_at>?6 AND round=?7
        AND (SELECT id FROM tc_room_players WHERE code=?5 AND left_at=0 ORDER BY seq LIMIT 1)=?8
        AND (round=0 OR ends_at<=?6 OR (race_mode='words' AND start_at<=?6 AND NOT EXISTS (
          SELECT 1 FROM tc_room_players AS p WHERE p.code=tc_rooms.code AND p.left_at=0
            AND p.eligible_round<=tc_rooms.round AND (p.active_round<>tc_rooms.round OR p.finish=0)
        )))
    `).bind(begin,begin+duration,freshRoomCourse(format,room.passage),now+ROOM_EXPIRY,code,now,room.round,player.id,format.mode,format.amount).run();
    if(!race.meta.changes)return fail("Poygani hozir boshlab bo‘lmaydi.",409);
    return ok({room:await responseRoom(code,player.id)});
  }

  if(!Number.isSafeInteger(b.round)||b.round!==room.round||!room.start_at||now<room.start_at)
    return fail("Startni kuting.",409);
  if(player.eligible_round>room.round)return fail("Poyga davom etmoqda. Keyingi startda qatnashasiz.",409);
  if(typeof b.value!=="string"||b.value.length>room.passage.length||!room.passage.startsWith(b.value))
    return fail("Matnni tekshiring.",422);
  const timed=room.race_mode==="time";
  const finishPacket=!timed&&b.value.length===room.passage.length;
  const accuracy=(finishPacket||timed)&&typeof b.accuracy==="number"&&Number.isInteger(b.accuracy)&&b.accuracy>=0&&b.accuracy<=100?b.accuracy:null;
  if(now>=room.ends_at&&!(player.active_round===room.round&&player.finish))return fail("Poyga vaqti tugadi.",409);
  const previous=player.active_round===room.round?player.pos:0;

  if((b.value.length>previous || timed&&b.value.length===previous&&previous>0&&accuracy!==null) && now<room.ends_at){
    // Normally the client batches updates. This predicate drops an intermediate burst
    // without losing the final packet or decreasing authoritative progress.
    await store.prepare(`UPDATE tc_room_players SET
        active_round=?1,pos=?2,finish=?3,accuracy=?4,
        updates=CASE WHEN active_round<>?1 THEN 1 WHEN pos<?2 THEN updates+1 ELSE updates END,updated_at=?5
      WHERE code=?6 AND id=?7 AND left_at=0
        AND (active_round<>?1 OR (finish=0 AND (pos<?2 OR (?9=1 AND pos=?2)) AND (updated_at<=?8 OR ?3>0)))
        AND EXISTS (SELECT 1 FROM tc_rooms WHERE code=?6 AND round=?1 AND start_at<=?5 AND ends_at>?5)
    `).bind(room.round,b.value.length,finishPacket?now:0,accuracy,now,code,player.id,now-20,timed?1:0).run();
  }
  if(finishPacket){
    const updated=await findPlayer();
    if(!updated||updated.active_round!==room.round||!updated.finish)return fail("Poyga vaqti tugadi.",409);
    const wpm=calculateWpm(room.passage.length,updated.finish-room.start_at);
    let award:FrameAward|null=null;
    // A raw whole-passage submission can complete a casual race, but never sets a public record or a frame.
    if(updated.pilot_id&&updated.updates>=3&&updated.finish-room.start_at>=4000&&wpm>0&&wpm<=maxRankedWpm&&updated.accuracy!==null){
      try {award=await recordPilotResult(store,updated.pilot_id,"room:"+code+":"+room.round+":"+updated.pilot_id,wpm,updated.accuracy>=minTestAccuracy);}
      catch(error){console.error("Unable to record ranked room result",error);}
    }
    if(b.compact===true)return ok({ok:true,finish:updated.finish,...(award?{award}:{})});
    return ok({room:await responseRoom(code,player.id),...(award?{award}:{})});
  }
  if(b.compact===true)return ok({ok:true,finish:0});
  return ok({room:await responseRoom(code,player.id)});
}

async function readSmallBody(req:Request):Promise<string|null>{
  if(!req.body)return "";
  const r=req.body.getReader(),decoder=new TextDecoder(),max=raceBodyMax;
  let raw="",size=0;
  try {
    for(;;){const part=await r.read();if(part.done)return raw+decoder.decode();
      size+=part.value.byteLength;
      if(size>max){void r.cancel().catch(()=>{});return null;}
      raw+=decoder.decode(part.value,{stream:true});
    }
  } finally {r.releaseLock();}
}
