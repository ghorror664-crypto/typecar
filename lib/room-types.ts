import type {RoomFormat} from "./room-course";
import type {PilotFrame} from "./pilot-rules";
import type {RoomCarColor} from "./race-colors";

export type RoomMemberProfile={
 name:string;avatar:string|null;frame:string|null;photoUrl?:string;bestWpm:number|null;verifiedBestWpm:number|null;guest:boolean;
 earnedFrames:PilotFrame[];topResults:{wpm:number;mode:"test"|"room"}[];
 roundResult:{wpm:number;accuracy:number|null}|null;
};
export type RoomPhase = "lobby" | "countdown" | "racing" | "results";
export type RoomPlayer = {
  id: string;
  name: string;
  pos: number;
  finish: number;
  rank: number | null;
  eligibleRound: number;
  spectator: boolean;
  avatar: string | null;
  photoUrl?: string;
  frame: string | null;
  wpm: number | null;
  left: boolean;
  accuracy: number | null;
  carColor: RoomCarColor;
};
export type RaceRoom = {
  code: string;
  start: number;
  round: number;
  now: number;
  passage: string;
  phase: RoomPhase;
  endsAt: number;
  roundFormat: RoomFormat;
  timedSettled: boolean;
  hostId: string | null;
  count: number;
  participantCount: number;
  myPlayer: RoomPlayer | null;
  removed?: boolean;
  players: RoomPlayer[];
  playersTotal: number;
  nextOffset: number | null;
  nearby: RoomPlayer[];
  field: { sectors: number[]; finished: number; waiting: number } | null;
};
