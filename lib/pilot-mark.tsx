import {useId,type CSSProperties} from 'react';
import {frames,safePilotAvatar,type PilotAvatar,type PilotFrame} from './pilot-rules';

type Metal={light:string;mid:string;dark:string;glow:string;origin:string};
export const frameVisuals={
 rookie:{light:'#c4926d',mid:'#a8724d',dark:'#5e3f2d',glow:'#af825f',origin:'Yog‘och'},
 wpm30:{light:'#e2e6eb',mid:'#969fa9',dark:'#485360',glow:'#bdc6cf',origin:'Silliqlangan po‘lat'},
 wpm50:{light:'#e8bb84',mid:'#a3714b',dark:'#4a2b20',glow:'#cf9869',origin:'To‘q bronza'},
 wpm70:{light:'#e3f0fb',mid:'#95b2ce',dark:'#2d4c69',glow:'#9bd9f1',origin:'Ko‘k titan'},
 wpm90:{light:'#f1db9a',mid:'#b48a45',dark:'#513316',glow:'#e6bc64',origin:'Naqshli oltin'},
 wpm110:{light:'#e7f8fc',mid:'#8fcbde',dark:'#254d68',glow:'#88d7eb',origin:'Muzli xrom'},
 wpm130:{light:'#fff2bf',mid:'#c69b46',dark:'#5b3a19',glow:'#eec977',origin:'Oltin chambar'},
} as const satisfies Record<PilotFrame,Metal>;
const historic:Record<string,PilotFrame>={bronze:'rookie',silver:'wpm30',gold:'wpm50',legend:'wpm70'};
type RankedFrame=Exclude<PilotFrame,'rookie'>;

