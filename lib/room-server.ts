import {defaultRoomFormat,readRoomFormat} from "./room-course";
import {roomCarColor} from "./race-colors";
import type {RaceRoom, RoomPlayer} from "./room-types";
import {pilotPhotoUrl} from './pilot-photo';
import {avatars,equippedFrame} from "./pilot-rules";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const normalizeRoomCode = (value: unknown) => typeof value === "string" && value.length === 6 && /^[a-hj-np-z2-9]{6}$/i.test(value) ? value.toUpperCase() : null;
export const randomRoomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => alphabet[x % alphabet.length]).join("");
export const newRoomKey = () => crypto.randomUUID();
export const ROOM_EXPIRY = 2 * 60 * 60 * 1000;
export const RACE_MS = 180_000;
export const MAX_PAGE = 100; // response page only; membership has no size limit
export const passages = [
  "Tun sokin. Shahar chiroqlari yonadi. Biz keng ko'cha bo'ylab marraga tomon boramiz.",
  "Tong otdi. Quyosh nuri yo'lga tushdi. Mashinalar birin-ketin marraga yaqinlashmoqda.",
  "Toshkent ko'chalari sekin tinchiydi. Biz qator fonarlar yonidan o'tib, o'z sur'atimizni topamiz.",
  "Yashil chiroq yondi. Keng yo'lda shoshilmay yozamiz, har bir to'g'ri harf marrani yaqinlashtiradi.",
];

export async function roomKeyHash(key: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
}
export const roomText = (value: unknown, fallback = "Haydovchi") => {
  if (typeof value !== "string") return fallback;
  return Array.from(value.normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ")).slice(0, 20).join("") || fallback;
};
export const roomAvatar = (value: unknown) => avatars.find(avatar=>avatar===value)??null;
export const roomPage = (limit: unknown, offset: unknown = 0) => {
  const natural = (value: unknown, otherwise: number) => {
    if ((typeof value !== "string" && typeof value !== "number") || value === "") return otherwise;
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(n))) : otherwise;
  };
  return {limit: Math.max(1, Math.min(MAX_PAGE, natural(limit, MAX_PAGE))), offset: natural(offset, 0)};
};

type RoomRow = {code:string; created_by:string; expires_at:number; round:number; start_at:number; ends_at:number; passage:string;race_mode:string;race_amount:number;timed_settled_round:number};
type RoomOverview = RoomRow & {host_id:string|null; active_count:number; participant_count:number; unfinished_count:number; visible_count:number; finished_count:number; waiting_count:number;viewer_removed:number} & Record<`sector_${number}`,number>;
type RoomEntry = {pilot_id:string|null; photo_revision:string|null; pilot_best:number|null; pilot_equipped:string|null; car_color:string|null; seq:number; id:string; name:string; avatar:string|null; frame:string|null; eligible_round:number; pos:number; finish:number; accuracy:number|null; left_at:number; spectator:number; slot:number};
type LegacyRoom = {code:string;round:number;start:number;passage:string;players:{id:string;key:string;name:string;pos:number;finish:number}[]};

// Transfer an existing v3 room only when somebody comes back with its code.
// Runtime adoption is bounded by the previous release's small room size; the new schema
// never changes the old table or needs a destructive migration.
export async function adoptLegacyRoom(db:D1Database,code:string,now:number) {
  const old = await db.prepare("SELECT state,expires FROM rooms WHERE code=?1 AND expires>?2").bind(code,now).first<{state:string;expires:number}>();
  if (!old) return false;
  let r:LegacyRoom;
  try { r=JSON.parse(old.state); } catch { return false; }
  if (!r || r.code!==code || !Array.isArray(r.players) || !r.players.length || !r.round && r.start) return false;
  const owner=r.players[0].id;
  const keys=await Promise.all(r.players.map(p=>roomKeyHash(p.key)));
  const ready = db.prepare("INSERT OR IGNORE INTO tc_rooms(code,created_by,expires_at,round,start_at,ends_at,passage) VALUES(?1,?2,?3,?4,?5,?6,?7)").bind(code,owner,old.expires,r.round,r.start,r.start?r.start+RACE_MS:0,r.passage);
  const transfer = r.players.map((p,i)=>db.prepare(`
    INSERT OR IGNORE INTO tc_room_players(id,code,key_hash,name,eligible_round,active_round,pos,finish)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8 WHERE EXISTS
      (SELECT 1 FROM tc_rooms WHERE code=?2 AND created_by=?9)
  `).bind(p.id,code,keys[i],p.name,Math.max(r.round,1),r.round,p.pos,p.finish,owner));
  await db.batch([ready,...transfer]);
  return true;
}

