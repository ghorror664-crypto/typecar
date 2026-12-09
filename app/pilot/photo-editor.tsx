'use client';
import {useEffect,useRef,useState} from 'react';
import {avatarPixels,maxPhotoBase64} from '../../lib/pilot-photo';

type Selection={url:string;image:HTMLImageElement};
export default function PhotoEditor({initial,onApply,onCancel}:{initial:string|null;onApply:(photo:string|null)=>void;onCancel:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null), file=useRef<HTMLInputElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const [selection,setSelection]=useState<Selection|null>(null);
 const [zoom,setZoom]=useState(1),[x,setX]=useState(50),[y,setY]=useState(50);
 const [loading,setLoading]=useState(false),[error,setError]=useState('');
 const epoch=useRef(0), drag=useRef<{clientX:number;clientY:number;x:number;y:number}|null>(null);
 useEffect(()=>{dialog.current?.showModal();return()=>{epoch.current++;};},[]);
 useEffect(()=>()=>{if(selection)URL.revokeObjectURL(selection.url);},[selection]);
 useEffect(()=>{
   const ctx=canvas.current?.getContext('2d');if(!ctx||!selection)return;
   const img=selection.image,d=avatarPixels, scale=Math.max(d/img.naturalWidth,d/img.naturalHeight)*zoom;
   const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
   ctx.fillStyle='#17263a';ctx.fillRect(0,0,d,d);ctx.drawImage(img,(d-w)*x/100,(d-h)*y/100,w,h);
 },[selection,zoom,x,y]);
 async function load(f:File|undefined){
   if(!f)return;const step=++epoch.current;setError('');
   if(!/^image\/(jpeg|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.type)||f.size>16*1024*1024){
      setLoading(false);setError('JPEG, PNG, WebP yoki GIF rasm tanlang (16 MB gacha).');return;
   }
   const url=URL.createObjectURL(f),image=new Image();
   setLoading(true);
   try{
     image.src=url;await image.decode();
     if(step!==epoch.current){URL.revokeObjectURL(url);return;}
     if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>64_000_000)throw new Error();
     setZoom(1);setX(50);setY(50);setSelection({url,image});
   }catch{URL.revokeObjectURL(url);if(step===epoch.current)setError('Bu rasm ochilmadi. JPEG, PNG yoki WebP formatini sinang.');}
   finally{if(step===epoch.current)setLoading(false);}
 }
 function apply(){
   if(!canvas.current||!selection)return;
   try{
     for(const q of [.88,.76,.64,.48,.30]){
       const data=canvas.current.toDataURL('image/jpeg',q);
       if(!data.startsWith('data:image/jpeg;base64,'))break;
       const photo=data.split(',')[1];if(photo.length<=maxPhotoBase64){onApply(photo);return;}
     }
   }catch{}
   setError('Rasm tayyorlanmadi. Boshqa rasm tanlang.');
 }
 const clamp=(v:number)=>Math.max(0,Math.min(100,v));
 return <dialog ref={dialog} className="profile-dialog" onCancel={e=>{e.preventDefault();onCancel();}}>
   <div className="profile-dialog-head"><h2>Profil rasmi</h2><button type="button" className="profile-icon-button" aria-label="Yopish" onClick={onCancel}>×</button></div>
   <p>Qurilmangizdan rasm tanlang. Saqlaganingizdan keyin uni boshqa pilotlar ham ko‘radi.</p>
   <div className="profile-crop-area">
    {selection?<canvas ref={canvas} width={avatarPixels} height={avatarPixels} aria-label="Qirqilgan rasm"
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={clientX:e.clientX,clientY:e.clientY,x,y};}}
      onPointerMove={e=>{const d=drag.current;if(!d)return;setX(clamp(d.x-(e.clientX-d.clientX)*.75));setY(clamp(d.y-(e.clientY-d.clientY)*.75));}}
      onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/>:
      initial?<img width="192" height="192" alt="Joriy profil rasmi" src={initial}/>:<div className="profile-crop-empty" aria-hidden="true">◎</div>}
   </div>
   <input ref={file} type="file" className="profile-file" aria-label="Rasm faylini tanlash" accept="image/*" onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/>
   <button type="button" className="profile-secondary profile-pick" onClick={()=>file.current?.click()} disabled={loading}>{loading?'Rasm ochilmoqda…':'Qurilmadan rasm tanlash'}</button>
   {selection&&<div className="profile-crop-controls">
    <label>Kattalashtirish <input type="range" min="1" max="3" step=".01" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label>
    <label>Chap / o‘ng <input type="range" min="0" max="100" value={x} onChange={e=>setX(Number(e.target.value))}/></label>
    <label>Yuqori / past <input type="range" min="0" max="100" value={y} onChange={e=>setY(Number(e.target.value))}/></label>
   </div>}
   {error&&<p className="profile-error" role="alert">{error}</p>}
   <div className="profile-dialog-actions">
    {initial&&<button type="button" className="profile-text-button" onClick={()=>onApply(null)}>Rasmni olib tashlash</button>}
    <button type="button" className="profile-done" onClick={apply} disabled={!selection||loading}>Qo‘llash</button>
   </div>
  </dialog>;
}
