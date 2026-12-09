'use client';
import {type CSSProperties} from "react";
import {roomCarColor,roomCarNames,roomCarTone} from "../../lib/race-colors";
import type {RoomPlayer} from "../../lib/room-types";
import {MemberActions,MemberAvatar,type MemberAction} from "./member-controls";

type Driver={player:RoomPlayer;own:boolean;pos:number;elapsed:number};
const paintFilter={
 gold:"grayscale(.8) sepia(.9) saturate(1.6)",
 blue:"grayscale(1) sepia(1) saturate(3.2) hue-rotate(165deg)",
 lime:"grayscale(1) sepia(1) saturate(2.9) hue-rotate(51deg)",
 red:"grayscale(1) sepia(1) saturate(4.3) hue-rotate(311deg)",
 violet:"grayscale(1) sepia(1) saturate(3.6) hue-rotate(224deg)",
 teal:"grayscale(1) sepia(1) saturate(2.9) hue-rotate(115deg)",
 orange:"grayscale(1) sepia(1) saturate(3.4) hue-rotate(341deg)",
 ice:"grayscale(1) brightness(1.18)",
} as const;

export function SharedRoomTrack({drivers,total,host,act,timed=false}:{drivers:Driver[];total:number;host:boolean;timed?:boolean;act:(kind:MemberAction,p:RoomPlayer)=>void}){
 // Depth follows identity, not race position. Crossing or tying never moves a car vertically.
 const cars=[...drivers].sort((a,b)=>Number(b.own)-Number(a.own)||a.player.id.localeCompare(b.player.id));
 const progress=cars.map(d=>Math.max(0,Math.min(1,d.pos/Math.max(1,total))));
 return <section className="rm-shared-track" data-pair={cars.length>1} aria-label="Umumiy poyga yo‘lagi">
  <div className="rm-track-drivers">
   {cars.map(({player,own},i)=>{
    const color=roomCarColor(player.carColor,player.id);
    return <div key={player.id} className="rm-track-driver" data-own={own} style={{"--car-tone":roomCarTone[color]} as CSSProperties}>
     <span className="rm-car-swatch" title={roomCarNames[color]} role="img" aria-label={`Mashina rangi: ${roomCarNames[color]}`}/>
     <MemberAvatar player={player} act={act}/>
     <div className="rm-driver"><span className="rm-driver-role">{own?"SIZNING MASHINANGIZ":player.rank===1?"YETAKCHI":"RAQIB"}</span><b title={player.name}>{player.name}</b></div>
     <div className="rm-lane-data"><span>{timed?`${cars[i].pos} belgi`:`${Math.round(progress[i]*100)}%`}</span><strong aria-label={player.rank?`${player.rank}-o‘rin`:"O‘rin hali yo‘q"}>{player.rank?"P"+String(player.rank).padStart(2,"0"):"—"}</strong></div>
     {!own&&<MemberActions player={player} host={host} act={act}/>}
    </div>;
   })}
  </div>
  <div className="rm-shared-surface">
   {!timed&&<div className="rm-shared-finish" aria-hidden="true"/>}
   <div className="rm-shared-travel">
    {cars.map(({player,own,pos,elapsed},i)=>{
     const color=roomCarColor(player.carColor,player.id);
     const pace=pos*12000/Math.max(1000,elapsed);
     return <div className="rm-shared-car" key={player.id} data-depth={i===0?"near":"far"}
           style={{left:progress[i]*100+"%",transitionDuration:`${Math.min(290,Math.max(80,720/Math.max(pace,1)))}ms`}}>
      <img width="920" height="265" src="/coupe.webp" alt="" draggable={false} style={{filter:paintFilter[color]+" drop-shadow(0 3px 2px #04090e)"}}/>
      {own&&<span className="rm-road-you" aria-hidden="true">Siz</span>}
      <span className="rm-sr-only">{own?"Sizning mashinangiz":player.name+" mashinasi"}</span>
     </div>;
    })}
   </div>
  </div>
 </section>;
}
