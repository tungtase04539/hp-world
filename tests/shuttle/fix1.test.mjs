await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFileSync}=await import('node:fs');
const {withTestDOM,turn,deferred}=await import('../../tools/qa/i1d_test_support.mjs');
const {createShuttleController}=await import('../../js/shuttle/controller.js');
const {createSoloShuttle}=await import('../../js/shuttle/solo_store.js');
const {createRegistry}=await import('../../js/shuttle/registry.js');
const {createRun,validateInputs,MAX_SIM_MS}=await import('../../js/shared/shuttle_sim.js');
const {createShuttle}=await import('../../server/src/game/shuttle2.js');
const {createDb}=await import('../../server/src/db/db.js');
const {migrate}=await import('../../server/src/db/migrate.js');
const {mountLadder,copyText,node,button}=await import('../../js/ui3/shuttle-ladder.js');

function enhance(doc){
 const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.classList.toggle=(name,on)=>{on??=!n.classList.contains(name);on?n.classList.add(name):n.classList.remove(name);};Object.defineProperty(n,'lastChild',{get:()=>n.children.at(-1)});return n;};
}
async function controllerFixture(fn,{lang='vi',backend}={}){
 return withTestDOM(async({doc,storage})=>{
  enhance(doc);doc.documentElement.lang=lang;
  const names=['performance','requestAnimationFrame','cancelAnimationFrame','innerWidth','innerHeight'],saved=names.map(k=>globalThis[k]);let wall=1000,frame;
  Object.assign(globalThis,{performance:{now:()=>wall},requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame(){},innerWidth:1440,innerHeight:900});
  const store=createSoloShuttle({storage,wallet:()=>null,seed:()=>42}),registry=createRegistry(),toasts=[],calls=[];
  registry.toast=value=>toasts.push(value);
  const ctx={tier:0,pState:{pos:{x:-9,z:102}},releaseKeys(){},player:{playClip(){}},ui:{registerModal:()=>()=>{}}};
  const command=async b=>{calls.push(structuredClone(b));return backend?backend(b,wall,store):store.command(b);};
  const controller=createShuttleController(ctx,{registry,command,getProgress:async()=>store.getProgress(),open(){},settings:{assist:false,offsetMs:0,reducedMotion:false},saveSettings(){}});
  const tick=(ms=16)=>{wall+=ms;assert.ok(frame,'rAF remains scheduled');frame();};
  const kick=(timeStamp=wall)=>controller.session.root.listeners.pointerdown({target:controller.session.root,button:0,pointerType:'mouse',timeStamp,preventDefault(){},stopPropagation(){}});
  const play=async(level=1)=>{
   if(level===2){const start=await store.command({action:'start',level:1,requestId:'fixture-unlock'}),run=createRun(1,start),inputs=[];while(!run.result().ended){const due=run.next().due;inputs.push([due,0,0]);run.press({t:due,aim:0,flags:0});}await store.command({action:'finish',runId:start.runId,inputs});}
   assert.equal(await controller.start(level),true);while(controller.session.phase==='countdown')tick();
  };
  try{await fn({controller,doc,store,calls,toasts,play,tick,kick,now:()=>wall,setWall:t=>{wall=t;}});}finally{controller.destroy();for(let i=0;i<names.length;i++)if(saved[i]===undefined)delete globalThis[names[i]];else globalThis[names[i]]=saved[i];}
 });
}

test('auto-pause after kicks in a hitch resumes with a log accepted by the real server',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;let wall=1000;
 const svc=createShuttle({db,now:()=>Date.UTC(2026,10,17)+wall,position:()=>({x:-9,z:102,mode:0})});
 await controllerFixture(async f=>{
  await f.play();f.tick(200);const s=f.controller.session,lastFrame=f.now();
  f.setWall(lastFrame+200);f.kick();f.setWall(lastFrame+500);f.kick();
  f.setWall(lastFrame+600);f.tick(0);assert.equal(s.phase,'pause');
  assert.ok(s.clock.at()>=s.inputs.at(-1)[0],'auto-pause must not rewind past an accepted input');
  f.controller.resume();f.setWall(f.now()+50);assert.doesNotThrow(()=>f.kick());validateInputs(s.inputs);
  for(let n=0;!s.run.result().ended&&n<30;n++){
   const due=s.run.next().due;while(s.clock.at()<due)f.tick(Math.min(200,due-s.clock.at()));f.kick();
  }
  await turn();assert.equal(s.phase,'result');assert.equal(s.result.ok,true);assert.equal(s.result.passed,true);
  assert.deepEqual(s.result.bits,s.run.result().bits);assert.equal(s.result.money,1500);
  assert.deepEqual((await svc.command(id,{action:'state'})).totalStars,3);
 },{backend:async(b,at)=>{wall=at;try{return await svc.command(id,b);}catch(e){return {ok:false,error:e.code||e.message,status:e.status};}}});
});

