import {Flag,Gauge,Keyboard,Shield,Snowflake,Trophy,UsersRound} from 'lucide-react';

const icons={winter:Snowflake,test:Keyboard,room:UsersRound,profile:Shield,standings:Trophy,finish:Flag,timing:Gauge};
export function CircuitLabel({kind,children,accent=false}:{kind:keyof typeof icons;children:React.ReactNode;accent?:boolean}){
 const Icon=icons[kind];
 return <span className={`circuit-label${accent?' circuit-label-amber':''}`}>
   <Icon aria-hidden="true" size={14} strokeWidth={1.75}/><span>{children}</span>
 </span>;
}
