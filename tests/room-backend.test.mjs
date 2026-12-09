// Run with: node --test tests/room-backend.test.mjs
// Uses the real TypeCar route, migrations, hashing, and SQL against isolated SQLite.
// No external network or live room is touched.
import assert from "node:assert/strict";
import test from "node:test";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
import ts from "typescript";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const localRequire=createRequire(import.meta.url);

function environment(){
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  for(const s of readdirSync(join(root,"drizzle")).filter(x=>x.endsWith(".sql")).sort()){
    sqlite.exec(readFileSync(join(root,"drizzle",s),"utf8"));
  }
  const database={
    prepare(sql){
      return { bind(...params){
        const stmt=sqlite.prepare(sql);
        return {
          first:async()=>stmt.get(...params)??null,
          all:async()=>({results:stmt.all(...params)}),
          run:async()=>({meta:{changes:Number(stmt.run(...params).changes)}}),
          result:()=>{
            if(sql.trimStart().match(/^(?:WITH|SELECT)\b/))return {results:stmt.all(...params),meta:{changes:0}};
            return {results:[],meta:{changes:Number(stmt.run(...params).changes)}};
          },
        };
      }};
    },
    async batch(stmts){
      sqlite.exec("BEGIN");
      try{const all=stmts.map(s=>s.result());sqlite.exec("COMMIT");return all;}
      catch(e){sqlite.exec("ROLLBACK");throw e;}
    }
  };
  const cloud={env:{DB:database}};
  const modules=new Map();
  function load(path){
    if(modules.has(path))return modules.get(path).exports;
    const module={exports:{}};
    modules.set(path,module);
    const source=readFileSync(path,"utf8");
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
    new Function("exports","require","module",js)(module.exports,(id)=>{
      if(id==="cloudflare:workers")return cloud;
      if(id.startsWith("."))return load(resolve(dirname(path),id)+".ts");
      return localRequire(id);
    },module);
    return module.exports;
  }
  const route=load(join(root,"app/api/race/route.ts"));
  const api=async (body,status=200)=>{
    const response=await route.POST(new Request("https://typecar.test/api/race",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)
    }));
    const data=await response.json();
    assert.equal(response.status,status,JSON.stringify(data));
    return data;
  };
  const get=async (params,status=200)=>{
    const response=await route.GET(new Request("https://typecar.test/api/race?"+new URLSearchParams(params)));
    const data=await response.json();
    assert.equal(response.status,status,JSON.stringify(data));
    return data;
  };
  return {sqlite,api,get};
}

