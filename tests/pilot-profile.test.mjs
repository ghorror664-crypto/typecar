import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
const home=fileURLToPath(new URL('..',import.meta.url));

function pilotDb(migrateFrames=true, bindings={}){
 const sql=new DatabaseSync(':memory:');
 const installFrameMigration=()=>{
  for(const file of ['0018_pilot_frame_progress.sql','0019_pilot_equipped_frame.sql'])sql.exec(readFileSync(resolve(home,'drizzle',file),'utf8'));
 };
 for(const file of readdirSync(resolve(home,'drizzle')).filter(f=>/001[0-7]_pilot.*\.sql$/.test(f)).sort())
   sql.exec(readFileSync(resolve(home,'drizzle',file),'utf8'));
 if(migrateFrames)installFrameMigration();
 sql.exec(readFileSync(resolve(home,'drizzle','0022_test_ticket_duration.sql'),'utf8'));
 sql.exec(readFileSync(resolve(home,'drizzle','0023_email_accounts.sql'),'utf8'));
 const compile=(query,params=[])=>({
  bind(...args){return compile(query,args)},
  async run(){return this.syncRun()},
  syncRun(){const stmt=sql.prepare(query);if(/^SELECT\b/i.test(query.trim()))return {results:stmt.all(...params),meta:{changes:0}};const r=stmt.run(...params);return {results:[],meta:{changes:r.changes}}},
  async all(){return {results:sql.prepare(query).all(...params)}},
  async first(){return sql.prepare(query).get(...params)??null},
 });
 const db={
  prepare:compile,
  async batch(statements){
   sql.exec('BEGIN');
   try{const out=statements.map(s=>s.syncRun());sql.exec('COMMIT');return out;}
   catch(e){sql.exec('ROLLBACK');throw e;}
  },
 };
 const cache=new Map();
 function load(path){
   if(cache.has(path))return cache.get(path).exports;
   const mod={exports:{}};cache.set(path,mod);
   const source=ts.transpileModule(readFileSync(path,'utf8'),{
     compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
   }).outputText;
   new Function('require','module','exports',source)(id=>id==='cloudflare:workers'
     ?{env:{DB:db,...bindings}}:load(resolve(dirname(path),id+'.ts')),mod,mod.exports);
   return mod.exports;
 }
 const photoRoute=load(resolve(home,'app/api/pilot/photo/[id]/route.ts'));
 const route=load(resolve(home,'app/api/pilot/route.ts')), server=load(resolve(home,'lib/pilot-server.ts'));
 return {server,route,photoRoute,account:load(resolve(home,"app/api/account/route.ts")),db,sql,installFrameMigration,course:load(resolve(home,'lib/test-course.ts')),rules:load(resolve(home,'lib/pilot-rules.ts')),close:()=>sql.close()};
}
async function post(route,data){
 const response=await route.POST(new Request('https://typecar.test/api/pilot',{method:'POST',body:JSON.stringify(data)}));
 return {status:response.status,value:await response.json()};
}
const proof=pilot=>({pilotId:pilot.id,pilotKey:pilot.pilotKey});

test('pilot key is private, profiles can be edited and public records and frame scoring remain separate',async()=>{
 const {server,route,db,close}=pilotDb();
 try{
   const {value:{pilot}}=await post(route,{action:'create',name:' Aziz  ',avatar:'moon'});
   assert.equal(pilot.name,'Aziz');assert.equal(pilot.avatar,'moon');
   assert.ok(pilot.pilotKey);
   assert.equal((await post(route,{action:'get',...proof(pilot),pilotKey:'a'.repeat(64)})).status,401);
   const saved=await post(route,{action:'save',...proof(pilot),name:'Aziza',avatar:'star'});
   assert.equal(saved.value.pilot.name,'Aziza');
   assert.equal(saved.value.pilot.avatar,'star');
   assert.equal('pilotKey' in saved.value.pilot,false);
   await server.recordPilotResult(db,pilot.id,'room:1',252); // Implausible; ignored.
   for(const [event,wpm] of [['room:2',41],['solo:3',50],['room:4',90],['room:4',90],['room:4',200]])
     await server.recordPilotResult(db,pilot.id,event,wpm);
   const {pilots}=await (await route.GET()).json();
   assert.equal(pilots.length,1);
   assert.deepEqual(pilots[0],{id:pilot.id,name:'Aziza',avatar:'star',frame:'wpm90',frameWpm:90,bestWpm:90,scoreWpm:50,runs:3});
 }finally{close();}
});

