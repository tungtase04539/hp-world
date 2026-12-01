// Real touch movement and rendered actions; read-only catalog/geometry checks.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {questNpcPublicPoints} from '../../js/quest_mapbridge.js';
import {validateQuest} from '../../js/shared/quest3.js';
import {capturePhoneNet} from './ov5_net.mjs';
import {createDb} from '../../server/src/db/db.js';
import {APPROACH_RADII,FINAL_WAYPOINT_TOLERANCE,assertQuestArrival} from './optional_touch_geometry.mjs';

export function auditOptionalCatalog(){
 const read=n=>JSON.parse(fs.readFileSync(`content/dot3q/${n}.json`,'utf8'));
 const points=quest3PublicPoints(),actors=read('npcs').npcs;
 const npcs=questNpcPublicPoints(actors,Object.fromEntries(points.map(p=>[p.id,p])));
 const resolve=t=>t?.npcId?npcs[t.npcId]:points.find(p=>p.id===t?.landmarkId);
 const rows=[];
 for(const [family,count] of Object.entries({side:19,daily:30,weekly:8,season:6})){
  const quests=read(family).quests;assert.equal(quests.length,count);
  for(const q of quests){
   assert.equal(q.status,'live',q.id);
   assert.deepEqual(validateQuest(q,{npcIds:actors.map(n=>n.id),landmarkIds:points.map(p=>p.id)}),{ok:true,errors:[]},q.id);
   const targets=[{role:'giver',target:q.giver},...q.steps.flatMap(s=>[s,...(s.anyOf||[])]).map(s=>({role:s.kind,target:s.target??q.giver}))];
   for(const t of targets){const p=resolve(t.target);assert.ok(p?.public&&p.reachable,q.id+' reachable '+JSON.stringify(t));t.point=p;}
   rows.push({id:q.id,family,repeat:q.repeat,targets,rewards:q.rewards,validation:'PASS'});
  }
 }
 assert.equal(new Set(rows.map(r=>r.id)).size,63);
 return {sourceSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).trim(),rows,points,npcs,status:'PASS'};
}

