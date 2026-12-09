"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {flushSync} from "react-dom";
import {Track,Typist} from "../cockpit";
import {correctPrefix,readReplay,replayKey,replayPosition,type Replay} from "../replay.mjs";
import {usePilot,beginTest,finishTest} from "../../lib/pilot-client";
import {freshTestSeedMin,testCourse as course,testLengths,testSeconds,timedTestCourse} from "../../lib/test-course";
import {SectorMeter} from '../sector-meter';
import {RaceFormatOptions} from '../race-format-options';

const storeKey="tc.test.history.v1";
const timedStoreKey="tc.test.time-history.v1";
type Run=Replay & {wpm:number;seconds?:number;chars?:number};
type TimedHistory=Partial<Record<number,{last:Run;best:number}>>;
const newSeed=(previous=0)=>{
 const seed=freshTestSeedMin+crypto.getRandomValues(new Uint32Array(1))[0];
 return seed===previous?seed+1:seed;
};
type StartedTest=Awaited<ReturnType<typeof beginTest>>;
type History={last:Run|null;best:Partial<Record<string,Run>>};
type Entry={value:string;start:number|null;hits:number;misses:number;samples:Replay["samples"];stopped:boolean};
const blank=():Entry=>({value:"",start:null,hits:0,misses:0,samples:[],stopped:false});
const speed=(n:number,ms:number)=>ms>=1000?Math.round(n*12000/ms):0;
const complete=(r:Replay):Run=>({...r,wpm:speed(course(r.length,r.seed).length,r.duration)});
const noHistory:History={last:null,best:{}};
const paint:Record<string,string>={bolt:"gold",flame:"red",moon:"blue",star:"violet",wing:"lime"};

function fromHash(){
 const value=location.hash.slice(1);
 if(!value.startsWith("p=")||value.length>8000)return null;
 try {
  const [l,s,a,...ps]=value.slice(2).split(".");
  const samples:Replay["samples"]=[];
  let time=0,pos=0;
  for(const p of ps){
   const [dt,dp]=p.split("_");time+=parseInt(dt,36);pos+=parseInt(dp,36);samples.push([time,pos]);
  }
  return readReplay(JSON.stringify({length:parseInt(l,36),seed:parseInt(s,36),accuracy:parseInt(a,36),duration:time,samples}),course);
 }catch{return null}
}

function shareHash(run:Run){
 let t=0,p=0;
 const points=run.samples.map(([at,pos])=>{const ts=Math.round(at);const str=(ts-t).toString(36)+"_"+(pos-p).toString(36);t=ts;p=pos;return str});
 return "#p="+[run.length.toString(36),run.seed.toString(36),run.accuracy.toString(36),...points].join(".");
}