test('ranked Test requires a matching unique ticket, completed text and plausible timing',async()=>{
 const {route,close}=pilotDb();
 const original=Date.now;let now=1_700_000_000_000;Date.now=()=>now;
 try{
   const {value:{pilot}}=await post(route,{action:'create',name:'Jasur'}), auth=proof(pilot);
   const issued=await post(route,{action:'test-issue',...auth});
   assert.equal(issued.status,200);
   const {id,passage}=issued.value;
   assert.equal(passage.split(' ').length,30);
   const input={id,value:passage,elapsedMs:24000,hits:passage.length,misses:0,...auth};
   assert.equal((await post(route,{action:'test-finish',...input})).status,409);
   assert.equal((await post(route,{action:'test-start',id,...auth})).status,200);
   now+=24100;
   assert.equal((await post(route,{action:'test-finish',...input,value:passage.slice(1)})).status,400);
   const result=await post(route,{action:'test-finish',...input,value:passage.replaceAll("'",'ʻ')});
   assert.equal(result.status,200);
   assert.equal(result.value.ranked,true);
   assert.equal(result.value.pilot.runs,1);
   assert.equal(result.value.wpm,Math.round(passage.length*12000/24100));
   assert.ok(result.value.award?.wpm>=30);
   assert.equal(result.value.pilot.frame,result.value.award.frame);
   assert.equal((await post(route,{action:'test-finish',...input})).status,409);
   const {value:ticket2}=await post(route,{action:'test-issue',...auth});
   await post(route,{action:'test-start',id:ticket2.id,...auth});
   now+=48000;
   const low=await post(route,{action:'test-finish',...auth,id:ticket2.id,value:ticket2.passage,elapsedMs:48000,hits:ticket2.passage.length+20,misses:20});
   assert.equal(low.value.ranked,false);
   assert.equal(low.value.pilot.runs,1);
   assert.equal(low.value.award,undefined);
 }finally{Date.now=original;close();}
});

test('pilot starts frameless and earns only the six requested frames',()=>{
 const {rules,close}=pilotDb();
 try {
  assert.deepEqual(rules.frames.map(x=>x.min),[0,30,50,70,90,110,130]);
  assert.equal(rules.frameFor(29),'rookie');
  assert.equal(rules.frameFor(130),'wpm130');
  for(const min of [30,50,70,90,110,130]){
    assert.equal(rules.frameFor(min),'wpm'+min);
    assert.notEqual(rules.frameFor(min-1),'wpm'+min);
  }
  assert.equal(rules.frameFor(250),'wpm130');
 }finally{close();}
});

test('custom pilot photo is authenticated, versioned, public on save and removable',async()=>{
 const {route,photoRoute,server,db,close}=pilotDb();
 try{
   const {value:{pilot}}=await post(route,{action:'create',name:'Fotograf'}), auth=proof(pilot);
   const jpeg=readFileSync(resolve(home,'tests/avatar.fixture.jpg')).toString('base64');
   const input={action:'save',...auth,name:'Fotograf',avatar:'star',photo:jpeg};
   const fetchPhoto=(url)=>photoRoute.GET(new Request('https://typecar.test'+url),{params:Promise.resolve({id:pilot.id})});
   assert.equal((await post(route,{...input,pilotKey:'a'.repeat(64)})).status,401);
   assert.equal((await post(route,{...input,photo:btoa('<svg onload="alert(1)"/>')})).status,400);
   assert.equal((await post(route,{...input,photo:'A'.repeat(63000)})).status,400);
   const saved=await post(route,input);
   assert.equal(saved.status,200);
   const url=saved.value.pilot.photoUrl;
   assert.ok(url.startsWith('/api/pilot/photo/'+pilot.id+'?v='));
   assert.equal((await post(route,{action:'get',...auth})).value.pilot.photoUrl,url);
   const served=await fetchPhoto(url);
   assert.equal(served.headers.get('Content-Type'),'image/jpeg');
   assert.equal(served.headers.get('X-Content-Type-Options'),'nosniff');
   assert.equal(Buffer.from(await served.arrayBuffer()).toString('base64'),jpeg);
   for(let i=0;i<3;i++)await server.recordPilotResult(db,pilot.id,'test:'+i,70);
   const {pilots}=await (await route.GET()).json();
   assert.equal(pilots[0].photoUrl,url);
   assert.equal(pilots[0].frame,'wpm70');
   const edited=await post(route,{...input,name:'Yangi ism',photo:undefined});
   assert.equal(edited.value.pilot.photoUrl,url);
   const replaced=await post(route,input);
   assert.notEqual(replaced.value.pilot.photoUrl,url);
   assert.equal((await fetchPhoto(url)).status,404);
   const removed=await post(route,{...input,photo:null});
   assert.equal(removed.value.pilot.photoUrl,undefined);
   assert.equal((await fetchPhoto(replaced.value.pilot.photoUrl)).status,404);
 }finally{close();}
});

