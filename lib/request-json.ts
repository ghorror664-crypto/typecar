export async function boundedJson(request:Request,maxBody:number){
 const reader=request.body?.getReader();
 if(!reader)return null;
 let count=0,text='';
 const decoder=new TextDecoder();
 try{
   while(true){
     const {done,value}=await reader.read();
     if(done)break;
     count+=value.byteLength;
     if(count>maxBody){void reader.cancel().catch(()=>{});return null;}
     text+=decoder.decode(value,{stream:true});
   }
   try{return JSON.parse(text+decoder.decode()) as unknown;}catch{return null;}
 }finally{reader.releaseLock();}
}
