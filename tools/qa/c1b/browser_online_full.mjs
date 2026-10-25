import {monitor} from './monitor.mjs';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withOnlineFixture } from './online_fixture.mjs';
import { buildRoadGraph } from '../../../js/roadgraph.js';
import { ROADS_DT } from '../../../js/mapdata.js';
import { openGame } from '../../../tools/qa/launch.mjs';
const out=new URL('file:///C:/Users/Admin/hp-world-work/phaseD/c1b-evidence/'), quality=process.argv[2]??'full';
const human=process.argv.includes('--human');
const timing={movementMs:0,readingMs:0,reactionMs:0,courierWaitMs:0};
const resume=false?JSON.parse(fs.readFileSync(new URL('browser_tutorial-full.json',out),'utf8')):null;
let initialStorage=null;
if(resume?.lastSave){const payload=JSON.stringify(resume.lastSave);let hash=2166136261;for(let i=0;i<payload.length;i++)hash=Math.imul(hash^payload.charCodeAt(i),16777619);
initialStorage={'hp3d.quest3.v1':JSON.stringify({version:1,payload,checksum:(hash>>>0).toString(16).padStart(8,'0')})};}
let fixture,who;
const result={http:[],online:true,quality,mode:human?'human_pace':'functionality',timing,scenarios:[],journey:{status:'running',steps:[]},online:{status:'running'},age12to13:{status:'running'},method:'Real renderer and collider movement through input.setJoystick, 500 ms navigation samples; practice buttons and existing E interactions. No position writes, skip or complete API. Elapsed wall time starts at loaded T0 and includes actual walking, reading and courier time; no padding to force duration window.'};
let navigationTarget=null,positionTimer;let g;const http=spawn('python',['-m','http.server','9740','--bind','127.0.0.1'],{cwd:fileURLToPath(new URL('../../../',import.meta.url)),stdio:'ignore',windowsHide:true});await new Promise(r=>setTimeout(r,700));
const save=async()=>{
 const row=await fixture.app.db.one('SELECT step,skipped,finished,started_at,completed_at,starter_granted_at FROM onboarding WHERE account_id=$1',[who.account.id]);
 const money=await fixture.app.db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[who.account.id]);
 const items=await fixture.app.db.query('SELECT item_id FROM account_entitlements WHERE account_id=$1',[who.account.id]);
 return row?{onboarding:{...row,step:row.finished?null:'T'+row.step,skipped:Array.from({length:14},(_,i)=>i).filter(i=>row.skipped&(1<<i)).map(i=>'T'+i)},wallet:money?.balance??0,entitlements:items.rows.map(r=>r.item_id)}:null;
};
const snap=async(name)=>g.pg.screenshot({path:fileURLToPath(new URL(name+'.png',out))});
const wait=ms=>g.pg.waitForTimeout(ms);
async function dismissOptional() {
 for(let i=0;i<4;i++){
  const dialog=g.pg.locator('dialog[open]').last();if(!await dialog.count())return;
  const close=dialog.getByRole('button',{name:/^(Đóng|Close)$/}).last();if(!await close.count())return;
  await close.click();await wait(150);
 }
}

