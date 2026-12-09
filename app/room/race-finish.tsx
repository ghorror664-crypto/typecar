import {Trophy,Flag} from "lucide-react";
import type {CSSProperties} from "react";
import {MemberAvatar,type MemberAction} from "./member-controls";
import type {RoomPlayer} from "../../lib/room-types";

const time=(at:number,start:number)=>(Math.max(0,at-start)/1000).toFixed(2).replace(".",",");
export function LiveWinner({winner,start,own,act}:{winner?:RoomPlayer;start:number;own?:string;act:(kind:MemberAction,p:RoomPlayer)=>void}){
 return <div className="rm-live-winner" data-finished={!!winner} role="status" aria-live="polite" aria-atomic="true">
  {winner?<>
   <span className="rm-live-trophy"><Trophy aria-hidden="true"/></span>
   <MemberAvatar player={winner} act={act}/>
   <span className="rm-live-winner-identity"><small>BIRINCHI MARRA</small><strong>{winner.name}{winner.id===own?" · Siz":""}</strong></span>
   <span className="rm-live-winner-time">{time(winner.finish,start)} s</span>
  </>:<><Flag aria-hidden="true"/><small>Birinchi marra kutilmoqda</small></>}
 </div>;
}
export function RacePodium({finishers,start,own,act,timed=false}:{finishers:RoomPlayer[];start:number;own?:string;timed?:boolean;act:(kind:MemberAction,p:RoomPlayer)=>void}){
 if(!finishers.length)return <p className="rm-result-empty">{timed?"Bu raundda natija qayd etilmadi.":"Bu raundda hech kim marraga yetmadi."}</p>;
 return <section className="rm-podium-wrap" aria-label="Marra podiumi">
  <ol className="rm-podium" data-size={finishers.length}>
   {finishers.map((p,i)=><li className="rm-podium-place" key={p.id} data-rank={p.rank} data-own={p.id===own}
        style={{"--reveal":(i*150)+"ms"} as CSSProperties}>
    <div className="rm-podium-medal"><span aria-hidden="true">0{p.rank}</span><span>{p.rank}-o‘rin</span></div>
    <div className="rm-podium-avatar"><MemberAvatar player={p} act={act}/></div>
    <div className="rm-podium-person"><b title={p.name}>{p.name}</b>{p.id===own&&<span>Siz</span>}</div>
    <div className="rm-podium-time"><strong>{timed?p.wpm??"—":time(p.finish,start)}<small> {timed?"WPM":"s"}</small></strong><span>{timed?`${p.pos} belgi`:`${p.wpm??"—"} WPM`}</span></div>
   </li>)}
  </ol>
 </section>;
}
