'use client';
import {useEffect,useSyncExternalStore} from 'react';
import type {FrameAward, Pilot, PilotAvatar, PilotFrame, PublicPilot, RankedTicket} from './pilot-rules';
export type {Pilot, PublicPilot, RankedTicket} from './pilot-rules';
const key='typecar.pilot.v1';
type State={pilot:Pilot|null;status:'loading'|'ready'|'offline';pendingAward:FrameAward|null};
let current:State={pilot:null,status:'loading',pendingAward:null};
const serverInitial=current;
const listeners=new Set<()=>void>();
let init=false;
let creation:Promise<Pilot|null>|null=null;
let started=false;
let seenThreshold=0;
const set=(n:State)=>{current=n;for(const l of listeners)l();};
const subscribe=(l:()=>void)=>{listeners.add(l);return()=>{listeners.delete(l);}};
const snapshot=()=>current;
const serverSnapshot=()=>serverInitial;
async function call<T>(data:Record<string,unknown>):Promise<T>{
 const res=await fetch('/api/pilot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await res.json() as T & {error?:string};
 if(!res.ok)throw new Error(body.error||'Aloqani tekshirib, qayta urinib ko‘ring.');
 return body;
}
const proof=(p:Pilot)=>({pilotId:p.id,pilotKey:p.pilotKey});
function adopt(p:Pilot){
 set({...current,pilot:p,status:'ready'});
 try{localStorage.setItem(key,JSON.stringify(p));}catch{}
 return p;
}
export function adoptAccountPilot(p:Pilot){
 seenThreshold=0;
 set({...current,pendingAward:null});
 adopt(p);
}
function initPilot(){
 if(init||typeof window==='undefined')return;
 init=true;
 try{
   const raw=localStorage.getItem(key);
   const p=raw?JSON.parse(raw) as Pilot:null;
   if(p&&typeof p.id==='string'&&typeof p.pilotKey==='string'){
     set({...current,pilot:p,status:'ready'});return;
   }
 }catch{}
 set({pilot:null,status:'ready',pendingAward:null});
}
export async function ensurePilot(name?:string){
 initPilot();
 if(current.pilot)return current.pilot;
 if(creation)return creation;
 creation=call<{pilot:Pilot}>({action:'create',name})
   .then(({pilot})=>adopt(pilot))
   .catch(()=>{set({...current,status:'offline'});return null;})
   .finally(()=>{creation=null;});
 return creation;
}
function merge(pilot:PublicPilot,auth:Pilot) {
 return current.pilot?.id===auth.id?adopt({...pilot,pilotKey:auth.pilotKey}):{...pilot,pilotKey:auth.pilotKey};
}
function queueFrameAward(award:FrameAward|null|undefined){
 if(award&&award.threshold>seenThreshold&&(!current.pendingAward||current.pendingAward.threshold<award.threshold))
  set({...current,pendingAward:award});
}
export async function acknowledgeFrame(award:FrameAward){
 const p=current.pilot;
 if(!p)return;
 seenThreshold=Math.max(seenThreshold,award.threshold);
 if(current.pendingAward?.threshold===award.threshold)set({...current,pendingAward:null});
 try{await call({action:'frame-seen',...proof(p),wpm:award.threshold});}catch{}
}
export async function refreshPilot(){
 initPilot();const p=current.pilot;
 if(!p)return null;
 try{const result=await call<{pilot:PublicPilot;pendingAward?:FrameAward|null}>({action:'get',...proof(p)});const value=merge(result.pilot,p);queueFrameAward(result.pendingAward);return value;}
 catch{set({...current,status:'offline'});return current.pilot;}
}
export async function savePilot(input:{name:string;avatar:PilotAvatar;photo?:string|null}){
 const p=await ensurePilot(input.name);if(!p)throw new Error('Pilot profiliga ulanib bo‘lmadi.');
 const result=await call<{pilot:PublicPilot}>({action:'save',...proof(p),...input});
 return merge(result.pilot,p);
}
export async function equipPilotFrame(frame:PilotFrame){
 const pilot=await ensurePilot();
 if(!pilot)throw new Error('Profilga ulanib bo‘lmadi.');
 const result=await call<{pilot:PublicPilot}>({action:'equip-frame',...proof(pilot),frame});
 return merge(result.pilot,pilot);
}
export async function beginTest(length:number,seed:number,seconds:number|null=null) {
 const pilot=await ensurePilot();
 if(!pilot)return null;
 const ticket=await call<RankedTicket>({action:'test-enter',...proof(pilot),seed,...(seconds===null?{length}:{mode:'time',seconds})});
 return {pilot,ticket,receivedAt:performance.now()};
}
export async function finishTest(pilot:Pilot,data:{id:string;value:string;elapsedMs:number;hits:number;misses:number}){
 const result=await call<{wpm:number;verified?:boolean;ranked:boolean;reason?:string;award?:FrameAward;pendingAward?:FrameAward|null;pilot:PublicPilot}>({action:'test-finish',...proof(pilot),...data});
 merge(result.pilot,pilot);
 queueFrameAward(result.pendingAward??result.award);
 return result;
}
export function usePilot(){
 const state=useSyncExternalStore(subscribe,snapshot,serverSnapshot);
 useEffect(()=>{initPilot();if(!started){started=true;void refreshPilot();}},[]);
 return {...state,ensurePilot,savePilot,refreshPilot};
}