test('one shared Top 10 uses the strongest confirmed Test or Room score, even on a first run',async()=>{
 const {route,server,db,close}=pilotDb();
 const clock=Date.now;let now=1_803_700_000_000;Date.now=()=>now;
 try{
   const make=async name=>(await post(route,{action:'create',name})).value.pilot;
   const earlyRoom=await make('Erta Room'),laterTest=await make('Keyin Test'),steady=await make('Barqaror');
   const single=await make('Bitta urinish'),guest=await make('Natijasiz');
   await server.recordPilotResult(db,earlyRoom.id,'room:best',140);now+=1000;
   await server.recordPilotResult(db,laterTest.id,'solo:best',140);now+=1000;
   await server.recordPilotResult(db,earlyRoom.id,'solo:slow-1',35);now+=1000;
   await server.recordPilotResult(db,earlyRoom.id,'solo:slow-2',36);now+=1000;
   for(const i of [1,2,3])await server.recordPilotResult(db,steady.id,'room:steady-'+i,110);
   await server.recordPilotResult(db,single.id,'solo:single',150);
   for(let i=0;i<9;i++){
    const p=await make('Pilot '+i);
    await server.recordPilotResult(db,p.id,(i%2?'room':'solo')+':extra-'+i,99-i);
   }
   const response=await route.GET();
   assert.equal(response.headers.get('Cache-Control'),'no-store');
   const {pilots}=await response.json();
   assert.equal(pilots.length,10);
   assert.equal(new Set(pilots.map(p=>p.id)).size,10);
   assert.deepEqual(pilots.slice(0,4).map(p=>p.id),[single.id,earlyRoom.id,laterTest.id,steady.id]);
   assert.deepEqual(pilots.map(p=>p.bestWpm),[150,140,140,110,99,98,97,96,95,94]);
   assert.equal(pilots[0].runs,1);
   assert.equal(pilots[0].frame,'wpm130');
   assert.equal(pilots[1].scoreWpm,36);
   assert.equal(pilots[1].frame,'wpm130');
   assert.ok(!pilots.some(p=>p.id===guest.id||p.pilotKey));
 }finally{Date.now=clock;close();}
});

test('frame achievements emit only on new verified thresholds and never relock',async()=>{
 const {route,server,db,close}=pilotDb();
 try{
  const {value:{pilot}}=await post(route,{action:'create',name:'Unlock'});
  assert.equal(await server.recordPilotResult(db,pilot.id,'solo:below',29),null);
  assert.deepEqual(await server.recordPilotResult(db,pilot.id,'room:first',30),
     {frame:'wpm30',threshold:30,wpm:30,unlockedCount:1});
  assert.equal(await server.recordPilotResult(db,pilot.id,'room:first',30),null);
  assert.equal(await server.recordPilotResult(db,pilot.id,'room:same-tier',40),null);
  assert.deepEqual(await server.recordPilotResult(db,pilot.id,'solo:high',110),
     {frame:'wpm110',threshold:110,wpm:110,unlockedCount:4});
  for(let i=0;i<5;i++)assert.equal(await server.recordPilotResult(db,pilot.id,'room:low'+i,20),null);
  const record=(await post(route,{action:'get',...proof(pilot)})).value.pilot;
  assert.equal(record.scoreWpm,20);
  assert.equal(record.frame,'wpm110');
 }finally{close();}
});

