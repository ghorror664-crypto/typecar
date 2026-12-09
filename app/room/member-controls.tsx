'use client';
import {useEffect,useRef} from "react";
import {UserRoundMinus,X} from "lucide-react";
import {PilotMark} from "../../lib/pilot-mark";
import {frames,pilotNameInitial} from "../../lib/pilot-rules";
import {roomCarNames,roomCarTone} from "../../lib/race-colors";
import type {RoomMemberProfile,RoomPlayer} from "../../lib/room-types";

export type MemberAction="profile"|"kick";
export type MemberDialogState={kind:MemberAction;target:RoomPlayer;member?:RoomMemberProfile;error?:string;busy:boolean};

export function MemberAvatar({player,act}:{player:RoomPlayer;act:(kind:MemberAction,p:RoomPlayer)=>void}){
 const mark=<PilotMark avatar={player.avatar} photoUrl={player.photoUrl} frame={player.frame} initial={pilotNameInitial(player.name)} size="md"/>;
 return player.left?<span className="rm-member-avatar">{mark}</span>:
  <button type="button" className="rm-member-avatar" aria-haspopup="dialog" aria-label={`${player.name}: profilni ko‘rish`}
      title={`${player.name}: profilni ko‘rish`} onClick={()=>act("profile",player)}>{mark}</button>;
}
export function MemberActions({player,host,act}:{player:RoomPlayer;host:boolean;act:(kind:MemberAction,p:RoomPlayer)=>void}){
 if(player.left||!host)return null;
 return <span className="rm-member-controls">
  <button type="button" className="rm-member-action rm-member-remove" aria-label={`${player.name}: xonadan chiqarish`} title="Xonadan chiqarish" onClick={()=>act("kick",player)}><UserRoundMinus aria-hidden="true"/></button>
 </span>;
}
export function MemberDialog({state,close,approve}:{state:MemberDialogState|null;close:()=>void;approve:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),isOpen=!!state;
 useEffect(()=>{
  const el=ref.current;
  if(!el)return;
  if(isOpen&&!el.open)el.showModal();
  if(!isOpen&&el.open)el.close();
 },[isOpen]);
 const info=state?.member;
 const paint=state?.target.carColor;
 return <dialog ref={ref} className="rm-member-dialog" aria-labelledby="rm-member-title"
  onCancel={e=>{e.preventDefault();if(!state?.busy||state.kind==="profile")close()}}>
  {state&&<>
   <button type="button" className="rm-dialog-close" aria-label="Yopish" disabled={state.kind==="kick"&&state.busy} onClick={close}><X aria-hidden="true"/></button>
   {state.kind==="profile"?<>
    <p className="rm-dialog-kicker">PILOT PROFILI</p>
    <div className="rm-dialog-identity">
     <PilotMark avatar={info?.avatar??state.target.avatar} photoUrl={info?.photoUrl??state.target.photoUrl} frame={info?.frame??state.target.frame}
        initial={pilotNameInitial(info?.name??state.target.name)} size="lg"/>
     <div><h2 id="rm-member-title">{info?.name??state.target.name}</h2>
      <p>{info?.guest?"Mehmon":frames.find(f=>f.id===(info?.frame??state.target.frame))?.name??"Pilot"}</p></div>
    </div>
    {state.busy?<p role="status">Profil yuklanmoqda…</p>:state.error?<p className="rm-error" role="alert">{state.error}</p>:<>
    <dl className="rm-dialog-stats">
     <div><dt>Eng yuqori WPM</dt><dd>{info?.verifiedBestWpm?`${info.verifiedBestWpm} WPM`:"—"}</dd></div>
     <div><dt>Reyting rekordi</dt><dd>{info?.bestWpm?`${info.bestWpm} WPM`:"—"}</dd></div>
     {info?.roundResult&&<div><dt>Shu raund</dt><dd>{info.roundResult.wpm} WPM{info.roundResult.accuracy!==null&&<small>{info.roundResult.accuracy}%</small>}</dd></div>}
     {paint&&<div><dt>Mashina rangi</dt><dd><i aria-hidden="true" style={{background:roomCarTone[paint]}}/>{roomCarNames[paint]}</dd></div>}
    </dl>
    <section className="rm-member-section" aria-label="Ochilgan ramkalar">
     <h3>Ochilgan ramkalar</h3>
     {info?.earnedFrames?.length?<ul className="rm-earned-frames">
      {frames.filter(f=>info.earnedFrames.includes(f.id)).map(f=><li key={f.id} title={`${f.name} · ${f.min} WPM`} data-worn={f.id===info.frame}>
       <PilotMark frame={f.id} size="md" medal/><span>{f.name}</span>
      </li>)}
     </ul>:<p className="rm-member-empty">Hali ramka ochilmagan.</p>}
    </section>
    <section className="rm-member-section" aria-label="Eng yaxshi reyting natijalari">
     <h3>Eng yaxshi reyting natijalari</h3>
     {info?.topResults?.length?<ol className="rm-member-top">
      {info.topResults.map((result,i)=><li key={i}><span>{i+1} · {result.mode==="room"?"Room":"Test"}</span><strong>{result.wpm} WPM</strong></li>)}
     </ol>:<p className="rm-member-empty">Tasdiqlangan reyting natijasi yo‘q.</p>}
    </section>
    </>}
   </>:<>
    <p className="rm-dialog-kicker">XONA BOSHQARUVI</p>
    <h2 id="rm-member-title">Pilotni xonadan chiqarish</h2>
    <p><b>{state.target.name}</b> shu xonadan chiqariladi{state.target.finish?". Saqlangan natijasi o‘zgarmaydi.":". Faol poygasi bo‘lsa, davom ettira olmaydi."}</p>
    {state.error&&<p className="rm-error" role="alert">{state.error}</p>}
    <div className="rm-dialog-buttons">
     <button type="button" autoFocus disabled={state.busy} onClick={close}>Bekor qilish</button>
     <button type="button" className="rm-danger" disabled={state.busy} onClick={approve}>{state.busy?"Chiqarilmoqda…":"Xonadan chiqarish"}</button>
    </div>
   </>}
  </>}
 </dialog>;
}