function Trim({tier,metal,light,mid,dark,glow}:{tier:RankedFrame;metal:string;light:string;mid:string;dark:string;glow:string}){
 const mirror=(a:React.ReactNode)=><>{a}<g transform="translate(112 0) scale(-1 1)">{a}</g></>;
 switch(tier){
   case 'wpm30': return <>
     <path d="M20 43a39 39 0 0 1 20-20m32 0a39 39 0 0 1 20 20M22 77a39 39 0 0 0 10 11m48 0a39 39 0 0 0 10-11" fill="none" stroke={light} strokeWidth=".7" opacity=".62"/>
     <path d="m56 12 5 5-5 5-5-5Z" fill="#26303b" stroke={light} strokeWidth="1"/>
   </>;
   case 'wpm50': return <>
     {mirror(<g fill="none" strokeLinecap="round"><path d="M17 66a40 40 0 0 1 14-40m-9 52a39 39 0 0 0 17 15" stroke={metal} strokeWidth="3.2"/>
       <path d="M18 55a39 39 0 0 1 10-26m-1 54 8 6" stroke={light} strokeWidth=".73" opacity=".72"/>
       <circle cx="20" cy="74" r="1.7" fill={light} stroke={dark} strokeWidth=".6"/><circle cx="34" cy="23" r="1.7" fill={light} stroke={dark} strokeWidth=".6"/></g>)}
     <path d="m56 10 8 4-3 5h-10l-3-5Z" fill={metal} stroke={dark} strokeWidth="1"/><path d="M52 14h8" stroke={light} strokeWidth=".8"/>
   </>;
   case 'wpm70': return <>
     <circle cx="56" cy="56" r="44" fill="none" stroke={mid} strokeWidth="1.1" opacity=".76" strokeDasharray="48 20 25 15 48 20 25 15"/>
     {mirror(<g fill="none" strokeLinecap="round"><path d="M27 20a46 46 0 0 0-12 18m0 36a45 45 0 0 0 14 19" stroke={metal} strokeWidth="4.5"/>
       <path d="M27 20a46 46 0 0 0-12 18m0 36a45 45 0 0 0 14 19" stroke={light} strokeWidth=".75" opacity=".78"/></g>)}
     <path d="m46 14 10 4 10-4-10-5Z" fill={metal} stroke={dark} strokeWidth="1"/><path d="m52 14 4 2 4-2" fill="none" stroke={light} strokeWidth=".8"/>
   </>;
   case 'wpm90': return <>
     <circle cx="56" cy="56" r="43.6" fill="none" stroke={mid} strokeWidth="1.3" strokeDasharray=".8 2.7"/>
     {mirror(<path d="M28 25q-12 8-14 21l4 3 4-6-2-3 5-7 4 1 5-5Zm-11 39q2 14 12 21l6-4-6-5-3 1-4-8 2-3-4-5Z" fill={metal} stroke={dark} strokeWidth=".75"/>)}
     <path d="M46 14l10-6 10 6-10 7Z" fill={metal} stroke={dark} strokeWidth="1"/><path d="M52 14l4-3 4 3-4 3Z" fill="#342615" stroke={light} strokeWidth=".6"/>
     <circle cx="56" cy="97" r="2" fill={light} stroke={dark} strokeWidth=".6"/>
   </>;
   case 'wpm110': return <>
     <circle cx="56" cy="56" r="44" fill="none" stroke={glow} strokeWidth="3" opacity=".16"/>
     <circle cx="56" cy="56" r="43.5" fill="none" stroke={glow} strokeWidth="1.15" strokeDasharray="31 11 34 14 37 12 39 11" opacity=".85"/>
     {mirror(<g fill={metal} stroke={light} strokeWidth=".54"><path d="m21 24 6 2-8 11-6 2 2-7Z"/><path d="m11 64 5 1 3 10-4 4-4-7Z"/><path d="m25 86 5 1 8 8-4 5-7-6Z"/></g>)}
     <path d="m56 8 7 6-7 7-7-7Z" fill={metal} stroke={light} strokeWidth=".8"/><path d="m56 11 3 3-3 4-3-4Z" fill={dark}/>
   </>;
   case 'wpm130': return <>
     <circle cx="56" cy="56" r="44.8" fill="none" stroke={mid} strokeWidth="1" opacity=".83" strokeDasharray="1 2.35"/>
     {mirror(<g fill={metal} stroke={dark} strokeWidth=".75" strokeLinejoin="round">
       <path d="M52 100C27 96 12 78 12 57c1 26 23 40 41 40Z"/>
       <path d="M23 82Q10 79 9 68q9 2 14 14Zm7 8q-13 1-17-9 10 0 17 9Zm10 6q-13 3-19-5 10-2 19 5Zm9 3q-11 5-19-2 9-3 19 2ZM17 72Q8 67 9 58q7 3 8 14Zm6 10q-5-11 1-16 5 8-1 16Zm8 8q-5-11 1-15 5 7-1 15Zm9 6q-4-8 1-13 6 7-1 13Z"/>
       <path d="M23 83Q14 72 13 64m12 21 8 7m3 2 10 4" fill="none" stroke={light} strokeWidth=".53" opacity=".85"/>
     </g>)}
     <path d="M44 14l6-1 6-6 6 6 6 1-4 5H48Z" fill={metal} stroke={dark} strokeWidth=".8"/><path d="m56 10 3 4-3 4-3-4Z" fill="#302413" stroke={light} strokeWidth=".6"/>
     <path d="m52 99 4-3 4 3-4 4Z" fill={light} stroke={dark} strokeWidth=".7"/>
   </>;
 }
}

