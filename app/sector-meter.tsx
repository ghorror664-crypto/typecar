const sectors=12;
export function SectorMeter({typed,total}:{typed:number;total:number}){
 const percent=total>0?Math.max(0,Math.min(100,typed/total*100)):0;
 return <div className="sector-meter" role="progressbar" aria-label="Marra sari" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
   <span className="sector-bars" aria-hidden="true">{Array.from({length:sectors},(_,i)=>{
     const n=Math.max(0,Math.min(100,percent*sectors-i*100));
     return <i key={i}><b style={{width:n+'%'}}/></i>;
   })}</span>
   <span aria-hidden="true">{Math.round(percent)}%</span>
 </div>;
}