export async function existingRoom(db:D1Database,code:string,now:number) {
  const stmt = () => db.prepare("SELECT * FROM tc_rooms WHERE code=?1 AND expires_at>?2").bind(code,now).first<RoomRow>();
  return await stmt() ?? (await adoptLegacyRoom(db,code,now) ? await stmt() : null);
}
// Ten aggregate buckets from the same authoritative snapshot as the live ranks.
const sectors=Array.from({length:10},(_,i)=>i);
const activeRoundEntry="r.round>0 AND p.eligible_round<=r.round AND (p.left_at=0 OR (p.active_round=r.round AND p.finish>0))";
const progressSector="MIN(9, MAX(0, CASE WHEN p.active_round=r.round THEN p.pos ELSE 0 END * 10 / MAX(1, CASE WHEN r.race_mode='time' THEN MIN(LENGTH(r.passage),r.race_amount*10) ELSE LENGTH(r.passage) END)))";
const roomMeta = `
SELECT r.*, COALESCE((
    SELECT rp.id FROM tc_room_players rp WHERE rp.code=r.code AND rp.left_at=0 ORDER BY rp.seq LIMIT 1
  ),NULL) AS host_id,
  COALESCE((SELECT rp.removed_by_host FROM tc_room_players rp WHERE rp.code=r.code AND rp.id=?3),0) AS viewer_removed,
  SUM(CASE WHEN p.id IS NOT NULL AND p.left_at=0 THEN 1 ELSE 0 END) AS active_count,
  SUM(CASE WHEN ${activeRoundEntry} THEN 1 ELSE 0 END) AS participant_count,
  SUM(CASE WHEN ${activeRoundEntry} AND p.active_round=r.round AND p.finish>0 THEN 1 ELSE 0 END) AS finished_count,
  SUM(CASE WHEN r.round>0 AND p.left_at=0 AND p.eligible_round>r.round THEN 1 ELSE 0 END) AS waiting_count,
  ${sectors.map(i=>`SUM(CASE WHEN ${activeRoundEntry} AND ${progressSector}=${i} THEN 1 ELSE 0 END) AS sector_${i}`).join(",")},
  SUM(CASE WHEN r.round>0 AND p.eligible_round<=r.round AND p.left_at=0 AND (p.active_round<>r.round OR p.finish=0) THEN 1 ELSE 0 END) AS unfinished_count,
  COUNT(p.id) AS visible_count
FROM tc_rooms r LEFT JOIN tc_room_players p ON p.code=r.code AND (p.left_at=0 OR (p.active_round=r.round AND p.finish>0))
WHERE r.code=?1 AND r.expires_at>?2 GROUP BY r.code`;

