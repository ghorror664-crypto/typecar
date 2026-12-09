import {boundedJson} from '../../../lib/request-json';
import {env} from 'cloudflare:workers';
import {hashPilotKey, lookupPilot, randomPilotKey, readPublicPilot} from '../../../lib/pilot-server';

type Config = {DB:D1Database; SUPABASE_URL?:string; SUPABASE_PUBLISHABLE_KEY?:string};
const config = () => env as unknown as Config;
const reply = (data:unknown,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message:string,status:number) => reply({error:message},status);

export async function GET(){
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key}=config();
 if(!url || !key || !url.startsWith('https://') || !key.startsWith('sb_publishable_'))
   return error('Email xizmati hali ulanmagan. Mehmon sifatida o‘ynashingiz mumkin.',503);
 return reply({url:new URL(url).origin,key});
}

export async function POST(request:Request){
 const {DB:db,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key}=config();
 const body=await boundedJson(request,2048) as Record<string,unknown>|null;
 if(!body || typeof body.action!=='string' || !['status','link','login'].includes(body.action)) return error('So‘rov noto‘g‘ri.',400);
 if(body.action==='status'){
   const pilot=await lookupPilot(db,body.pilotId,body.pilotKey);
   if(!pilot) return error('Profilga qayta kiring.',401);
   const account=await db.prepare('SELECT 1 FROM typecar_accounts WHERE pilot_id=?').bind(pilot.id).first();
   return reply({linked:!!account});
 }
 if(!url || !key) return error('Email xizmati hali ulanmagan.',503);
 if(typeof body.email!=='string' || body.email.length>254 || typeof body.code!=='string' || !/^\d{6,10}$/.test(body.code)) return error('Email va kodni tekshiring.',400);
 const pilot=body.action==='link'?await lookupPilot(db,body.pilotId,body.pilotKey):null;
 if(body.action==='link'&&!pilot) return error('Profilni qayta oching.',401);
 const verified=await fetch(new URL('/auth/v1/verify',url),{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
   body:JSON.stringify({type:'email',email:body.email,token:body.code}),signal:AbortSignal.timeout(10000)
 }).catch(()=>null);
 if(!verified || verified.status>=500) return error('Email xizmati vaqtincha javob bermayapti. Qayta urinib ko‘ring.',503);
 if(!verified.ok) return error(verified.status===429?'Biroz kutib qayta urining.':'Kod xato yoki muddati tugagan.',verified.status===429?429:400);
 const {user}=await verified.json() as {user?:{id:string;email?:string;email_confirmed_at?:string}};
 if(!user?.id || !user.email_confirmed_at || user.email?.toLowerCase()!==body.email.toLowerCase()) return error('Email tasdiqlanmadi.',401);
 if(pilot){
   await db.prepare('INSERT OR IGNORE INTO typecar_accounts(subject,pilot_id) VALUES(?,?)').bind(user.id,pilot.id).run();
 }
 const account=await db.prepare('SELECT pilot_id FROM typecar_accounts WHERE subject=?').bind(user.id).first<{pilot_id:string}>();
 if(pilot && account?.pilot_id!==pilot.id) return error('Email yoki profil allaqachon bog‘langan. Mavjud akkaunt uchun Kirishni tanlang.',409);
 if(!account) return error('Bu emailga saqlangan profil topilmadi.',404);
 if(pilot) return reply({linked:true});
 const restored=await readPublicPilot(db,account.pilot_id);
 if(!restored) return error('Profil topilmadi.',404);
 const pilotKey='s_'+randomPilotKey(), now=Date.now();
 await db.batch([
   db.prepare('DELETE FROM typecar_pilot_sessions WHERE expires_at<=?').bind(now),
   db.prepare('INSERT INTO typecar_pilot_sessions(key_hash,pilot_id,expires_at) VALUES(?,?,?)')
     .bind(await hashPilotKey(pilotKey),restored.id,now+90*86400000)
 ]);
 return reply({pilot:{...restored,pilotKey}});
}

