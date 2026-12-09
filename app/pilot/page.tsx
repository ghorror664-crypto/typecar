'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {LockKeyhole,Pencil} from 'lucide-react';
import {SiteHeader} from '../shell';
import {equipPilotFrame,usePilot} from '../../lib/pilot-client';
import {frameVisuals,PilotMark} from '../../lib/pilot-mark';
import {avatars,frames,neededRankRuns,pilotNameInitial,type PilotAvatar,type PilotFrame} from '../../lib/pilot-rules';
import EmailAccount from './email-account';
import PhotoEditor from './photo-editor';
import './pilot.css';

const avatarNames={bolt:'Chaqmoq',flame:'Alanga',moon:'Oy',star:'Yulduz',wing:'Qanot',helmet:'Dubulg‘a'};
export default function PilotPage(){
 const {pilot,status,savePilot,ensurePilot}=usePilot();
 const [name,setName]=useState(''),[avatar,setAvatar]=useState<PilotAvatar>('bolt'),[busy,setBusy]=useState(false);
 const [editing,setEditing]=useState(false);
 const [equipping,setEquipping]=useState<PilotFrame|null>(null),[equipMessage,setEquipMessage]=useState(''),[equipError,setEquipError]=useState(false);
 const pencil=useRef<HTMLButtonElement>(null);
 const [note,setNote]=useState(''),[error,setError]=useState('');
 const [photo,setPhoto]=useState<string|null|undefined>(undefined),[editingPhoto,setEditingPhoto]=useState(false);
 useEffect(()=>{if(pilot){setName(pilot.name);setAvatar(pilot.avatar);}},[pilot?.id,pilot?.name,pilot?.avatar]);
 const photoPreview=typeof photo==='string'?'data:image/jpeg;base64,'+photo:photo===null?null:pilot?.photoUrl??null;
 const initial=pilotNameInitial(editing?name||pilot?.name:pilot?.name);
 const best=pilot?.frameWpm??pilot?.bestWpm??0;
 const tierIndex=frames.reduce((current,f,i)=>best>=f.min?i:current,0);
 const tier=frames[tierIndex],next=frames[tierIndex+1];
 const active=frames.find(f=>f.id===(pilot?.frame??'rookie'))??tier,visual=frameVisuals[active.id];
 const runs=pilot?.runs??0, score=pilot?.scoreWpm??0, seeded=runs>=neededRankRuns;
 const goalTitle=next?`Keyingi ramka: ${next.name}`:'Eng yuqori ramka';
 const fraction=next?Math.min(1,Math.max(0,(best-tier.min)/(next.min-tier.min))):1;
 const goalCopy=next?`Rekordingizga ${next.min-best} WPM qo‘shing.`:`${tier.min} WPM ramkasi ochilgan.`;
 const goalValue=next?`${best} / ${next.min} WPM`:`${best} WPM`;

 async function selectFrame(frame:PilotFrame){
  if(equipping||active.id===frame)return;
  setEquipping(frame);setEquipError(false);setEquipMessage('');
  try{
   await equipPilotFrame(frame);
   setEquipMessage(`${frame==='rookie'?'Boshlang‘ich':frames.find(f=>f.id===frame)?.name} ramkasi taqildi.`);
  }catch(e){
   setEquipError(true);setEquipMessage(e instanceof Error?e.message:'Ramkani taqib bo‘lmadi.');
  }finally{setEquipping(null)}
 }
 function toggleEditor(){
   if(busy)return;
   setName(pilot?.name??'');setAvatar(pilot?.avatar??'bolt');setPhoto(undefined);
   setNote('');setError('');setEditingPhoto(false);setEditing(!editing);
 }
 function closeEditor(){toggleEditor();pencil.current?.focus({preventScroll:true});}
 async function save(event:React.FormEvent){
   event.preventDefault();if(!name.trim()||busy)return;
   setBusy(true);setNote('');setError('');
   try{await savePilot({name,avatar,photo});setPhoto(undefined);setNote('Pilot profili saqlandi.');}
   catch(e){setError(e instanceof Error?e.message:'Profil saqlanmadi.');}
   finally{setBusy(false);}
 }

 return <>
  <SiteHeader active="pilot"/>
  <main id="typecar-main" className="pilot-page garage-page pit-interface">
   <section className="garage-hero" aria-labelledby="pilot-identity" style={{'--rank-glow':visual.glow} as CSSProperties}>
     <div className="garage-identity">
       <div className={`garage-crest${active.min===0?" garage-crest-plain":""}`}><PilotMark avatar={avatar} photoUrl={photoPreview} initial={initial} frame={active.id} size="hero"/></div>
       <div className="garage-title">
        <h1 id="pilot-identity">{pilot?.name??'Yangi pilot'}</h1>
        <p className="garage-rank-name"><span>{active.min?active.name+' · '+active.min+' WPM':'Boshlang‘ich ramka'}</span></p>

       </div>
       <button ref={pencil} type="button" className="profile-pencil" aria-label={editing?'Tahrirlashni yopish':'Profilni tahrirlash'} title={editing?'Tahrirlashni yopish':'Profilni tahrirlash'}
         aria-controls="profile-editor" aria-expanded={editing} disabled={status==='loading'||busy} onClick={toggleEditor}>
         <Pencil aria-hidden="true" size={18}/>
       </button>
     </div>
     <div className="garage-goal">
       <div className="garage-goal-title"><span>{goalTitle}</span><strong>{goalValue}</strong></div>
       <div className="garage-progress" role="progressbar" aria-label={goalTitle} aria-valuemin={0} aria-valuemax={100}
           aria-valuenow={Math.round(fraction*100)} aria-valuetext={goalValue}>
         <span style={{width:`${fraction*100}%`}}/>
       </div>
       <p>{goalCopy}</p>{next&&<a className="garage-goal-action" href="/test">Testni boshlash</a>}
     </div>
   </section>

   <EmailAccount pilot={pilot}/>
   <div className={`pilot-grid profile-grid${editing?" profile-grid-editing":""}`}>
     <section className="pilot-panel profile-settings" id="profile-editor" hidden={!editing} aria-labelledby="pilot-edit">
       <h2 id="pilot-edit">Profilni tahrirlash</h2>
       <form onSubmit={save} className="pilot-form">
         <button type="button" className="profile-picture-row" onClick={()=>setEditingPhoto(true)} aria-label="Profil rasmini o‘zgartirish" disabled={status==='loading'||busy}>
           <span className="profile-picture-circle">{photoPreview?<img src={photoPreview} width="76" height="76" alt=""/>:
             <span>{initial}</span>}</span>
           <span><strong>Profil rasmi</strong><small>{photoPreview?'Rasmni o‘zgartirish yoki olib tashlash':'Galereyangizdan rasm tanlang'}</small></span>
           <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M14.5 5.5 18.5 9.5M4 20l4.7-.9L20 7.8 16.2 4 4.9 15.3Z"/></svg>
         </button>
         <label>Pilot ismi <input name="pilot-name" autoComplete="nickname" required maxLength={20} placeholder="Ismingiz" value={name} onChange={e=>setName(e.target.value)}/></label>
         <details className="profile-symbols"><summary>Tayyor belgi tanlash</summary><fieldset><legend>Profil belgisi</legend><div className="pilot-options">
           {avatars.map(a=><button key={a} type="button" aria-label={avatarNames[a]} aria-pressed={!photoPreview&&avatar===a} className="pilot-option" onClick={()=>{setAvatar(a);if(photoPreview)setPhoto(null);setNote('');}}><PilotMark avatar={a} size="sm"/></button>)}
         </div></fieldset></details>
         <div className="profile-form-actions">
           <button type="submit" className="primary" disabled={busy||status==='loading'||!name.trim()}>{busy?'Saqlanmoqda…':'Profilni saqlash'}</button>
           <button type="button" className="outline-button" disabled={busy} onClick={closeEditor}>Yopish</button>
         </div>
         {photo!==undefined&&!busy&&<p className="profile-pending">O‘zgarishni tasdiqlash uchun profilni saqlang.</p>}
         {status==='offline'&&<button className="pilot-retry" type="button" onClick={()=>void ensurePilot(name)}>Aloqani qayta tekshirish</button>}
         {note&&<p role="status">{note}</p>}{error&&<p className="profile-error" role="alert">{error}</p>}
       </form>
       <p className="pilot-note">Ism va profil rasmi poyga xonasida hamda reytingda ko‘rinadi. Profilni boshqa qurilmada ochish uchun emailga bog‘lang.</p>
     </section>
     <section className="pilot-panel garage-stats" aria-labelledby="pilot-stats">
       <h2 id="pilot-stats">Poyga statistikasi</h2>
       <dl className="pilot-stats">
         <div><dt>Barqaror tezlik</dt><dd>{seeded?score:'—'} <span>WPM</span></dd></div>
         <div><dt>Reyting rekordi</dt><dd>{pilot?.bestWpm||'—'} <span>WPM</span></dd></div>
         <div><dt>Reytingdagi natijalar</dt><dd>{runs}</dd></div>
       </dl>
       <a className="pilot-link" href="/test">Test trassasiga</a>
     </section>
   </div>
   <section className="garage-trophy" aria-labelledby="rank-guide">
    <div className="garage-section-title">
      <h2 id="rank-guide">Ramkalar to‘plami</h2>
      <a className="pilot-link garage-board-link" href="/reyting">WPM reytingi</a>
    </div>
    <ol className="garage-rank-grid">
     {frames.map(f=>{
       const locked=f.min>best,selected=active.id===f.id;
       const name=f.min?f.name:'Boshlang‘ich';
       const speed=f.min?`${f.min} WPM`:'0–29 WPM';
       const tone=frameVisuals[f.id];
       return <li key={f.id} className="garage-emblem" data-frame-card={f.id} data-selected={selected} data-locked={locked}
          style={{'--emblem':tone.glow,'--emblem-shadow':tone.dark} as CSSProperties}>
         <div className="garage-emblem-top">{locked&&<span className="garage-state" role="img" title="Yopiq" aria-label="Yopiq"><LockKeyhole aria-hidden="true" strokeWidth={1.8}/></span>}</div>
         <div className="garage-emblem-art"><PilotMark frame={f.id} medal size="hero"/></div>
         <h3>{name}</h3>
         <p className="garage-emblem-wpm">{speed}</p>
         {!locked&&<button className="garage-frame-select" type="button" aria-label={`${name} ramkasini taqish`} aria-pressed={selected}
            aria-disabled={!!equipping} onClick={()=>void selectFrame(f.id)}/>}
       </li>;
     })}
    </ol>
    <p className={equipError?"garage-equip-message garage-equip-error":"garage-equip-message"} role="status">{equipMessage}</p>
    <details className="garage-legend">
      <summary>Daraja qanday ochiladi?</summary>
      <p>Testda, xona ochib yoki kod bilan kirib poygani tugating. Ramka eng yuqori tasdiqlangan WPM bo‘yicha ochiladi. 95% aniqlik talabi faqat umumiy reytingga tegishli. Keyingi natijalar pastroq bo‘lsa ham ochilgan ramkalar saqlanadi. Ochilgan ramkalardan istalganini bosib taqishingiz mumkin. Ramka tezlikka ta’sir qilmaydi.</p>
    </details>
   </section>

   {editingPhoto&&<PhotoEditor initial={photoPreview} onCancel={()=>setEditingPhoto(false)} onApply={value=>{setPhoto(value);setEditingPhoto(false);setError('');setNote('');}}/>}
  </main>
 </>;
}