test('Canvas JPEG profiles accept and strip color metadata, including progressive scans',async()=>{
 const {route,photoRoute,db,close}=pilotDb();
 try{
   const {value:{pilot}}=await post(route,{action:'create',name:'Rasm sinov'}), auth=proof(pilot);
   for(const name of ['avatar-with-icc.fixture.jpg','avatar-progressive.fixture.jpg']){
     const input=readFileSync(resolve(home,'tests',name));
     assert.ok(input.includes(Buffer.from('ICC_PROFILE\0')));
     const result=await post(route,{action:'save',...auth,name:'Rasm sinov',avatar:'bolt',photo:input.toString('base64')});
     assert.equal(result.status,200,name);
     const stored=await db.prepare('SELECT jpeg_base64 FROM typecar_pilot_photos WHERE pilot_id=?').bind(pilot.id).first();
     const cleaned=Buffer.from(stored.jpeg_base64,'base64');
     assert.ok(cleaned.length<input.length);
     assert.ok(!cleaned.includes(Buffer.from('ICC_PROFILE\0')));
     const response=await photoRoute.GET(new Request('https://typecar.test'+result.value.pilot.photoUrl),{params:Promise.resolve({id:pilot.id})});
     assert.equal(response.status,200);
     assert.deepEqual(Buffer.from(await response.arrayBuffer()),cleaned);
   }
 }finally{close();}
});

test('ordinary Test automatically verifies 15, 30 and 60 word attempts and keeps only the best public WPM',async()=>{
 const {route,close}=pilotDb();
 const original=Date.now;let now=1_700_000_000_000;Date.now=()=>now;
 try{
   const {value:{pilot}}=await post(route,{action:'create',name:'Yakka pilot'}), auth=proof(pilot);
   assert.equal((await post(route,{action:'test-enter',...auth,length:10,seed:0})).status,400);
   let expectedBest=0;
   for(const [length,seed,targetWpm] of [[15,1,85],[30,7,100],[60,29,80]]){
     const issued=await post(route,{action:'test-enter',...auth,length,seed});
     assert.equal(issued.status,200);
     const {id,passage}=issued.value;
     assert.equal(passage.split(' ').length,length);
     const elapsedMs=Math.round(passage.length*12000/targetWpm);
     now+=elapsedMs;
     const attempt={action:'test-finish',...auth,id,value:passage,elapsedMs,hits:passage.length,misses:0};
     const checked=await post(route,attempt);
     assert.equal(checked.status,200);
     assert.equal(checked.value.ranked,true);
     assert.equal(checked.value.wpm,targetWpm);
     expectedBest=Math.max(expectedBest,targetWpm);
     assert.equal(checked.value.pilot.bestWpm,expectedBest);
     assert.equal((await post(route,attempt)).status,409);
   }
   const {pilots}=await (await route.GET()).json();
   assert.deepEqual(pilots.map(p=>[p.id,p.bestWpm,p.runs]),[[pilot.id,100,3]]);
 }finally{Date.now=original;close();}
});

test('39 WPM at 85% earns Karting from a normal Test without entering the leaderboard',async()=>{
 const {route,close}=pilotDb();
 const original=Date.now;let now=1_700_000_000_000;Date.now=()=>now;
 try{
   const {value:{pilot}}=await post(route,{action:'create',name:'Karting tester'}), auth=proof(pilot);
   const {value:ticket}=await post(route,{action:'test-enter',...auth,length:15,seed:0});
   const elapsedMs=Math.round(ticket.passage.length*12000/39);
   const misses=Math.round(ticket.passage.length*.15/.85);
   now+=elapsedMs;
   const finish={action:'test-finish',...auth,id:ticket.id,value:ticket.passage,elapsedMs,hits:ticket.passage.length+misses,misses};
   const result=(await post(route,finish)).value;
   assert.equal(result.verified,true);
   assert.equal(result.ranked,false);
   assert.equal(result.pilot.frame,'wpm30');
   assert.equal(result.pilot.frameWpm,39);
   assert.equal(result.pilot.bestWpm,0);
   assert.equal(result.award.wpm,39);
   assert.deepEqual((await (await route.GET()).json()).pilots,[]);
   assert.equal((await post(route,finish)).status,409);
   assert.equal((await post(route,{action:'get',...auth})).value.pendingAward.threshold,30);
   await post(route,{action:'frame-seen',...auth,wpm:30});
   assert.equal((await post(route,{action:'get',...auth})).value.pendingAward,null);
 }finally{Date.now=original;close();}
});