test("100+ independent pilots, server-rounded join/start, full paged standings, late join and same-code rematch", async () => {
  const {sqlite,api,get}=environment();
  const base=Date.now();
  let now=base;
  const real=Date.now;
  Date.now=()=>now;
  try {
    const created=await api({action:"create",name:"Aziz",limit:12});
    const code=created.room.code;
    assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
    const host={code,id:created.id,key:created.key};
    const entrants=await Promise.all(Array.from({length:99},(_,i)=>api({action:"join",code,name:"Pilot "+(i+1),limit:12})));
    const racers=[host,...entrants.map(x=>({code,id:x.id,key:x.key}))];
    assert.equal(new Set(racers.map(x=>x.id)).size,100);
    const lobby=await get({code,id:host.id,limit:"12"});
    assert.equal(lobby.count,100);
    assert.equal(lobby.players.length,12);
    assert.equal(lobby.playersTotal,100);
    assert.equal(lobby.hostId,host.id);
    assert.equal(lobby.nextOffset,12);
    assert.equal(lobby.phase,"lobby");
    assert.ok(!JSON.stringify(lobby).includes(host.key));
    await api({...racers[1],action:"start",limit:12},409);

    const countdown=(await api({...host,action:"start",limit:12})).room;
    assert.equal(countdown.phase,"countdown");
    assert.equal(countdown.round,1);
    assert.equal(countdown.start,base+5500);
    assert.equal(countdown.participantCount,100);
    assert.deepEqual(countdown.field,{sectors:[100,0,0,0,0,0,0,0,0,0],finished:0,waiting:0});
    await api({...host,round:1,action:"type",value:"T",compact:true},409);
    now=countdown.start+100;
    const late=await api({action:"join",code,name:"Kechikkan",limit:12});
    const latePlayer={code,id:late.id,key:late.key};
    assert.equal(late.room.myPlayer.spectator,true);
    assert.equal(late.room.myPlayer.eligibleRound,2);
    assert.equal(late.room.count,101);
    assert.equal(late.room.participantCount,100);
    assert.equal(late.room.field.waiting,1);
    assert.equal(late.room.phase,"racing");
    await api({...latePlayer,action:"type",round:1,value:"T",compact:true},409);
    await api({...host,key:late.key,action:"type",round:1,value:"T",compact:true},403);

    now=countdown.start+4000;
    await Promise.all(racers.map((p,i)=>api({...p,action:"type",round:1,
      value:countdown.passage.slice(0,4+i%52),compact:true})));
    const pages=await Promise.all([0,30,60,90].map(offset=>get({code,limit:"30",offset:String(offset)})));
    const rows=pages.flatMap(x=>x.players);
    assert.equal(rows.length,101);
    assert.equal(new Set(rows.map(x=>x.id)).size,101);
    assert.deepEqual(rows.slice(0,100).map(x=>x.rank),Array.from({length:100},(_,i)=>i+1));
    assert.equal(rows[100].id,late.id);
    const expectedField=Array(10).fill(0);
    rows.filter(p=>!p.spectator).forEach(p=>expectedField[Math.min(9,Math.floor(p.pos*10/countdown.passage.length))]++);
    for(const page of pages)assert.deepEqual(page.field,{sectors:expectedField,finished:0,waiting:1});
    const outsider=await get({code,id:resultsId(rows),limit:"2"});
    assert.ok(outsider.myPlayer.rank>2);
    assert.ok(outsider.nearby.some(x=>x.id===outsider.myPlayer.id));
    assert.ok(outsider.nearby.some(x=>x.rank===outsider.myPlayer.rank-1));
    assert.equal(outsider.players.length,2);

    now=countdown.start+16_000;
    const first=await api({...racers[1],action:"type",round:1,value:countdown.passage,accuracy:98,compact:true});
    assert.equal(first.finish,now);
    const finishers=await Promise.all(racers.filter((_,i)=>i!==1).map(p=>api({...p,action:"type",round:1,value:countdown.passage,accuracy:97,compact:true})));
    assert.ok(finishers.every(x=>x.finish===now));
    now+=500;
    const duplicate=await api({...racers[1],action:"type",round:1,value:countdown.passage,accuracy:99,compact:true});
    assert.equal(duplicate.finish,first.finish);
    const results=await get({code,id:host.id,limit:"2"});
    assert.equal(results.phase,"results");
    assert.equal(results.myPlayer.accuracy,97);
    assert.equal(results.count,101);
    assert.equal(results.participantCount,100);
    assert.deepEqual(results.field,{sectors:[0,0,0,0,0,0,0,0,0,100],finished:100,waiting:1});
    assert.ok(results.players[0].wpm>0);
    // Existing clients still see the room owner first even when ranking differs.
    const version3=await get({code});
    assert.equal(version3.players[0].id,host.id);
    assert.equal(version3.players.some(x=>x.id===late.id),false);

    const again=(await api({...host,action:"start",limit:12})).room;
    assert.equal(again.code,code);
    assert.equal(again.round,2);
    assert.equal(again.participantCount,101);
    assert.deepEqual(again.field,{sectors:[101,0,0,0,0,0,0,0,0,0],finished:0,waiting:0});
    const next=await get({code,id:late.id,limit:"2"});
    assert.equal(next.myPlayer.spectator,false);
    assert.equal(next.myPlayer.pos,0);
    assert.equal(next.myPlayer.finish,0);
    now=again.start+100;
    await api({...host,action:"type",round:1,value:countdown.passage,compact:true},409);
    assert.equal((await get({code,id:late.id,limit:"2"})).phase,"racing");
    now=again.start+16_100;
    const lateFinish=await api({...latePlayer,action:"type",round:again.round,value:again.passage,accuracy:98,compact:true});
    assert.equal(lateFinish.finish,now);
    assert.equal((await get({code,id:late.id,limit:"2"})).myPlayer.rank,1);
    now=again.endsAt+1;
    assert.equal((await get({code,id:late.id,limit:"2"})).phase,"results");
    await api({...host,action:"leave",limit:12});
    assert.equal((await get({code,id:late.id,limit:"2"})).count,100);
    assert.notEqual((await get({code,id:late.id,limit:"2"})).hostId,host.id);
  } finally { Date.now=real;sqlite.close(); }
});
function resultsId(rows){return rows[55].id;}

