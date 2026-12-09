export const roomWords=[15,30,60] as const;
export const roomSeconds=[15,30,60,120,150,180] as const;
export type RoomFormat={mode:"words"|"time";amount:number};
export const defaultRoomFormat:RoomFormat={mode:"words",amount:15};
export function readRoomFormat(mode:unknown,amount:unknown):RoomFormat|null{
 if(mode!=="words"&&mode!=="time")return null;
 if(typeof amount!=="number"||!(mode==="time"?roomSeconds:roomWords).some(n=>n===amount))return null;
 return {mode,amount};
}

const bank=("tong yo‘l chiroq poyga yozuv sahifa shahar markaz osmonda tongda rang quvonch harakat kecha bahor yoz kuz qish daraxt gul yaproq tovush ovoz quyosh yulduz ko‘prik bekat bekatda park sayr marra qadam manzil do‘st shamol yomg‘ir qor osmon daryo sohil tog‘ bulut havo nur dengiz qush dala o'tloq " +
"obod uzum olma meva gilos olcha o‘rik hovli tosh devor shodlik ilhom kitob daftar qalam tabiat voha hayot sabr omad imkon vaqt tezlik tinchlik sayohat sado to‘lqin qir adir sharq g‘arb janub shimol tun yulduzlar oy uchqun sarguzasht bayroq maydon mashina trassa kuch g‘alaba mahorat " +
"maqsad olg‘a diqqat ko‘z ishonch chaqqon orzu javob savol mehmon uy oila soat san’at musiqa bahoriy baland sokin yengil sovuq iliq tik qiya tor keng bosh yangi chiroy uzun yaqin olis kuchli ozoda o‘rmon cho‘l ohang iz imkoniyat foyda fikr qiziq tanlov natija aniq yoqimli fazo ").trim().replace(/[‘’]/g,"'").split(/\s+/);

export function roomCourse(format:RoomFormat,seed:number):string{
 let rand=seed>>>0;
 function next(){rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand;}
 const count=format.mode==="words"?format.amount:format.amount*4+32;
 const words:string[]=[];
 for(let i=0;i<count;i++){
  let word="";
  do{word=bank[next()%bank.length];}while(word===words[i-1]||word===words[i-2]);
  words.push(word);
 }
 return words.join(" ");
}
export function freshRoomCourse(format:RoomFormat,previous:string){
 let text=roomCourse(format,crypto.getRandomValues(new Uint32Array(1))[0]);
 if(text===previous)text=text.split(" ").reverse().join(" ");
 return text;
}