export default function TestClient(){
 const {pilot}=usePilot();
 const [ready,Ready]=useState(false);
 const [history,setHistory]=useState<History>(noHistory),[length,L]=useState(15),[seed,S]=useState(0);
 const [seconds,Time]=useState<number|null>(null);
 const [timedHistory,setTimedHistory]=useState<TimedHistory>({}),[windowStart,WindowStart]=useState(0);
 const [value,V]=useState(""),[elapsed,E]=useState(0),[ghost,G]=useState<Replay|null>(null);
 const [finish,F]=useState<Run|null>(null),[prev,P]=useState<Run|null>(null),[pb,PB]=useState<number|null>(null),[challenge,C]=useState(false);
 const [status,Status]=useState(""),[verification,Verify]=useState(""),[verifiedWpm,VerifiedWpm]=useState<number|null>(null),[typing,Typing]=useState(false);
 const [focus,Focus]=useState(false),[short,Short]=useState(false);
 const [newBest,setNewBest]=useState(false),[sound,setSound]=useState(false);
 const audio=useRef<AudioContext|null>(null);
 function chime(kind:"start"|"finish"|"record"){
  try{
   const a=audio.current;if(!a||a.state!=="running")return;
   const notes=kind==="record"?[392,523,659,784]:kind==="finish"?[392,587]:[220,332];
   notes.forEach((f,i)=>{
    const at=a.currentTime+i*.095,osc=a.createOscillator(),gain=a.createGain();
    osc.type="sine";osc.frequency.setValueAtTime(f,at);gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(.047,at+.014);gain.gain.exponentialRampToValueAtTime(.0001,at+.22);
    osc.connect(gain).connect(a.destination);osc.start(at);osc.stop(at+.23);
   });
  }catch{}
 }
 function toggleSound(){
  const on=!sound;setSound(on);
  if(!on)return;
  try{const a=audio.current??(audio.current=new AudioContext());void a.resume().then(()=>chime("start")).catch(()=>{});}catch{}
 }
 useEffect(()=>{
   const view=window.visualViewport;
   const size=()=>{
     const h=view?.height??window.innerHeight;
     Short(h<445||h+120<window.innerHeight);
   };
   size();view?.addEventListener("resize",size);window.addEventListener("resize",size);
   return()=>{view?.removeEventListener("resize",size);window.removeEventListener("resize",size);};
 },[]);
 useEffect(()=>{
   if(!focus||!short)return;
   const id=requestAnimationFrame(()=>{
     const box=input.current?.getBoundingClientRect();
     const track=document.querySelector(".test-track")?.getBoundingClientRect();
     if(box&&track&&box.bottom>(window.visualViewport?.height??window.innerHeight)-6)window.scrollBy(0,track.top-8);
   });
   return()=>cancelAnimationFrame(id);
 },[focus,short]);
 const input=useRef<HTMLTextAreaElement>(null),run=useRef<Entry>(blank());
 const resultHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
   if(!finish)return;
   const heading=resultHeading.current;
   if(!heading)return;
   heading.focus({preventScroll:true});
   const before=heading.getBoundingClientRect();
   if(before.bottom>(window.visualViewport?.height??window.innerHeight)-12||before.top<0){
     heading.scrollIntoView({block:"center",behavior:"instant"});
   }
 },[finish]);
 const startTicket=useRef<Promise<StartedTest|null>|null>(null),generation=useRef(0);
 const passage=useMemo(()=>seconds===null?course(length,seed):timedTestCourse(seconds,seed),[length,seed,seconds]);
 const visiblePassage=useMemo(()=>{
  if(seconds===null)return passage;
  const edge=windowStart+260;
  const end=edge<passage.length?passage.indexOf(" ",edge):-1;
  return passage.slice(windowStart,end<0?passage.length:end);
 },[passage,seconds,windowStart]);
 const duration=seconds===null?null:seconds*1000;
 const courseKey=`${length}/${seed}`;

 useEffect(()=>{
  try{
   const data=JSON.parse(localStorage.getItem(storeKey)||"null");
   const legacy=readReplay(localStorage.getItem(replayKey),course);
   const last=readReplay(JSON.stringify(data?.last??null),course)??legacy;
   const best:History["best"]={};
   if(data&&typeof data.best==="object"&&data.best)for(const [key,item] of Object.entries(data.best).slice(-60)){
    const r=readReplay(JSON.stringify(item),course);if(r&&key===`${r.length}/${r.seed}`)best[key]=complete(r);
   }
   if(last&&!best[`${last.length}/${last.seed}`])best[`${last.length}/${last.seed}`]=complete(last);
   if(last){setHistory({last:complete(last),best});L(last.length);}
  }catch{}
  try{
   const saved=JSON.parse(localStorage.getItem(timedStoreKey)||"null");
   const timings:TimedHistory={};
   for(const n of testSeconds){
    const t=saved?.[n];
    if(t&&Number.isFinite(t.best)&&t.last?.duration===n*1000&&Number.isFinite(t.last.wpm))
     timings[n]=t;
   }
   setTimedHistory(timings);
  }catch{}
  const invited=fromHash();
  if(invited){L(invited.length);S(invited.seed);G(invited);C(true);}
  else{
   const invitedTime=Number(new URLSearchParams(location.search).get("time"));
   if(testSeconds.some(n=>n===invitedTime)){Time(invitedTime);}
   S(newSeed());
  }
  Ready(true);
 },[]);

 useEffect(()=>{
  if(!typing||finish||run.current.start===null)return;
  let raf:number,last=-100;
  const tick=(now:number)=>{
   if(run.current.start===null||run.current.stopped)return;
   const ms=Math.max(0,now-run.current.start);
   if(duration!==null&&ms>=duration){endRun(duration);return;}
   if(ms-last>=50){E(ms);last=ms;}
   raf=requestAnimationFrame(tick);
  };
  const timeout=duration===null?undefined:window.setTimeout(()=>{
   if(run.current.start!==null&&!run.current.stopped)endRun(duration);
  },Math.max(0,duration-(performance.now()-run.current.start)));
  raf=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(raf);window.clearTimeout(timeout);};
 // These state changes identify a new run; mutable keystrokes are intentionally read from run.current.
 },[typing,finish,duration,passage]);

 function initialize(n:number,s:number,g:Replay|null,t:number|null=seconds){
  generation.current++;
  run.current=blank();startTicket.current=null;L(n);S(s);G(g);Time(t);WindowStart(0);Verify("");VerifiedWpm(null);setShareLink("");V("");E(0);F(null);P(null);PB(null);setNewBest(false);Status("");Typing(false);C(false);
 }
 function nextText(){
  flushSync(()=>initialize(length,newSeed(seed),null));
  input.current?.focus({preventScroll:true});
 }
 async function submit(result:Run,runValue:string,started:Promise<StartedTest|null>|null,hits:number,misses:number){
  const mark=generation.current;
  Verify("Natija tekshirilmoqda…");
  try{
   const session=await started;
   if(!session)throw Error();
   if(result.seconds!==undefined){
    // Local gameplay never waits for a ticket. If first contact was slow (e.g. a new
    // profile on mobile data), wait only to upload so the ticket cannot be too young.
    const wait=result.duration+30-(performance.now()-session.receivedAt);
    if(wait>0)await new Promise(resolve=>window.setTimeout(resolve,wait));
   }
   const r=await finishTest(session.pilot,{id:session.ticket.id,value:runValue,elapsedMs:Math.round(result.duration),hits,misses});
   if(mark!==generation.current)return;
   if(r.verified??r.ranked)VerifiedWpm(r.wpm);
   Verify(r.ranked?"Natija tasdiqlandi. Eng yuqori WPM’ingiz Top 10 uchun hisoblanadi.":(r.reason||"Bu natija reytingga yozilmadi."));
  }catch{if(mark===generation.current)Verify("Natija qurilmada saqlandi, lekin server tasdiqlamadi.");}
 }
 function type(windowValue:string){
  const o=run.current;
  const next=windowStart?o.value.slice(0,windowStart)+windowValue:windowValue;
  if(o.stopped||next===o.value)return;
  if(o.start===null){
   if(!next)return;
   o.start=performance.now();Typing(true);if(sound)chime("start");
   startTicket.current=beginTest(length,seed,seconds).catch(()=>null);
  }
  const ms=Math.max(0,performance.now()-o.start);
  if(duration!==null&&ms>=duration){endRun(duration);return;}
  const p=correctPrefix(next,passage),last=correctPrefix(o.value,passage);
  const i=correctPrefix(next,o.value),added=next.slice(i);
  o.hits+=added.length;
  o.misses+=added.split("").filter((ch,k)=>ch!==passage[i+k]).length;
  if(p!==last&&seconds===null)o.samples.push([ms,p]);
  o.value=next;V(next);E(ms);
  if(seconds!==null&&p-windowStart>=180){
   const cut=passage.lastIndexOf(" ",p-50)+1;
   if(cut>windowStart)WindowStart(cut);
  }
  if(seconds===null&&next===passage)endRun(ms);
 }
 function endRun(ms:number){
  const o=run.current;
  if(o.stopped)return;
  o.stopped=true;
  const p=correctPrefix(o.value,passage);
  const r:Run={length,seed,duration:ms,accuracy:o.hits?Math.round((o.hits-o.misses)/o.hits*100):0,samples:o.samples,wpm:speed(p,ms),...(seconds===null?{}:{seconds,chars:p})};
  E(ms);F(r);input.current?.blur();
  void submit(r,o.value,startTicket.current,o.hits,o.misses);
  if(seconds!==null){
   const former=timedHistory[seconds];
   const best=Math.max(former?.best??0,r.wpm);
   const saved={...timedHistory,[seconds]:{last:r,best}};
   P(former?.last??null);PB(best||null);setNewBest(!!former&&r.wpm>former.best);
   if(sound)chime(former&&r.wpm>former.best?"record":"finish");
   setTimedHistory(saved);
   try{localStorage.setItem(timedStoreKey,JSON.stringify(saved));}catch{}
   return;
  }
  P(ghost?complete(ghost):history.last?.length===length?history.last:null);
  const best={...history.best}, qualifies=r.wpm>0;
  const former=Math.max(0,...Object.values(best).filter(b=>b?.length===length).map(b=>b!.wpm));
  if(qualifies&&(!best[courseKey]||r.wpm>best[courseKey]!.wpm)){delete best[courseKey];best[courseKey]=r;}
  const improved=former>0&&r.wpm>former;
  setNewBest(improved);if(sound)chime(improved?"record":"finish");
  PB(Math.max(former,r.wpm)||null);
  const trimmed=Object.fromEntries(Object.entries(best).slice(-48));
  setHistory({last:r,best:trimmed});
  try{localStorage.setItem(storeKey,JSON.stringify({last:r,best:trimmed}));}catch{}
 }
 async function invite(r:Run){
  const candidate=r.seconds===undefined?shareHash(r):"";
  const hash=candidate.length<7500?candidate:"";
  const url=location.origin+"/test"+(r.seconds===undefined?hash:`?time=${r.seconds}`);
  const share={title:"TypeCar",text:`TypeCar’da ${r.wpm} WPM · ${r.accuracy}% aniqlik. ${hash?"Menga qarshi poyga qil!":"Tezligingni sinab ko‘r!"}`,url};
  if(navigator.share){
   try{await navigator.share(share);return;}catch(e){if(e instanceof Error&&e.name==="AbortError")return;}
  }
  try{await navigator.clipboard.writeText(url);Status("Taklif havolasi nusxalandi.");}
  catch{Status("Taklif havolasini belgilang va nusxalang.");setShareLink(url);}
 }
 const [shareLink,setShareLink]=useState("");
 const p=correctPrefix(value,passage);
 const ghostP=ghost?replayPosition(ghost.samples,run.current.start===null?-1:elapsed):0;
 const liveAccuracy=run.current.hits?Math.round((run.current.hits-run.current.misses)/run.current.hits*100):100;
 const delta=finish&&prev?finish.wpm-prev.wpm:null;
 const replayReady=seconds===null&&history.last?.length===length?history.last:null;
 const target=duration===null?passage.length:Math.round(duration*Math.max(60,timedHistory[seconds!]?.best??0)/12000);
 const trackProgress=finish?1:Math.min(duration===null?1:.98,p/target);
 const clock=duration===null?elapsed:Math.max(0,duration-elapsed);
 return <main id="typecar-main" className={`test-shell grand-test pit-interface${focus?" keyboard-open":""}${short?" test-short":""}`}>
  <div className="pit-settings"><div className="test-intro"><div><h1>Yakka test</h1></div><div className="test-tools">
  <button type="button" className="outline-button audio-toggle" aria-pressed={sound} aria-label={sound?"Ovozni o‘chirish":"Ovozni yoqish"} onClick={toggleSound}>
   <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 9h4l5-4v14l-5-4H3z"/>{sound?<path d="M15 8a6 6 0 0 1 0 8m2-10a9 9 0 0 1 0 12"/>:<path d="m16 9 5 6m0-6-5 6"/>}</svg>
  </button></div></div>
  <RaceFormatOptions label="Test formati" mode={seconds===null?"words":"time"} amount={seconds??length}
   words={testLengths} seconds={testSeconds} disabled={typing&&!finish} onSelect={(mode,n)=>{
    if(mode==="words"){if(seconds!==null||length!==n)initialize(n,newSeed(seed),null,null);}
    else if(seconds!==n){initialize(length,newSeed(seed),null,n);}
   }}/>
  </div><div className="pit-drive">
  {challenge&&<p className="info-strip">Taklif poygasi tayyor. Do‘stingizning shaffof mashinasi yozishni boshlashingiz bilan yuradi.</p>}
  <section className={`test-track circuit${ghost?" has-ghost":""}`} aria-label="Poyga trassasi">
   <div className="sectionhead"><span className="test-pilot-label">{pilot?.name||"Siz"}</span><span className="distance">{duration===null?`${Math.round(p/passage.length*100)}%`:`${(clock/1000).toFixed(1)} s`}</span></div>
   <Track driver={pilot??{name:"Siz"}} color={pilot?paint[pilot.avatar]:"gold"} wph={speed(p,elapsed)*60} compact={!!ghost} progress={trackProgress}/>
   {ghost&&<><div className="lane-name ghost-name">{challenge?"Taklifdagi poyga":"Oldingi poyga"}</div><Track ghost compact progress={ghostP/passage.length}/></>}
  </section>
  <dl className="test-metrics circuit-telemetry" aria-label="Poyga ko‘rsatkichlari">
    <div className="circuit-metric circuit-metric-primary"><dt>Tezlik</dt><dd><strong>{verifiedWpm??finish?.wpm??speed(p,elapsed)}</strong> <small>WPM</small></dd></div>
    <div className="circuit-metric"><dt>Aniqlik</dt><dd><strong>{liveAccuracy}</strong><small>%</small></dd></div>
    <div className="circuit-metric"><dt>{seconds===null?"Vaqt":"Qolgan vaqt"}</dt><dd><strong>{(clock/1000).toFixed(1)}</strong> <small>s</small></dd></div>
    {(seconds!==null||typing&&!finish)&&<div className="circuit-metric circuit-metric-distance"><dt>{seconds!==null?"To‘g‘ri":"Qolgan"}</dt><dd><strong>{seconds===null?Math.max(0,passage.length-p):p}</strong> <small>belgi</small></dd></div>}
  </dl>
  <SectorMeter typed={duration===null?p:Math.round(elapsed)} total={duration??passage.length}/>
  <Typist passage={visiblePassage} value={value.slice(windowStart)} change={type} disabled={!ready} readOnly={!!finish} describedBy={finish?undefined:"test-typing-help"} autoFocus={!finish} inputRef={input} preventPaste onFocusChange={Focus}/>
  {finish?<section className={`test-result${newBest?" test-new-best":""}`} aria-label="Test natijalari">
   <div className="timing-slip-head"><h2 ref={resultHeading} tabIndex={-1}>{seconds===null?"Marraga yetdingiz!":"Vaqt tugadi!"}</h2><div className="checkered-seal" aria-hidden="true"/></div>
   {newBest&&<p className="result-note record-note">Yangi shaxsiy rekord · {finish.wpm} WPM</p>}{seconds===null&&prev&&prev.seed===seed&&Math.abs(prev.duration-finish.duration)>=100&&<p className="result-note">{(Math.abs(prev.duration-finish.duration)/1000).toFixed(1).replace(".",",")} soniya {finish.duration<prev.duration?"tezroq":"sekinroq"}.</p>}
   {verification&&<p className="info-strip" role="status">{verification}</p>}
   <div className="result-grid"><div><strong>{verifiedWpm??finish.wpm}</strong><span>WPM</span></div><div><strong>{finish.accuracy}%</strong><span>Aniqlik</span></div><div><strong>{pb??"—"}</strong><span>{seconds===null?"Shu hajmdagi rekord":`${seconds} soniyalik rekord`}</span></div><div><strong>{delta===null?"—":`${delta>0?"+":""}${delta}`}</strong><span>Oldingidan WPM</span></div></div>
   <div className="test-actions"><button className="primary" onClick={nextText}>Yana test</button><button className="outline-button" onClick={()=>void invite(finish)}>Poygamga chaqir</button></div>
  </section>:<div className="test-actions">
   {!typing&&!focus&&ready&&<button className="primary" type="button" onClick={()=>input.current?.focus({preventScroll:true})}>Yozishni boshlash</button>}
   {!typing&&replayReady&&!ghost&&<button className="outline-button" onClick={()=>{flushSync(()=>initialize(length,replayReady.seed,replayReady,null));input.current?.focus({preventScroll:true});}}>Oldingi natijamga qarshi</button>}
   {typing&&<button onClick={()=>initialize(length,seed,ghost)}>Qayta boshlash</button>}
   {!typing&&!ghost&&<button onClick={nextText}>Yangi matn</button>}
   {!typing&&!ghost&&<span className="muted">{ready?(seconds===null?"Matnni bosing va yozishni boshlang.":"Vaqt birinchi belgidan boshlanadi."):"Trassa tayyorlanmoqda…"}</span>}
  </div>}
  {!finish&&<p id="test-typing-help" className="test-typing-help">Xato belgini o‘chirish tugmasi bilan tuzating.</p>}{status&&<p className="info-strip" role="status">{status}</p>}
  {shareLink&&finish&&<input className="share-fallback" aria-label="Taklif havolasi" value={shareLink} onFocus={e=>e.currentTarget.select()} readOnly/>}
 </div></main>
}