test("adopts a previous release room without dropping its code or existing credentials",async()=>{
  const {sqlite,api,get}=environment();
  try{
    const code="ABCDEF",id=crypto.randomUUID(),key=crypto.randomUUID();
    sqlite.prepare("INSERT INTO rooms(code,state,expires) VALUES(?,?,?)").run(code,JSON.stringify({
      code,start:0,round:0,passage:"Salom",players:[{id,key,name:"Avvalgi pilot",pos:0,finish:0}]
    }),Date.now()+3600000);
    const old=await get({code});
    assert.equal(old.hostId,id);
    assert.equal(old.players[0].name,"Avvalgi pilot");
    await api({action:"join",code,name:"Yangi pilot",limit:8});
    const again=await api({action:"start",code,id,key,limit:8});
    assert.equal(again.room.participantCount,2);
    assert.equal(again.room.code,code);
  } finally {sqlite.close();}
});

test("an adequate verified room finish updates the shared Pilot result exactly once",async()=>{
  const {sqlite,api}=environment();
  const base=Date.now();
  let now=base;
  const real=Date.now;
  Date.now=()=>now;
  try{
    const pilotId=crypto.randomUUID(),pilotKey="a".repeat(64);
    const keyHash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(pilotKey))),x=>x.toString(16).padStart(2,"0")).join("");
    sqlite.prepare("INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at) VALUES(?,?,?,?,?)").run(pilotId,keyHash,"Rasmiy pilot","wing",base);
    await api({action:"create",pilotId,pilotKey:"b".repeat(64),name:"Soxta",limit:12},403);
    const created=await api({action:"create",pilotId,pilotKey,name:"Soxta",avatar:"helmet",frame:"legend",limit:12});
    const host={code:created.room.code,id:created.id,key:created.key};
    assert.equal(created.room.myPlayer.name,"Rasmiy pilot");
    assert.equal(created.room.myPlayer.avatar,"wing");
    assert.equal(created.room.myPlayer.frame,"rookie");
    const revision=crypto.randomUUID();
    sqlite.prepare("INSERT INTO typecar_pilot_photos(pilot_id,revision,jpeg_base64) VALUES(?,?,?)").run(pilotId,revision,"x".repeat(16));
    const observer=await api({action:"join",code:created.room.code,name:"Kuzatuvchi",limit:12});
    const visual=observer.room.players.find(p=>p.id===created.id);
    assert.equal(visual.photoUrl,`/api/pilot/photo/${pilotId}?v=${revision}`);
    assert.equal(observer.room.myPlayer.photoUrl,undefined);
    await api({action:"leave",code:created.room.code,id:observer.id,key:observer.key,limit:12});

    const room=(await api({...host,action:"start",limit:12})).room;
    let confirmed;
    for(const [after,pos] of [[1700,16],[4000,42],[15_500,room.passage.length]]){
      now=room.start+after;
      confirmed=await api({...host,action:"type",round:room.round,value:room.passage.slice(0,pos),accuracy:98,compact:true});
    }
    assert.equal(confirmed.award.wpm,Math.round(room.passage.length*12000/15500));
    assert.ok(confirmed.award.frame.startsWith('wpm'));
    now+=1000;
    const duplicate=await api({...host,action:"type",round:room.round,value:room.passage,accuracy:98,compact:true});
    assert.equal(duplicate.award,undefined);
    const result=sqlite.prepare("SELECT best_wpm,score_wpm,runs FROM typecar_pilots WHERE id=?").get(pilotId);
    assert.deepEqual({...result},{best_wpm:Math.round(room.passage.length*12000/15500),score_wpm:Math.round(room.passage.length*12000/15500),runs:1});
    const again=(await api({...host,action:"start",limit:12})).room;
    now=again.start+15_500;
    const casual=await api({...host,action:"type",round:again.round,value:again.passage,accuracy:100,compact:true});
    assert.equal(casual.award,undefined);
    assert.equal(sqlite.prepare("SELECT runs FROM typecar_pilots WHERE id=?").get(pilotId).runs,1,"a pasted whole run is casual, not ranked");
  }finally {Date.now=real;sqlite.close();}
});

