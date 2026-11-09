#!/usr/bin/env node
// One game-shot browser. Recovery reloads are explicitly recorded.
// Only real Sổ/G4 controls are used.
// The QA clock advances the shared UTC/monotonic sources, never action DTOs.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {teaInputs} from './controls.mjs';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../../../js/shared/v2/clock.js';

const root=fileURLToPath(new URL('../../../../',import.meta.url));
const save=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function chromeProcesses(){
 return fs.readdirSync('/proc').filter(id=>/^\d+$/.test(id)).flatMap(id=>{
  try{
   const command=fs.readFileSync(`/proc/${id}/comm`,'utf8').trim();
   const stat=fs.readFileSync(`/proc/${id}/stat`,'utf8'),fields=stat.slice(stat.lastIndexOf(')')+2).split(' ');
   return /^(chromium|chrome)$/.test(command)&&fields[0]!=='Z'?[{pid:Number(id),parent:Number(fields[1]),group:Number(fields[2])}]:[];
  }catch{return [];}
 });
}
export function lifecycle(out,event,data={}){
 fs.appendFileSync(path.join(out,'lifecycle.jsonl'),JSON.stringify({at:new Date().toISOString(),event,chromium:chromeProcesses(),...data})+'\n');
}
export function assertOneLaunch(out){
 const running=chromeProcesses();lifecycle(out,'before-launch');
 if(running.length)throw Error('nx28_chromium_already_running');
}
export function installClock({base}){
 const real=performance.now.bind(performance);let held=null;
 const monotonic=()=>held??Math.floor(real());
 Object.defineProperty(performance,'now',{value:monotonic,configurable:true});
 Date.now=()=>base+monotonic();
 window.__nx28Clock={
  freeze(){held=monotonic();return Date.now();},
  setUtc(at){if(!Number.isSafeInteger(at)||at<Date.now())throw Error('qa_clock_regression');held=at-base;},
  get utc(){return Date.now();},get base(){return base;},
 };
}
async function child(args,file,timeout,env={}){
 const fd=fs.openSync(file,'w'),p=spawn(process.execPath,args,{cwd:root,env:{...process.env,...env},stdio:['ignore',fd,fd]});
 let timedOut=false;const timer=setTimeout(()=>{timedOut=true;p.kill('SIGTERM');},timeout);
 try{return await new Promise((resolve,reject)=>{p.once('error',reject);p.once('exit',(code,signal)=>resolve({code,signal,timedOut}));});}
 finally{clearTimeout(timer);fs.closeSync(fd);}
}
async function state(page){
 return page.evaluate(()=>{
  const g=window.__nx28Game,c=g?.i1Client,l=c?.jobs.foodLearning,store=c?.solo.store;
  const journal=store?.get('v2.i1.food.learning.v1'),id=journal?.lesson?.lessonId;
  return {clock:g?.jobs4?.context().nowMs,position:g?.pState.pos,description:l?.describe('tra_da'),
   lesson:id?l.lesson(id):null,journal,so:c?.so.state,food:store?.get('v2.food.solo'),
   proofs:store?.get('v2.food.proofs.solo.v1'),needs:store?.get('v2needs:solo:state'),
   wallet:store?.get('v2.wallet'),jobs:store?.get('v2.jobs4.account.solo'),pendingWallet:store?.get('v2.jobs4.pendingWallet'),
   camera:g?{position:g.camera.position.toArray(),view:g.camera.view,fov:g.camera.fov}:null,
   active:g?.jobs4?.state().active,modal:g?.ui?.isAnyModalOpen?.(),
   dom:{lesson:!!document.querySelector('[data-food-learning-lesson]'),phase:document.querySelector('.food-frame')?.dataset.foodPhase,
    focus:document.activeElement?.className,phoneHidden:document.getElementById('phone')?.hidden},
   durable:localStorage.getItem('hp3d.v2.solo.v1')};
 });
}
async function nextFrame(page){
 await page.evaluate(async()=>{
  const {on}=await import('/js/gamehooks.js');
  await new Promise(resolve=>{const off=on('frame',()=>{off();resolve();});});
 });
}
async function atElapsed(page,lesson,elapsed){
 await page.evaluate(({start,elapsed})=>{
  const g=window.__nx28Game,clock=window.__nx28Clock,offset=g.jobs4.context().nowMs-performance.now();
  clock.setUtc(clock.base+start+elapsed-offset);g.jobs4.sample();
 },{start:lesson.startedAtMs,elapsed});
 await nextFrame(page);
}
export async function inspectNx28(browser,page,out,endpoint,worldBoots=1){
 const summary={oneBrowser:true,worldBoots,clock:'shared simulated UTC + monotonic; no action timestamps/evidence supplied',
  functionalOnly:true,errors:[],trace:[],pass:false};
 const write=()=>save(path.join(out,'summary.json'),summary);
 const trace=async label=>{
  const snapshot=await state(page);summary.trace.push({label,snapshot});write();
  fs.appendFileSync(path.join(out,'actions.jsonl'),JSON.stringify({label,...snapshot})+'\n');return snapshot;
 };
 const shot=async name=>{await page.screenshot({path:path.join(out,name+'.png'),timeout:180000});lifecycle(out,'screenshot',{name});};
 page.setDefaultTimeout(180000);page.setDefaultNavigationTimeout(300000);
 page.on('pageerror',error=>{summary.errors.push({type:'pageerror',text:error.message});write();});
 page.on('console',message=>{if(['error','warning'].includes(message.type())){
  fs.appendFileSync(path.join(out,'console.jsonl'),JSON.stringify({type:message.type(),text:message.text()})+'\n');
 }});
 try{
  lifecycle(out,'inspect-start',{endpoint});write();
  if(worldBoots>1){
   await page.waitForFunction(()=>{const b=document.getElementById('startBtn');return b&&!b.classList.contains('loading');},null,{timeout:600000});
   summary.recoveryEntry=await page.evaluate(()=>{
    const title=document.getElementById('titleScreen');if(title?.classList.contains('hidden'))return 'already_entered';
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const available=button=>button&&!button.disabled&&button.offsetParent!==null&&!button.classList.contains('loading');
    for(const id of ['mpSolo','startBtn']){const button=document.getElementById(id);if(available(button)){button.click();return id;}}
    throw Error('recovery_real_entry_missing');
   });write();
   await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  }
  await page.evaluate(async()=>{
   const {on}=await import('/js/gamehooks.js');
   await new Promise(resolve=>{const off=on('frame',(_dt,_time,game)=>{window.__nx28Game=window.__i1QAGame=game;off();resolve();});});
   const game=window.__nx28Game,client=await game.v2.whenV2Ready(game);
   if(!client.enabled||client.solo.store!==client.jobs.store||client.solo.store!==client.so.api.store)throw Error('shared_store_missing');
   const ready=await client.jobs.foodLearning.ready;if(!ready.ok)throw Error('food_learning:'+ready.code);
   window.__nx28Clock.freeze();
   // A crash recovery reload must not move this deterministic QA clock behind
   // saved receipts. The old active attempt was explicitly abandoned by ready.
   const records=Object.values(client.solo.store.get('v2.food.solo')?.receipts??{});
   const latest=Math.max(game.jobs4.context().nowMs,...records.filter(r=>r.kind==='lesson').map(r=>r.startedAtMs+r.task.durationS*1000));
   const delta=latest-game.jobs4.context().nowMs;if(delta>0)__nx28Clock.setUtc(__nx28Clock.utc+delta);
  });
  summary.boot=await page.evaluate(()=>({enabled:__nx28Game.i1Client.enabled,solo:!__nx28Game.net?.online,
   sameStore:__nx28Game.i1Client.solo.store===__nx28Game.jobs4.store,
   mode:__nx28Game.dayNight.mode,tier:__hp.tier,gpu:__hp.gpu}));write();
  const picker=page.locator('.v2-origin-layer .v2-origin');
  if(await picker.count()){
   await picker.locator('.v2-origin-footer > button').focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),null,{timeout:180000});
   const story=page.locator('#v2-story-scene');await story.waitFor({state:'visible'});
   await story.getByRole('button',{name:/^(Đóng|Close)$/}).focus();await page.keyboard.press('Enter');
   await story.waitFor({state:'hidden'});
  }
  const place=async role=>{
   const position=await page.evaluate(role=>{
    const game=__nx28Game,l=game.jobs4.foodLearning,view=l.describe('tra_da'),target=view[role];
    if(!view.ok||!target?.atWork||target.moving||![target.x,target.z].every(Number.isFinite))throw Error('current_'+role+'_not_at_work');
    __hp.teleport(target.x,target.z,0,.4,6);game.releaseKeys();
    const clock=__nx28Clock;clock.setUtc(clock.utc+500);game.jobs4.sample();
    return {target,position:{x:game.pState.pos.x,z:game.pState.pos.z},clock:game.jobs4.context().nowMs};
   },role);await nextFrame(page);summary.trace.push({label:'teleport_'+role,position});write();
  };
  await place('seller');
  await page.evaluate(async()=>{
   const phone=await import('/js/phone/registry.js'),food=__nx28Game.jobs4.catalog.byFood.tra_da;
   if(!phone.openPhone('so',{page:'am_thuc',entryId:food.soId}))throw Error('real_phone_route_missing');
  });
  const control=kind=>page.locator('[data-food-learning="'+kind+'"]:visible');
  await page.locator('.so16-food-learning').waitFor({state:'visible'});
  await page.locator('.so16-food-learning').scrollIntoViewIfNeeded();await trace('before_find');await shot('01-so-find');
  for(const kind of ['find','taste']){
   const done=await page.evaluate(kind=>__nx28Game.jobs4.foodLearning.describe('tra_da').stamps[kind==='find'?0:1],kind);
   if(!done){await control(kind).click();await page.evaluate(()=>__nx28Game.jobs4.foodLearning.whenIdle());}
   await trace('after_'+kind);
  }
  await shot('02-so-tasted');await place('teacher');
  await control('learn').click();await page.evaluate(()=>__nx28Game.jobs4.foodLearning.whenIdle());
  let snapshot=await trace('first_lesson_mounted'),lesson=snapshot.lesson;
  if(!lesson?.ok||!snapshot.dom.lesson)throw Error('real_lesson_mount_missing');
  const firstId=lesson.lessonId,first=teaInputs(lesson.task)[0];
  await atElapsed(page,lesson,first.atMs);await page.locator('[data-food-learning-lesson]').focus();
  await page.keyboard.down('Space');await trace('hold_before_abort');await shot('03-g4-hold');
  const leave=page.locator('.food-leave');await leave.click();await page.keyboard.up('Space');
  await page.evaluate(()=>__nx28Game.jobs4.foodLearning.whenIdle());snapshot=await trace('after_abort');
  if(snapshot.journal.lesson.status!=='abandoned'||snapshot.dom.lesson||snapshot.so.entries[__foodId(snapshot)]?.stamps?.hoc)throw Error('abort_completed_or_leaked');
  await control('learn').waitFor({state:'visible'});await control('learn').click();
  await page.evaluate(()=>__nx28Game.jobs4.foodLearning.whenIdle());snapshot=await trace('reentered_lesson');lesson=snapshot.lesson;
  if(lesson.lessonId===firstId||lesson.startedAtMs<=summary.trace.find(r=>r.label==='first_lesson_mounted').snapshot.lesson.startedAtMs)throw Error('lesson_not_fresh_after_abort');
  const inputs=teaInputs(lesson.task),events=[];
  for(const [index,input]of inputs.entries()){
   await atElapsed(page,lesson,input.atMs);
   await page.locator('[data-food-learning-lesson]').focus();
   if(input.type==='keydown')await page.keyboard.down(input.code.replace(/^Key/,'').replace(/^Digit/,''));
   else await page.keyboard.up(input.code.replace(/^Key/,'').replace(/^Digit/,''));
   const observed=await state(page);events.push({index,input,phase:observed.dom.phase,eventCount:observed.lesson.events.length});
   save(path.join(out,'input-trace.json'),events);
   if(observed.dom.phase==='reply'&&input.type==='keydown')await shot('04-g4-replies');
  }
  await nextFrame(page);await trace('full_recipe_before_explicit_finish');await shot('05-g4-complete');
  await control('finish').click();await page.evaluate(()=>__nx28Game.jobs4.foodLearning.whenIdle());
  snapshot=await trace('after_explicit_finish');
  summary.learned=await page.evaluate(async()=>{
   const {canSellFood}=await import('/js/shared/v2/jobs/food/recipes.js'),g=__nx28Game;
   const catalog=g.jobs4.catalog,entry=g.i1Client.so.state.entries[catalog.byFood.tra_da.soId];
   return {canSellFood:canSellFood(catalog,g.i1Client.so.state,'tra_da'),entry,
    shown:!document.querySelector('[data-food-learning="learned"]')?.hidden,
    busy:g.jobs4.foodLearning.busy(),phoneVisible:!document.getElementById('phone').hidden};
  });
  await control('learned').scrollIntoViewIfNeeded();await shot('06-so-learned');
  save(path.join(out,'committed-flow.json'),snapshot);
  const before=summary.trace.find(row=>row.label==='before_find').snapshot;
  summary.noPay=JSON.stringify([before.wallet,before.jobs,before.pendingWallet])===JSON.stringify([snapshot.wallet,snapshot.jobs,snapshot.pendingWallet]);
  summary.pass=summary.learned.canSellFood&&summary.learned.shown&&!summary.learned.busy&&summary.learned.phoneVisible&&summary.noPay&&!summary.errors.length;
  lifecycle(out,'flow-complete',{pass:summary.pass});write();save(path.join(out,'flow-result.json'),summary);
 }catch(error){summary.errors.push({type:'runner',text:error.stack});write();await shot('failure').catch(()=>{});}
 // The owner can inspect evidence and attach over CDP without another launch.
 // No second world/navigation is performed while this bounded review is open.
 lifecycle(out,'await-review',{endpoint});write();
 const until=Date.now()+900000;
 while(!fs.existsSync(path.join(out,'release.json'))&&Date.now()<until)await sleep(1000);
 summary.reviewReleased=fs.existsSync(path.join(out,'release.json'));write();lifecycle(out,'inspect-end');
}
const __foodId=snapshot=>Object.keys(snapshot.so.entries).find(id=>snapshot.so.entries[id].page==='am_thuc');

