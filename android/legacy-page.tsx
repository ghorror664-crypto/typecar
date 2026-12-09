"use client";
import {useEffect,useRef,useState} from "react";
import {flushSync} from "react-dom";
import {Track,Typist,Stats} from "../app/cockpit";
import {correctPrefix as prefix,readReplay,replayKey,replayPosition,type Replay} from "../app/replay.mjs";
const words="shahar tong yo‘l osmon shamol tezlik qadam vaqt marraga sari dengiz yulduz bahor quyosh maydon nur daraxt kecha yangi ko‘cha yomg‘ir bulut qush sabr dunyo kitob orzu hayot ovoz tog‘ daryo".replace(/[‘’]/g,"'").split(" ");
function practiceText(n:number,offset:number){return Array.from({length:n},(_,i)=>words[(i*7+offset)%words.length]).join(" ")}
type Player={id:string,name:string,pos:number,finish:number};
type Room={code:string,start:number,round:number,now:number,passage:string,players:Player[]};
type Session={code:string,id:string,key:string};
type RaceResponse={room:Room,id?:string,key?:string,error?:string};
function Icon({kind}:{kind:string}){const paths:Record<string,string>={flag:"M4 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0",join:"M12 4h7v16h-7M3 12h12m-5-5 5 5-5 5",key:"M3 6h18v13H3zm4 4h1m3 0h1m3 0h1m-9 5h9",users:"M3 20v-3c0-4 11-4 11 0v3m2-7c4 0 5 2 5 5M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zm4-3a3 3 0 0 1 0 6",cup:"M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v3q0 4 5 4m9-7h4v3q0 4-5 4m-4 2v5m-5 2h10",sound:"M3 9h4l5-4v14l-5-4H3zm13-2q5 5 0 10m3-13q8 8 0 16",mute:"M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6"};return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square"><path d={paths[kind]}/></svg>}
async function api(data:object){const res=await fetch("/api/race",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});const v=await res.json() as RaceResponse;if(!res.ok)throw Error(v.error||"Aloqa uzildi.");return v}
export default function Home(){
 const [modal,M]=useState(""),[name,N]=useState(""),[code,C]=useState(""),[err,E]=useState(""),[busy,B]=useState(false),[room,R]=useState<Room|null>(null),[s,S]=useState<Session|null>(null),[typed,T]=useState(""),[now,clock]=useState(0),[sound,U]=useState(false),[copied,K]=useState(false);
 const [length,L]=useState(15),[seed,Seed]=useState(0),[practice,P]=useState("");
 const [phase,setPhase]=useState<"ready"|"track"|"finished">("ready");
 const [soloMs,setSoloMs]=useState(0),[latest,setLatest]=useState<Replay|null>(null),[ghost,setGhost]=useState<Replay|null>(null),[finish,setFinish]=useState<Replay|null>(null);
 const [runId,setRunId]=useState(0),[hits,Hits]=useState(0),[miss,Miss]=useState(0);
 const soloInput=useRef<HTMLTextAreaElement>(null);
 const run=useRef<{started:number|null;last:string;hits:number;miss:number;samples:Replay["samples"];finished:boolean}>({started:null,last:"",hits:0,miss:0,samples:[],finished:false});
 const sample=practiceText(length,seed);
 const available=latest?.length===length&&latest?.seed===seed?latest:null;

 useEffect(()=>{
   if(phase!=="track"||room)return;
   let frame:number;
   const advance=(time:number)=>{
     const started=run.current.started;
     if(started!==null&&!run.current.finished)setSoloMs(Math.max(0,time-started));
     frame=requestAnimationFrame(advance);
   };
   frame=requestAnimationFrame(advance);
   return()=>cancelAnimationFrame(frame);
 },[phase,room,runId]);

 function reset(n=length,nextSeed=seed+1){
   L(n);Seed(nextSeed);P("");setPhase("ready");setSoloMs(0);setGhost(null);setFinish(null);Hits(0);Miss(0);
   run.current={started:null,last:"",hits:0,miss:0,samples:[],finished:false};
   setRunId(x=>x+1);
 }
 function launch(replay:Replay|null){
   flushSync(()=>{
     reset(replay?.length??length,replay?.seed??seed);
     setGhost(replay);setPhase("track");
   });
   // This input is always mounted so the tap can open Android's keyboard synchronously.
   soloInput.current?.focus({preventScroll:true});
 }
 function measure(v:string,old:string,target:string){let i=prefix(v,old);let extra=v.slice(i);Hits(x=>x+extra.length);Miss(x=>x+[...extra].filter((ch,k)=>ch!==target[i+k]).length)}
 function train(v:string){
   const state=run.current;
   if(state.finished||modal||v===state.last)return;
   if(phase==="ready"){setPhase("track");setGhost(available);}
   if(state.started===null&&!v)return;
   const time=performance.now();
   if(state.started===null)state.started=time;
   const at=Math.max(0,time-state.started), pos=prefix(v,sample), previous=prefix(state.last,sample);
   const common=prefix(v,state.last), extra=v.slice(common);
   state.hits+=extra.length;
   state.miss+=[...extra].filter((ch,i)=>ch!==sample[common+i]).length;
   state.last=v;
   if(pos!==previous)state.samples.push([at,pos]);
   P(v);setSoloMs(at);tone();
   if(v!==sample)return;
   state.finished=true;
   const result={length,seed,duration:at,accuracy:state.hits?Math.round((state.hits-state.miss)/state.hits*100):100,samples:state.samples};
   setFinish(result);setLatest(result);setPhase("finished");soloInput.current?.blur();
   try{if(result.samples.length<=12000)localStorage.setItem(replayKey,JSON.stringify(result));}catch{}
 }
 const audio=useRef<AudioContext|null>(null),pending=useRef(""),sending=useRef(false),offset=useRef(0);
 function tone(){if(!sound)return;try{const a=audio.current||(audio.current=new AudioContext());const o=a.createOscillator(),g=a.createGain();o.type="square";o.frequency.value=450;g.gain.value=.025;o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.035)}catch{}}
 useEffect(()=>{
   try{
     N(localStorage.tcName||"");U(localStorage.tcSound==="1");
     const r=readReplay(localStorage.getItem(replayKey),practiceText);
     if(r){setLatest(r);L(r.length);Seed(r.seed);}
   }catch{}
   try{S(JSON.parse(sessionStorage.tcRoom||"null"))}catch{}
 },[]);
 useEffect(()=>{if(!s)return;let active=true;async function poll(){try{const res=await fetch("/api/race?code="+s!.code,{cache:"no-store"});if(!active)return;if(res.status===404){S(null);R(null);delete sessionStorage.tcRoom;return}if(!res.ok)throw Error();const r=await res.json() as Room;if(active){offset.current=r.now-Date.now();R(r)}}catch{if(active)E("Aloqa uzildi. Qayta ulanmoqda…")}}poll();const id=setInterval(poll,850),timer=setInterval(()=>clock(Date.now()+offset.current),150);return()=>{active=false;clearInterval(id);clearInterval(timer)}},[s]);
 useEffect(()=>{T("");Hits(0);Miss(0);pending.current=""},[room?.round]);
 useEffect(()=>{if(modal){const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")M("")};window.addEventListener("keydown",esc);return()=>window.removeEventListener("keydown",esc)}},[modal]);
 function open(m:string){E("");M(m);tone()}
 async function enter(e:React.FormEvent){e.preventDefault();B(true);E("");try{const v=await api({action:modal,name,code});if(!v.id||!v.key)throw Error("Xonaga kirib bo‘lmadi.");const ss={id:v.id,key:v.key,code:v.room.code};sessionStorage.tcRoom=JSON.stringify(ss);localStorage.tcName=name;R(v.room);S(ss);M("");tone()}catch(e:any){E(e.message)}finally{B(false)}}
 async function act(action:string){if(!s)return;B(true);E("");try{const v=await api({...s,action});if(action==="leave"){reset();delete sessionStorage.tcRoom;S(null);R(null);T("")}else R(v.room)}catch(e:any){E(e.message)}finally{B(false)}}
 async function update(value:string){if(room)measure(value,typed,room.passage);T(value);if(!room||!s||!room.passage.startsWith(value))return;tone();pending.current=value;if(sending.current)return;sending.current=true;try{while(pending.current){const next=pending.current;pending.current="";await api({...s,action:"type",round:room.round,value:next});E("")}}catch{E("Natijani yuborib bo‘lmadi. Qayta urinib ko‘ring.");}finally{sending.current=false}}
 const me=room?.players.find(x=>x.id===s?.id),host=room?.players[0]?.id===s?.id,done=room?.players.every(x=>x.finish),count=room?Math.max(0,Math.ceil((room.start-now)/1000)):0;
 const elapsed=Math.max(0,room?(room.start?(me?.finish||now)-room.start:0):soloMs);
 const position=room?(me?.pos||0):prefix(practice,sample);
 const wph=elapsed>0?Math.round(position*720000/Math.max(1000,elapsed)):0;
 const ghostPosition=ghost?replayPosition(ghost.samples,run.current.started===null?-1:soloMs):0;
 const stats=<Stats speed={wph} accuracy={room?(hits?Math.round((hits-miss)/hits*100):100):(finish?.accuracy??(run.current.hits?Math.round((run.current.hits-run.current.miss)/run.current.hits*100):100))} seconds={Math.floor(elapsed/1000)}/>;
 return <><header><div className="brand"><Icon kind="key"/>type<span>car</span></div><div className="actions">{!room&&<><button onClick={()=>open("create")}><Icon kind="flag"/>Xona ochish</button><button onClick={()=>open("join")}><Icon kind="join"/>Kod bilan kirish</button></>}<button className="sound" aria-label={sound?"Ovozni o‘chirish":"Ovozni yoqish"} onClick={()=>{U(!sound);localStorage.tcSound=sound?"0":"1"}}><Icon kind={sound?"sound":"mute"}/></button></div></header>
 <main>{!room?<><div className="toolbar"><span className="selected"><Icon kind="key"/> so‘zlar</span><i/>{[15,30,60].map(n=><button key={n} className={length===n?'selected':''} aria-pressed={length===n} onClick={()=>reset(n)}>{n}</button>)}</div>
 <section className={"circuit"+(ghost?" has-ghost":"")}>
   <div className="sectionhead"><h1>{ghost?"Qayta poyga":"Mashq trassasi"}</h1><span className="distance">{Math.round(position/sample.length*100)}%</span></div>
   {ghost&&<div className="lane-name">Siz</div>}
   <Track key={"solo-"+runId} wph={wph} compact={!!ghost} progress={position/sample.length}/>
   {ghost&&<><div className="lane-name ghost-name">Oldingi poygangiz {ghostPosition===sample.length&&<span> · {(ghost.duration/1000).toFixed(1)} s</span>}</div><Track key={"ghost-"+runId} ghost compact progress={ghostPosition/sample.length}/></>}
 </section>
 <div className="testhead"><span><i className="language"/> o‘zbekcha</span>{stats}</div>
 <Typist inputRef={soloInput} autoFocus={false} preventPaste passage={sample} value={practice} change={train} disabled={!!modal} readOnly={!!finish}/>
 {finish?<div className="finish-card">
   <p role="status"><strong>Marraga yetdingiz!</strong>{ghost&&<span>{Math.abs(ghost.duration-finish.duration)<100?"Oldingi poyga bilan teng":((Math.abs(ghost.duration-finish.duration))/1000).toFixed(1)+" s "+(finish.duration<ghost.duration?"tezroq":"sekinroq")}</span>}</p>
   <div className="finish-actions"><button className="primary" onClick={()=>launch(finish)}>O‘z natijangni quvib o‘t</button><button onClick={()=>reset()}>Yangi matn</button></div>
 </div>:phase==="ready"?<div className="solo-start">
   {available&&<p>Oldingi natijangiz: <strong>{Math.round(sample.length*720000/Math.max(1000,available.duration))} WPH</strong> · {available.accuracy}% aniqlik</p>}
   <button className="primary" onClick={()=>launch(available)}>{available?"O‘z natijangni quvib o‘t":"Poygani boshlash"}</button>
 </div>:<div className="below"><button className="restart" onClick={()=>launch(ghost)}>Qayta boshlash</button></div>}</>:<section className="race"><div className="roomhead"><h1>Xona <strong>{room.code}</strong></h1><button onClick={async()=>{try{await navigator.clipboard.writeText(room.code);K(true);setTimeout(()=>K(false),1400)}catch{E("Kodni belgilang va nusxalang.")}}}>{copied?"Nusxalandi":"Kodni nusxalash"}</button><button disabled={busy} onClick={()=>act("leave")}>Chiqish</button></div><h2>{!room.start?"Start maydoni":done?"Poyga natijalari":count?"Startga "+count+" soniya":"Poyga davom etmoqda"}</h2>
 {room.players.map(p=><div className="driver" key={p.id}><div className="sectionhead"><span>{p.name}{p.id===s?.id?" · Siz":""}</span><span className="distance">{p.finish?((p.finish-room.start)/1000).toFixed(1)+" s":Math.round(p.pos/room.passage.length*100)+"%"}</span></div><Track compact wph={p.id===s?.id?wph:(p.pos*720000/Math.max(1000,(p.finish||now)-room.start))} progress={Math.max(p.pos,p.id===s?.id?prefix(typed,room.passage):0)/room.passage.length}/></div>)}
 {room.start>0&&<><div className="testhead"><span>o‘zbekcha</span>{stats}</div>{!done&&<Typist passage={room.passage} value={typed} change={update} disabled={!!count||!!me?.finish}/>}</>}
 {done?<p className="winner">G‘olib — {[...room.players].sort((a,b)=>a.finish-b.finish)[0]?.name}</p>:!!me?.finish&&<p>Marraga yetdingiz!</p>}
 {(!room.start||done)&&(host?<button className="primary" disabled={busy} onClick={()=>act("start")}>{done?"Yana poyga qilish":"Poygani boshlash"}</button>:<p>Xona egasi poygani boshlashini kuting.</p>)}{err&&<p role="alert">{err}</p>}</section>}</main>
 {modal&&<div className="overlay"><form role="dialog" aria-modal="true" aria-labelledby="dialog-title" onSubmit={enter}><button className="close" type="button" aria-label="Yopish" onClick={()=>M("")}>×</button><div className="cardicon"><Icon kind={modal==="create"?"flag":"join"}/></div><h2 id="dialog-title">{modal==="create"?"Xona yaratish":"Xonaga qo‘shilish"}</h2><label>Ismingiz<input autoFocus required maxLength={20} value={name} onChange={e=>N(e.target.value)} placeholder="Haydovchi ismi"/></label>{modal==="join"&&<label>Xona kodi<input required minLength={6} maxLength={6} value={code} onChange={e=>C(e.target.value.toUpperCase().trim())} placeholder="6 belgili kod"/></label>}{err&&<p role="alert">{err}</p>}<button className="primary" disabled={busy}>{busy?"Kuting…":modal==="create"?"Xona ochish":"Poygaga kirish"}</button></form></div>}</>
}