test("a pilot who joins with the room code can place above the host on the same public scoreboard",async()=>{
 const {sqlite,api}=environment();
 const real=Date.now;
 let now=real();
 Date.now=()=>now;
 try {
   const pilotKey="c".repeat(64);
   const keyHash=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(pilotKey))).toString("hex");
   const hostPilot=crypto.randomUUID(),joinPilot=crypto.randomUUID();
   const add=sqlite.prepare("INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at) VALUES(?,?,?,?,?)");
   add.run(hostPilot,keyHash,"Mezbon","moon",now);
   add.run(joinPilot,keyHash,"Mehmon","wing",now);
   const hostJoin=await api({action:"create",pilotId:hostPilot,pilotKey,name:"Mezbon",limit:12});
   const code=hostJoin.room.code;
   const playerJoin=await api({action:"join",code,pilotId:joinPilot,pilotKey,name:"Mehmon",limit:12});
   const host={code,id:hostJoin.id,key:hostJoin.key};
   const guest={code,id:playerJoin.id,key:playerJoin.key};
   const room=(await api({...host,action:"start",limit:12})).room;
   const send=(player,size)=>api({...player,action:"type",round:room.round,value:room.passage.slice(0,size),accuracy:100,compact:true});
   for(const [time,len] of [[1700,16],[4000,42]]){
     now=room.start+time;
     await send(host,len);await send(guest,len);
   }
   now=room.start+13000;await send(guest,room.passage.length);
   now=room.start+18000;await send(host,room.passage.length);
   const ordered=sqlite.prepare("SELECT id,runs,best_wpm FROM typecar_pilots WHERE best_wpm>0 ORDER BY best_wpm DESC").all();
   assert.deepEqual(ordered.map(p=>[p.id,p.runs,p.best_wpm]),[
     [joinPilot,1,Math.round(room.passage.length*12000/13000)],
     [hostPilot,1,Math.round(room.passage.length*12000/18000)],
   ]);
 }finally{Date.now=real;sqlite.close();}
});