async function main(){
 const argv=process.argv.slice(2),index=argv.indexOf('--out');
 if(index<0)throw Error('explicit --out is required');
 const out=path.resolve(argv[index+1]);fs.mkdirSync(out,{recursive:true});
 if(argv.includes('--resume')){
  const config=JSON.parse(fs.readFileSync(path.join(out,'provenance.json'),'utf8'));
  const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
  const browser=await chromium.connectOverCDP(config.endpoint);
  lifecycle(out,'resume-existing-browser',{runnerSha256:createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex')});
  try{
   const page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url().includes('/index.html?'));
   if(!page)throw Error('existing_world_missing');await inspectNx28(browser,page,out,config.endpoint,config.worldBoots??1);
  }finally{browser._connection.close();}
  process.exit();
  return;
 }
 if(fs.existsSync(path.join(out,'summary.json')))throw Error('evidence_directory_already_used');
 const reserve=net.createServer();await new Promise(resolve=>reserve.listen(0,'127.0.0.1',resolve));
 const port=reserve.address().port;await new Promise(resolve=>reserve.close(resolve));
 const bridge=path.join(out,'game-shot-bridge.mjs'),helper='/opt/box/game-shot.mjs',base=V2_CLOCK_EPOCH_MS+Math.round(16*GAME_DAY_S*1000/24);
 fs.writeFileSync(bridge,`import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import {inspectNx28,installClock,assertOneLaunch,lifecycle} from ${JSON.stringify(import.meta.url)};
export const chromium={...real,launch:async options=>{
 assertOneLaunch(${JSON.stringify(out)});
 const browser=await real.launch({...options,args:[...options.args,'--remote-debugging-port=${port}']}),newContext=browser.newContext.bind(browser);
 lifecycle(${JSON.stringify(out)},'launched');let first=true;
 const close=browser.close.bind(browser);browser.close=async()=>{lifecycle(${JSON.stringify(out)},'close');await close();lifecycle(${JSON.stringify(out)},'closed');};
 browser.newContext=async options=>{if(!first)throw Error('second_context_forbidden');first=false;
 const context=await newContext(options);await context.addInitScript(installClock,{base:${base}});
 const newPage=context.newPage.bind(context);let made=false,reviewComplete=false;context.newPage=async()=>{
 if(made){if(!reviewComplete)throw Error('second_world_page_forbidden');lifecycle(${JSON.stringify(out)},'helper-stats-page');return newPage();}made=true;
 const page=await newPage(),shot=page.screenshot.bind(page);let inspected=false;
 page.screenshot=async options=>{const result=await shot(options);
 if(!inspected&&options.path?.endsWith('/world/01.png')){inspected=true;page.screenshot=shot;
 await inspectNx28(browser,page,${JSON.stringify(out)},'http://127.0.0.1:${port}');reviewComplete=true;}return result;};return page;};return context;};return browser;}};
`);
 save(path.join(out,'provenance.json'),{root,runnerSha256:createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
  helper,helperSha256:createHash('sha256').update(fs.readFileSync(helper)).digest('hex'),baseUtcMs:base,endpoint:'http://127.0.0.1:'+port,
  extension:'PW_PATH, one screenshot hook, one browser/context/page/world; shared deterministic QA clock; real controls only',functionalOnly:true});
 const result=await child([helper,'--root',root,'--out',out,'--name','world','--path','/index.html?quality=lite&v2=1&aq=0',
  '--w','960','--h','540','--shots','1','--frames','0','--settle-s','20','--title-shot','off','--ready-timeout-s','600','--timeout-s','2400'],
  path.join(out,'game-shot.log'),2450000,{PW_PATH:bridge});
 const summary=fs.existsSync(path.join(out,'summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'summary.json'))):{};
 console.log(JSON.stringify({helper:result,pass:summary.pass??false,out}));process.exitCode=result.code===0&&summary.pass?0:1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();
