import {build} from "vite";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
await build({root,configFile:false,publicDir:false,oxc:{jsx:{runtime:"automatic"}},build:{outDir:process.argv[2],emptyOutDir:false,lib:{entry:root+"android/entry.tsx",name:"TypeCar",formats:["iife"],fileName:()=>"app.js"}},define:{"process.env.NODE_ENV":JSON.stringify("production")}});
