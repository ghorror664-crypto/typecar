import {maxRankedWpm,minTestAccuracy,rankWindow} from "./pilot-rules";

// All timing and prefix counts come from stored in-round progress. The same
// transaction updates cosmetics, public scores, and the one-round settlement latch.
export async function settleTimedRoom(db:D1Database,code:string,round:number,now:number){
 const scores=`WITH eligible AS (
  SELECT p.pilot_id,p.accuracy,
    CAST(ROUND(p.pos*12000.0/(r.ends_at-r.start_at)) AS INTEGER) AS wpm
  FROM tc_rooms r JOIN tc_room_players p ON p.code=r.code
  WHERE r.code=?1 AND r.round=?2 AND r.ends_at<=?3 AND r.race_mode='time'
  AND r.timed_settled_round<r.round AND r.ends_at>r.start_at
  AND p.eligible_round<=r.round AND p.active_round=r.round AND p.left_at=0
  AND p.updated_at<r.ends_at AND p.updated_at>=r.start_at
  AND p.pilot_id IS NOT NULL AND p.updates>=3 AND p.pos>0 AND p.accuracy IS NOT NULL
 ), scores AS (
   SELECT pilot_id,MAX(wpm) AS frame_wpm,MAX(CASE WHEN accuracy>=${minTestAccuracy} THEN wpm END) AS ranked_wpm
   FROM eligible WHERE wpm BETWEEN 1 AND ${maxRankedWpm} GROUP BY pilot_id
 )`;
 const roomEvent="'room:'||?1||':'||?2||':'||";
 await db.batch([
  db.prepare(`${scores} UPDATE typecar_pilots AS p
    SET frame_wpm=MAX(COALESCE(p.frame_wpm,p.best_wpm),scores.frame_wpm)
    FROM scores WHERE scores.pilot_id=p.id`).bind(code,round,now),
  db.prepare(`${scores} INSERT OR IGNORE INTO typecar_pilot_results(event_id,pilot_id,wpm,created_at)
    SELECT ${roomEvent}s.pilot_id,s.pilot_id,s.ranked_wpm,(SELECT ends_at FROM tc_rooms WHERE code=?1)
    FROM scores s JOIN typecar_pilots p ON p.id=s.pilot_id WHERE s.ranked_wpm IS NOT NULL`).bind(code,round,now),
  db.prepare(`${scores}, recent_order AS (
    SELECT res.pilot_id,res.wpm,ROW_NUMBER() OVER(PARTITION BY res.pilot_id ORDER BY res.created_at DESC,res.event_id DESC) AS recent
    FROM typecar_pilot_results res JOIN scores s ON s.pilot_id=res.pilot_id WHERE s.ranked_wpm IS NOT NULL
   ), median_order AS (
    SELECT pilot_id,wpm,ROW_NUMBER() OVER(PARTITION BY pilot_id ORDER BY wpm) AS slot,
      COUNT(*) OVER(PARTITION BY pilot_id) AS n FROM recent_order WHERE recent<=${rankWindow}
   ), medians AS (
    SELECT pilot_id,CAST(ROUND(AVG(wpm)) AS INTEGER) AS score FROM median_order
    WHERE slot BETWEEN ((n+1)/2) AND ((n+2)/2) GROUP BY pilot_id
   ), tally AS (
    SELECT pilot_id,COUNT(*) AS total FROM recent_order GROUP BY pilot_id
   )
   UPDATE typecar_pilots AS p SET best_wpm=MAX(p.best_wpm,scores.ranked_wpm),runs=tally.total,score_wpm=medians.score
   FROM scores JOIN medians ON medians.pilot_id=scores.pilot_id JOIN tally ON tally.pilot_id=scores.pilot_id
   WHERE scores.pilot_id=p.id AND scores.ranked_wpm IS NOT NULL`).bind(code,round,now),
  db.prepare(`UPDATE tc_rooms SET timed_settled_round=?2
    WHERE code=?1 AND round=?2 AND race_mode='time' AND ends_at<=?3 AND timed_settled_round<?2`).bind(code,round,now),
 ]);
}