test('a surviving consumed pre-update Test ticket recovers Karting without adding a rank or replaying old gifts',async()=>{
 const {server,route,sql,installFrameMigration,close}=pilotDb(false);
 try{
   const id=crypto.randomUUID(),pilotKey='a'.repeat(64),keyHash=await server.hashPilotKey(pilotKey);
   const ranked=crypto.randomUUID(), invalid=crypto.randomUUID(), length=89, start=1_700_000_000_000;
   const insert=sql.prepare('INSERT INTO typecar_pilots(id,key_hash,name,avatar,created_at,best_wpm,runs) VALUES(?,?,?,?,?,?,?)');
   insert.run(id,keyHash,'Old test','bolt',start,0,0);
   insert.run(ranked,keyHash,'Old ranked','bolt',start,51,1);
   insert.run(invalid,keyHash,'Too fast','bolt',start,0,0);
   const ticket=sql.prepare('INSERT INTO typecar_pilot_test_tickets(id,pilot_id,passage,issued_at,expires_at,started_at,used_at) VALUES(?,?,?,?,?,?,?)');
   ticket.run(crypto.randomUUID(),id,'a'.repeat(length),start,start+720000,start,start+27300);
   ticket.run(crypto.randomUUID(),invalid,'a'.repeat(length),start,start+720000,start,start+500);
   installFrameMigration();
   const recovered=(await post(route,{action:'get',pilotId:id,pilotKey})).value;
   assert.equal(recovered.pendingAward.wpm,39);
   assert.equal(recovered.pilot.frame,'wpm30');
   assert.equal(recovered.pilot.runs,0);
   assert.equal((await post(route,{action:'get',pilotId:ranked,pilotKey})).value.pendingAward,null);
   assert.equal((await post(route,{action:'get',pilotId:invalid,pilotKey})).value.pendingAward,null);
 }finally{close();}
});

test('only earned frames are selectable; an equipped lower frame persists while a higher tier is earned',async()=>{
 const {server,route,db,close}=pilotDb();
 try{
  const {value:{pilot}}=await post(route,{action:'create',name:'Frame choice tester'});
  const choose=(frame,key)=>post(route,{action:'equip-frame',...proof(pilot),frame,...(key?{pilotKey:key}:{})});
  assert.equal((await choose('wpm50')).status,403);
  assert.equal((await choose('rookie','b'.repeat(64))).status,401);
  await server.recordPilotResult(db,pilot.id,'solo:frame-choice-1',39);
  assert.equal((await post(route,{action:'get',...proof(pilot)})).value.pilot.frame,'wpm30');
  assert.equal((await choose('rookie')).value.pilot.frame,'rookie');
  assert.equal((await server.recordPilotResult(db,pilot.id,'solo:frame-choice-2',55)).frame,'wpm50');
  assert.equal((await post(route,{action:'get',...proof(pilot)})).value.pilot.frame,'rookie');
  assert.equal((await choose('wpm30')).value.pilot.frame,'wpm30');
  assert.equal((await choose('wpm130')).status,403);
  const board=(await (await route.GET()).json()).pilots[0];
  assert.deepEqual([board.frame,board.bestWpm,board.frameWpm],['wpm30',55,55]);
  assert.equal((await choose('wpm50')).value.pilot.frame,'wpm50');
 }finally{close();}
});

test('word courses remain readable for old replay seeds and are varied and deterministic for fresh seeds',()=>{
 const {course,close}=pilotDb();
 try{
  assert.equal(course.testCourse(15,0),"shahar vaqt maydon bulut ovoz shamol yulduz yangi kitob tong marraga nur qush tog' tezlik");
  for(const length of [15,30,60]){
   const a=course.testCourse(length,100000),b=course.testCourse(length,100001);
   assert.equal(a,course.testCourse(length,100000));assert.notEqual(a,b);
   assert.equal(a.split(' ').length,length);assert.equal(new Set(a.split(' ')).size,length);
  }
  for(const seconds of [15,30,60,120,150,180]){
   const text=course.timedTestCourse(seconds,100000);
   assert.ok(text.length>=seconds*250/12);
   assert.equal(text,course.timedTestCourse(seconds,100000));
   assert.notEqual(text,course.timedTestCourse(seconds,100001));
  }
 }finally{close();}
});

