// Real controls and production activities only: no teleport, synthetic ACK or clock edits.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
import {touchControlPoints,withinInteractionRadius} from './tour_navigation.mjs';
import {pathToFileURL} from 'node:url';
import {SAVE_REMINDER_SELECTOR} from './tour_overlay_policy.mjs';
export async function runRealTour(existingGame=null){
const out=process.env.TOUR_QA_OUT?new URL('file:///'+process.env.TOUR_QA_OUT.replaceAll('\\','/')+'/'):new URL('../../../tour/TOUR-CONTENT/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
const read=n=>JSON.parse(fs.readFileSync(new URL('../../content/'+n+'.json',import.meta.url)));
const quests=read('dot3q/main').quests,npcs=read('dot3q/npcs').npcs;
const online=existingGame?true:process.argv.includes('--online'),mobile=existingGame?.mobile??process.argv.includes('--mobile');
const fast=process.argv.includes('--fast')||process.env.ONLINE_VERIFY_TOUR_FAST==='1',resumed=process.argv.includes('--resume');
const label=process.env.TOUR_RUN_LABEL?'-'+process.env.TOUR_RUN_LABEL.replace(/[^a-z0-9-]/gi,''):'';
const localSave=new URL('real-solo-save'+label+'.json',out);
const priorStorage=resumed&&!online?JSON.parse(fs.readFileSync(localSave)):null;
// Phone movement uses browser touch events through the production joystick and throttle.
const result={fixture:false,fast,resumed,online,mobile,publicEntry:existingGame?.publicEntry??true,input:mobile?'touch':'keyboard',chapters:[],errors:[],started:new Date().toISOString()};
const file=new URL(`real-${online?'online':'solo'}-${mobile?'phone':'pc'}${label}.json`,out);
const save=()=>fs.writeFileSync(file,JSON.stringify(result,null,2));
const capture=async name=>{if(process.env.TOUR_CAPTURE_ACTIVITIES==='1')await p.screenshot({path:new URL(name+'.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});};
let server,game,p,journeyStart;
async function control(keys,ms,axes=null){
 if(!mobile){const durations=keys.map(key=>({key,ms:axes&&'wasd'.includes(key)?ms*Math.abs('ws'.includes(key)?axes.forward:axes.right):ms})).sort((a,b)=>a.ms-b.ms);for(const {key} of durations)await p.keyboard.down(key);let elapsed=0;for(const entry of durations){await p.waitForTimeout(Math.max(0,entry.ms-elapsed));await p.keyboard.up(entry.key);elapsed=entry.ms;}return;}
 const cdp=await p.context().newCDPSession(p);
 const right=axes?.right??(Number(keys.includes('d'))-Number(keys.includes('a'))),forward=axes?.forward??(Number(keys.includes('w'))-Number(keys.includes('s')));
 const scale=keys.includes('Shift')?60:40;
 const mounted=await p.evaluate(()=>!!__hp.pState.mounted);
 const throttle=mounted?await p.locator('#throttle').boundingBox():null;
 const viewport=p.viewportSize();
 const points=touchControlPoints({right,forward,scale,mounted,throttle,origin:{x:95,y:viewport.height-90}});
 try{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points.start});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points.move});await p.waitForTimeout(ms);}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
}
async function openStory(){await p.waitForSelector('#story3-panel',{state:'attached'});if(await p.locator('#phone:not([hidden])').count())await p.locator('#phoneClose').click();if(await p.locator('.hud-objective-open').isVisible())await p.locator('.hud-objective-open').click();else await p.getByRole('button',{name:'\u0043\u00f4 \u004e\u1ee5 \u00b7 \u0054\u0069\u1ebf\u0070 \u0074\u1ee5\u0063 \u0074\u0072\u00f2 \u0063\u0068\u0075\u0079\u1ec7\u006e',exact:true}).click();await p.waitForSelector('#story3-panel:not([hidden])');}
async function closePhone(){await p.evaluate(async()=>{(await import('./js/phone/registry.js')).closePhone();});}
async function app(id){await p.evaluate(async id=>(await import('./js/phone/registry.js')).openPhone(id),id);}
async function click(action,{advance=false}={}){
 const key=el=>JSON.stringify([el.dataset.questId,el.dataset.stepId,el.dataset.nodeId,el.dataset.status]);
 const b=p.locator(`[data-story-action="${action}"]`).first();await b.waitFor();
 const before=await p.locator('#story3-panel').evaluate(key);
 await b.click({timeout:10000});
 if(advance||['start','talk','goto','choice','event','claim','next'].includes(action)){
  // Wait for the real asynchronous authority response/render. A fixed 300ms
  // pause could resend the previous talk/choice after its button had vanished.
  await p.waitForFunction(before=>{const el=document.querySelector('#story3-panel');return el&&JSON.stringify([el.dataset.questId,el.dataset.stepId,el.dataset.nodeId,el.dataset.status])!==before;},before,{timeout:20000});
 }
 await p.waitForTimeout(300);
}
async function walk(point,{run=fast,replans=0}={}){
 await closePhone();
 const route=await p.evaluate(async point=>(await import('./js/map2/index.js')).previewRoute(point)?.points,point);
 const current=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 const mounted=await p.evaluate(()=>!!__hp.pState.mounted);
 // Long motorcycle legs follow the same public street route as a player.
 // Searching a single pedestrian grid across dense blocks can exhaust A*.
 const rough=Math.hypot(point.x-current.x,point.z-current.z)<120?[point]:[...(route||[]).map(v=>({x:v[0],z:v[1]})),point];
 const path=await p.evaluate(async rough=>{const {planWalkingRoute}=await import('./tools/qa/tour_navigation.mjs');return planWalkingRoute(rough,__hp);},rough);
 const scene=await p.locator('#story3-panel').evaluate(el=>({...el.dataset}));
 const clearance=await p.evaluate(()=>{const s=__hp.pState,r=s.mounted?(s.mounted.r||(s.mounted.land?.8:1.6)):.65,v={x:s.pos.x,z:s.pos.z};__hp.world.resolveCollisions(v,r);return {radius:r,originPush:Math.hypot(v.x-s.pos.x,v.z-s.pos.z)};});
 const leg={point,from:current,mounted,replans,path,scene,clearance,startedSeconds:(Date.now()-journeyStart)/1000,samples:[]};
 (result.legs??=[]).push(leg);save();
 let recoveries=0;
 for(const target of path){
 let lastDistance=Infinity,stuck=0;
  for(let n=0;n<1200;n++){
   const v=await p.evaluate(t=>{const s=__hp.pState,y=__hp.camYaw();return {dx:t.x-s.pos.x,dz:t.z-s.pos.z,y,mounted:!!s.mounted,heading:s.mounted?.heading,speed:s.mounted?.vel};},target);
   const distance=Math.hypot(v.dx,v.dz);if(!Number.isFinite(distance))throw Error('Invalid path');if(distance<(Math.hypot(target.x-point.x,target.z-point.z)<3?1.8:v.mounted?1.1:.4))break;if(n%50===0)console.log('walk',target,distance.toFixed(1));
   if(n%25===0){leg.samples.push({seconds:(Date.now()-journeyStart)/1000,n,target,...v});save();}
   if(n===100)await capture(`route-${result.legs.length}-stall`);
   if(Math.abs(lastDistance-distance)<.04)stuck++;else stuck=0;lastDistance=distance;
   if(stuck>32){if(v.mounted&&recoveries++<2){console.log('Reverse around obstacle',recoveries);await control(['s'],2200);await control(['w',recoveries%2?'a':'d'],1200);stuck=0;continue;}if(replans<6){console.log('Replan around moving traffic',replans+1);return walk(point,{run,replans:replans+1});}throw Error('Walking collision at '+JSON.stringify({target,v}));}
   const f=-Math.sin(v.y)*v.dx-Math.cos(v.y)*v.dz,r=Math.cos(v.y)*v.dx-Math.sin(v.y)*v.dz;
   const keys=[];if(v.mounted){const err=Math.atan2(Math.sin(Math.atan2(v.dx,v.dz)-v.heading),Math.cos(Math.atan2(v.dx,v.dz)-v.heading));keys.push(v.speed>(Math.abs(err)>.4||distance<8?2:7)?'s':'w');if(Math.abs(err)>.1)keys.push(err>0?'a':'d');}else{if(Math.abs(f)>.03)keys.push(f>0?'w':'s');if(Math.abs(r)>.03)keys.push(r>0?'d':'a');if(run)keys.push('Shift');}
   // A straight, clear motorcycle leg holds the real throttle longer instead of
   // repeatedly releasing it during browser/CDP overhead. Turns and approaches
   // retain the short feedback interval; no clock, pose or progress is changed.
   const duration=distance<5?70:fast&&v.mounted&&distance>25&&keys.length===1?600:160;
   const magnitude=Math.max(Math.abs(f),Math.abs(r));await control(keys,duration,v.mounted?null:{forward:f/magnitude,right:r/magnitude});
   if(n===1199)throw Error('Route timeout');
  }
 }
 leg.seconds=(Date.now()-journeyStart)/1000-leg.startedSeconds;leg.arrived=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));save();
 await p.waitForTimeout(1200);await openStory();
}
async function indoor(x,z){await closePhone();for(let n=0;n<60;n++){const me=await p.evaluate(()=>{const s=__hp.interior.snapshot;return s?.people.find(p=>p.account_id==='solo')??s?.people.find(p=>p.account_id===__hp.net.status().account?.id)??s?.people[0];});if(!me)throw Error('No interior');if(me.x===x&&me.z===z)return;await p.getByRole('button',{name:me.x<x?'→':me.x>x?'←':me.z<z?'↓':'↑',exact:true}).click();await p.waitForTimeout(220);}throw Error('Interior movement timeout');}
try{
 if(online&&!existingGame)server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:Number(process.env.TOUR_GAME_PORT||11081),admin:Number(process.env.TOUR_ADMIN_PORT||11082)}});
 const auth=online&&!existingGame?await guest(server,'TourReal'):null;
 game=existingGame??await openGame({port:Number(process.env.TOUR_HTTP_PORT||11080),quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},qa:false,publicEntry:true,initialStorage:auth?{'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})}:priorStorage,extra:online?'&server='+encodeURIComponent(server.game):'',captureNetwork:true});p=game.pg;
 result.failedResponses=game.failedResponses;p.on('response',async response=>{if(response.status()>=400){let code;try{const body=await response.json();code=body.code??body.error;}catch{}console.log('HTTP',response.status(),new URL(response.url()).pathname,code??'');}});
 result.tier=game.tier;result.gpu=game.gpu;result.errors=game.errors;save();
 await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
 await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
 // A real guest can snooze the milestone reminder when it overlaps a phone control.
 await p.addLocatorHandler(p.locator(SAVE_REMINDER_SELECTOR),async()=>{
  await p.locator('.pc-save button').nth(1).click();
 });
 await openStory();const start=Date.now();journeyStart=start;let previous='';
 for(let iteration=0;iteration<800;iteration++){
  const state=await p.locator('#story3-panel').evaluate(el=>({...el.dataset,text:el.innerText}));
  const q=quests.find(q=>q.id===state.questId),s=q.steps.find(s=>s.id===state.stepId);
  console.log(state.questId,state.stepId,state.nodeId,state.status);
  if(previous!==q.id){result.chapters.push({id:q.id,seconds:(Date.now()-start)/1000});previous=q.id;save();if(await existingGame?.onChapter?.(q.id,{walk,openStory,closePhone}))continue;}
  if(state.status==='claimed'){if(q.id==='story.6.3'){result.complete=true;break;}await click('next');continue;}
  if(state.status==='done'){await click('claim');continue;}
  const actor=npcs.find(n=>n.id===(s?.target?.npcId??q.giver.npcId));
  if(['available','locked'].includes(state.status)){
   const target=actor.sceneAnchors?.[q.id]??actor.publicPoint;
   const position=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
   if(!['intro','stamp','fact','postcard','event'].includes(q.steps[0].kind)&&q.steps[0].marker!=='tour.message'&&!withinInteractionRadius(position,target,Math.min(4,q.steps[0].target?.radiusM??4)))await walk(target);
   await click('start');continue;
  }
  if(state.nodeId){const text=await p.locator('[data-story-dialogue=line]').innerText();await p.waitForTimeout(fast?300:Math.max(700,text.length/15*1000));await click('choice');continue;}
  if(['talk','goto'].includes(s.kind)){
   const point=actor.sceneAnchors?.[q.id]??actor.publicPoint;
   const position=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
   // An arrived rider need not drive into the NPC's collision hull. The real
   // interaction button/server still validates the configured target radius.
   const arrived=withinInteractionRadius(position,point,Math.min(s.kind==='talk'?4:50,s.target?.radiusM));
   if(s.target&&s.marker!=='tour.message'&&!q.id.startsWith('story.1.2')&&!await p.evaluate(()=>!!__hp.pState.sit)&&!arrived)await walk(point);
   if(s.kind==='goto')await p.waitForTimeout(1200); // Real accepted-position dwell, including immediately after starting a scene.
   await click(s.kind);continue;
  }
  if(['intro','stamp','fact','postcard'].includes(s.kind)){
   if(s.kind==='intro'&&await p.locator('[data-story-action="intro"]').count()===0)await walk(actor.sceneAnchors?.[q.id]??actor.publicPoint);
   await click(s.kind);
   if(s.kind==='intro'){await p.waitForTimeout(1000);await capture(`activity-${q.id}-${s.id}-intro`);await p.waitForTimeout(4500);}
   if(s.kind==='fact'){const d=p.locator('dialog[open]');await d.waitFor();await capture(`activity-${q.id}-${s.id}-fact`);await p.waitForTimeout(fast?300:Math.max(1200,(await d.innerText()).length/15*1000));await d.getByRole('button').last().click();}
   if(s.kind==='postcard'){const dialog=p.locator('dialog[open]');await dialog.locator('canvas').waitFor();const downloaded=p.waitForEvent('download');await dialog.getByRole('button',{name:'Lưu ảnh',exact:true}).click();const postcard=await downloaded;await postcard.saveAs(new URL(`postcard${label}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1'));result.postcardSaved=true;await p.screenshot({path:new URL(`real-postcard${label}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});await p.locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true}).click();}
   await p.locator(`[data-story-action="${s.kind}"]`).filter({hasText:'Ti\u1ebfp t\u1ee5c'}).waitFor({timeout:30000});
   (result.activities??=[]).push({questId:q.id,stepId:s.id,kind:s.kind,marker:s.marker,seconds:(Date.now()-start)/1000});save();
   await click(s.kind,{advance:true});continue;
  }
  const e=s.event,obs=s.match?.event;
  if(obs==='coach:camera'){await closePhone();if(mobile){const cdp=await p.context().newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:360,y:300}]});for(let x=360;x>=200;x-=10)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:300}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}else{await p.mouse.move(700,400);await p.mouse.down({button:'right'});await p.mouse.move(1050,400,{steps:20});await p.mouse.up({button:'right'});}await openStory();}
  else if(obs==='coach:walk')await walk(npcs.find(n=>n.id==='tour_toan').publicPoint);
  else if(obs==='coach:run')await walk(read('tour/places').breakfast,{run:true});
  else if(e==='hp3d:interior:entered'){await walk(read('tour/places').breakfast);await click('tour-interior');await p.waitForTimeout(1000);await openStory();}
  else if(e==='hp3d:interior:sat'){await indoor(7,8);await p.getByRole('button',{name:'Ngồi vào ghế',exact:true}).click();await openStory();}
  else if(e==='hp3d:food:eaten'){await closePhone();await p.getByRole('button',{name:'Ăn tại bàn',exact:true}).click();await p.waitForTimeout(8400);await openStory();}
  else if(e==='hp3d:wallet:paid'){await closePhone();await p.getByRole('button',{name:'Đứng dậy',exact:true}).click();await indoor(7,4);await p.getByRole('button',{name:'Trả tiền ở quầy',exact:true}).click();await p.waitForTimeout(500);await openStory();}
  else if(e==='hp3d:interior:left'){await indoor(2,7);await p.getByRole('button',{name:'Ra phố',exact:true}).click();await p.waitForTimeout(700);await openStory();}
  else if(obs==='coach:destination'){await click('tour-map');await openStory();}
  else if(obs==='coach:search'){await click('tour-map');await p.locator('#map2Search').fill('Lê Chân');await p.waitForTimeout(1000);await openStory();}
  else if(obs==='coach:follow')await walk(npcs.find(n=>n.id==='tour_hong').publicPoint);
  else if(e==='hp3d:photo-taken'){await app('photo');await p.locator('[data-coach="photo.open"]').click();await Promise.all([p.waitForEvent('download',{timeout:20000}),p.locator('[data-coach="photo.camera"]').click({timeout:10000})]);await p.locator('[data-coach="photo.back"]').click();await openStory();}
  else if(e==='hp3d:stamp-added'){await click('tour-stamps');await p.locator('[data-stamp="stamp.quanhoa"] button').click();await openStory();}
  else if(e==='hp3d:tour-ride-done'){await click('tour-ride');await p.waitForSelector('[data-tutorial-ride]');await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});await openStory();}
  else if(obs==='coach:motorbike'){await click('tour-motorbike');await p.waitForTimeout(1000);}
  else if(obs==='coach:red-light'){if(!await p.evaluate(()=>!!__hp.pState.mounted)){await app('contacts');await p.locator('[data-coach="contact.moto"]').click();await closePhone();}await walk({x:-1202,z:310});await walk(npcs.find(n=>n.id==='tour_thoa').publicPoint);}
  else if(obs==='vehicle:dismount')await click('tour-dismount');
  else if(obs==='quan:open'){await walk({x:-1061,z:210});await click('tour-cart');await p.locator('[data-coach="quan.name"]').fill('Bát đầu tiên');await p.locator('#phone select:has(option[value="banh_da_cua"])').selectOption('banh_da_cua');await p.locator('[data-coach="quan.open"]').click();await p.waitForTimeout(800);await openStory();}
  else if(e==='hp3d:quan:ingredients'){await click('tour-cart');await p.locator('[data-coach="quan.ingredients"]').click();await p.waitForTimeout(600);await openStory();}
  else if(obs==='quan:cooked'){await click('tour-cart');await p.locator('[data-coach="quan.cook"]').click();for(let i=0;i<3;i++)await p.locator('[data-coach="quan.prepare"]').click();await p.waitForTimeout(800);await openStory();}
  else if(e==='hp3d:quan:sale'){await p.waitForTimeout(30500);await click('tour-cart');await p.getByRole('button',{name:'Mời khách trong phố',exact:true}).click();await p.waitForTimeout(700);await openStory();}
  else if(e==='hp3d:contact:ride'){await click('tour-contact');const driver=npcs.find(n=>n.id==='tour_lam');await p.locator('#phone .social-row').filter({has:p.locator('strong',{hasText:driver.name.vi})}).click();await p.getByRole('button',{name:'Gọi xe',exact:true}).click();await openStory();}
  else if(obs==='seat:sat'){await walk({x:17.6,z:68.57});await click('tour-tea-seat');await p.waitForTimeout(700);}
  else if(obs==='life:cafe-drink'){if(!await p.evaluate(()=>!!__hp.pState.sit)){await closePhone();if(mobile)await p.locator('#ctxBtn').tap();else await p.keyboard.press('e');await openStory();}await click('tour-tea');}
  else if(e==='hp3d:talent:chosen'){await click('tour-talent');await p.getByRole('button',{name:'Chọn nhánh đầu',exact:true}).click();await openStory();}
  else throw Error('Unhandled real activity '+JSON.stringify(s));
  await click('event');save();
 }
 result.seconds=(Date.now()-start)/1000;assert.equal(result.complete,true);assert.deepEqual(result.errors,[]);
}catch(error){result.failure=error.stack;if(p){if(!online){const storage=await p.evaluate(()=>Object.fromEntries(['hp3d.quest3.v1','hp3d.quan.solo.v1','hp3d.talents.solo.v1','hp3d.phone.met.v1','hp3d.tour.breakfast.solo'].map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null)));fs.writeFileSync(localSave,JSON.stringify(storage));}result.state=await p.locator('#story3-panel').innerText().catch(()=>null);result.lastPose=await p.evaluate(()=>({position:{x:__hp.pState.pos.x,y:__hp.pState.pos.y,z:__hp.pState.pos.z},mounted:__hp.pState.mounted?{type:__hp.pState.mounted.type,heading:__hp.pState.mounted.heading,speed:__hp.pState.mounted.vel,r:__hp.pState.mounted.r}:null,traffic:(__hp.traffic?.agents||[]).map(v=>({x:v.x,y:v.y,z:v.z,h:v.h,type:v.type}))})).catch(()=>null);await p.screenshot({path:new URL(`real-failure${label}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});}throw error;}
finally{if(journeyStart){result.seconds=(Date.now()-journeyStart)/1000;result.chapterDurations=Array.from({length:6},(_,i)=>{const first=result.chapters.find(c=>c.id===`story.${i+1}.1`),next=result.chapters.find(c=>c.id===`story.${i+2}.1`);return {chapter:i+1,seconds:first?(next?.seconds??result.seconds)-first.seconds:null};});}save();if(game&&!existingGame)await game.close();if(server)await server.app.stop();}
return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await runRealTour();
