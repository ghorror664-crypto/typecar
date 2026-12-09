import {pilotPhotoUrl} from './pilot-photo';
import {equippedFrame, newFrameAward, safePilotAvatar, maxRankedWpm, rankWindow, leaderboardLimit, type PublicPilot, type FrameAward} from './pilot-rules';
export {calculateWpm} from './pilot-rules';
type PilotRow = {id:string; name:string; avatar:string; best_wpm:number; frame_wpm:number|null; equipped_frame:string|null; score_wpm:number; runs:number; photo_revision?:string|null;};
export function publicPilot(row:PilotRow): PublicPilot {
 const photoUrl=pilotPhotoUrl(row.id,row.photo_revision);
 const frameWpm=row.frame_wpm??row.best_wpm;
 return {...(photoUrl?{photoUrl}:{}),id:row.id,name:row.name,avatar:safePilotAvatar(row.avatar),frame:equippedFrame(row.equipped_frame,frameWpm),
  frameWpm,bestWpm:row.best_wpm,scoreWpm:row.score_wpm,runs:row.runs};
}
const pilotColumns='id, name, avatar, best_wpm, frame_wpm, equipped_frame, score_wpm, runs, (SELECT revision FROM typecar_pilot_photos WHERE pilot_id=p.id) AS photo_revision';
export function validPilotId(value:unknown): value is string {
 return typeof value==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value);
}
export function validPilotKey(value:unknown): value is string {
 return typeof value==='string' && /^[0-9a-f]{64}$/.test(value);
}
export function randomPilotKey() {
 return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function hashPilotKey(key:string) {
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function lookupPilot(db:D1Database,id:unknown,key:unknown): Promise<PublicPilot|null> {
 if(!validPilotId(id)) return null;
 if(typeof key==='string' && /^s_[0-9a-f]{64}$/.test(key)){
   const session=await db.prepare('SELECT pilot_id FROM typecar_pilot_sessions WHERE pilot_id=? AND key_hash=? AND expires_at>?')
     .bind(id,await hashPilotKey(key),Date.now()).first();
   return session ? readPublicPilot(db,id) : null;
 }
 if(!validPilotKey(key)) return null;
 const row=await db.prepare('SELECT '+pilotColumns+' FROM typecar_pilots AS p WHERE id=? AND key_hash=?').bind(id,await hashPilotKey(key)).first<PilotRow>();
 if(!row)return null;
 if(row.frame_wpm===null){
   await initializeFrameRecord(db,id);
   return readPublicPilot(db,id);
 }
 return publicPilot(row);
}
export async function readPublicPilot(db:D1Database,id:string):Promise<PublicPilot|null> {
 const row=await db.prepare('SELECT '+pilotColumns+' FROM typecar_pilots AS p WHERE id=?').bind(id).first<PilotRow>();
 return row?publicPilot(row):null;
}
export async function publicLeaderboard(db:D1Database) {
 // First leaderboard-eligible result counts; frame speed is a separate record.
 const result=await db.prepare(`SELECT ${pilotColumns} FROM typecar_pilots AS p
   WHERE p.best_wpm>0 AND p.runs>0
   ORDER BY p.best_wpm DESC, COALESCE((
     SELECT r.created_at FROM typecar_pilot_results AS r
     WHERE r.pilot_id=p.id AND r.wpm=p.best_wpm ORDER BY r.created_at ASC LIMIT 1
   ),p.created_at) ASC, p.id ASC LIMIT ${leaderboardLimit}`).all<PilotRow>();
 return result.results.map(publicPilot);
}
// Old consumed tickets reached the server with the full exact text. Recover at
// most 32 recent receipts using the server clock, for cosmetics only.
async function initializeFrameRecord(db:D1Database,pilotId:string){
 await db.prepare(`UPDATE typecar_pilots SET frame_seen_wpm=best_wpm,
  frame_wpm=MAX(best_wpm,COALESCE((
   SELECT MAX(speed) FROM (
    SELECT CAST(ROUND(LENGTH(passage)*12000.0/(used_at-started_at)) AS INTEGER) AS speed
    FROM typecar_pilot_test_tickets
    WHERE pilot_id=?1 AND duration_ms IS NULL AND used_at IS NOT NULL AND started_at IS NOT NULL AND used_at<=expires_at
      AND used_at-started_at BETWEEN 4000 AND 600000
    ORDER BY expires_at DESC LIMIT 32
   ) WHERE speed BETWEEN 30 AND ${maxRankedWpm}
  ),0))
  WHERE id=?1 AND frame_wpm IS NULL`).bind(pilotId).run();
}
export async function pendingFrameAward(db:D1Database,pilotId:string):Promise<FrameAward|null>{
 const row=await db.prepare('SELECT frame_wpm,frame_seen_wpm FROM typecar_pilots WHERE id=?')
   .bind(pilotId).first<{frame_wpm:number;frame_seen_wpm:number}>();
 return row?newFrameAward(row.frame_seen_wpm,row.frame_wpm):null;
}
export async function markFrameSeen(db:D1Database,pilotId:string,wpm:unknown){
 if(typeof wpm!=='number'||!Number.isInteger(wpm)||wpm<30||wpm>maxRankedWpm)return;
 await db.prepare('UPDATE typecar_pilots SET frame_seen_wpm=MAX(frame_seen_wpm,?) WHERE id=? AND frame_wpm>=?')
   .bind(wpm,pilotId,wpm).run();
}
// Only complete, server-verified runs reach here. Accuracy gates the board, not gifts.
export async function recordPilotResult(db:D1Database,pilotId:string,eventId:string,wpm:number,ranked=true):Promise<FrameAward|null>{
 if(!validPilotId(pilotId)||typeof eventId!=='string'||eventId.length>140||!Number.isInteger(wpm)||wpm<1||wpm>maxRankedWpm) return null;
 const old=await db.prepare('SELECT frame_wpm FROM typecar_pilots WHERE id=?').bind(pilotId).first<{frame_wpm:number|null}>();
 if(!old)return null;
 if(old.frame_wpm===null)await initializeFrameRecord(db,pilotId);
 const read=db.prepare('SELECT frame_wpm FROM typecar_pilots WHERE id=?').bind(pilotId);
 const cosmetics=db.prepare('UPDATE typecar_pilots SET frame_wpm=MAX(frame_wpm,?) WHERE id=? AND frame_wpm<?')
    .bind(wpm,pilotId,wpm);
 const statements=[read];
 if(ranked)statements.push(
  db.prepare('INSERT OR IGNORE INTO typecar_pilot_results(event_id,pilot_id,wpm,created_at) SELECT ?,id,?,? FROM typecar_pilots WHERE id=?')
    .bind(eventId,wpm,Date.now(),pilotId),
  db.prepare(`UPDATE typecar_pilots SET
   runs=(SELECT count(*) FROM typecar_pilot_results WHERE pilot_id=?),
   best_wpm=MAX(best_wpm, ?),
   score_wpm=(
     WITH recent AS (
       SELECT wpm FROM typecar_pilot_results WHERE pilot_id=? ORDER BY created_at DESC,event_id DESC LIMIT ${rankWindow}
     ), middle AS (
       SELECT wpm FROM recent ORDER BY wpm LIMIT (2-(SELECT count(*) FROM recent)%2)
          OFFSET MAX(0,((SELECT count(*) FROM recent)-1)/2)
     )
     SELECT COALESCE(CAST(ROUND(AVG(wpm)) AS INTEGER),0) FROM middle
   ) WHERE id=? AND EXISTS (SELECT 1 FROM typecar_pilot_results WHERE event_id=? AND pilot_id=? AND wpm=?)`)
    .bind(pilotId,wpm,pilotId,pilotId,eventId,pilotId,wpm),
 );
 // A repeated ranked event must use its original score.
 statements.push(ranked?db.prepare(`UPDATE typecar_pilots SET frame_wpm=MAX(frame_wpm,?) WHERE id=? AND frame_wpm<?
   AND EXISTS(SELECT 1 FROM typecar_pilot_results WHERE event_id=? AND pilot_id=? AND wpm=?)`)
   .bind(wpm,pilotId,wpm,eventId,pilotId,wpm):cosmetics);
 const results=await db.batch<{frame_wpm:number}>(statements);
 const previous=results[0].results[0]?.frame_wpm;
 return results.at(-1)?.meta.changes&&typeof previous==='number'?newFrameAward(previous,wpm):null;
}
