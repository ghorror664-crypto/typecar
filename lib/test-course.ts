const legacyWords="shahar tong yo‘l osmon shamol tezlik qadam vaqt marraga sari dengiz yulduz bahor quyosh maydon nur daraxt kecha yangi ko‘cha yomg‘ir bulut qush sabr dunyo kitob orzu hayot ovoz tog‘ daryo".replace(/[‘’]/g,"'").split(" ");
const words=[...legacyWords,...("keng sokin makon chiroq to'lqin tun do'st g'alaba yurak ufq olis yosh poyga mashina matn olov rang fasl meva terak bog' temir sayr harakat kuch yo'lak zafar chaqnash quvonch qat'iy imkon yoqimli chiroy sentabr tuman ko'prik olg'a istak ishonch foiz natija mehnat barqaror tiniq chaqqon kumush oltin oqshom bekat sohil qor ayoz qish iliq shahar quyun toza ravon diqqat mashq ustoz sinov navbat atirgul sham yelkan tomchi qirg'oq o'rmon yaproq chuqur dovon qoya gumbaz nihol gilos bodom o'rik yaproqlar qaldirg'och quyon xat shamol o'rin tezlik turfa aqlli samimiy yengil marradan qiyalik zavq manzil mehr oqim yorug' sandiq daftar gullar qahva tepalik zamin salqin sekin daftar nishon reja fazo yog'och mayin soy soyabon masofa burilish ulov").split(" ")];
const bank=[...new Set(words)];
export const testLengths=[15,30,60] as const;
export const testSeconds=[15,30,60,120,150,180] as const;
export const freshTestSeedMin=100_000;

export function testCourse(n:number,seed:number){
 // Previous replay links and clients use this exact course for their old seed range.
 if(seed<freshTestSeedMin)return Array.from({length:n},(_,i)=>legacyWords[(i*7+seed)%legacyWords.length]).join(" ");
 let state=(seed%2_147_483_646)+1;
 const next=(limit:number)=>{state=state*48_271%2_147_483_647;return state%limit;};
 const out:string[]=[];
 let remaining=[...bank];
 for(let i=0;i<n;i++){
  if(!remaining.length)remaining=[...bank];
  let j=next(remaining.length);
  if(remaining.length>1&&remaining[j]===out[i-1])j=(j+1)%remaining.length;
  out.push(remaining[j]);remaining.splice(j,1);
 }
 return out.join(" ");
}

export const timedTestCourse=(seconds:number,seed:number)=>{
 // Sustain the 250 WPM verification ceiling even at the longest setting. Leave extra text
 // independent of word lengths; the client shows only a small window, not this whole buffer.
 const n=Math.ceil((seconds*5*250/60+120)/3);
 return testCourse(n,seed<freshTestSeedMin?seed+freshTestSeedMin:seed);
};