const roster = `
  WITH entries AS (
    SELECT p.seq,p.id,p.name,p.avatar,p.frame,p.pilot_id,p.car_color,p.eligible_round,p.left_at,
        CASE WHEN p.active_round=r.round THEN p.pos ELSE 0 END AS pos,
        CASE WHEN p.active_round=r.round THEN p.finish ELSE 0 END AS finish,
        CASE WHEN p.active_round=r.round THEN p.accuracy ELSE NULL END AS accuracy,
        CASE WHEN r.round>0 AND p.eligible_round>r.round THEN 1 ELSE 0 END AS spectator
      FROM tc_room_players p JOIN tc_rooms r ON r.code=p.code
      WHERE p.code=?1 AND r.expires_at>?2 AND (p.left_at=0 OR (p.active_round=r.round AND p.finish>0))
        AND (?6=0 OR r.round=0 OR p.eligible_round<=r.round)
  ), ranked AS (
    SELECT entries.*, ROW_NUMBER() OVER(ORDER BY spectator,
      CASE WHEN finish>0 THEN 0 ELSE 1 END,
      CASE WHEN finish>0 THEN finish ELSE 0 END,
      pos DESC, seq
    ) AS slot FROM entries
  ), own AS (SELECT slot FROM ranked WHERE id=?3 AND spectator=0)
  SELECT ranked.*, (SELECT revision FROM typecar_pilot_photos WHERE pilot_id=ranked.pilot_id) AS photo_revision,
    (SELECT COALESCE(frame_wpm,best_wpm) FROM typecar_pilots WHERE id=ranked.pilot_id) AS pilot_best,
    (SELECT equipped_frame FROM typecar_pilots WHERE id=ranked.pilot_id) AS pilot_equipped FROM ranked WHERE (slot > ?4 AND slot - ?4 <= ?5)
  OR id=?3 OR (spectator=0 AND ABS(slot - (SELECT slot FROM own))<=2)
  ORDER BY slot`;

export async function roomSnapshot(db:D1Database,code:string,now:number,viewer:string,limit:number,offset:number,legacy=false):Promise<RaceRoom|null> {
  const [meta, entries] = await db.batch<RoomOverview|RoomEntry>([
    db.prepare(roomMeta).bind(code,now,viewer),
    db.prepare(roster).bind(code,now,viewer,offset,limit,legacy?1:0),
  ]);
  const row=meta.results[0] as RoomOverview|undefined;
  if (!row) return null;
  const data=entries.results as RoomEntry[];
  const roundFormat=readRoomFormat(row.race_mode,row.race_amount)??defaultRoomFormat;
  const timedEnded=roundFormat.mode==="time"&&row.start_at>0&&now>=row.ends_at;
  const finishTime=(p:RoomEntry)=>timedEnded&&!p.spectator&&p.pos>0?row.ends_at:p.finish;
  const show=(p:RoomEntry):RoomPlayer=>({
    id:p.id,name:p.name,pos:p.pos,finish:finishTime(p),rank:row.round&&!p.spectator?p.slot:null,
    eligibleRound:p.eligible_round,spectator:!!p.spectator,avatar:p.avatar,frame:p.pilot_best===null?p.frame:equippedFrame(p.pilot_equipped,p.pilot_best),
    ...(p.pilot_id&&p.photo_revision?{photoUrl:pilotPhotoUrl(p.pilot_id,p.photo_revision)}:{}),
    wpm:finishTime(p)>row.start_at?Math.round(p.pos*12_000/Math.max(finishTime(p)-row.start_at,1000)):null,
    left:!!p.left_at,accuracy:p.accuracy,carColor:roomCarColor(p.car_color,p.id)
  });
  const my=data.find(p=>p.id===viewer);
  const page=data.filter(p=>p.slot>offset && p.slot-offset<=limit);
  if (legacy) page.sort((a,b)=>a.seq-b.seq);
  const phase=row.start_at===0?"lobby":now<row.start_at?"countdown":now>=row.ends_at||!row.unfinished_count?"results":"racing";
  const total=legacy&&row.round?row.participant_count:row.visible_count;
  return {
    code:row.code,start:row.start_at,round:row.round,now,passage:row.passage,
    phase,endsAt:row.ends_at,roundFormat,timedSettled:row.timed_settled_round===row.round,hostId:row.host_id,count:row.active_count,participantCount:row.participant_count,
    myPlayer:my?show(my):null,...(row.viewer_removed?{removed:true}:{}),players:page.map(show),playersTotal:total,
    nextOffset:offset+limit<total?offset+limit:null,
    field:row.round?{sectors:sectors.map(i=>row[`sector_${i}`]),finished:row.finished_count,waiting:row.waiting_count}:null,
    nearby:my&&row.round&&!my.spectator?data.filter(p=>!p.spectator&&Math.abs(p.slot-my.slot)<=2).map(show):[],
  };
}
