import type {CSSProperties} from "react";
import type {RaceRoom,RoomPlayer} from "../../lib/room-types";

const percent=(position:number,length:number)=>Math.min(100,Math.max(0,Math.round(position*100/Math.max(1,length))));
const place=(rank:number|null)=>rank===null?"—":"P"+String(rank).padStart(2,"0");

export function raceFormat(size:number){
 if(size<2)return {key:"solo",label:"Yakka start"};
 if(size===2)return {key:"duel",label:"Ikki pilot dueli"};
 if(size<=8)return {key:"group",label:"Guruh poygasi"};
 return {key:"pack",label:"Katta poyga"};
}
function gapText(player:RoomPlayer,me:RoomPlayer|null){
 if(!me)return `${player.pos} belgi`;
 if(player.id===me.id)return "Siz";
 if(player.finish)return "Marrada";
 const gap=player.pos-me.pos;
 return gap===0?"Yonma-yon":`${Math.abs(gap)} belgi ${gap>0?"oldinda":"ortda"}`;
}
export function RaceField({room,me,neighbors,position,keyboard,openBoard}:{
 room:RaceRoom;me:RoomPlayer|null;neighbors:RoomPlayer[];position:number;
 keyboard:boolean;openBoard:()=>void;
}){
 const count=room.participantCount;
 const format=raceFormat(count);
 if(count<3)return null;
 const meActive=me&&!me.spectator?me:null;
 const racers=room.players.filter(p=>!p.spectator&&!p.left);
 const leader=racers.find(p=>p.rank===1);
 const side=meActive?[
   ...neighbors.filter(p=>p.rank===(meActive.rank??0)-1),
   meActive,
   ...neighbors.filter(p=>p.rank===(meActive.rank??0)+1),
 ]:racers.slice(0,3);
 const length=room.roundFormat?.mode==="time"?Math.min(room.passage.length,room.roundFormat.amount*10):room.passage.length;
 const ownProgress=percent(position,length);
 const sectors=room.field?.sectors??[];
 const peak=Math.max(1,...sectors);
 // 100% belongs to the last bucket; use the same floor division as the server.
 const sectorIndex=Math.min(9,Math.floor(position*10/Math.max(1,length)));
 const radar=format.key==="pack"&&sectors.length===10;
 if(keyboard)return null;
 return <section className="rm-field" aria-label={radar?"Jonli poyga radari":"Jonli guruh ko‘rinishi"}>
  <div className="rm-field-top">
   <div><span className="rm-field-kicker">{radar?"JONLI RADAR":"GURUH TELEMETRIYASI"}</span>
    <strong>{radar?"Butun saf bir qarashda":"Trassadagi pilotlar"}</strong></div>
   <button type="button" onClick={openBoard}>Jonli jadval <b>{count}</b></button>
  </div>
  {radar&&<>
   <div className="rm-radar-meta"><span>{leader?<><b>Yetakchi</b> · {leader.name}</>:<b>Umumiy masofa</b>}</span>
    <span><b>{room.field?.finished??0}/{count}</b> marrada</span></div>
   <div className="rm-radar" role="img" aria-label={`Trassa 10 sektorga bo‘lingan. Startdan marragacha pilotlar soni: ${sectors.join(", ")}.${meActive?` Siz ${ownProgress}% masofadasiz.`:""}`}>
    {sectors.map((n,i)=><span key={i} data-own={meActive&&i===sectorIndex?"true":undefined} title={`${i*10}–${(i+1)*10}%: ${n} pilot`}>
     <i style={{"--density":n?Math.max(12,Math.round(n*100/peak))+"%":"0%"} as CSSProperties}/><b>{n}</b>
    </span>)}
   </div>
   <div className="rm-radar-axis"><span>START</span>{meActive&&<b>Siz · {ownProgress}%</b>}<span>MARRA</span></div>
  </>}
  <ul className="rm-field-rivals" aria-label={radar?"Yoningizdagi o‘rinlar":"Guruh o‘rinlari"}>
   {(radar?side:racers.slice(0,8)).map(p=>{
    const own=meActive?.id===p.id;
    return <li key={p.id} data-own={own?"true":undefined}>
     <b className="rm-field-place">{place(p.rank)}</b><strong title={p.name}>{p.name}</strong>
     <small>{gapText(p,meActive?{...meActive,pos:position}:null)}</small>
     {!radar&&<i aria-hidden="true" style={{"--progress":percent(own?position:p.pos,length)+"%"} as CSSProperties}/>}
    </li>;
   })}
  </ul>
 </section>;
}