test("a host and a code joiner both earn Karting at 39 WPM with 85% accuracy",async()=>{
 const {sqlite,api,get}=environment();
 const real=Date.now;let now=real();Date.now=()=>now;
 try {
   const pilotKey="d".repeat(64);
   const hash=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(pilotKey))).toString("hex");
   const hostPilot=crypto.randomUUID(),joinPilot=crypto.randomUUID();
   const add=sqlite.prepare("INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at) VALUES(?,?,?,?,?)");
   add.run(hostPilot,hash,"Mezbon","moon",now);
   add.run(joinPilot,hash,"Qo‘shilgan pilot","wing",now);
   const a=await api({action:"create",pilotId:hostPilot,pilotKey,limit:12});
   const code=a.room.code;
   const b=await api({action:"join",code,pilotId:joinPilot,pilotKey,limit:12});
   const host={code,id:a.id,key:a.key},guest={code,id:b.id,key:b.key};
   const room=(await api({...host,action:"start",limit:12})).room;
   for(const [elapsed,pos] of [[2000,12],[6000,33],[Math.round(room.passage.length*12000/39),room.passage.length]]){
     now=room.start+elapsed;
     for(const member of [host,guest]){
       const finish=await api({...member,action:"type",round:room.round,value:room.passage.slice(0,pos),accuracy:85,compact:true});
       if(pos===room.passage.length)assert.deepEqual(finish.award,{frame:"wpm30",threshold:30,wpm:39,unlockedCount:1});
     }
   }
   assert.ok((await get({code,id:a.id,limit:12})).players.every(p=>p.frame==="wpm30"));
   sqlite.prepare("UPDATE typecar_pilots SET equipped_frame=? WHERE id=?").run("rookie",joinPilot);
   const lobby=await get({code,id:a.id,limit:12});
   assert.equal(lobby.players.find(p=>p.id===b.id).frame,"rookie");
   assert.equal(lobby.myPlayer.frame,"wpm30");
   assert.equal(sqlite.prepare("SELECT count(*) AS n FROM typecar_pilot_results").get().n,0);
 }finally{Date.now=real;sqlite.close();}
});

test("same-room profiles expose only public stats; only the current host may remove another active driver",async()=>{
 const {sqlite,api,get}=environment();
 const real=Date.now;
 let now=real();Date.now=()=>now;
 try {
  const pilotId=crypto.randomUUID(),pilotKey="f".repeat(64);
  const hash=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(pilotKey))).toString("hex");
  sqlite.prepare("INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at,best_wpm,frame_wpm,equipped_frame) VALUES(?,?,?,?,?,?,?,?)")
    .run(pilotId,hash,"Madinabonu","moon",now,55,64,"wpm30");
  const resultRow=sqlite.prepare("INSERT INTO typecar_pilot_results(event_id,pilot_id,wpm,created_at) VALUES(?,?,?,?)");
  for(const [event,wpm] of [["solo:card",55],["room:card",45],["solo:lower",37],["room:lower",31]])resultRow.run(event,pilotId,wpm,now);
  const a=await api({action:"create",name:"Mezbon",limit:12});const code=a.room.code;
  const b=await api({action:"join",code,pilotId,pilotKey,limit:12});
  const other=await api({action:"create",name:"Boshqa xona",limit:12});
  const host={code,id:a.id,key:a.key}, guest={code,id:b.id,key:b.key};
  const result=await api({...host,action:"profile",targetId:b.id});
  assert.deepEqual(result.member,{name:"Madinabonu",avatar:"moon",frame:"wpm30",bestWpm:55,verifiedBestWpm:64,guest:false,
    earnedFrames:["wpm30","wpm50"],topResults:[{wpm:55,mode:"test"},{wpm:45,mode:"room"},{wpm:37,mode:"test"}],roundResult:null});
  assert.equal((await api({...guest,action:"profile",targetId:a.id})).member.guest,true);
  await api({...host,action:"profile",targetId:other.id},404);
  await api({...host,key:other.key,action:"profile",targetId:b.id},403);
  await api({...guest,action:"kick",targetId:a.id},403);
  await api({...host,action:"kick",targetId:a.id},400);
  const r=(await api({...host,action:"start",limit:12})).room;
  now=r.start+2000;
  const drop=(await api({...host,action:"kick",targetId:b.id,limit:12})).room;
  assert.equal(drop.count,1);
  assert.equal(drop.participantCount,1);
  const removed=await get({code,id:b.id,limit:12});
  assert.equal(removed.removed,true);
  assert.equal(removed.myPlayer,null);
  await api({...guest,action:"type",round:r.round,value:r.passage.slice(0,3),compact:true},403);
  await api({...guest,action:"profile",targetId:a.id},403);
  assert.equal((await get({code,id:a.id,limit:12})).removed,undefined);
 }finally{Date.now=real;sqlite.close();}
});

