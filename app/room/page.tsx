import type {Metadata} from "next";
import RoomClient from "./room-client";
import "./room.css";

export const metadata:Metadata={
 title:"Do‘stlar bilan yozish poygasi — xona kodi",
 description:"TypeCar’da xona oching, do‘stlaringizni olti belgili kod bilan chaqiring va bir matnni birga terib tezlik hamda aniqlikni solishtiring.",
 alternates:{canonical:"/room"},
 openGraph:{url:"/room",title:"Do‘stlar bilan yozish poygasi | TypeCar"},
};
export default function RoomPage(){return <RoomClient/>}
