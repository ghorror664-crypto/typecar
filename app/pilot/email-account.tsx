'use client';
import {useEffect,useState, type FormEvent} from 'react';
import {ensurePilot,adoptAccountPilot,type Pilot} from '../../lib/pilot-client';

async function account(data:Record<string,unknown>){
 const res=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const result=await res.json() as {error?:string;linked?:boolean;pilot?:Pilot};
 if(!res.ok) throw new Error(result.error||'Ulanib bo‘lmadi.');
 return result;
}
export default function EmailAccount({pilot}:{pilot:Pilot|null}){
 const [mode,setMode]=useState<'link'|'login'|null>(null),[email,setEmail]=useState(''),[code,setCode]=useState('');
 const [sent,setSent]=useState(false),[linked,setLinked]=useState(false),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const id=pilot?.id, key=pilot?.pilotKey;
 useEffect(()=>{
   let active=true;
   setLinked(false);
   if(id&&key) account({action:'status',pilotId:id,pilotKey:key}).then(r=>{if(active)setLinked(!!r.linked);}).catch(()=>{});
   return ()=>{active=false;};
 },[id,key]);
 function open(next:typeof mode){setMode(next);setSent(false);setCode('');setNote('');}
 async function submit(event:FormEvent){
   event.preventDefault();if(busy||!mode)return;setBusy(true);setNote('');
   try{
     const address=email.trim().toLowerCase();
     if(!sent){
       const res=await fetch('/api/account'), cfg=await res.json() as {url:string;key:string;error?:string};
       if(!res.ok)throw new Error(cfg.error);
       const delivery=await fetch(new URL('/auth/v1/otp',cfg.url),{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify({email:address,create_user:mode==='link'})});
       if(!delivery.ok)throw new Error(delivery.status===429?'Biroz kutib qayta urining.':'Kod yuborilmadi. Emailni tekshiring.');
       setSent(true);setNote('Emailingizdagi kodni kiriting.');
     }else{
       const guest=mode==='link'?await ensurePilot():null;
       if(mode==='link'&&!guest)throw new Error('Profilga ulanib bo‘lmadi.');
       const result=await account({action:mode,email:address,code,pilotId:guest?.id,pilotKey:guest?.pilotKey});
       if(result.pilot)adoptAccountPilot(result.pilot);
       setLinked(true);setMode(null);setCode('');setNote(result.pilot?'Profilingiz ochildi.':'Profilingiz emailga saqlandi.');
     }
   }catch(e){setNote(e instanceof Error?e.message:'Qayta urinib ko‘ring.');}
   finally{setBusy(false);}
 }
 return <section className="email-account" aria-labelledby="account-title">
   <h2 id="account-title">{linked?'Emailga saqlangan profil':'Akkaunt'}</h2>
   {!mode?<div className="email-actions">{!linked&&<button className="primary" onClick={()=>open('link')}>Akkauntni saqlash</button>}
     <button className="outline-button" onClick={()=>open('login')}>{linked?'Boshqa akkauntga kirish':'Email orqali kirish'}</button></div>:
   <form onSubmit={submit}>
     <p>{mode==='link'?'Rekord va ramkalaringizni shu emailga bog‘lang.':'Saqlangan profilingizni oching. Ushbu qurilma tanlangan akkauntga o‘tadi.'}</p>
     <label>Email<input type="email" required autoComplete="email" value={email} disabled={busy||sent} onChange={e=>setEmail(e.target.value)}/></label>
     {sent&&<label>Tasdiqlash kodi<input required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={e=>setCode(e.target.value)}/></label>}
     <div className="email-actions"><button type="submit" className="primary" disabled={busy}>{busy?'Kuting…':sent?'Tasdiqlash':'Kod yuborish'}</button>
     {sent&&<button type="button" disabled={busy} onClick={()=>open(mode)}>Yangi kod olish</button>}
     <button type="button" disabled={busy} onClick={()=>open(null)}>Yopish</button></div>
   </form>}
   <p role="status">{note}</p>
 </section>;
}