test("random room colors are balanced, reviewable and unchanged at the next start",async()=>{
 const {sqlite,api,get}=environment();
 try{
  const a=await api({action:"create",name:"Mezbon",limit:12});const code=a.room.code;
  const host={code,id:a.id,key:a.key};
  for(let i=0;i<16;i++) await api({action:"join",code,name:`Pilot ${i+2}`,limit:12});
  const lobby=await get({code,id:a.id,limit:20});
  const colors=new Map(lobby.players.map(p=>[p.id,p.carColor]));
  assert.equal(new Set(lobby.players.slice(0,8).map(p=>p.carColor)).size,8);
  assert.equal(colors.size,17);
  const r=(await api({...host,action:"start",limit:20})).room;
  assert.deepEqual(r.players.map(p=>p.carColor),r.players.map(p=>colors.get(p.id)));
  const counts=new Map();
  for(const color of colors.values())counts.set(color,(counts.get(color)??0)+1);
  const values=[...counts.values()];
  assert.ok(Math.max(...values)-Math.min(...values)<=1);
 }finally{sqlite.close();}
});

test("the first finisher is visible while others type; final podium does not contain a spectator or an unfinished pilot",async()=>{
 const {sqlite,api,get}=environment();const real=Date.now;let now=real();Date.now=()=>now;
 try{
  const a=await api({action:"create",name:"Mezbon",limit:12});const code=a.room.code;
  const host={code,id:a.id,key:a.key};
  const racers=[];
  for(let i=1;i<=3;i++){
   const b=await api({action:"join",code,name:`Pilot ${i}`,limit:12});
   racers.push({code,id:b.id,key:b.key});
  }
  const room=(await api({...host,action:"start",limit:12})).room;
  now=room.start+100;
  const spectator=await api({action:"join",code,name:"Kechikkan",limit:12});
  for(let i=0;i<3;i++){
   now=room.start+10000+i*1000;
   await api({...racers[i],action:"type",round:room.round,value:room.passage,compact:true});
   const live=await get({code,id:host.id,limit:12});
   assert.equal(live.phase,"racing");
   assert.equal(live.players[0].id,racers[0].id);
   assert.equal(live.players[0].rank,1);
   assert.ok(live.players[0].finish>0);
   assert.equal(live.players.find(p=>p.id===spectator.id).rank,null);
  }
  now=room.endsAt+1;
  const final=await get({code,id:host.id,limit:12});
  assert.equal(final.phase,"results");
  assert.deepEqual(final.players.filter(p=>p.finish>0&&p.rank<=3).map(p=>p.id),racers.map(p=>p.id));
  assert.equal(final.myPlayer.rank,4);
  assert.equal(final.myPlayer.finish,0);
 }finally{Date.now=real;sqlite.close();}
});