function WoodenRim({id}:{id:string}){
 const finish=id+'-wood',grain=id+'-grain';
 return <g className="pilot-wood-rim" data-material="wood">
  <defs>
   <linearGradient id={finish} x1="8%" y1="5%" x2="88%" y2="94%" gradientUnits="objectBoundingBox">
    <stop stopColor="#694027"/><stop offset=".24" stopColor="#d19d65"/><stop offset=".48" stopColor="#9a6038"/>
    <stop offset=".72" stopColor="#61391f"/><stop offset="1" stopColor="#bb8150"/>
   </linearGradient>
   <pattern id={grain} width="112" height="112" patternUnits="userSpaceOnUse">
    <g fill="none" strokeLinecap="round" transform="rotate(-18 56 56)">
     <path d="M-4 16c29 10 49-7 74-4s35 10 51 6M-5 21c34 7 43-3 70-4s34 9 51 6M-5 28c31 8 45-5 75-4s24 8 51 5M-5 38c20-4 46 5 65-1s38-10 58-4M-8 47c32 0 39 6 66-1s45-1 60-7M-9 54c24-6 41 7 69 0s31-7 57-5M-9 64c32-8 41-.5 66-4s44-3 60-2M-9 72c27-7 44-3 66-5s47-6 60-2M-9 84c30-1 44 4 64-1s46-12 63-4M-9 91c24-3 40 2 64-2s42-10 64-4M-9 100c25-7 46 5 73-6s34-3 56-3" stroke="#321a12" strokeWidth=".75" opacity=".78"/>
     <path d="M-2 24c32 7 42-7 69-3s31 8 55 4M-7 44c33 4 54 4 75-2s31-4 50-7M-9 58c30-6 44 7 67-1s43-6 59-5M-6 75c25-7 45-4 66-5s45-5 60-2M-6 96c27-4 42 3 63-4s38-7 62-7" stroke="#f9c98c" strokeWidth=".62" opacity=".43"/>
     <path d="M12 49c3-2 7-1 10 1c-4 2-8 1-10-1Zm77 30c5-4 9-4 14-1c-5 3-11 4-14 1Z" stroke="#3d2115" strokeWidth=".9" opacity=".75"/>
    </g>
   </pattern>
  </defs>
  <circle cx="56" cy="56" r="41" fill="none" stroke="#352219" strokeWidth="8.6"/>
  <circle className="pilot-default-rim" cx="56" cy="56" r="41" fill="none" stroke={`url(#${finish})`} strokeWidth="7.2"/>
  <circle cx="56" cy="56" r="41" fill="none" stroke={`url(#${grain})`} strokeWidth="7.2"/>
  <circle cx="56" cy="56" r="44.35" fill="none" stroke="#dfab76" strokeWidth=".48" opacity=".65"/>
  <circle cx="56" cy="56" r="37.65" fill="none" stroke="#362019" strokeWidth=".6" opacity=".9"/>
 </g>;
}

function AvatarEmblem({avatar}: {avatar:PilotAvatar}){
 switch(avatar){
  case 'bolt':return <path d="M13 1 4 14h6l-1 9 11-14h-7l3-8Z" fill="currentColor"/>;
  case 'flame':return <path d="M12 1c2 5 6 6 5 11 2-1 3-2 3-4 4 7 1 13-6 15C7 25 2 21 2 16c0-4 2-6 4-8 0 2 0 3 2 4C7 8 10 5 12 1Zm1 12c-1 2-4 3-3 6s5 2 5-1c0-2-1-4-2-5Z" fill="currentColor" fillRule="evenodd"/>;
  case 'moon':return <><path d="M16 2A10 10 0 1 0 22 16 8 8 0 0 1 16 2Z" fill="currentColor"/><path d="M19 4v6m-3-3h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></>;
  case 'star':return <path d="m12 1 2.9 7.8L23 9l-6.4 5.1 2.3 8-6.9-4.7-6.9 4.7 2.3-8L1 9l8.1-.2Z" fill="currentColor"/>;
  case 'wing':return <path d="m12 11 10-8-3 9-7 6-8-5L1 6l10 5Z M12 19l6-3-6 7-6-7Z" fill="currentColor"/>;
  case 'helmet':return <path d="M22 17H8l-2 3H3V9a8 8 0 0 1 8-7h2a8 8 0 0 1 8 7h-7v4l8 1Zm-1-5h-5v-1h5Z" fill="currentColor"/>;
 }
}


function usablePhoto(value?:string|null){
 if(!value)return undefined;
 if((value.length<60_026 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))||/^\/api\/pilot\/photo\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}(?:\?v=[a-z0-9_-]{1,80})?$/i.test(value)||/^blob:/i.test(value))return value;
 return undefined;
}

