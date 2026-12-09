import type {Metadata} from "next";
import RoomClient from "./room-client";
import "./room.css";

export const metadata:Metadata={
 title:"Room",
 description:"Olti belgili kod bilan do‘stlarni tungi Toshkent poygasiga chaqiring.",
};
export default function RoomPage(){return <RoomClient/>}