export async function verifyRealOptional({p,out,fixture}){
 const audit=auditOptionalCatalog();
 const evidence={started:new Date().toISOString(),method:'390x844 touch joystick, real continuous movement from normal spawn, rendered quest controls, genuine HTTP authority and rewards. Local signed Auth only. No position/progress/reward/clock fixtures.',quests:[],http:[],movement:[],errors:[]};
 const save=()=>fs.writeFileSync(path.join(out,'optional-real.json'),JSON.stringify(evidence,null,2));save();
 const db=await createDb({driver:'pg',url:`postgres://postgres@127.0.0.1:${Number(process.env.ONLINE_VERIFY_PORT_BASE||13740)+2}/hp`,schema:'game',backgroundOnly:true,poolMax:1});
 const account=fixture.tokens[0].account.id;
 const durable=()=>db.tx(async q=>{
  await q.exec('SET TRANSACTION READ ONLY');
  return {claims:(await q.query("SELECT quest_id,status FROM game.quest_progress WHERE account_id=$1 AND quest_id NOT LIKE 'story.%' ORDER BY quest_id",[account])).rows,
   rewards:(await q.query("SELECT idempotency_key,source,amount,balance FROM game.wallet_ledger WHERE account_id=$1 AND source='quest' ORDER BY id",[account])).rows};
 });
 p.on('pageerror',e=>{evidence.errors.push(e.message);save();});
 await p.route('**/tools/qa/tour_navigation.mjs',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(new URL('./tour_navigation.mjs',import.meta.url),'utf8')}));
 await capturePhoneNet(p);
 const resolve=t=>t?.npcId?audit.npcs[t.npcId]:audit.points.find(p=>p.id===t?.landmarkId);
 const panel=p.locator('#story3-panel');
 const state=async()=>{const r=await p.evaluate(()=>ov5FeatureNet.quest3.sync());assert.equal(r.ok,true);return r.data;};
 const close=()=>p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
 const open=async()=>{
  await p.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('quests',{story:true}));
  await panel.waitFor({state:'visible'});
 };
 // The demo feedback coach may reopen while a long touch walk is in flight.
 // Keep the QA-only overlay dismissed between locator actions as well as when
 // Playwright detects it; otherwise it can intercept the real quest controls.
 await p.evaluate(() => {
  window.__ov9a2DismissFeedback = setInterval(() => {
   const dialog = document.getElementById('demoFeedbackDialog');
   if (dialog?.open) dialog.close();
  }, 100);
 });
 await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'), async () => {
  await p.evaluate(() => document.getElementById('demoFeedbackDialog')?.close());
 });
 // A fresh optional-quest account can show the resident coach over the
 // joystick. It is a normal player-facing "Later" action, so dismiss it
 // through its real control before movement and whenever it reappears.
 await p.addLocatorHandler(p.locator('.pc-save:not([hidden])'),()=>p.locator('.pc-save button').nth(1).tap());
 async function dismissTouchOverlays(){
  await p.evaluate(() => {
   const visible=e=>!!e && !e.hidden && !!e.getClientRects().length;
   const rotate=document.getElementById('rotateHint');
   if(visible(rotate))document.getElementById('rotateDismiss')?.click();
   const later=[...document.querySelectorAll('#resident-coach [data-coach="resident.later"]')].find(visible);
   if(later)later.click();
  });
  await p.waitForTimeout(100);
 }
 async function touch(right,forward,ms){
  await dismissTouchOverlays();
  const cdp=await p.context().newCDPSession(p),origin={x:95,y:754};
  try{
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...origin}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:origin.x+right*60,y:origin.y-forward*60}]});
   await p.waitForTimeout(ms);
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 }
 async function touchProbe(){
  await dismissTouchOverlays();
  const cdp=await p.context().newCDPSession(p),origin={x:95,y:754};
  await p.evaluate(() => { window.__ov9a2PointerProbe = []; if (!window.__ov9a2PointerProbeBound) { window.__ov9a2PointerProbeBound = true; document.addEventListener('pointerdown', e => window.__ov9a2PointerProbe.push({type:e.pointerType,id:e.pointerId,x:e.clientX,y:e.clientY,target:e.target?.id||e.target?.className||e.target?.tagName}), true); document.addEventListener('pointermove', e => window.__ov9a2PointerProbe.push({move:true,type:e.pointerType,id:e.pointerId,x:e.clientX,y:e.clientY}), true); } });
  try{
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...origin}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:origin.x,y:origin.y-60}]});
   await p.waitForTimeout(400);
   return await p.evaluate(()=>({input:{forward:__hp.input?.forward,right:__hp.input?.right,isTouch:__hp.input?.isTouch},pose:{x:__hp.pState.pos.x,z:__hp.pState.pos.z},element:(()=>{const e=document.elementFromPoint(95,754);return {id:e?.id||'',className:e?.className||'',tag:e?.tagName||''};})(),pointers:window.__ov9a2PointerProbe}));
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 }
 async function walk(point,attempt=0){
  await dismissTouchOverlays();
  await close();
  if(!evidence.touchProbe){evidence.touchProbe=await touchProbe();save();}
  // NPC givers can publish the same point as a landmark. The point is
  // authoritative, but its centre may be inside the NPC collision hull.
  // Approach through a nearby free pose within the interaction radius while
  // retaining the original point for the arrival assertion.
  const goal=await p.evaluate(({point,radii})=>{
   const free=(x,z)=>{if(__hp.gh(x,z)<.4||__hp.footprints.blocked(x,z))return false;const q={x,z};__hp.world.resolveCollisions(q,.65);return Math.hypot(q.x-x,q.z-z)<.1;};
   for(const radius of radii)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=point.x+Math.cos(a)*radius,z=point.z+Math.sin(a)*radius;if(free(x,z))return {x,z};}
   return point;
  },{point,radii:APPROACH_RADII});
  const before=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
  const route=await p.evaluate(async point=>{
   const rough=(await import('/js/map2/index.js')).previewRoute(point)?.points;
   const direct=Math.hypot(point.x-__hp.pState.pos.x,point.z-__hp.pState.pos.z)<120;
   return (await import('/tools/qa/tour_navigation.mjs')).planWalkingRoute(direct?[point]:[...(rough||[]).map(v=>({x:v[0],z:v[1]})),point],__hp);
  },goal);
  let stuck=0,last=Infinity;
  for(const target of route){
   for(let n=0;n<1800;n++){
    const v=await p.evaluate(t=>({dx:t.x-__hp.pState.pos.x,dz:t.z-__hp.pState.pos.z,y:__hp.camYaw()}),target);
    const distance=Math.hypot(v.dx,v.dz),final=target===route.at(-1);
    if(distance<(final?FINAL_WAYPOINT_TOLERANCE:.45))break;
    stuck=Math.abs(last-distance)<.04?stuck+1:0;last=distance;
    if(stuck>32){if(attempt<6)return walk(point,attempt+1);throw Error('Touch route stuck '+JSON.stringify({point,target,v}));}
    if(n===1799)throw Error('Touch route timeout '+JSON.stringify({point,target,v}));
    const f=-Math.sin(v.y)*v.dx-Math.cos(v.y)*v.dz,r=Math.cos(v.y)*v.dx-Math.sin(v.y)*v.dz,m=Math.max(Math.abs(f),Math.abs(r));
    await touch(r/m,f/m,distance<5?70:160);
   }
  }
  await p.waitForTimeout(1600);
  const after=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
  // The trusted world adapter requires <=4m even when content authors a
  // larger radius. Keep a strict margin; never relax server acceptance.
  assertQuestArrival(point,after);
  // Allow the final real movement snapshots to reach the authority before
  // issuing the quest intent; otherwise a valid local pose can race the
  // server's accepted-position check.
  await p.waitForTimeout(3500);
  evidence.movement.push({before,target:point,after,input:'touch',replans:attempt});save();await open();
 }
 async function select(id){
  await open();
  for(let n=0;n<5;n++){
   await panel.locator('.u3-story-picker').evaluate(e=>e.open=true);await panel.locator(`[data-story-select="quest"][data-quest-id="${id}"]`).click();
   await p.waitForTimeout(700);
   if(await panel.getAttribute('data-quest-id')===id)return;
  }
  throw Error('Notebook cannot select '+id);
 }
 async function command(id,kind,option){
  const l=panel.locator(`[data-story-action="${kind}"]${option?`[data-option-id="${option}"]`:''}:visible:enabled`).first();
  // Arrival can advance a goto step on the server while the notebook is
  // still rendering the next step. Let the caller resync instead of waiting
  // on a button that has already disappeared.
  if(!(await l.count())){await p.waitForTimeout(1000);return null;}
  const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/v1/quest3/intent')&&r.request().postDataJSON()?.targetId===id&&r.request().postDataJSON()?.kind===kind,{timeout:20000}),l.tap({timeout:15000})]);
  const body=await r.json();evidence.http.push({quest:id,kind,option,status:r.status(),data:body});save();assert.equal(r.status(),200,JSON.stringify(body));await p.waitForTimeout(700);return body;
 }
 try{
  assert.deepEqual(p.viewportSize(),{width:390,height:844});
  // Check every authored target against the actually rendered collision world.
  const unique=new Map(audit.rows.flatMap(q=>q.targets).map(t=>[JSON.stringify(t.target),t.point]));
  audit.geometry=await p.evaluate(async targets=>{
   const {previewRoute}=await import('/js/map2/index.js');
   return targets.map(([key,point])=>{
    const free=(x,z)=>{if(__hp.gh(x,z)<.4||__hp.footprints.blocked(x,z))return false;const p={x,z};__hp.world.resolveCollisions(p,.65);return Math.hypot(p.x-x,p.z-z)<.1;};
    let approach=null;
    for(const radius of [0,1,2,3]){for(let n=0;n<16;n++){const a=n*Math.PI/8,x=point.x+Math.cos(a)*radius,z=point.z+Math.sin(a)*radius;if(free(x,z)){approach={x,z};break;}}if(approach)break;}
    const route=approach&&previewRoute(approach)?.points;
    return {target:JSON.parse(key),point,approach,mapRoutePoints:route?.length??0,reachable:!!approach&&!!route?.length};
   });
  },[...unique]);
  fs.writeFileSync(path.join(out,'optional-catalog.json'),JSON.stringify(audit,null,2));
  assert.ok(audit.geometry.every(t=>t.reachable),'catalog target geometry '+JSON.stringify(audit.geometry.filter(t=>!t.reachable)));
  // Minimal real journeys cover all five objective kinds and day/week cycles.
  const ids=['side.opera','side.d4.3','daily.d4.3','weekly.d4.3'];
  for(const id of ids){
   const q=JSON.parse(fs.readFileSync(`content/dot3q/${id.split('.')[0]}.json`)).quests.find(q=>q.id===id);
   console.log('Real touch optional',id);await walk(resolve(q.giver));await select(id);await command(id,'start');
   const row={id,objectives:[],started:new Date().toISOString()};evidence.quests.push(row);save();
   let done=false;
   for(let guard=0;guard<60;guard++){
    const current=(await state()).progress.find(x=>x.questId===id&&x.status!=='claimed');assert.ok(current,id+' current');
    if(current.status==='done'){done=true;break;}
    const step=q.steps.find(s=>s.id===current.stepId);assert.ok(step,id+' step');
    const dialogue=current.choices?.dialogue;
    if(dialogue?.nodeId){
     await walk(resolve(dialogue.target));await select(id);await command(id,'choice');continue;
    }
    const branch=step.anyOf?.find(b=>b.kind==='goto')??step;
    await walk(resolve(branch.target??q.giver));await select(id);
    const arrived=(await state()).progress.find(x=>x.questId===id&&x.status!=='claimed');
    row.objectives.push({kind:branch.kind,step:step.id,arrival:await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z})),automatic:arrived?.stepId!==current.stepId||arrived?.status!==current.status});save();
    if(arrived?.stepId!==current.stepId||arrived?.status!==current.status)continue;
    const option=branch.kind==='photo'?'read_board':branch===step?undefined:`branch.${branch.id}`;
    await command(id,branch.kind,option);
   }
   assert.ok(done,id+' complete');await p.screenshot({path:path.join(out,`real-${id}.png`)});
   const paid=await command(id,'claim');assert.ok(paid.progress.some(x=>x.questId===id&&x.status==='claimed'));row.rewards=q.rewards;
   row.durable=await durable();assert.ok(row.durable.claims.some(c=>c.quest_id===id&&c.status==='claimed'));
   if(q.rewards.money)assert.equal(Number(row.durable.rewards.find(r=>r.idempotency_key.includes(':'+id+':'))?.amount),q.rewards.money);
   row.status='PASS';save();
  }
  const before=(await state()).progress.filter(q=>ids.includes(q.questId));
  await p.reload();await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('startBtn')?.click();});await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:60000});
  await capturePhoneNet(p);const after=(await state()).progress.filter(q=>ids.includes(q.questId));
  assert.deepEqual(after,before);await open();await select(ids.at(-1));await p.screenshot({path:path.join(out,'optional-reloaded.png')});
  evidence.reloadPreservesClaims=true;evidence.finalDurable=await durable();assert.equal(evidence.finalDurable.rewards.reduce((sum,r)=>sum+Number(r.amount),0),7500);assert.deepEqual(evidence.errors,[]);evidence.status='PASS';
 }catch(e){evidence.status='FAIL';evidence.failure=e.stack;evidence.lastState=await panel.evaluate(e=>({...e.dataset,text:e.innerText})).catch(()=>null);evidence.pose=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z})).catch(()=>null);await p.screenshot({path:path.join(out,'optional-failure.png')}).catch(()=>{});throw e;}
 finally{await p.evaluate(() => { if (window.__ov9a2DismissFeedback) clearInterval(window.__ov9a2DismissFeedback); }).catch(() => {});await db.close();evidence.finished=new Date().toISOString();save();}
}
