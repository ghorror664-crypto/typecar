'use client';

import {UserRound} from 'lucide-react';
import {usePilot} from '../lib/pilot-client';
import {pilotNameInitial} from '../lib/pilot-rules';
import {PilotMark} from '../lib/pilot-mark';

const localPhoto=/^\/api\/pilot\/photo\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\?v=[a-f0-9-]{36}$/i;

export function ProfileCorner({active=false}:{active?:boolean}){
 const {pilot}=usePilot();
 const source=pilot?.photoUrl;
 const photo=source&&localPhoto.test(source)?source:undefined;
 return <a href="/pilot" className="profile-corner" aria-label="Profil" aria-current={active?'page':undefined}>
   {pilot?<PilotMark avatar={pilot.avatar} frame={pilot.frame} photoUrl={photo} initial={pilotNameInitial(pilot.name)} size="md"/>:
      <span className="profile-corner-plain" aria-hidden="true"><UserRound strokeWidth={2.1}/></span>}
 </a>;
}