test('queued old timestamps clamp to accepted sim time and rejected presses never enter the log',async()=>controllerFixture(async f=>{
 await f.play();f.tick(200);f.kick();const s=f.controller.session;
 f.setWall(f.now()+1200);f.kick(f.now()-1100);assert.doesNotThrow(()=>f.kick(f.now()-900));validateInputs(s.inputs);
 const before=structuredClone(s.inputs);s.aim=8;assert.doesNotThrow(()=>f.kick());assert.deepEqual(s.inputs,before,'invalid aim must not poison the replay log');
 s.aim=0;f.controller.pause();f.controller.resume();f.kick();validateInputs(s.inputs);
 f.setWall(4000+MAX_SIM_MS+5);assert.doesNotThrow(()=>f.kick());await turn();validateInputs(s.inputs);assert.equal(s.inputs.at(-1)[0],MAX_SIM_MS);assert.equal(s.phase,'result');
}));

for(const level of [1,2]){
 test('idle L'+level+' ends cleanly when a tick steps beyond thirty sim minutes',()=>{
  const run=createRun(level,{seed:42});run.tick(MAX_SIM_MS-10000);assert.equal(run.result().ended,false);
  const r=run.tick(MAX_SIM_MS+17);assert.equal(r.ended,true);assert.equal(r.incomplete,true);assert.equal(r.passed,false);assert.equal(r.simMs,MAX_SIM_MS);assert.equal(r.bits,0);
  assert.deepEqual(run.tick(MAX_SIM_MS+100),r);
  for(const bad of [-1,1.5,NaN,Infinity])assert.throws(()=>createRun(level).tick(bad),/bad_time/);
  assert.throws(()=>validateInputs([[MAX_SIM_MS+1,0,0]]),/bad_inputs/,'wire inputs remain strictly bounded');
 });
 test('idle L'+level+' controller finishes and schedules rAF after crossing the cap',async()=>controllerFixture(async f=>{
  await f.play(level);const s=f.controller.session;s.run.tick(MAX_SIM_MS-10);
  f.setWall(4000+MAX_SIM_MS+117);s.lastFrame=f.now()-16;assert.doesNotThrow(()=>f.tick(0));await turn();
  assert.equal(s.run.result().simMs,MAX_SIM_MS);assert.equal(s.phase,'result');assert.equal(f.calls.filter(b=>b.action==='finish').length,1);f.tick();
 }));
}