test("15-second room uses the final typed prefix, not the early leader, and settles each profile once",async()=>{
 const {sqlite,api,get}=environment();const real=Date.now;let now=real();Date.now=()=>now;
 try{
  const pilotKey="f".repeat(64);
  const hash=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(pilotKey))).toString("hex");
  const pa=crypto.randomUUID(),pb=crypto.randomUUID();
  const pilot=sqlite.prepare("INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at) VALUES(?,?,?,?,?)");
  pilot.run(pa,hash,"Aziz","bolt",now);pilot.run(pb,hash,"Sarvinoz","moon",now);
  const a=await api({action:"create",pilotId:pa,pilotKey,limit:12});
  const code=a.room.code;
  const b=await api({action:"join",code,pilotId:pb,pilotKey,limit:12});
  const host={code,id:a.id,key:a.key},guest={code,id:b.id,key:b.key};
  await api({...guest,action:"start",mode:"time",amount:15,limit:12},409);
  await api({...host,action:"start",mode:"time",amount:45,limit:12},400);
  const first=(await api({...host,action:"start",mode:"time",amount:15,limit:12})).room;
  assert.equal(first.endsAt-first.start,15_000);
  now=first.start+500;
  const late=await api({action:"join",code,name:"Mehmon",limit:12});
  assert.equal(late.room.myPlayer.spectator,true);
  assert.equal(late.room.passage,first.passage);
  const send=(p,pos,accuracy)=>api({...p,action:"type",round:first.round,value:first.passage.slice(0,pos),accuracy,compact:true});
  now=first.start+2600;await send(host,38,98);await send(guest,15,90);
  assert.equal((await get({code,limit:12})).players[0].id,a.id);
  now=first.start+7000;await send(host,46,98);await send(guest,39,90);
  now=first.start+14_900;await send(host,53,98);await send(guest,71,90);
  now=first.endsAt-1;
  const running=await get({code,id:b.id,limit:12});assert.equal(running.phase,"racing");assert.equal(running.myPlayer.finish,0);
  await api({...host,action:"start",mode:"words",amount:30,limit:12},409);
  now=first.endsAt;
  const done=await get({code,id:a.id,limit:12});
  const other=await get({code,id:b.id,limit:12});
  assert.equal(done.phase,"results");assert.equal(done.timedSettled,true);
  assert.deepEqual(done.players,other.players);
  assert.deepEqual(done.players.slice(0,2).map(p=>[p.id,p.wpm,p.finish]),[[b.id,57,first.endsAt],[a.id,42,first.endsAt]]);
  assert.equal(done.players[2].spectator,true);assert.equal(done.players[2].finish,0);
  const score=sqlite.prepare("SELECT frame_wpm,best_wpm,runs FROM typecar_pilots WHERE id=?");
  assert.deepEqual({...score.get(pb)},{frame_wpm:57,best_wpm:0,runs:0});
  assert.deepEqual({...score.get(pa)},{frame_wpm:42,best_wpm:42,runs:1});
  await api({...guest,action:"type",round:first.round,value:first.passage.slice(0,80),accuracy:100,compact:true},409);
  const next=(await api({...host,action:"start",mode:"words",amount:30,limit:12})).room;
  assert.equal(next.code,code);assert.equal(next.passage.split(' ').length,30);assert.notEqual(next.passage,first.passage);
  assert.equal(next.participantCount,3);
 }finally{Date.now=real;sqlite.close()}
});

test("all six timers run the selected duration after countdown, including the full 180 seconds",async()=>{
 const {sqlite,api,get}=environment();const real=Date.now;let now=real();Date.now=()=>now;
 try {
  const a=await api({action:"create",name:"Aziz",limit:12});const code=a.room.code,host={code,id:a.id,key:a.key};
  let previous="", last;
  for(const amount of [15,30,60,120,150,180]){
   const r=(await api({...host,action:"start",mode:"time",amount,limit:12})).room;
   assert.deepEqual(r.roundFormat,{mode:"time",amount});
   assert.equal(r.start-now,5500);assert.equal(r.endsAt-r.start,amount*1000);assert.notEqual(r.passage,previous);
   previous=r.passage;last=r;now=r.endsAt;
  }
  now=last.start+179_500;
  await api({...host,action:"type",round:last.round,value:last.passage.slice(0,600),accuracy:98,compact:true});
  assert.equal((await get({code,id:a.id,limit:12})).phase,"racing");
  now=last.endsAt;
  const finish=await get({code,id:a.id,limit:12});
  assert.equal(finish.phase,"results");assert.equal(finish.myPlayer.pos,600);assert.equal(finish.myPlayer.wpm,40);
 }finally{Date.now=real;sqlite.close()}
});
