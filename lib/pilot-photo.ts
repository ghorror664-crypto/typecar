export const maxPhotoBase64 = 60000;
export const avatarPixels = 192;

export const pilotPhotoUrl=(id:string,revision:string|null|undefined)=>
  revision?'/api/pilot/photo/'+id+'?v='+revision:undefined;

// Phone and desktop Canvas encoders may add an ICC, EXIF or XMP APP
// segment even to a fresh crop. Check the JPEG structure and dimensions,
// retaining coding markers while stripping unneeded metadata before storage.
export function avatarJpeg(value:unknown): Uint8Array<ArrayBuffer>|null {
 if(typeof value!=='string'||value.length<16||value.length>maxPhotoBase64||value.length%4||
   !/^[A-Za-z0-9+/]+={0,2}$/.test(value))return null;
 try {
  const data=Uint8Array.from(atob(value),c=>c.charCodeAt(0));
  if(data[0]!==0xff||data[1]!==0xd8||data[data.length-2]!==0xff||data[data.length-1]!==0xd9)return null;
  const output=new Uint8Array(data.length);
  let total=0, i=2, components=0, scan=false, scanned=false;
  function keep(from:number,to:number){output.set(data.subarray(from,to),total);total+=to-from;}
  keep(0,2);
  while(i<data.length){
   if(scan){
    const begin=i;
    // Entropy data uses FF00 escapes and may contain restart markers.
    while(i<data.length){
     if(data[i]!==0xff){i++;continue;}
     let j=i+1;while(data[j]===0xff)j++;
     const code=data[j];
     if(code===0||code>=0xd0&&code<=0xd7){i=j+1;continue;}
     break;
    }
    if(i===begin)return null;
    keep(begin,i);scan=false;
   }
   const begin=i;
   if(data[i++]!==0xff)return null;
   while(data[i]===0xff)i++;
   const code=data[i++];
   if(code===0xd9){
    if(!scanned||i!==data.length)return null;
    keep(begin,i);return output.slice(0,total);
   }
   const length=data[i]*256+data[i+1], next=i+length;
   if(!Number.isFinite(length)||length<2||next>data.length-2)return null;
   if(code===0xc0||code===0xc2){
    const count=data[i+7];
    if(components||(count!==1&&count!==3)||length!==8+3*count||data[i+2]!==8||
       data[i+3]*256+data[i+4]!==avatarPixels||data[i+5]*256+data[i+6]!==avatarPixels)return null;
    components=count;keep(begin,next);
   }else if(code===0xda){
    const count=data[i+2];
    if(!components||!count||count>components||length!==6+2*count)return null;
    scan=true;scanned=true;keep(begin,next);
   }else if(code>=0xe0&&code<=0xef||code===0xfe){
    // An unextended JFIF marker has no identifying metadata or thumbnail.
    if(code===0xe0&&length===16&&data[i+14]===0&&data[i+15]===0&&
       String.fromCharCode(...data.subarray(i+2,i+7))==='JFIF\0')keep(begin,next);
   }else if(code===0xc4||code===0xdb||code===0xdd){
    keep(begin,next);
   }else return null;
   i=next;
  }
 }catch{}
 return null;
}
export function encodeAvatarJpeg(data:Uint8Array){
 let raw='';
 for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));
 return btoa(raw);
}