test('timed Test binds all six durations, verifies only the correct prefix and keeps awards and ranking separate', async()=>{
 const {route,close}=pilotDb();
 const original=Date.now;let now=1_803_800_000_000;Date.now=()=>now;
 try{
  const {value:{pilot}}=await post(route,{action:'create',name:'Qish'}), auth=proof(pilot);
  const enter=(seconds,seed=100001)=>post(route,{action:'test-enter',mode:'time',seconds,seed,...auth});
  const finish=(id,value,elapsedMs,hits=value.length,misses=0)=>post(route,{action:'test-finish',id,value,elapsedMs,hits,misses,...auth});
  for(const n of [0,10,90,181,"15"])assert.equal((await enter(n)).status,400);
  const {value:quick}=await enter(15),{value:other}=await enter(15,100003);
  assert.equal(quick.durationMs,15000);assert.notEqual(quick.passage,other.passage);
  const partial=quick.passage.slice(0,49);
  const wrong=quick.passage[49]==='z'?'x':'z';
  const typed=partial+wrong;
  assert.equal((await finish(quick.id,typed,15000,50,1)).status,409);
  now+=14999;
  assert.equal((await finish(quick.id,typed,15000,50,1)).status,409);
  now++;
  assert.equal((await finish(quick.id,typed,14999,50,1)).status,409);
  const first=await finish(quick.id,typed,15000,50,1);
  assert.equal(first.status,200);assert.equal(first.value.verified,true);assert.equal(first.value.ranked,true);
  assert.equal(first.value.wpm,39);assert.equal(first.value.award.threshold,30);
  assert.equal((await finish(quick.id,typed,15000,50,1)).status,409);
  for(const seconds of [30,60,120,150,180]){
   const issued=await enter(seconds);
   assert.equal(issued.value.durationMs,seconds*1000);
   const correct=Math.ceil(seconds*51/12),prefix=issued.value.passage.slice(0,correct);
   const len=prefix.length;
   now+=seconds*1000+200;
   const result=await finish(issued.value.id,prefix,seconds*1000,len+Math.ceil(len*.15),Math.ceil(len*.15));
   assert.equal(result.status,200);assert.equal(result.value.verified,true);assert.equal(result.value.ranked,false);
   assert.equal(result.value.wpm,51);assert.equal(result.value.pilot.bestWpm,39);
   if(seconds===30)assert.equal(result.value.award.threshold,50);
  }
  const {value:empty}=await enter(15);now+=15000;
  const stalled=await finish(empty.id,'',15000);
  assert.equal(stalled.value.verified,false);assert.equal(stalled.value.wpm,0);assert.ok(!stalled.value.award);
  const {value:tampered}=await enter(15);now+=15000;
  const text=tampered.passage.slice(0,49)+(tampered.passage[49]==='z'?'x':'z');
  const bad=await finish(tampered.id,text,15000);
  assert.equal(bad.value.verified,false);assert.equal(bad.value.ranked,false);
 }finally{Date.now=original;close();}
});
test('email link preserves pilot progress and permits a second device after provider verification',async t=>{
 const {account,route,db,server,sql,close}=pilotDb(true,{SUPABASE_URL:'https://auth.example',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'});
 const email='driver@example.test';
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   assert.equal(String(url),'https://auth.example/auth/v1/verify');
   const {token}=JSON.parse(init.body);
   return token==='123456'?Response.json({user:{id:'verified-user',email,email_confirmed_at:'2026-12-01'}}):new Response(null,{status:400});
 });
 try {
   const {value:{pilot}}=await post(route,{action:'create',name:'Aziz'});
   await server.recordPilotResult(db,pilot.id,'solo:account',50);
   const input={email,code:'123456'};
   assert.equal((await post(account,{action:'link',...input,...proof(pilot),pilotKey:'invalid'})).status,401);
   assert.equal((await post(account,{action:'link',...input,...proof(pilot),code:'999999'})).status,400);
   assert.equal((await post(account,{action:'link',...input,...proof(pilot)})).status,200);
   const {value:{pilot:restored}}=await post(account,{action:'login',...input});
   assert.equal(restored.id,pilot.id);
   assert.notEqual(restored.pilotKey,pilot.pilotKey);
   const read=await post(route,{action:'get',...proof(restored)});
   assert.equal(read.value.pilot.bestWpm,50);
   assert.equal(read.value.pilot.frameWpm,50);
   assert.equal((await post(route,{action:'get',...proof(pilot)})).status,200);
   const {value:{pilot:other}}=await post(route,{action:'create',name:'Other'});
   assert.equal((await post(account,{action:'link',...input,...proof(other)})).status,409);
   sql.exec('UPDATE typecar_pilot_sessions SET expires_at=0');
   assert.equal((await post(route,{action:'get',...proof(restored)})).status,401);
 }finally{close();}
});
