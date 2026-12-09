"use client";

import Link from "next/link";
import {LogOut} from "lucide-react";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {Typist} from "../cockpit";
import {SiteHeader} from "../shell";
import {correctPrefix} from "../replay.mjs";
import {usePilot} from "../../lib/pilot-client";
import type {FrameAward} from '../../lib/pilot-rules';
import {SectorMeter} from '../sector-meter';
import {RaceField,raceFormat} from "./race-field";
import {PilotMark} from "../../lib/pilot-mark";
import {LiveWinner,RacePodium} from "./race-finish";
import {defaultRoomFormat,type RoomFormat} from "../../lib/room-course";
import {RoundOptions} from "./round-options";
import {SharedRoomTrack} from "./shared-track";
import {MemberActions,MemberAvatar,MemberDialog,type MemberAction,type MemberDialogState} from "./member-controls";
import type {RaceRoom as Room,RoomPlayer as Player,RoomMemberProfile} from "../../lib/room-types";

type Session={code:string;id:string;key:string};
type ResponseData={room?:Room;id?:string;key?:string;ok?:boolean;finish?:number;award?:FrameAward;member?:RoomMemberProfile;error?:string};
type Progress={round:number;value:string;accuracy:number};
type Attempt={round:number;value:string;hits:number;misses:number;sent:number};
type Entry="create"|"join";
const SESSION_KEY="tcRoom";
const GUEST_KEY="tcName";
const BOARD_PAGE=25;

const cleanCode=(s:string)=>s.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
const secs=(ms:number,digits=1)=>(Math.max(0,ms)/1000).toFixed(digits).replace(".",",");
const wpm=(chars:number,elapsed:number)=>elapsed>0?Math.round(chars*12000/Math.max(1000,elapsed)):0;
const EMPTY_ATTEMPT=():Attempt=>({round:-1,value:"",hits:0,misses:0,sent:0});

class RequestError extends Error{
 constructor(message:string,readonly status:number){super(message)}
}
async function json<T>(res:Response):Promise<T>{
 const data=await res.json().catch(()=>null) as (T&{error?:string})|null;
 if(!res.ok||!data)throw new RequestError(data?.error??"Aloqa uzildi. Qayta urinib ko‘ring.",res.status);
 return data;
}
function deadline(signal?:AbortSignal){
 if(typeof AbortSignal.timeout!=="function")return signal;
 const timeout=AbortSignal.timeout(12_000);
 return signal?(typeof AbortSignal.any==="function"?AbortSignal.any([signal,timeout]):signal):timeout;
}
async function write(body:Record<string,unknown>,signal?:AbortSignal){
 return json<ResponseData>(await fetch("/api/race",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:deadline(signal)}));
}
async function readRoom(s:Session,limit:number,offset:number,signal:AbortSignal){
 const qs=new URLSearchParams({code:s.code,id:s.id,limit:String(limit),offset:String(offset)});
 return json<Room>(await fetch("/api/race?"+qs,{cache:"no-store",signal:deadline(signal)}));
}
function sessionFromStorage():Session|null{
 try{
  const s=JSON.parse(sessionStorage.getItem(SESSION_KEY)??"null") as Partial<Session>|null;
  return s&&typeof s.code==="string"&&s.code.length===6&&typeof s.id==="string"&&typeof s.key==="string"
   ?{code:s.code,id:s.id,key:s.key}:null;
 }catch{return null}
}

