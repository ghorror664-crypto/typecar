import {roomSeconds,roomWords,type RoomFormat} from "../../lib/room-course";
import {RaceFormatOptions} from "../race-format-options";

export function RoundOptions({value,change,disabled=false}:{value:RoomFormat;change:(value:RoomFormat)=>void;disabled?:boolean}){
 return <RaceFormatOptions label="Poyga formati" mode={value.mode} amount={value.amount}
  words={roomWords} seconds={roomSeconds} disabled={disabled}
  onSelect={(mode,amount)=>{if(value.mode!==mode||value.amount!==amount)change({mode,amount});}}/>;
}
