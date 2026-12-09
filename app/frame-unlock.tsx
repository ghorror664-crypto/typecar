'use client';

import {useEffect,useState} from 'react';
import {acknowledgeFrame,usePilot} from '../lib/pilot-client';
import {Gift,X} from 'lucide-react';
import {PilotMark,frameVisuals} from '../lib/pilot-mark';
import {frames,type FrameAward} from '../lib/pilot-rules';
import type {CSSProperties} from 'react';

function FrameUnlock({award,close}:{award:FrameAward;close:()=>void}){
 const frame=frames.find(f=>f.id===award.frame);
 if(!frame)return null;
 return <section className="frame-unlock" role="status" aria-live="polite" style={{'--unlock-glow':frameVisuals[frame.id].glow} as CSSProperties}>
  <div aria-hidden="true" className="frame-unlock-emblem"><PilotMark frame={frame.id} medal size="lg"/></div>
  <div className="frame-unlock-copy">
   <span className="frame-unlock-tag"><Gift aria-hidden="true"/> YANGI SOVG‘A</span>
   <strong>{frame.name} ramkasi ochildi!</strong>
   <p>{award.wpm} WPM tasdiqlandi.{award.unlockedCount>1?` Jami ${award.unlockedCount} ta yangi ramka ochildi.`:''}</p>
  </div>
  <a className="frame-unlock-link" href="/pilot#rank-guide" onClick={close}>Ramkalarni ko‘rish</a>
  <button type="button" className="frame-unlock-close" aria-label="Sovg‘a xabarini yopish" onClick={close}><X aria-hidden="true"/></button>
 </section>;
}


export function FrameGift(){
 const {pendingAward}=usePilot();
 const [shown,show]=useState<FrameAward|null>(null);
 useEffect(()=>{if(pendingAward)show(pendingAward)},[pendingAward]);
 useEffect(()=>{
  if(!shown)return;
  const timer=window.setTimeout(()=>show(null),12_000);
  return()=>window.clearTimeout(timer);
 },[shown]);
 useEffect(()=>{
  if(!pendingAward)return;
  const timer=window.setTimeout(()=>void acknowledgeFrame(pendingAward),950);
  return()=>window.clearTimeout(timer);
 },[pendingAward]);
 if(!shown)return null;
 return <div className="frame-gift-tray"><FrameUnlock key={shown.threshold} award={shown} close={()=>{show(null);void acknowledgeFrame(shown)}}/></div>;
}