async function input(x,y){await g.pg.evaluate(async ([x,y])=>(await import('./js/input.js')).setJoystick(x,y),[x,y]);}
async function pos(){return g.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z,yaw:__hp.camYaw()}));}
async function detour(target){return g.pg.evaluate(async target=>{
 const {groundHeight}=await import('./js/terrain.js');const start=__hp.pState.pos,cell=2;
 const x0=Math.floor((Math.min(start.x,target.x)-80)/cell)*cell,z0=Math.floor((Math.min(start.z,target.z)-80)/cell)*cell;
 const width=Math.ceil((Math.abs(start.x-target.x)+160)/cell),height=Math.ceil((Math.abs(start.z-target.z)+160)/cell);
 const point=id=>({x:x0+(id%width)*cell,z:z0+Math.floor(id/width)*cell});
 const idOf=p=>Math.round((p.x-x0)/cell)+Math.round((p.z-z0)/cell)*width;
 const source=idOf(start),goal=idOf(target),cache=new Map();
 function free(id){if(cache.has(id))return cache.get(id);const p=point(id);if(id<0||id>=width*height)return false;
  const q={...p,y:groundHeight(p.x,p.z)};const valid=q.y>1.2&&!__hp.footprints.blocked(p.x,p.z);if(valid)__hp.world.resolveCollisions(q,1.0);
  const yes=valid&&Math.hypot(q.x-p.x,q.z-p.z)<.05;cache.set(id,yes);return yes;}
 const distance=id=>{const p=point(id);return Math.hypot(p.x-target.x,p.z-target.z);};
 const costs=new Map([[source,0]]),prev=new Map(),open=new Set([source]);let final=null;
 for(let count=0;open.size&&count<15000;count++){
  let current;let best=Infinity;for(const n of open){const f=costs.get(n)+distance(n);if(f<best){best=f;current=n;}}
  open.delete(current);if(distance(current)<1.5){final=current;break;}
  const cx=current%width,cz=Math.floor(current/width);
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   if(cx+dx<0||cx+dx>=width||cz+dz<0||cz+dz>=height)continue;const n=current+dx+dz*width;
   if(!free(n)||(dx&&dz&&(!free(current+dx)||!free(current+dz*width))))continue;
   const value=costs.get(current)+cell*Math.hypot(dx,dz);if(value<(costs.get(n)??Infinity)){costs.set(n,value);prev.set(n,current);open.add(n);}
  }
 }
 if(final===null)throw new Error('No collider-free pedestrian path');
 const path=[];for(let n=final;n!==source;n=prev.get(n))path.push(point(n));path.reverse();
 const compressed=[];let from={x:start.x,z:start.z},i=0;
 function clear(a,b){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.8);for(let k=1;k<=n;k++){const p={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n};const q={...p,y:2};__hp.world.resolveCollisions(q,1.0);if(Math.hypot(q.x-p.x,q.z-p.z)>.05||__hp.footprints.blocked(p.x,p.z))return false;}return true;}
 while(i<path.length){let j=i;while(j+1<path.length&&clear(from,path[j+1]))j++;compressed.push(path[j]);from=path[j];i=j+1;}return compressed;
 },target);}
async function move(target,run=false,replan=true){navigationTarget={x:target.x,z:target.z};
 if(await g.pg.evaluate(()=>!!__hp.pState.sit)){await g.pg.keyboard.press('KeyE');await wait(700);}
 let stuck=0,bestRemaining=Infinity,last=await pos(),started=Date.now();
 try{while(Date.now()-started<600000){const p=await pos(),dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);if(d<1.7)return;
   const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=-fz,rz=fx,m=run?1:.8;
   await input((dx*rx+dz*rz)/d*m,(dx*fx+dz*fz)/d*m);const movingAt=Date.now();await wait(500);timing.movementMs+=Date.now()-movingAt;
   const q=await pos();const remaining=Math.hypot(target.x-q.x,target.z-q.z);if(remaining<bestRemaining-.3){bestRemaining=remaining;stuck=0;}else stuck++;last=q;
   if(stuck>=10){if(replan){await input(0,0);const path=await detour(target);console.log('DETOUR',path.length,target.x,target.z);for(const point of path)await move(point,run,false);await move(target,run,false);return;}throw new Error('Collider/path blocked '+JSON.stringify({target,position:q}));}
 }throw new Error('Navigation exceeded 600 seconds');}finally{await input(0,0);}}
