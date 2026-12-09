import {SiteHeader} from "../shell";
import TestClient from "./test-client";
export const metadata={title:"Test"};
export default function Test(){return <><SiteHeader active="test"/><TestClient/></>}
