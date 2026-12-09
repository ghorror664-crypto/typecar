import {boundedJson} from '../../../lib/request-json';
import {env} from 'cloudflare:workers';
import {
 calculateWpm, hashPilotKey, lookupPilot, publicLeaderboard, randomPilotKey, readPublicPilot, recordPilotResult, pendingFrameAward, markFrameSeen, validPilotId,
} from '../../../lib/pilot-server';
import {availableFrame,maxRankedWpm, minTestAccuracy, normalizeUzbek, safePilotAvatar, safePilotName} from '../../../lib/pilot-rules';
import {testCourse,testLengths,testSeconds,timedTestCourse} from '../../../lib/test-course';
import {avatarJpeg,encodeAvatarJpeg} from '../../../lib/pilot-photo';
const db=()=> (env as unknown as {DB:D1Database}).DB;
const json=(o:unknown,status=200,cache='no-store')=>Response.json(o,{status,headers:{'Cache-Control': cache}});
const fail=(error:string,status=400)=>json({error},status);
const words=`shahar tong yo‘l osmon shamol tezlik qadam vaqt marra dengiz yulduz bahor quyosh maydon nur daraxt kecha yangi ko‘cha yomg‘ir bulut qush sabr dunyo kitob orzu hayot ovoz tog‘ daryo keng sokin makon chiroq to‘lqin tun do‘st g‘alaba yurak ufq olis yosh poyga mashina matn olov rang fasl meva terak bog‘ temir sayr harakat kuch yo‘lak zafar chaqnash quvonch qat’iy imkon yoqimli chiroy sentabr tuman ko‘prik vaqtli olg‘a istak ishonch foiz natija mehnat yangi tez barqaror tiniq`.split(' ');
const ticketTtl=12*60*1000, maxTestElapsed=10*60*1000;
type TicketRow={id:string;pilot_id:string;passage:string;issued_at:number;expires_at:number;started_at:number|null;used_at:number|null;duration_ms:number|null};
function course() {
 const chosen=crypto.getRandomValues(new Uint16Array(30));
 const out:string[]=[];
 for(const v of chosen){
   let i=v%words.length;
   if(words[i]===out[out.length-1])i=(i+1)%words.length;
   out.push(words[i]);
 }
 return normalizeUzbek(out.join(' '));
}
function readTicket(data:D1Database,id:unknown,pilotId:string){
 if(!validPilotId(id))return Promise.resolve(null);
 return data.prepare('SELECT id, pilot_id, passage, issued_at, expires_at, started_at, used_at, duration_ms FROM typecar_pilot_test_tickets WHERE id=? AND pilot_id=?')
 .bind(id,pilotId).first<TicketRow>();
}
export async function GET(){
 return json({pilots:await publicLeaderboard(db())},200,'no-store');
}
const maxBody=62_000;
export async function POST(request:Request){
 if(Number(request.headers.get('content-length')||0)>maxBody)return fail('So‘rov juda katta.',413);
 let body:Record<string,unknown>;
 try{
   const input=await boundedJson(request,maxBody);
   if(!input||typeof input!=='object'||Array.isArray(input))return fail('Noto‘g‘ri so‘rov.');
   body=input as Record<string,unknown>;
 }catch{return fail('Noto‘g‘ri so‘rov.');}
 const data=db();
 if(body.action==='create'){
   const id=crypto.randomUUID(), pilotKey=randomPilotKey();
   await data.prepare('INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at,frame_wpm) VALUES(?,?,?,?,?,0)')
    .bind(id,await hashPilotKey(pilotKey),safePilotName(body.name),safePilotAvatar(body.avatar),Date.now()).run();
   return json({pilot:{...await readPublicPilot(data,id),pilotKey}});
 }
 const pilot=await lookupPilot(data,body.pilotId,body.pilotKey);
 if(!pilot) return fail('Pilot saqlovi topilmadi.',401);
 if(body.action==='get') return json({pilot,pendingAward:await pendingFrameAward(data,pilot.id)});
 if(body.action==='frame-seen'){await markFrameSeen(data,pilot.id,body.wpm);return json({ok:true});}
 if(body.action==='equip-frame'){
   const frame=availableFrame(body.frame,pilot.frameWpm);
   if(!frame)return fail('Bu ramka hali ochilmagan.',403);
   await data.prepare('UPDATE typecar_pilots SET equipped_frame=? WHERE id=?').bind(frame.id,pilot.id).run();
   return json({pilot:await readPublicPilot(data,pilot.id)});
 }
 if(body.action==='save'){
   const photo=body.photo;
   const image=photo===undefined||photo===null?null:avatarJpeg(photo);
   if(photo!==undefined&&photo!==null&&!image)return fail('Rasmni ochib bo‘lmadi. Boshqa rasm tanlang.');
   const change=data.prepare('UPDATE typecar_pilots SET name=?,avatar=? WHERE id=?')
    .bind(safePilotName(body.name),safePilotAvatar(body.avatar),pilot.id);
   if(photo===undefined)await change.run();
   else if(photo===null)await data.batch([change,data.prepare('DELETE FROM typecar_pilot_photos WHERE pilot_id=?').bind(pilot.id)]);
   else if(image)await data.batch([change,data.prepare(
      'INSERT INTO typecar_pilot_photos(pilot_id,revision,jpeg_base64) VALUES(?,?,?) ON CONFLICT(pilot_id) DO UPDATE SET revision=excluded.revision,jpeg_base64=excluded.jpeg_base64',
    ).bind(pilot.id,crypto.randomUUID(),encodeAvatarJpeg(image))]);

   return json({pilot:await readPublicPilot(data,pilot.id)});
 }
 const now=Date.now();
 if(body.action==='test-issue'||body.action==='test-enter'){
   const auto=body.action==='test-enter';
   let passage:string, durationMs:number|null=null;
   if(auto){
     const {length,seed,mode,seconds}=body;
     if(typeof seed!=='number'||!Number.isSafeInteger(seed)||seed<0)return fail('Test matni topilmadi.');
     if(mode==='time'){
       if(typeof seconds!=='number'||!testSeconds.some(s=>s===seconds))return fail('Noto‘g‘ri test vaqti.');
       durationMs=seconds*1000;
       passage=timedTestCourse(seconds,seed);
     }else{
       if((mode!==undefined&&mode!=='words')||typeof length!=='number'||!testLengths.some(n=>n===length))
         return fail('Test matni topilmadi.');
       passage=testCourse(length,seed);
     }
   }else passage=course(); // Keep unfinished attempts in clients opened before this release working.
   const id=crypto.randomUUID(), expiresAt=now+ticketTtl;
   // Bound per-profile active tickets (not Room memberships); clean expired tickets in batches.
   const count=await data.prepare('SELECT count(*) AS n FROM typecar_pilot_test_tickets WHERE pilot_id=? AND used_at IS NULL AND expires_at>?')
     .bind(pilot.id,now).first<{n:number}>();
   if((count?.n??0)>=12) return fail('Juda ko‘p test boshlandi. Biroz kutib yana urinib ko‘ring.',429);
   await data.batch([
    data.prepare(`DELETE FROM typecar_pilot_test_tickets WHERE id IN (
      SELECT t.id FROM typecar_pilot_test_tickets AS t WHERE t.expires_at<=?1 AND
      (t.used_at IS NULL OR t.expires_at<=?2 OR EXISTS(SELECT 1 FROM typecar_pilots WHERE id=t.pilot_id AND frame_wpm IS NOT NULL))
      ORDER BY t.expires_at LIMIT 75)`).bind(now,now-7*24*60*60*1000),
    data.prepare('INSERT INTO typecar_pilot_test_tickets(id,pilot_id,passage,issued_at,expires_at,started_at,duration_ms) VALUES(?,?,?,?,?,?,?)')
      .bind(id,pilot.id,passage,now,expiresAt,auto?now:null,durationMs),
   ]);
   return json({id,passage,issuedAt:now,expiresAt,...(durationMs===null?{}:{durationMs})});
 }
 if(body.action==='test-start'||body.action==='test-finish'){
   const ticket=await readTicket(data,body.id,pilot.id);
   if(!ticket||ticket.expires_at<=now||ticket.used_at!==null) return fail('Test vaqti tugadi. Yangisini boshlang.',409);
   if(body.action==='test-start'){
     if(ticket.started_at===null)await data.prepare('UPDATE typecar_pilot_test_tickets SET started_at=? WHERE id=? AND started_at IS NULL')
       .bind(now,ticket.id).run();
     return json({started:true});
   }
   if(ticket.started_at===null) return fail('Start yuborilmadi. Yangi testni sinang.',409);
   if(typeof body.value!=='string'||body.value.length>ticket.passage.length)
     return fail('Test matni noto‘g‘ri yuborildi.');
   const timedDuration=ticket.duration_ms, value=normalizeUzbek(body.value);
   if(timedDuration===null&&value!==ticket.passage)return fail('Matn to‘liq va to‘g‘ri yozilishi kerak.');
   let correct=0;
   while(correct<value.length&&value[correct]===ticket.passage[correct])correct++;
   const elapsed=Number(body.elapsedMs), hits=Number(body.hits), misses=Number(body.misses), serverElapsed=now-ticket.started_at;
   if(!Number.isFinite(elapsed)||elapsed<=0||elapsed>maxTestElapsed||!Number.isSafeInteger(hits)||hits<body.value.length||
      hits>15000||!Number.isSafeInteger(misses)||misses<0||misses>hits)
      return fail('Sinov natijasini tekshirib bo‘lmadi.');
   // Never consume a timed ticket early. Gameplay starts locally on the first key;
   // if ticket issuance lags, the client only delays the upload, not the local finish.
   if(timedDuration!==null&&(elapsed!==timedDuration||serverElapsed<timedDuration))
     return fail('Test vaqti hali tugamadi.',409);
   const update=await data.prepare('UPDATE typecar_pilot_test_tickets SET used_at=? WHERE id=? AND used_at IS NULL')
    .bind(now,ticket.id).run();
   if(!update.meta.changes) return fail('Bu natija yuborilgan.',409);
   // Word mode uses the longer of the two clocks. Timed mode always scores against
   // the issued duration, after validating that first contact and submission fit it.
   const timed=timedDuration??Math.max(elapsed, serverElapsed);
   const wpm=calculateWpm(correct,timed);
   const accuracy=hits?(hits-misses)/hits*100:0;
   let invalid='';
   if(correct===0)invalid='Tasdiqlash uchun kamida bitta to‘g‘ri belgi yozing.';
   else if(Math.abs(serverElapsed-elapsed)>(timedDuration===null?4000:8000) || timed<4000 || wpm<1 || wpm>maxRankedWpm)
    invalid='Vaqt tekshiruvidan o‘tmadi. Natija shaxsiy testda qoldi.';
   else if(hits-misses<correct || (timedDuration!==null&&misses<value.split("").filter((ch,i)=>ch!==ticket.passage[i]).length))
     invalid='To‘g‘ri belgilar soni tasdiqlanmadi.';
   const ranked=!invalid&&accuracy>=minTestAccuracy;
   const reason=invalid||(ranked?'':'Top 10 uchun kamida 95% aniqlik kerak. Ramkalar WPM bo‘yicha ochiladi.');
   const award=!invalid?await recordPilotResult(data,pilot.id,'solo:'+ticket.id,wpm,ranked):null;
   return json({wpm,verified:!invalid,ranked,...(reason?{reason}:{}),...(award?{award}:{}),
     pendingAward:await pendingFrameAward(data,pilot.id),pilot:await readPublicPilot(data,pilot.id)});
 }
 return fail('Noma’lum so‘rov.');
}