const refusals=[
 ['bad_inputs',400,'Lượt chơi không hợp lệ.','This run is invalid.'],
 ['run_closed',409,'Lượt chơi đã đóng.','This run is closed.'],
 ['run_missing',404,'Lượt chơi đã đóng.','This run is closed.'],
 ['run_expired',409,'Lượt chơi đã hết hạn.','This run has expired.'],
 ['daily_limit',403,'Đã hết giờ chơi hôm nay.','Daily play limit reached.'],
 ['not_eligible',403,'Chưa mở cho tài khoản này.','Not available for this account.'],
 ['previous_level',409,'Chưa mở bậc này.','This level is locked.'],
 ['need_stars',409,'Chưa mở bậc này.','This level is locked.'],
 ['offline',0,'Đang ngoại tuyến, thử lại nhé.','Offline. Please reconnect and retry.'],
 ['network',0,'Mạng chậm, thử lại nhé.','Slow network. Please retry.'],
 ['timeout',0,'Mạng chậm, thử lại nhé.','Slow network. Please retry.'],
 ['service_unavailable',503,'Máy chủ đang bận, thử lại nhé.','Server busy. Please retry.'],
 ['rate_limited',429,'Chờ một chút rồi thử lại nhé.','Please wait, then retry.'],
 ['unauthorized',401,'Hãy đăng nhập lại nhé.','Please sign in again.'],
 ['unknown_refusal',409,'Chưa thể nhận lượt chơi này.','This run could not be accepted.']
];
for(const [lang,idx]of [['vi',2],['en',3]]){
 test('finish refusals show honest '+lang+' text and retry only recoverable failures',async()=>{
  for(const row of refusals)await controllerFixture(async f=>{
   await f.play();const s=f.controller.session;s.run.finish();f.tick();await turn();
   const error=s.root.querySelector('.shuttle-pause');assert.equal(error.querySelector('p').textContent,row[idx],row[0]);
   const retry=error.querySelectorAll('button').find(b=>b.textContent===(lang==='vi'?'Thử lại':'Try again'));
   const retryable=['offline','network','timeout','service_unavailable','rate_limited'].includes(row[0]);assert.equal(!!retry,retryable,row[0]);
   if(retry){retry.click();await turn();const finishes=f.calls.filter(b=>b.action==='finish');assert.equal(finishes.length,2);assert.deepEqual(finishes[1],finishes[0],'retry preserves the idempotent finish body');}
  },{lang,backend:(b,_wall,store)=>b.action==='finish'?{ok:false,error:row[0],status:row[1]}:store.command(b)});
 });
 test('start refusals use the same '+lang+' reason as finish',async()=>{
  const {uiPlain}=await import('../../js/shared/ui_text.js');
  for(const row of refusals)await controllerFixture(async f=>{
   assert.equal(await f.controller.start(1),false);assert.equal(uiPlain(f.toasts.at(-1).sub),row[idx],row[0]);assert.equal(f.controller.session,null);
  },{lang,backend:()=>({ok:false,error:row[0],status:row[1]})});
 });
}

test('online ladder waits for server progress and never falls back to unlocked solo progress',async()=>withTestDOM(async({doc,host,storage})=>{
 enhance(doc);storage.setItem('hp3d.shuttle.v2',JSON.stringify({version:2,levels:{1:{bits:7},2:{bits:7}},free:{best:0},paidBits:{},runs:{}}));
 const pending=deferred(),registry=createRegistry(),ctx={net:{online:true,conn:'live'}},source=readFileSync(new URL('../../js/shuttle/index.js',import.meta.url),'utf8').replace(/^import[^\n]*\n/gm,'').replaceAll('export ','').replaceAll('import.meta.url',JSON.stringify(new URL('../../js/shuttle/index.js',import.meta.url).href));
 let failure;
 const deps={registry,createSoloShuttle,createShuttleController:()=>({destroy(){}}),installB(){},installC(){},createI1ClientPorts:()=>({current:()=>true,request:()=>pending.promise,dispose(){}}),mountLadder,copyText,node,button,shuttleFailure:(...args)=>failure(...args),uiPlain:()=>'',openActivity(){},closeActivity(){},setDestination(){},on:()=>()=>{}}; // INT-NIGHT: PUBFIX1 H02 adds a gamehooks frame listener and only queries an ACTIVE (conn live) session
 const init=new Function('deps','const {'+Object.keys(deps).join(',')+'}=deps;'+source+';return initShuttle;')(deps),api=init(ctx);
 const card=api.mountCard(host,{lang:'vi'},{});assert.equal(host.querySelector('.shuttle-ladder'),null,'solo stars must not enable online levels while loading');assert.match(host.textContent,/Đang tải/);
 failure=(await import('../../js/shuttle/errors.js')).shuttleFailure;
 pending.resolve({ok:false,error:'network',status:0});await turn();assert.equal(host.querySelector('[data-action="play"]'),null);assert.match(host.textContent,/Mạng chậm/);assert.equal((await api.getProgress()).ok,false);
 ctx.net.online=false;assert.equal((await api.getProgress()).totalStars,6,'solo progress is still available offline');card.destroy();api.destroy();
}));
