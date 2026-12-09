'use client';
import {useEffect,useState} from 'react';
import {SiteHeader,SiteFooter} from '../shell';
import {PilotMark} from '../../lib/pilot-mark';
import {usePilot} from '../../lib/pilot-client';
import {frames,leaderboardLimit,type PublicPilot} from '../../lib/pilot-rules';
import './reyting.css';

type BoardState={rows:PublicPilot[]|null;error:boolean};

function RacerName({p,own}:{p:PublicPilot;own?:boolean}){
 const frame=p.frame==='rookie'?'Boshlang‘ich':frames.find(f=>f.id===p.frame)?.name??'Ramkasiz';
 return <span className="timing-racer-name"><strong>{p.name}</strong><small>{frame}{own&&<span className="timing-you">Siz</span>}</small></span>
}

const initial:BoardState={rows:null,error:false};
export default function ReytingPage(){
 const {pilot}=usePilot();
 const [{rows,error},setBoard]=useState(initial),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
   const controller=new AbortController();
   fetch('/api/pilot',{signal:controller.signal}).then(async r=>{
     if(!r.ok)throw new Error();return r.json() as Promise<{pilots:PublicPilot[]}>;
   }).then(d=>{if(!controller.signal.aborted)setBoard({rows:d.pilots,error:false});}).catch(()=>{if(!controller.signal.aborted)setBoard({rows:null,error:true});});
   return ()=>controller.abort();
 },[attempt]);
 const ownIndex=rows?.findIndex(row=>row.id===pilot?.id)??-1;
 return <><SiteHeader active="reyting"/>
  <main id="typecar-main" className="timing-page pit-interface">
    <header className="timing-mast">
      <div className="timing-mast-copy">
        <h1>WPM reytingi</h1>
        <p>Har bir pilotdan bitta rekord — eng tez yozganlar yuqorida.</p>
      </div>
      <div className="timing-mast-number"><strong>Top <b>{leaderboardLimit}</b></strong>{ownIndex>=0&&<small>Siz: {ownIndex+1}-o‘rin · {rows?.[ownIndex]?.bestWpm} WPM</small>}</div>
    </header>

    <section className="timing-tower" aria-labelledby="tower-title">
      <div className="timing-tower-head">
        <h2 id="tower-title">Eng tez pilotlar</h2>
        {rows&&rows.length>0&&<span className="timing-count">{rows.length} pilot</span>}
      </div>
      {error?<div className="timing-state" role="alert"><h3>Reyting yuklanmadi</h3><p>Aloqani tekshirib, yana urinib ko‘ring.</p><button className="outline-button" onClick={()=>{setBoard(initial);setAttempt(x=>x+1);}}>Qayta urinish</button></div>:
       rows===null?<div className="timing-state" role="status"><p>Reyting yuklanmoqda…</p></div>:
       rows.length===0?<div className="timing-state timing-empty">
         <div className="timing-state-copy"><h3>Hali hech kim saralanmagan.</h3>
         <p>Birinchi tasdiqlangan natijangiz bilan saralanishingiz mumkin. Testni boshlang yoki xonada do‘stlaringiz bilan poyga qiling.</p>
         </div>
         <div className="timing-empty-lanes" aria-hidden="true"><span/><span/><span/></div>
       </div>:
       <table className="timing-table">
         <caption className="timing-sr">Eng yuqori tasdiqlangan WPM bo‘yicha saralangan o‘nta pilot.</caption>
         <colgroup><col className="timing-col-place"/><col/><col className="timing-col-speed"/></colgroup>
         <thead><tr><th scope="col">O‘rin</th><th scope="col">Pilot</th><th scope="col">Rekord</th></tr></thead>
         <tbody>{rows.map((p,i)=><tr key={p.id} data-front={i<3?(i+1):undefined} className={pilot?.id===p.id?'timing-row-own':undefined}>
           <td><span className="timing-place">{String(i+1).padStart(2,'0')}</span></td>
           <th scope="row"><span className="timing-row-person"><PilotMark avatar={p.avatar} photoUrl={p.photoUrl} frame={p.frame} size="sm"/><RacerName p={p} own={p.id===pilot?.id}/></span></th>
           <td><span className="timing-speed">{p.bestWpm}</span><small className="timing-unit"> WPM</small></td>
         </tr>)}</tbody>
       </table>}
      <details className="timing-rules"><summary>Natija qanday hisoblanadi?</summary><p id="tower-rule">Test va xonadagi eng yuqori tasdiqlangan natija olinadi. Reyting uchun aniqlik kamida 95% bo‘lishi kerak. WPM teng bo‘lsa, natijaga ertaroq erishgan pilot yuqorida turadi.</p></details>
      <div className="timing-actions timing-start-actions">
        <a href="/test" className="primary">Testni boshlash</a>
        <a href="/room" className="outline-button">Xonada poyga</a>
      </div>
     </section>
  </main><SiteFooter/>
 </>;
}
