import type {CSSProperties} from "react";

// A stable, staggered field, rendered on the server with no listeners or animation loop.
const particles=Array.from({length:42},(_,i)=>{
 const sample=(n:number)=>{const x=Math.sin((i+1)*78.233+n*36.641)*43758.5453;return x-Math.floor(x)};
 const layer=i%7===0?"near":i%3===0?"mid":"far";
 const duration=layer==="near"?15+sample(3)*7:layer==="mid"?20+sample(3)*9:27+sample(3)*13;
 const drift=(10+sample(4)*39)*(sample(5)>.55?-1:1);
 return {
  layer,
  style:{
   "--flake-x":`${((i+.15+sample(0)*.7)*100/42).toFixed(2)}%`,
   "--flake-duration":`${duration.toFixed(2)}s`,
   "--flake-delay":`-${(duration*sample(1)).toFixed(2)}s`,
   "--flake-size":`${(layer==="near"?3.3+sample(2)*1.8:layer==="mid"?2+sample(2)*1.6:1.25+sample(2)*1.15).toFixed(2)}px`,
   "--flake-drift":`${drift.toFixed(1)}px`,
  } as CSSProperties,
 };
});

export function WinterAtmosphere(){
 return <div className="site-snowfall" aria-hidden="true">
  {particles.map(({layer,style},i)=><i key={i} className="site-snowflake" data-depth={layer} style={style}/>)}
 </div>;
}
