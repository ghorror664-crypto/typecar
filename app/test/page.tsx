import {SiteHeader} from "../shell";
import TestClient from "./test-client";
import type {Metadata} from "next";
export const metadata:Metadata={title:"O‘zbekcha tez yozish testi — WPM va aniqlik",description:"TypeCar’da bepul tez yozish testini boshlang. O‘zbekcha matnni tering, WPM tezligingiz va aniqligingizni ko‘ring, keyingi urinishda rekordingizni yaxshilang.",alternates:{canonical:"/test"},openGraph:{url:"/test",title:"O‘zbekcha tez yozish testi | TypeCar"}};
export default function Test(){return <><SiteHeader active="test"/><TestClient/></>}
