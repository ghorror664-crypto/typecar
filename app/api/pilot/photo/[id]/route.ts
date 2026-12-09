import {env} from 'cloudflare:workers';
import {avatarJpeg} from '../../../../../lib/pilot-photo';
import {validPilotId} from '../../../../../lib/pilot-server';

const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!validPilotId(id))return missing();
 const revision=new URL(request.url).searchParams.get('v');
 if(!validPilotId(revision))return missing();
 const db=(env as unknown as {DB:D1Database}).DB;
 const row=await db.prepare('SELECT jpeg_base64 FROM typecar_pilot_photos WHERE pilot_id=? AND revision=?')
   .bind(id,revision).first<{jpeg_base64:string}>();
 const image=avatarJpeg(row?.jpeg_base64);
 if(!image)return missing();
 return new Response(image,{headers:{'Content-Type':'image/jpeg','Content-Length':String(image.length),
   'Cache-Control':'public, max-age=120','X-Content-Type-Options':'nosniff'}});
}