const graph=buildRoadGraph(ROADS_DT);
async function roadMove(target){
 const start=await pos(), nearest=p=>graph.nodes.reduce((best,n,i)=>Math.hypot(n.x-p.x,n.z-p.z)<best.d?{i,d:Math.hypot(n.x-p.x,n.z-p.z)}:best,{i:0,d:Infinity}).i;
 const from=nearest(start),to=nearest(target),cost=new Map([[from,0]]),previous=new Map(),open=new Set([from]);
 while(open.size){let node=[...open].reduce((a,b)=>cost.get(a)<cost.get(b)?a:b);open.delete(node);if(node===to)break;
  for(const code of graph.nodes[node].out){const edge=graph.edges[code>>1],next=code&1?edge.a:edge.b,value=cost.get(node)+edge.L;
   if(value<(cost.get(next)??Infinity)){cost.set(next,value);previous.set(next,{node,code});open.add(next);}}
 }
 if(from!==to&&!previous.has(to))throw new Error('No public road route');
 const edges=[];let node=to;while(node!==from){const p=previous.get(node);edges.push(p.code);node=p.node;}edges.reverse();
 await move(graph.nodes[from]);
 for(const code of edges){const e=graph.edges[code>>1],reverse=code&1;for(let j=1;j<e.xs.length;j++){const k=reverse?e.xs.length-1-j:j;await move({x:e.xs[k],z:e.zs[k]});}}
 await move(target);
}
async function jobEvidence(label){const row=await fixture.app.db.one("SELECT offer_id,job_id,status,route,accepted_at,expires_at FROM job_contracts WHERE account_id=$1 AND job_id='shipper' ORDER BY accepted_at DESC NULLS LAST LIMIT 1",[who.account.id]);const session=fixture.app.get('sessions').byAccount.get(who.account.id);const proof=row?fixture.app.get('quest3World').verifyJob(who.account.id,row):null;const ctx=await fixture.app.get('quest3Authority').context(who.account.id);result.jobEvidence??=[];result.jobEvidence.push({label,at:new Date().toISOString(),guard:{canPlay:ctx?.canPlay,dailyLimitReached:ctx?.dailyLimitReached,jobIdleMs:ctx?.jobIdleMs},contract:row?{jobId:row.job_id,status:row.status,acceptedAt:row.accepted_at,expiresAt:row.expires_at,route:row.route}:null,proof,position:session?.entity?{x:session.entity.x,z:session.entity.z}:null,corrEpoch:session?.corrEpoch});}
async function rideTo(destination){
 await click('ride');await g.pg.waitForSelector('[data-tutorial-ride]',{timeout:10000});
 await wait(7000);await snap('ride-'+(await save()).onboarding.step);
 if(['T11','T13'].includes((await save()).onboarding.step)){fixture.disconnect(who);await wait(1000);await g.pg.waitForFunction(()=>__hp.net?.status()?.conn==='live',{timeout:45000});result.scenarios.push({name:'reconnect_during_scripted_ride',status:'reconnected'});}
 let nearFinishDisconnect;
 if((await save()).onboarding.step==='T13')nearFinishDisconnect=setTimeout(()=>{try{fixture.disconnect(who);result.scenarios.push({name:'reconnect_near_ride_finish',status:'disconnected'});}catch{}},65000);
 try{await g.pg.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:95000});}finally{clearTimeout(nearFinishDisconnect);}
 await wait(2000);const p=await pos();if(Math.hypot(p.x-destination.x,p.z-destination.z)>4)throw Error('Ride did not reach destination '+JSON.stringify(p));
}
async function click(action){if(human){await wait(2000);timing.reactionMs+=2000;}await g.pg.locator(`[data-practice-action="${action}"]`).click({timeout:7000});await wait(1000);}
async function expect(next){const start=Date.now();while(Date.now()-start<15000){if((await save())?.onboarding.step===next)return;await wait(500);}throw new Error('Server step did not reach '+next);}
await withOnlineFixture(async f=>{fixture=f;who=f.minor;result.fixtureResumed=f.resumed;
initialStorage={'hp3d.server':f.origin,'hp3d.mp.v1':JSON.stringify({[f.origin]:{refreshToken:who.refreshToken,account:who.account}})};
try{
 g=await openGame({port:9740,quality,initialStorage,extra:'&quest3=1&server='+encodeURIComponent(fixture.origin),viewport:{width:1366,height:900}});
 await monitor(g,new URL('online-stack.json',out));
 g.pg.on('response',async r=>{if(!/\/v1\/(?:jobs3|quest3\/ride)/.test(r.url()))return;try{const b=await r.json();result.http.push({path:new URL(r.url()).pathname,status:r.status(),error:b.error,accepted:b.accepted,finished:b.finished,rideStatus:b.status,skipped:b.skipped,startedAt:b.startedAt,completedAt:b.completedAt});}catch{}});positionTimer=setInterval(async()=>{try{const position=await pos();fs.writeFileSync(new URL('online_live_position.json',out),JSON.stringify({at:new Date().toISOString(),position,navigationTarget,remaining:navigationTarget?Math.hypot(position.x-navigationTarget.x,position.z-navigationTarget.z):null},null,2));}catch{}},60000);positionTimer.unref();result.tier=g.tier;result.gpu=g.gpu;result.age12to13.chat=await g.pg.evaluate(()=>__hp.net?.chatModeState());if(resume){result.resumedFromActualRun={startedAt:resume.journey.startedAt,completedSteps:resume.journey.steps};}
 await g.pg.waitForFunction(()=>__hp.net?.status()?.conn==='live',{timeout:45000});await g.pg.waitForSelector('.dot3q-onboarding:not([hidden])',{timeout:30000});
 const points=await g.pg.evaluate(async()=>{const {LANDMARKS}=await import('./js/landmarks.js');const {BENCHES}=await import('./js/shared/benches.js');return {station:LANDMARKS.find(p=>p.id==='station'),postoffice:LANDMARKS.find(p=>p.id==='postoffice'),quanhoa:LANDMARKS.find(p=>p.id==='quanhoa'),tea:(await import('./js/quest_mapbridge.js')).questNpcPublicPoints((await (await fetch('./content/dot3q/npcs.json')).json()).npcs,Object.fromEntries(LANDMARKS.map(p=>[p.id,p]))).yen_tra,bench:BENCHES.find(p=>p.id==='ga-stone')};});
 result.points=points;result.scenarios.push({name:resume?'resume_actual_save':'newcomer_guest_age12_13_online',status:(await save()).onboarding.step===(resume?.lastSave?.onboarding.step??'T0')?'passed':'failed'});
 const station=points.station,offset=(x,z)=>({x:station.x+x,z:station.z+z});
 const priorFile=new URL('browser_online_full-human-lite.json',out),prior=fixture.resumed&&fs.existsSync(priorFile)?JSON.parse(fs.readFileSync(priorFile,'utf8')):null;const start=fixture.resumed?Date.parse((await save()).onboarding.started_at):Date.now();result.journey.startedAt=new Date(start).toISOString();if(prior){result.journey.steps=[...prior.journey.steps];Object.assign(timing,prior.timing);result.priorFailure={error:prior.journey.error,elapsedSeconds:prior.journey.elapsedSeconds};result.resumeGapSeconds=(Date.now()-start)/1000-prior.journey.elapsedSeconds;}
 const actions={
 T0:async()=>move(offset(24,0)),
 T1:async()=>click('appearance'),
 T2:async()=>{await move(station);await move(offset(30,0),true);},
 T3:async()=>{await move(station);await click('read_sign');await wait(1200);await click('read_sign');},
 T4:async()=>{await click('open_directions');await click('pin_guide');},
 T5:async()=>{await move(offset(6,4));await click('talk');await move(points.bench);await g.pg.keyboard.press('KeyE');await wait(1500);},
 T6:async()=>{await g.pg.keyboard.press('KeyE');await g.pg.keyboard.press('KeyV');await g.pg.locator('#wheelRing .wheelSec').nth(6).click();await g.pg.locator('#wheelGrid [data-emote="1"]').click({timeout:7000});},
 T7:async()=>{await move(station);await move(offset(24,0));},
 T8:async()=>{await move(station);for(const [x,z]of [[12,8],[24,0],[12,-8],[0,0],[24,0]])await move(offset(x,z));for(const a of ['slow','stop','helmet'])await click('answer_'+a);},
 T9:async()=>{await move(station);await move(offset(24,0));await move(offset(32,0));await wait(1200);},
 T10:async()=>{
   await click('orders');const row=g.pg.locator('.dot3q-menu p').filter({hasText:/^Shipper/});
   await row.locator('xpath=following-sibling::button[1]').click({timeout:15000});await wait(1000);
   await g.pg.keyboard.press('Escape');await move(station);await wait(1800);await roadMove(points.postoffice);await wait(1800);
   fixture.disconnect(who);await wait(3000);await g.pg.waitForFunction(()=>__hp.net?.status()?.conn==='live',{timeout:45000});result.scenarios.push({name:'reconnect_with_accepted_shipper',status:'reconnected'});await jobEvidence('before_finish');await g.pg.locator('#btnQuest3').click();await wait(1000);
   await g.pg.locator('.dot3q-menu p').filter({hasText:/^Shipper/}).locator('xpath=following-sibling::button[1]').click({timeout:15000});
   await wait(1500);await g.pg.keyboard.press('Escape');
 },
 T11:async()=>{await rideTo(points.tea);await click('voucher');},
 T12:async()=>click('greet'),
 T13:async()=>{await rideTo(station);await wait(1200);await g.pg.keyboard.press('KeyE');await wait(1200);if(await g.pg.locator('#infoClose').isVisible()){if(human){await wait(2000);timing.reactionMs+=2000;}await g.pg.locator('#infoClose').click();}await click('passport');},
 };
 for(let i=Number((await save()).onboarding.step?.slice(1)??14);i<14;i++){
  await dismissOptional();const step='T'+i,before=await save();if(before.onboarding.step!==step)throw new Error('Unexpected step '+JSON.stringify(before.onboarding));
  const begin=Date.now();console.log('START',step,new Date(begin).toISOString());let words=0,readingMs=0;if(human){words=(await g.pg.locator('.dot3q-onboarding').innerText()).trim().split(/\s+/).length;readingMs=Math.ceil(words/180*60000);await wait(readingMs);timing.readingMs+=readingMs;}await actions[step]();await expect(i===13?null:'T'+(i+1));
  console.log('PASS',step,(Date.now()-begin)/1000);result.journey.steps.push({step,seconds:(Date.now()-begin)/1000,words,readingMs});await snap('tutorial-'+step);
  fs.writeFileSync(new URL('online_journey_progress.json',out),JSON.stringify({...result,currentSave:await save()},null,2));
  const stop=new URL('online_stop_after.txt',out);if(fs.existsSync(stop)&&fs.readFileSync(stop,'utf8').trim()===step){result.journey.status='controlled_stop';result.journey.scope='through '+step;break;}
  if(i===4){const before=await save();fixture.disconnect(who);await wait(7000);await g.pg.waitForFunction(()=>__hp.net?.status()?.conn==='live',{timeout:45000});const after=await save();result.scenarios.push({name:'disconnect_midjourney',status:after.onboarding.step===before.onboarding.step?'passed':'failed'});}
 }
 const final=await save();result.journey={...result.journey,status:result.journey.status==='controlled_stop'?'controlled_stop':final.onboarding.finished?'passed':'failed',elapsedSeconds:(Date.now()-start)/1000,skipped:final.onboarding.skipped,wallet:final.wallet,entitlements:final.entitlements};
 result.finalSave=final;result.journey.completedAt=new Date().toISOString();result.journey.within20to30=result.journey.elapsedSeconds>=1200&&result.journey.elapsedSeconds<=1800;
}catch(error){result.journey.status='failed';result.journey.error=error.stack;try{await jobEvidence('failure');}catch{}try{result.lastSave=await save();await snap('tutorial-failure');}catch{}}
finally{clearInterval(positionTimer);try{const r=await fetch(fixture.origin.replace(':9741',':9742')+'/admin/api/quest3/metrics?days=7',{headers:{authorization:'Bearer '+fixture.app.config.secrets.adminToken}});const b=await r.json();result.adminMetricsStatus=r.status;fs.writeFileSync(new URL('online-full-metrics-history.json',out),JSON.stringify(b,null,2));}catch(e){result.adminMetricsUnavailable=e.message;}result.online.status=result.journey.status;result.age12to13.status=result.journey.status;http.kill();if(result.journey.startedAt)result.journey.elapsedSeconds=(Date.now()-Date.parse(result.journey.startedAt))/1000;if(g){result.errors=g.errors;try{await input(0,0);}catch{}await g.close();}fs.writeFileSync(new URL('browser_online_full-'+(human?'human-':'')+quality+'.json',out),JSON.stringify(result,null,2));}
}).finally(()=>http.kill());
if(result.journey.status!=='passed')process.exitCode=1;