function RaceIcon({kind}:{kind:"flag"|"eye"|"grid"|"people"}){
 return <svg className="rm-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
  {kind==="flag"&&<><path d="M4 22V3m0 1h15v11H4"/><path d="M9 4v11m5-11v11M4 9.5h15"/><path d="M4 4h5v5.5H4zm10 0h5v5.5h-5zm-5 5.5h5V15H9z" fill="currentColor" stroke="none"/></>}
  {kind==="eye"&&<><path d="M2 12s3.6-6.6 10-6.6 10 6.6 10 6.6-3.6 6.6-10 6.6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/></>}
  {kind==="grid"&&<><path d="M3 5h18M3 12h18M3 19h18"/><path d="m6 7 2-4m7 11 2-4M8 21l2-4"/></>}
  {kind==="people"&&<><path d="M3 19v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m3 0v-2.5a4 4 0 0 0-2.3-3.6"/><circle cx="9" cy="7" r="3"/><path d="M16 4.4a3 3 0 0 1 0 5.2"/></>}
 </svg>
}
function StatusLights({count,started}:{count:number;started:boolean}){
 const warming=count>3;
 const announcement=started?"Start!":warming?"Startga tayyorlaning":`Startgacha ${count} soniya`;
 return <div className={"rm-lights"+(started?" rm-go":"")+(warming?" rm-warming":"")}>
  <div className="rm-light-pod" aria-hidden="true">{[3,2,1].map(n=><i key={n} className={count<=n?"rm-lamp-on":""}/>)}</div>
  <strong aria-hidden="true">{started?"START":warming?"TAYYORLANING":String(count).padStart(2,"0")}</strong>
  <span className="rm-sr-only" role="status">{announcement}</span>
 </div>
}
function Standings({players,phase,viewer,host,act,timed}:{players:Player[];phase:Room["phase"];viewer?:string;host:boolean;timed:boolean;act:(kind:MemberAction,p:Player)=>void}){
 return <table className="rm-table">
  <thead><tr><th scope="col">O‘rin</th><th scope="col">Pilot</th><th scope="col">Natija</th></tr></thead>
  <tbody>{players.map(p=><tr key={p.id} data-own={p.id===viewer?"true":undefined}>
   <td>{p.rank??"—"}</td>
   <td><div className="rm-table-pilot"><MemberAvatar player={p} act={act}/><b>{p.name}{p.id===viewer&&<small> · Siz</small>}</b>{p.id!==viewer&&<MemberActions player={p} host={host} act={act}/>}</div></td>
   <td>{p.spectator?"Kuzatuvchi":p.finish?`${p.wpm??0} WPM`:phase==="results"?(timed?"Natija yo‘q":`Yetmadi · ${p.pos} belgi`):phase!=="lobby"?`${p.pos} belgi`:"Tayyor"}</td>
  </tr>)}</tbody>
 </table>
}

export default function RoomClient(){
 const {pilot,ensurePilot,refreshPilot}=usePilot();
 const [entry,setEntry]=useState<Entry>("create");
 const [wireCode,setWireCode]=useState("");
 const [name,setName]=useState("");
 const [session,setSession]=useState<Session|null>(null);
 const [room,setRoom]=useState<Room|null>(null);
 const [nextFormat,setNextFormat]=useState<RoomFormat|null>(null);
 const [now,setNow]=useState(0);
 const [waiting,setWaiting]=useState(false);
 const [member,setMember]=useState<MemberDialogState|null>(null);
 const memberRequest=useRef(0);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [offline,setOffline]=useState(false);
 const [shareFallback,setShareFallback]=useState("");
 const [board,setBoard]=useState(false);
 const [page,setPage]=useState(0);
 const [rows,setRows]=useState<{players:Player[];offset:number;next:number|null}|null>(null);
 const [boardError,setBoardError]=useState(false);
 const [draft,setDraft]=useState({round:-1,value:"",accuracy:100});
 const [finishAck,setFinishAck]=useState({round:-1,at:0});
 const [focus,setFocus]=useState(false);
 const [short,setShort]=useState(false);
 const sessionRef=useRef<Session|null>(null);
 const roomRef=useRef<Room|null>(null);
 const clock=useRef({server:0,local:0});
 const input=useRef<HTMLTextAreaElement>(null);
 const scene=useRef<HTMLElement>(null);
 const boardRef=useRef<HTMLElement>(null);
 const resultRef=useRef<HTMLElement>(null),viewedResult=useRef("");
 function openBoard(offset=0){
  setBoard(true);setPage(offset);
  boardRef.current?.scrollIntoView({block:"start"});
  boardRef.current?.querySelector<HTMLButtonElement>(".rm-board-toggle")?.focus({preventScroll:true});
 }
 const attempt=useRef<Attempt>(EMPTY_ATTEMPT());
 const pending=useRef<Progress|null>(null);
 const refreshed=useRef("");
 const buttonBusy=useRef(false);

 function saveSession(s:Session|null){
  sessionRef.current=s;setSession(s);
  try{if(s)sessionStorage.setItem(SESSION_KEY,JSON.stringify(s));else sessionStorage.removeItem(SESSION_KEY)}catch{}
 }

 const acceptRoom=useCallback((snapshot:Room)=>{
  const previous=roomRef.current;
  if(sessionRef.current?.code!==snapshot.code)return;
  if(previous?.code===snapshot.code&&(previous.round>snapshot.round||previous.round===snapshot.round&&previous.now>snapshot.now))return;
  if(previous?.round!==snapshot.round){
   attempt.current=EMPTY_ATTEMPT();
   pending.current=null;
  }
  const local=performance.now();
  const previousEstimate=previous?.code===snapshot.code?clock.current.server+Math.max(0,local-clock.current.local):0;
  clock.current={server:Math.max(snapshot.now,previousEstimate-100),local};
  roomRef.current=snapshot;setRoom(snapshot);
  setNow(Math.floor(clock.current.server));
 },[]);

 useEffect(()=>{
  const invite=cleanCode(new URLSearchParams(window.location.search).get("code")??"");
  const saved=sessionFromStorage();
  if(invite){setEntry("join");setWireCode(invite)}
  if(saved&&(!invite||saved.code===invite))saveSession(saved);
  try{setName(localStorage.getItem(GUEST_KEY)??"")}catch{}
 },[]);

 function clearRound(){
  attempt.current=EMPTY_ATTEMPT();
  pending.current=null;
  setDraft({round:-1,value:"",accuracy:100});
  setFinishAck({round:-1,at:0});
  setFocus(false);
 }

 useEffect(()=>{
  if(!session)return;
  const controller=new AbortController();
  let timeout:number|undefined;
  let polling=false;
  async function poll(){
   if(controller.signal.aborted||polling)return;
   polling=true;
   try{
    const snapshot=await readRoom(session!,12,0,controller.signal);
    if(!controller.signal.aborted){
     if(!snapshot.myPlayer||snapshot.myPlayer.left){
      roomRef.current=null;setRoom(null);saveSession(null);clearRound();
      setOffline(false);
      memberRequest.current++;setMember(null);
      if(snapshot.removed){setEntry("join");setWireCode(session!.code);setError("Xona egasi sizni xonadan chiqardi.");}
      else setError("Xonaga qayta kirish kerak. O‘sha kod bilan yana qo‘shiling.");
      return;
     }
     acceptRoom(snapshot);setOffline(false);
    }
   }catch(e){
    if(controller.signal.aborted)return;
    if(e instanceof RequestError&&e.status===404){
     roomRef.current=null;setRoom(null);saveSession(null);clearRound();
     setError("Bu xona endi ochiq emas. Yangi xona oching yoki boshqa kodni tekshiring.");
     return;
    }
    setOffline(true);
   }finally{
    polling=false;
    if(!controller.signal.aborted)timeout=window.setTimeout(poll,(document.hidden?6000:1700)+Math.random()*550);
   }
  }
  const wake=()=>{
   if(document.hidden)return;
   if(timeout!==undefined)window.clearTimeout(timeout);
   void poll();
  };
  void poll();
  document.addEventListener("visibilitychange",wake);
  const ticker=window.setInterval(()=>setNow(Math.floor(clock.current.server+Math.max(0,performance.now()-clock.current.local))),100);
  return()=>{controller.abort();window.clearTimeout(timeout);window.clearInterval(ticker);document.removeEventListener("visibilitychange",wake)};
 },[acceptRoom,session]);

 useEffect(()=>{
  if(!session||!board)return;
  const controller=new AbortController();
  let timeout:number|undefined;
  async function load(){
   try{
    const data=await readRoom(session!,BOARD_PAGE,page,controller.signal);
    if(!controller.signal.aborted){setRows({players:data.players,offset:page,next:data.nextOffset});setBoardError(false)}
   }catch{if(!controller.signal.aborted)setBoardError(true)}
   if(!controller.signal.aborted)timeout=window.setTimeout(load,2900+Math.random()*450);
  }
  void load();
  return()=>{controller.abort();window.clearTimeout(timeout)};
 },[board,page,session]);

 const round=room?.round??0;
 useEffect(()=>{
  if(!session||!round)return;
  const controller=new AbortController();
  let busy=false;
  let failed=0;
  let waitUntil=0;
  async function flush(){
   const packet=pending.current;
   const state=roomRef.current;
   if(!packet||!state||state.phase==="results"||state.myPlayer?.spectator||packet.round!==round||busy||performance.now()<waitUntil)return;
   pending.current=null;
   busy=true;
   try{
    const data=await write({...session,action:"type",round,value:packet.value,compact:true,
     ...(state.roundFormat?.mode==="time"||packet.value===state.passage?{accuracy:packet.accuracy}:{})},controller.signal);
    if(!controller.signal.aborted){
     if(data.finish){setFinishAck({round,at:data.finish});input.current?.blur()}
     if(data.award)void refreshPilot();
     failed=0;waitUntil=0;setOffline(false);
    }
   }catch(e){
    if(!controller.signal.aborted&&roomRef.current?.round===round){
     if(!(e instanceof RequestError)||e.status>=429){
      if(!pending.current)pending.current=packet;
      failed+=1;waitUntil=performance.now()+Math.min(3000,300*2**Math.min(4,failed));
      setOffline(true);
     }else if(packet.value===state.passage&&state.roundFormat?.mode!=="time"){
      setNotice("Natija tasdiqlanmadi. Jonli jadvalni tekshiring.");
     }
    }
   }finally{busy=false}
  }
  const timer=window.setInterval(flush,260);
  return()=>{controller.abort();window.clearInterval(timer)};
 },[round,session]);

 const myPlayer=room?.myPlayer??room?.players.find(p=>p.id===session?.id)??null;
 const finishedAt=myPlayer?.finish||(finishAck.round===round?finishAck.at:0);
 useEffect(()=>{
  if(!finishedAt||!room||!pilot)return;
  const match=room.code+":"+room.round;
  if(refreshed.current===match)return;
  refreshed.current=match;
  void refreshPilot();
 },[finishedAt,pilot,refreshPilot,room]);

 useEffect(()=>{
   if(!focus)return;
   const viewport=window.visualViewport;
   const update=()=>{
    const h=viewport?.height??window.innerHeight;
    setShort(window.matchMedia("(max-width: 760px), (pointer: coarse)").matches&&h<590);
   };
   update();viewport?.addEventListener("resize",update);window.addEventListener("resize",update);
   return()=>{viewport?.removeEventListener("resize",update);window.removeEventListener("resize",update)};
 },[focus]);

 const visibleDraft=draft.round===round?draft.value:"";
 useEffect(()=>{
  if(!focus||!short)return;
  scene.current?.scrollIntoView({block:"nearest"});
 },[focus,short]);

 async function enter(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(buttonBusy.current)return;
  const nickname=(name.trim()||pilot?.name||"").slice(0,20);
  if(!nickname||entry==="join"&&wireCode.length!==6){
   setError(entry==="join"?"Ism va olti belgili xona kodini kiriting.":"Pilot ismini kiriting.");
   return;
  }
  buttonBusy.current=true;setWaiting(true);setError("");setNotice("");
  try {
   const identity=pilot??await ensurePilot(nickname);
   const request={action:entry,name:nickname,code:wireCode,limit:12};
   let data:ResponseData;
   try{
    data=await write({...request,...(identity?{pilotId:identity.id,pilotKey:identity.pilotKey}:{})});
   }catch(e){
    if(!identity||!(e instanceof RequestError)||e.status!==403)throw e;
    data=await write(request);
    setNotice("Profil tasdiqlanmadi. Xonaga mehmon sifatida kirdingiz.");
   }
   if(!data.room||!data.id||!data.key)throw new Error("Xonaga kirilmadi. Qayta urinib ko‘ring.");
   const s={code:data.room.code,id:data.id,key:data.key};
   clearRound();setNextFormat(null);saveSession(s);acceptRoom(data.room);
   setBoard(false);setPage(0);setRows(null);setShareFallback("");
   try{
    localStorage.setItem(GUEST_KEY,nickname);
    window.history.replaceState(null,"","/room?code="+s.code);
   }catch{}
  }catch(e){setError(e instanceof RequestError?e.message:"Xonaga kirilmadi. Aloqani tekshirib qayta urining.")}
  finally{buttonBusy.current=false;setWaiting(false)}
 }

 function closeMember(){memberRequest.current++;setMember(null)}
 async function memberAction(kind:MemberAction,target:Player){
  const current=sessionRef.current;
  if(!current||target.left||kind==="kick"&&current.id===target.id)return;
  if(kind==="kick"&&roomRef.current?.hostId!==current.id)return;
  const ticket=++memberRequest.current;
  setMember({kind,target,busy:kind==="profile"});
  if(kind==="kick")return;
  try{
   const result=await write({...current,action:"profile",targetId:target.id});
   if(!result.member)throw Error("Profil topilmadi.");
   if(ticket===memberRequest.current)setMember({kind,target,busy:false,member:result.member});
  }catch(e){if(ticket===memberRequest.current)setMember({kind,target,busy:false,error:e instanceof Error?e.message:"Profil yuklanmadi."});}
 }
 async function kickMember(){
  const current=sessionRef.current;
  if(!current||member?.kind!=="kick"||member.busy||roomRef.current?.hostId!==current.id)return;
  const old=member, ticket=++memberRequest.current;
  setMember({...old,busy:true,error:undefined});
  try {
   const result=await write({...current,action:"kick",targetId:old.target.id,limit:12});
   if(ticket!==memberRequest.current)return;
   if(result.room)acceptRoom(result.room);
   setRows(previous=>previous?{...previous,players:previous.players.filter(p=>p.id!==old.target.id||p.finish)}:null);
   if(result.room&&page>=result.room.playersTotal)setPage(Math.max(0,page-BOARD_PAGE));
   closeMember();
   setNotice(`${old.target.name} xonadan chiqarildi.`);
  }catch(e){if(ticket===memberRequest.current)setMember({...old,busy:false,error:e instanceof Error?e.message:"Pilot chiqarilmadi."});}
 }
 async function control(action:"start"|"leave"){
  if(!session||buttonBusy.current)return;
  buttonBusy.current=true;setWaiting(true);setError("");setNotice("");
  try{
   const result=await write({...session,action,limit:12,...(action==="start"?(nextFormat??room?.roundFormat??defaultRoomFormat):{})});
   if(action==="leave"){
    saveSession(null);roomRef.current=null;setRoom(null);setNow(0);setEntry("create");setWireCode("");
    setBoard(false);setNextFormat(null);setShareFallback("");setOffline(false);closeMember();clearRound();
    try{window.history.replaceState(null,"","/room")}catch{}
   }else if(result.room){
    acceptRoom(result.room);setBoard(false);setPage(0);
   }
  }catch(e){setError(e instanceof Error?e.message:"Qayta urinib ko‘ring.")}
  finally{buttonBusy.current=false;setWaiting(false)}
 }

 function type(text:string){
  if(!room||!session||myPlayer?.spectator||finishedAt||now<room.start||now>=room.endsAt||room.phase==="results")return;
  const previous=attempt.current.round===round?attempt.current:{...EMPTY_ATTEMPT(),round};
  if(previous.value===text)return;
  const same=correctPrefix(text,previous.value);
  const added=text.slice(same);
  const hits=previous.hits+added.length;
  const misses=previous.misses+[...added].filter((ch,i)=>ch!==room.passage[i+same]).length;
  const accuracy=hits?Math.round(100*(hits-misses)/hits):100;
  const position=correctPrefix(text,room.passage);
  const sent=Math.max(previous.sent,position);
  attempt.current={round,value:text,hits,misses,sent};
  setDraft({round,value:text,accuracy});
  if(position>previous.sent||room.roundFormat?.mode==="time"&&sent>0)pending.current={round,value:room.passage.slice(0,sent),accuracy};
 }

 async function copy(value:string,label:string){
  try{
   await navigator.clipboard.writeText(value);
   setShareFallback("");setNotice(label);
  }catch{setShareFallback(value);setNotice("Nusxalash uchun matnni tanlang.")}
 }
 async function share(){
  if(!room)return;
  const url=new URL("/room?code="+room.code,window.location.origin).href;
  try{
   if(navigator.share){await navigator.share({title:"TypeCar poygasi",text:"TypeCar’da birga poyga qilamiz! Kod: "+room.code,url});return}
  }catch(e){if(e instanceof Error&&e.name==="AbortError")return}
  await copy(url,"Taklif havolasi nusxalandi.");
 }

 const phase=room?.phase==="countdown"&&now>=room.start?"racing":room?.phase;
 useEffect(()=>{
  if(phase!=="results"||!room)return;
  const key=room.code+":"+round;
  if(viewedResult.current===key)return;
  viewedResult.current=key;
  if(board||member)return;
  const result=resultRef.current;
  if(!result)return;
  const bounds=result.getBoundingClientRect();
  if(bounds.top<0||bounds.top>innerHeight-135)result.scrollIntoView({block:"start",behavior:"instant"});
 },[phase,room?.code,round,board,member]);
 const matchStarted=phase==="countdown"||phase==="racing";
 const spectator=!!myPlayer?.spectator;
 const racing=phase==="racing"&&!spectator&&!finishedAt;
 const position=Math.max(myPlayer?.pos??0,room?correctPrefix(visibleDraft,room.passage):0);
 const elapsed=room?.start?Math.max(0,(finishedAt||Math.min(now,room.endsAt||now))-room.start):0;
 const count=room?Math.max(0,Math.ceil((room.start-now)/1000)):0;
 const host=room?.hostId===session?.id;
 const finishers=(room?.players??[]).filter(p=>p.finish>0&&!p.spectator&&p.rank!==null&&p.rank<=3).sort((a,b)=>a.rank!-b.rank!);
 const top=finishers[0]?.rank===1?finishers[0]:undefined;
 const neighbors=myPlayer?.rank&&room
   ?room.nearby.filter(p=>p.id!==myPlayer.id&&!p.spectator&&!p.left).sort((a,b)=>Math.abs((a.rank??0)-myPlayer.rank!)-Math.abs((b.rank??0)-myPlayer.rank!)||(a.rank??0)-(b.rank??0))
   :room?.players.filter(p=>!p.spectator&&!p.left).slice(0,2)??[];
 const rival=neighbors[0];
 const ahead=myPlayer?.rank&&room?room.nearby.find(p=>p.rank===myPlayer.rank!-1&&!p.left):undefined;
 const gap=ahead?ahead.pos-position:0;
 const nearestFinish=finishedAt?(room?.nearby??[]).filter(p=>p.id!==myPlayer?.id&&!p.spectator&&p.finish>0)
   .sort((a,b)=>Math.abs(a.finish-finishedAt)-Math.abs(b.finish-finishedAt))[0]:undefined;
 const finishGap=nearestFinish&&finishedAt?Math.abs(nearestFinish.finish-finishedAt):0;
 const ownTier=myPlayer?.frame?(pilot?.name===myPlayer.name?pilot.frame:myPlayer.frame):null;
 const ownAvatar=ownTier&&pilot&&pilot.name===myPlayer?.name?pilot.avatar:myPlayer?.avatar;
 const currentAccuracy=draft.round===round?draft.accuracy:100;
 const playerCount=room?.count??0;
 const keyboard=focus&&short&&matchStarted&&!spectator&&!finishedAt;
 const format=raceFormat(matchStarted?room?.participantCount??0:playerCount);
 const roster=room?Array.from(new Map([
  ...room.players.filter(p=>p.id===room.hostId),
  ...(myPlayer?[myPlayer]:[]),
  ...room.players,
 ].map(p=>[p.id,p])).values()).slice(0,8):[];
 const timed=room?.roundFormat?.mode==="time";
 const settings=nextFormat??room?.roundFormat??defaultRoomFormat;
 const timeLeft=timed&&room?Math.max(0,room.endsAt-Math.max(now,room.start)):0;
 const inputComplete=!!room&&(visibleDraft===room.passage||timed&&timeLeft===0);
 const distanceLimit=room?(timed?Math.min(room.passage.length,room.roundFormat.amount*10):room.passage.length):1;

 return <div className="rm-shell" data-keyboard={keyboard?"true":"false"}>
  <SiteHeader active="room"/>
  <main id="typecar-main" className="rm-main pit-interface">
   {!room?<>
    <section className="rm-entry">
     <div className="rm-entry-art" aria-hidden="true"/>
     <div className="rm-entry-copy"><h1>Do‘stlar bilan poyga</h1><p>Xona ochib kodni ulashing yoki do‘stingiz bergan kod bilan kiring.</p></div>
     <div className="rm-entry-card">
      <div className="rm-entry-tabs" aria-label="Xonaga kirish usuli">
       <button type="button" disabled={waiting} aria-pressed={entry==="create"} onClick={()=>{setEntry("create");setError("")}}>Xona ochish</button>
       <button type="button" disabled={waiting} aria-pressed={entry==="join"} onClick={()=>{setEntry("join");setError("")}}>Kod bilan kirish</button>
      </div>
      {session?<div className="rm-reconnect" role="status">
       {offline?"Xonaga qayta ulanishga harakat qilinmoqda…":"Xonangizga ulanmoqda…"} <button type="button" onClick={()=>{saveSession(null);setOffline(false);setError("")}}>Bekor qilish</button>
      </div>:<form className="rm-enter-form" onSubmit={enter}>
       {pilot?<div className="rm-account"><PilotMark avatar={pilot.avatar} photoUrl={pilot.photoUrl} frame={pilot.frame} label/><span>{pilot.name}</span><Link href="/pilot">Profil</Link></div>:
       <label>Pilot ismi<input required maxLength={20} value={name} onChange={e=>setName(e.target.value)} autoComplete="nickname" placeholder="Masalan, Aziz"/></label>}
       {entry==="join"&&<label>Xona kodi<input required minLength={6} maxLength={6} value={wireCode} onChange={e=>setWireCode(cleanCode(e.target.value))}
        className="rm-code-field" autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="AB7K9D"/></label>}
       {error&&<p className="rm-error" role="alert">{error}</p>}
       <button className="rm-primary" type="submit" disabled={waiting}>{waiting?"Ulanmoqda…":entry==="create"?"Xonani yaratish":"Xonaga kirish"}</button>
      </form>}
     </div>
    </section>
   </>:<>
    <section className="rm-room-head" aria-label="Xona ma’lumotlari">
     <div className="rm-room-identity"><div><p className="rm-kicker">{phase==="lobby"?"START MAYDONI":`RAUND ${round}`}</p><h1><span className="rm-room-label">Xona</span> <span className="rm-code circuit-room-code">{room.code}</span></h1></div><span className="rm-count"><RaceIcon kind="people"/>{playerCount} pilot xonada</span></div>
     <div className="rm-room-actions">
      <button type="button" onClick={()=>void copy(room.code,"Xona kodi nusxalandi.")}>Kodni nusxalash</button>
      <button type="button" onClick={()=>void share()}>Havolani ulashish</button>
      <button type="button" className="rm-room-leave" disabled={waiting} onClick={()=>void control("leave")}>
       <LogOut aria-hidden="true" focusable="false" strokeWidth={1.85}/>Chiqish
      </button>
     </div>
     {shareFallback&&<label className="rm-copy-fallback">Nusxalash uchun<input readOnly value={shareFallback} onFocus={e=>e.target.select()}/></label>}
    </section>
    {offline&&<p className="rm-alert" role="status">Aloqa sust. Qayta ulanmoqda…</p>}
    {error&&<p className="rm-error" role="alert">{error}</p>}
    {notice&&<p className="rm-notice" role="status">{notice}</p>}
    {phase==="lobby"&&<section className="rm-lobby">
     <div className="rm-lobby-banner"><div><p className="rm-kicker">QISHKI TOSHKENT · START OLDIDAN</p><h2>Start maydoni</h2>
      <p>{playerCount===1?"Do‘stingiz hali kelmagan. Kodni ulashing yoki yakka start qiling.":"Hamma bir xil matnda poyga qiladi. Startni xona egasi beradi."}</p></div>
      <div className="rm-grid-mark"><RaceIcon kind="grid"/><span>START SAFI</span><strong>{String(playerCount).padStart(2,"0")}</strong></div>
     </div>
     <div className="rm-roster-head"><strong>{format.label}</strong><span>{playerCount} pilot tayyor</span></div>
     <ol className="rm-roster" aria-label="Xonadagi pilotlar">
      {roster.map(p=><li className="rm-roster-chip" key={p.id} data-own={p.id===session?.id?"true":undefined}>
       <MemberAvatar player={p} act={memberAction}/>
       <span className="rm-roster-identity"><b title={p.name}>{p.name}</b><small>{p.id===session?.id?"Siz":p.id===room.hostId?"Xona egasi":"Tayyor"}</small></span>
       {p.id!==session?.id&&<MemberActions player={p} host={host} act={memberAction}/>}
      </li>)}
     </ol>
     {host&&<RoundOptions value={settings} change={setNextFormat} disabled={waiting}/>}
     <div className="rm-lobby-actions">
      {host?<button className="rm-primary" onClick={()=>void control("start")} disabled={waiting}>Poygani boshlash</button>:<p className="rm-muted">Xona egasining startini kuting.</p>}
      {playerCount===1&&<button className="rm-secondary" type="button" onClick={()=>void share()}>Do‘stni chaqirish</button>}
      {playerCount>roster.length&&<button className="rm-secondary" type="button" onClick={()=>openBoard()}>Barcha pilotlar · {playerCount}</button>}
     </div>
    </section>}
    {matchStarted&&<section ref={scene} className="rm-scene" data-race-phase={phase} aria-label="Jonli poyga">
     <div className="rm-race-edition"><span>{format.label} · {room.roundFormat?.amount??15} {timed?"s":"so‘z"}</span><span>{room.participantCount} poygada{(room.field?.waiting??0)>0?` · ${room.field!.waiting} kutmoqda`:""}</span></div>
     <div className="rm-race-meta">
      {phase==="countdown"||(phase==="racing"&&now-room.start<1000)?<StatusLights count={count} started={phase==="racing"}/>:
       <div className="rm-position">
        {myPlayer?.rank?<strong className="rm-position-own"><span aria-hidden="true">P{String(myPlayer.rank).padStart(2,"0")}</span> Siz {myPlayer.rank}/{room.participantCount}-o‘rindasiz</strong>:<strong>{spectator?"Kuzatuv rejimi":"Poyga davom etmoqda"}</strong>}
        {ahead&&gap>0&&<span className="rm-live-gap">{ahead.rank}-o‘rindagi {ahead.name} {gap} belgi oldinda</span>}
       </div>}
      {myPlayer&&!spectator&&<div className="rm-stats"><b>{wpm(position,elapsed)} <small>WPM</small></b><span>{currentAccuracy}% <small>aniqlik</small></span><span className="rm-live-clock">{secs(elapsed)} <small>s</small></span></div>}
     </div>
     {timed?<div className="rm-time-left"><span>Qolgan vaqt</span><strong>{Math.ceil(timeLeft/1000)} <small>s</small></strong><progress aria-label="Qolgan vaqt" value={timeLeft} max={room.roundFormat.amount*1000}/></div>:
       <LiveWinner winner={top} start={room.start} own={myPlayer?.id} act={memberAction}/>}
     {myPlayer&&!spectator&&!timed&&<SectorMeter typed={position} total={room.passage.length}/>}
     {spectator&&<div className="rm-spectator" role="status"><RaceIcon kind="eye"/><div><strong>Poyga davom etmoqda. Keyingi startda qatnashasiz.</strong><p>Hozir yetakchilarni kuzating. Yangi startda yozish oynasi ochiladi.</p></div></div>}
     <div className="rm-race-body" data-format={format.key}><div className="rm-race-focus">
     <SharedRoomTrack total={distanceLimit} timed={timed} host={host} act={memberAction} drivers={[
      ...(myPlayer&&!spectator?[{player:myPlayer,own:true,pos:position,elapsed}]:[]),
      ...(spectator?neighbors.slice(0,2):rival?[rival]:[]).map(player=>({player,own:false,pos:player.pos,elapsed:Math.max(0,(player.finish||now)-room.start)}))
     ]}/>
     {!spectator&&!finishedAt&&
      <div className="rm-typing">
       <Typist key={room.round} inputRef={input} passage={room.passage} value={visibleDraft} change={type}
        readOnly={inputComplete} describedBy="room-typing-help" preventPaste autoFocus={false} onFocusChange={setFocus}/>
       {!focus&&!inputComplete&&<button className="rm-primary rm-focus-type" type="button" onClick={()=>input.current?.focus({preventScroll:true})}>{racing?"Yozishni boshlash":"Klaviaturani tayyorlash"}</button>}
       {phase==="countdown"&&<p className="rm-muted" role="status">Chiroqlar yongach, hammaga bir vaqtda start beriladi.</p>}
       {!inputComplete&&<p id="room-typing-help" className="rm-muted rm-key-help">Xato belgini o‘chirish tugmasi bilan tuzating.</p>}{inputComplete&&<p className="rm-muted" role="status">Natijangiz yuborilmoqda…</p>}
      </div>}
     {!!finishedAt&&<p className="rm-finish-wait" role="status"><RaceIcon kind="flag"/>Marraga yetdingiz! Qolgan pilotlar kutilmoqda.</p>}
     </div>
     <RaceField room={room} me={myPlayer} neighbors={neighbors} position={position} keyboard={keyboard} openBoard={()=>openBoard(myPlayer?.rank?Math.floor((myPlayer.rank-1)/BOARD_PAGE)*BOARD_PAGE:0)}/>
     </div>
    </section>}
    {phase==="results"&&<section ref={resultRef} className="rm-result rm-round-reveal" key={room.code+":"+round} aria-labelledby="rm-result-title">
     <div className="rm-result-banner">
      <div className="rm-result-flag"><RaceIcon kind="flag"/></div>
      <div className="rm-result-title">
       <p className="night-context">{round}-raund natijasi</p>
       <h2 id="rm-result-title">{top?`G‘olib: ${top.name}`:"Raund yakunlandi"}</h2>
      </div>
      {ownTier&&<div className="rm-result-pilot"><small>Ramkangiz</small><PilotMark avatar={ownAvatar} photoUrl={pilot?.photoUrl??myPlayer?.photoUrl} frame={ownTier} label/></div>}
     </div>
     <RacePodium finishers={finishers} start={room.start} own={myPlayer?.id} act={memberAction} timed={timed}/>
     <div className="rm-personal-result">
     {finishedAt&&myPlayer?.rank?<div className="rm-result-stats">
      <div className="rm-result-place"><small>O‘rningiz</small><strong>{myPlayer.rank}<span> / {room.participantCount}</span></strong></div>
      <div><small>Tezlik</small><strong>{myPlayer.wpm??wpm(room.passage.length,finishedAt-room.start)}<span> WPM</span></strong></div>
      <div><small>{timed?"To‘g‘ri belgi":"Marra vaqti"}</small><strong>{timed?myPlayer.pos:secs(finishedAt-room.start,2)}<span> {timed?"belgi":"s"}</span></strong></div>
      {myPlayer.accuracy!==null&&<div className="rm-result-accuracy"><small>Aniqlik</small><strong>{myPlayer.accuracy}<span>%</span></strong></div>}
     </div>:<p className="rm-muted rm-result-note">{spectator?"Keyingi raundda poygaga avtomatik qo‘shilasiz.":timed?"To‘g‘ri yozilgan belgi yo‘q.":"Bu raundda marraga yetmadingiz."}{!timed&&!spectator&&myPlayer?.rank&&<span> Masofa bo‘yicha: {myPlayer.rank}/{room.participantCount}.</span>}</p>}
     {!timed&&nearestFinish&&<div className="rm-rival-gap">
      <div><small>Eng yaqin raqib</small><b>{nearestFinish.name}</b></div>
      <div><strong>{secs(finishGap,finishGap>0&&finishGap<100?3:2)} s</strong><span>{finishGap===0?"Bir vaqtda":finishedAt<nearestFinish.finish?"Siz oldin":"Siz keyin"}</span></div>
     </div>}
     </div>
     {host&&<RoundOptions value={settings} change={setNextFormat} disabled={waiting}/>}
     <div className="rm-result-actions">
      {host?<button className="rm-primary" type="button" onClick={()=>void control("start")} disabled={waiting}>Revansh</button>:<p>Xona egasi revanshni boshlashini kuting.</p>}
      <button type="button" className="rm-result-board-button" onClick={()=>openBoard()}>Barcha o‘rinlar</button>
      <span>Xona kodi saqlanadi.</span>
     </div>
    </section>}
    <section className="rm-board" ref={boardRef}>
     <button className="rm-board-toggle" type="button" aria-expanded={board} aria-controls="rm-standings" onClick={()=>{setBoard(!board);setPage(0)}}>
      <span>{phase==="results"?(board?"Natijalar jadvalini yopish":"Natijalar jadvalini ochish"):(board?"Jonli jadvalni yopish":"Jonli jadvalni ochish")}</span><span>{playerCount} pilot {board?"−":"+"}</span>
     </button>
     {board&&<div id="rm-standings" className="rm-board-inner">
      {myPlayer?.rank&&Math.floor((myPlayer.rank-1)/BOARD_PAGE)*BOARD_PAGE!==page&&<button className="rm-my-page" type="button" onClick={()=>setPage(Math.floor((myPlayer.rank!-1)/BOARD_PAGE)*BOARD_PAGE)}>Mening o‘rnim · {myPlayer.rank}</button>}
      {boardError&&<p className="rm-error" role="alert">Jadvalga ulanib bo‘lmadi. Qayta tekshirilmoqda.</p>}
      {rows?.offset===page?<Standings players={rows.players} phase={phase??"lobby"} timed={timed} viewer={session?.id} host={host} act={memberAction}/>:<p role="status">Jadval yuklanmoqda…</p>}
      <div className="rm-pagination"><button type="button" disabled={page===0} onClick={()=>setPage(Math.max(0,page-BOARD_PAGE))}>Oldingi sahifa</button>
       <span>{rows?.offset===page&&rows.players.length?`${page+1}–${page+rows.players.length} / ${room.playersTotal}`:"—"}</span>
       <button type="button" disabled={rows?.offset!==page||rows.next===null} onClick={()=>{if(rows?.next!==null&&rows?.next!==undefined)setPage(rows.next)}}>Keyingi sahifa</button>
      </div>
     </div>}
    </section>
   </>}
  </main>
  <MemberDialog state={member} close={closeMember} approve={()=>void kickMember()}/>
 </div>
}
