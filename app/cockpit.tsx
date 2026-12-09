"use client";
import {memo,useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";

import {PilotMark} from "../lib/pilot-mark";
import {pilotNameInitial} from "../lib/pilot-rules";

type DriverPortrait={name:string;avatar?:string|null;frame?:string|null;photoUrl?:string|null};
const DriverBadge=memo(function DriverBadge({name,avatar,frame,photoUrl}:DriverPortrait){
 return <span className="vehicle-avatar" aria-hidden="true">
   <PilotMark avatar={avatar} initial={pilotNameInitial(name,'S')} frame={frame} photoUrl={photoUrl} size="sm"/>
 </span>;
});

const carLooks:Record<string,string>={
 gold:"sepia(.75) saturate(1.8) hue-rotate(350deg)",sariq:"sepia(.75) saturate(1.8) hue-rotate(350deg)",
 blue:"sepia(.8) saturate(2.2) hue-rotate(156deg)","ko‘k":"sepia(.8) saturate(2.2) hue-rotate(156deg)",
 lime:"sepia(.7) saturate(1.75) hue-rotate(44deg)",green:"sepia(.7) saturate(1.75) hue-rotate(44deg)",
 red:"sepia(.85) saturate(2.3) hue-rotate(316deg)",qizil:"sepia(.85) saturate(2.3) hue-rotate(316deg)",
 violet:"sepia(.8) saturate(2.2) hue-rotate(237deg)"
};
export function Track({progress,compact=false,wph=0,ghost=false,color,label,driver}:{progress:number,compact?:boolean,wph?:number,ghost?:boolean,color?:string,label?:string,driver?:DriverPortrait}){
 const position=Math.max(0,Math.min(1,progress));
 const paint=color&&carLooks[color];
 const showDriver=!!driver&&!ghost;
 return <div className={'track '+(compact?'compact':'')+(ghost?' ghost-track':'')+(showDriver?' track-has-driver':'')} aria-label={(label?label+" · ":"")+'Masofa '+Math.round(position*100)+'%'}>
  <div className="ticks"/><div className="finish-line"/><div className="travel">
   <div className="vehicle" style={{left:position*100+'%',transitionDuration:ghost?"65ms":Math.min(330,Math.max(45,3600000/Math.max(wph*5,1)))+'ms'}}>
    {showDriver&&<DriverBadge {...driver}/>}
    <img src="/coupe.webp" alt="" aria-hidden="true" draggable={false} style={paint?{filter:paint+" drop-shadow(0 4px 3px #050812)"}:undefined}/>
   </div>
  </div><div className="road"/>
 </div>
}

type TypistProps={passage:string;value:string;change:(v:string)=>void;disabled?:boolean;readOnly?:boolean;
 inputRef?:RefObject<HTMLTextAreaElement|null>;autoFocus?:boolean;preventPaste?:boolean;describedBy?:string;onFocusChange?:(focused:boolean)=>void};
export function Typist({passage,value,change,disabled=false,readOnly=false,inputRef,autoFocus=true,preventPaste=false,describedBy,onFocusChange}:TypistProps){
 const ownInput=useRef<HTMLTextAreaElement>(null),input=inputRef??ownInput,letters=useRef<HTMLDivElement>(null);
 const composing=useRef(false),[draft,setDraft]=useState<string|null>(null);
 const [active,Active]=useState(false);
 useEffect(()=>{if(autoFocus&&!disabled&&!readOnly&&window.matchMedia('(pointer:fine)').matches) input.current?.focus({preventScroll:true})},[autoFocus,disabled,readOnly,input,passage]);
 useLayoutEffect(()=>{
  const box=letters.current;
  if(!box)return;
  const caret=box.querySelector<HTMLElement>(".caret");
  if(!value){box.scrollTop=0;return;}
  if(!caret||box.scrollHeight<=box.clientHeight+1)return;
  const screen=box.getBoundingClientRect(),line=caret.getBoundingClientRect();
  if(line.top<screen.top+5)box.scrollTop+=line.top-screen.top-7;
  if(line.bottom>screen.bottom-8)box.scrollTop+=line.bottom-screen.bottom+10;
 },[value,passage,active]);
 const normalize=(v:string)=>v.replace(/[‘’ʻʼ]/g,"'").replace(/\s/g," ").slice(0,passage.length);
 let index=0;
 return <div className={"typing"+(active?" typing-active":"")} onClick={()=>input.current?.focus()}><div ref={letters} className="letters" aria-hidden="true">{passage.split(' ').map((word,w,arr)=><span className="word" key={w}>{[...word+(w<arr.length-1?' ':'')].map(ch=>{const i=index++;return <span key={i} className={(i<value.length?(value[i]===ch?'correct':'mistake'):'')+(i===value.length?' caret':'')}>{ch}</span>})}</span>)}</div>
 <textarea ref={input} aria-label={'Poyga matni. '+passage} aria-describedby={describedBy} disabled={disabled} readOnly={readOnly} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} inputMode="text" enterKeyHint="done" maxLength={passage.length} value={draft??value}
 onFocus={()=>{Active(true);onFocusChange?.(true)}} onBlur={()=>{Active(false);onFocusChange?.(false);if(composing.current){composing.current=false;setDraft(null);}}}
 onPaste={preventPaste?e=>e.preventDefault():undefined} onDrop={preventPaste?e=>e.preventDefault():undefined}
 onCompositionStart={()=>{composing.current=true}}
 onCompositionEnd={e=>{composing.current=false;setDraft(null);change(normalize(e.currentTarget.value))}}
 onChange={e=>{if(composing.current){setDraft(e.target.value);return}change(normalize(e.target.value))}}/></div>
}
export function Stats({speed,accuracy,seconds}:{speed:number,accuracy:number,seconds:number}){return <div className="stats">{[[speed,'WPH'],[accuracy+'%','aniqlik'],[seconds+'s','vaqt']].map(([v,k])=><div key={k}><strong>{v}</strong><span>{k}</span></div>)}</div>}