export function PilotMark({avatar,frame,size='md',label=false,medal=false,photoUrl,initial}:{avatar?:string|null;frame?:string|null;size?:'sm'|'md'|'lg'|'hero';label?:boolean;medal?:boolean;photoUrl?:string|null;initial?:string}){
 const which=frames.find(f=>f.id===frame)||frames.find(f=>f.id===historic[frame??''])||frames[0];
 const tier=which.id,visual=frameVisuals[tier],id=useId();
 const metal=`${id}-metal`, photoClip=`${id}-photo`;
 const px={sm:29,md:40,lg:71,hero:119}[size];
 const style={display:'inline-flex',alignItems:'center',gap:'.55em',flexShrink:0} as CSSProperties;
 const fill=`url(#${metal})`, photo=medal?undefined:usablePhoto(photoUrl);
 const plain=tier==='rookie', starter=plain&&frame==='rookie', ratio=plain?40:36.75;
 const rimRadius=40, weight=which.min===30?3.3:which.min===50||which.min===70?4.8:6.3;
 return <span style={style} title={plain?(starter?'Boshlang‘ich ramka':'Avatar'):`${which.name} · ${which.min} WPM`}>
   <svg className="pilot-medal-svg" data-frame={tier} data-shape="circle" aria-hidden="true" focusable="false"
    viewBox="0 0 112 112" width={px} height={px} style={{display:'block',flexShrink:0,color:'#e4edf8'}}>
    <defs>
     {!plain&&<linearGradient id={metal} x1="19%" y1="11%" x2="82%" y2="96%">
       <stop stopColor={visual.dark}/><stop offset=".19" stopColor={visual.light}/><stop offset=".34" stopColor={visual.mid}/>
       <stop offset=".54" stopColor={visual.dark}/><stop offset=".72" stopColor={visual.mid}/><stop offset=".91" stopColor={visual.light}/><stop offset="1" stopColor={visual.dark}/>
     </linearGradient>}
     {photo&&<clipPath id={photoClip}><circle cx="56" cy="56" r={ratio}/></clipPath>}
    </defs>
    {!medal&&<>
     <circle cx="56" cy="56" r={ratio} fill={initial&&plain?'var(--profile-avatar-bg,#294359)':plain?'#253d5a':'#152237'}/>
     {initial?<text className="pilot-mark-initial" x="56" y="57" textAnchor="middle" dominantBaseline="central" fontFamily="system-ui,sans-serif" fontWeight="850" fontSize="36" fill={plain?'var(--profile-avatar-ink,#e4f2fc)':'#e5f1ff'}>{initial}</text>:
       <g transform="translate(42 42) scale(1.1667)"><AvatarEmblem avatar={safePilotAvatar(avatar)}/></g>}
     {photo&&<image href={photo} x={56-ratio} y={56-ratio} width={ratio*2} height={ratio*2} clipPath={`url(#${photoClip})`} preserveAspectRatio="xMidYMid slice"/>}
    </>}
    {starter&&<WoodenRim id={id}/>}
    {!plain&&<>
     <circle className="pilot-round-rim" cx="56" cy="56" r={rimRadius} fill="none" stroke="#080c12" strokeWidth={weight+2.8}/>
     <circle cx="56" cy="56" r={rimRadius} fill="none" stroke={fill} strokeWidth={weight}/>
     <circle cx="56" cy="56" r={rimRadius-weight/2+.15} fill="none" stroke={visual.light} strokeWidth=".75" opacity=".72"/>
     <circle cx="56" cy="56" r={rimRadius+weight/2-.2} fill="none" stroke={visual.mid} strokeWidth=".64" opacity=".78"/>
     <Trim tier={tier} metal={fill} {...visual}/>
    </>}
   </svg>
   {label&&<span>{plain?(starter?'Boshlang‘ich':'Ramkasiz'):which.name}</span>}
 </span>;
}
