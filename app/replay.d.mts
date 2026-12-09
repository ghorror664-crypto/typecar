export type Replay = {length:number; seed:number; duration:number; accuracy:number; samples:[number,number][]};
export const replayKey: string;
export function correctPrefix(value:string,target:string): number;
export function replayPosition(samples:Replay["samples"],elapsed:number): number;
export function readReplay(raw:string|null,courseText:(length:number,seed:number)=>string): Replay|null;
