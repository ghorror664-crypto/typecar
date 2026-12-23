import "./globals.css";
import "./winter.css";
import "./winter-atmosphere.css";
import {WinterAtmosphere} from "./winter-atmosphere";
import "./frame-unlock.css";
import "./circuit.css";
import "./night-session.css";
import "./paddock.css";
import "./pit-interface.css";
import {FrameGift} from "./frame-unlock";
import type {Metadata,Viewport} from "next";
export const metadata:Metadata={
 metadataBase:new URL("https://typecar-racing.typecar-uz.workers.dev"),
 title:{default:"TypeCar — O‘zbekcha tez yozish testi va poyga",template:"%s | TypeCar"},
 description:"O‘zbekcha tez yozish testida WPM va aniqlikni o‘lchang. TypeCar’da yakka mashq qiling yoki xona kodi bilan do‘stlaringizga qarshi poyga qiling.",
 applicationName:"TypeCar",
 alternates:{canonical:"/"},
 openGraph:{type:"website",locale:"uz_UZ",siteName:"TypeCar",title:"TypeCar — O‘zbekcha tez yozish testi va poyga",description:"WPM va aniqlikni sinang. Mashina harflaringiz bilan harakatlanadi; do‘stlaringiz bilan xona kodi orqali poygalashing.",url:"/",images:[{url:"/night-race.png",alt:"TypeCar tungi poyga manzarasi"}]},
 twitter:{card:"summary_large_image"},
 icons:{icon:{url:"/typecar-logo-64.png",type:"image/png",sizes:"64x64"}}
};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#080f1c",interactiveWidget:"resizes-content"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="uz"><body className="winter-edition circuit-edition">{children}<WinterAtmosphere/><FrameGift/></body></html>}

