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
export const metadata:Metadata={title:{default:"TypeCar | Tungi Toshkent",template:"%s | TypeCar"},description:"Tungi Toshkentda o‘zbekcha yozish poygasi. Yakka test yoki xona kodi bilan do‘stlaringizga qarshi poyga.",applicationName:"TypeCar",icons:{icon:{url:"/typecar-logo-64.png",type:"image/png",sizes:"64x64"}}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#080f1c",interactiveWidget:"resizes-content"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="uz"><body className="winter-edition circuit-edition">{children}<WinterAtmosphere/><FrameGift/></body></html>}

