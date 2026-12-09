export const avatars = ['bolt','flame','moon','star','wing','helmet'] as const;
export type PilotAvatar = typeof avatars[number];
export const frames = [
 { id:'rookie', name:'Debyut', min:0 },
 { id:'wpm30', name:'Karting', min:30 },
 { id:'wpm50', name:'Apeks', min:50 },
 { id:'wpm70', name:'Ralli', min:70 },
 { id:'wpm90', name:'Podium', min:90 },
 { id:'wpm110', name:'Gran-pri', min:110 },
 { id:'wpm130', name:'Afsona', min:130 },
] as const;
export type PilotFrame = typeof frames[number]['id'];
export type FrameAward = {frame:Exclude<PilotFrame,'rookie'>; threshold:number; wpm:number; unlockedCount:number};
export type PublicPilot = {
 id:string; name:string; avatar:PilotAvatar; frame:PilotFrame;
 frameWpm:number; bestWpm:number; scoreWpm:number; runs:number; photoUrl?:string;
};
export type Pilot = PublicPilot & {pilotKey:string};
export type RankedTicket = {id:string;passage:string;issuedAt:number;expiresAt:number};
export const maxRankedWpm = 250;
export const leaderboardLimit = 10;
export const minTestAccuracy = 95;
export const neededRankRuns = 3;
export const rankWindow = 5;
export function frameFor(wpm:number): PilotFrame {
 for(let i=frames.length-1;i>=0;i--) if(wpm>=frames[i].min) return frames[i].id;
 return 'rookie';
}
export function availableFrame(value:unknown,wpm:number){
 return frames.find(f=>f.id===value&&f.min<=wpm);
}
export function equippedFrame(value:unknown,wpm:number):PilotFrame{
 return availableFrame(value,wpm)?.id??frameFor(wpm);
}
export function newFrameAward(previousBest:number,verifiedWpm:number):FrameAward|null{
 const unlocked=frames.filter(frame=>frame.min>previousBest&&frame.min<=verifiedWpm);
 const strongest=unlocked.at(-1);
 if(!strongest||strongest.id==='rookie')return null;
 return {frame:strongest.id,threshold:strongest.min,wpm:verifiedWpm,unlockedCount:unlocked.length};
}
export function calculateWpm(chars:number,elapsedMs:number) {
 if(!Number.isFinite(chars)||!Number.isFinite(elapsedMs)||chars<=0||elapsedMs<=0) return 0;
 return Math.round(chars*12000/elapsedMs);
}
export function safePilotName(v:unknown) {
 return typeof v==='string' ? [...v.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/\s+/g,' ').trim()].slice(0,20).join('') || 'Pilot' : 'Pilot';
}
export function safePilotAvatar(v:unknown): PilotAvatar {
 return avatars.includes(v as PilotAvatar)?v as PilotAvatar:'bolt';
}
export const normalizeUzbek = (value:string) => value.normalize('NFC').replace(/[‘’ʻʼ]/g,"'");

/** Prefer a real initial even when a pilot begins their nickname with an emoji. */
export function pilotNameInitial(name?:string|null,fallback='P'){
 const trimmed=name?.trim().normalize('NFC')??'';
 return (trimmed.match(/\p{L}/u)?.[0]??Array.from(trimmed)[0]??fallback).toLocaleUpperCase('uz');
}
