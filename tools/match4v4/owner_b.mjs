// Local Metal review only. No publication or external network. Fixture accounts
// and their local tickets live only in PGlite memory and are never in receipts.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {acquireGpu,gpuChromeArgs} from '../qa/gpulock.mjs';
import {PW_URL} from '../qa/pw.mjs';
import {serve} from './b1_plan.mjs';
import {dismissTourCoach} from '../qa/tour_cleanup.mjs';
import {fixtureIdentity,until} from './bot_c.mjs';
import {bootTestServer,openWs} from '../../server/test/helpers/client.mjs';
import {FEATURES} from '../../server/src/main.js';
import {register} from '../../server/src/game/match4v4/index.js';
import {Writer,encodeHello,encodeReady,encodeAction,encodeMatchInput,encodePing,decodeS2C} from '../../js/shared/codec.js';
import {CAPS,ACTION,EVENT,PROTO_VERSION,S2C} from '../../js/shared/protocol.js';
import {M4_IN as I,M4_OUT as O} from '../../js/shared/match4v4/consts.js';
import {PK,packOrder,packAim,unpackPenalty,resolveKick,pointBox} from '../../js/shared/match4v4/penalty.js';
import {fromLo32} from '../../js/shared/match4v4/wire.js';
const args=process.argv.slice(2),option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const OUT=path.resolve(option('--out','/Users/macstudio/hp-world-work/jobs-out/LT4V4B/owner')),tier=+option('--tier','1'),metricsOnly=args.includes('--metrics'),noVideo=args.includes('--no-video'),statsOnly=args.includes('--stats-only');
const TMP=path.resolve('/Users/macstudio/hp-world-work/tmp/LT4V4B/owner-'+tier+'-'+process.pid);
fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(TMP,{recursive:true});process.env.TMPDIR=TMP;
const receipt={tier,platform:process.platform,arch:process.arch,stills:[],errors:[],httpErrors:[],metrics:[],frames:[],events:[],notes:['One rendered websocket human, three Node websocket humans, four seeded NPCs.','QA transport adapter, not a production PARTY/history/remote-rig integration claim.'],
 sourceHashes:Object.fromEntries(['js/shared/match4v4/field.js','js/shared/match4v4/penalty.js','js/match4v4/pitch_goals.js','js/match4v4/modes/penalty.js','js/match4v4/client.js','js/match4v4/view.js','server/src/game/match4v4/modes/penalty.js','server/src/game/match4v4/placement.js','server/src/game/match4v4/runtime.js','tools/match4v4/owner_b.mjs'].map(p=>[p,createHash('sha256').update(fs.readFileSync(p)).digest('hex')]))};
const save=()=>fs.writeFileSync(path.join(OUT,'capture-t'+tier+'.json'),JSON.stringify(receipt,null,2)+'\n');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function jpegSize(bytes){
 for(let offset=2;offset+9<bytes.length;){
  if(bytes[offset++]!==255)throw Error('invalid JPEG marker');const marker=bytes[offset++],size=bytes.readUInt16BE(offset);
  if([192,193,194,195].includes(marker))return [bytes.readUInt16BE(offset+5),bytes.readUInt16BE(offset+3)];offset+=size;
 }throw Error('JPEG dimensions missing');
}
function policy(seed,s,now){
 const turnStart=fromLo32(s.turnStartLo32,now),press=turnStart+2750,kind=s.turn%6;
 const desired=kind===1||kind===4?{x:0,y:1.2}:kind===2?{x:3.66,y:1.2}:kind===5?{x:0,y:2.44}:{x:2,y:1.2};
 const err=resolveKick({seed,turn:s.turn,ax:0,ay:0,press,box:0,dive:press,turnStart});
 return {turnStart,press,aim:packAim((desired.x-err.p.x)/4.758*1000,(desired.y-err.p.y)/2.806*1000),box:kind===1||kind===4?pointBox(desired):0,gold:s.turn===0};
}
let lease,browser,staticHost,host;const bots=[];
async function bot(seat){
 const identity=await fixtureIdentity(host.app,seat,{kit:true}),socket=await openWs(host.ws+'/play'),writer=new Writer(2048);
 let proof=false,seq=0,start=null,s=null,lastShot=-1,lastDive=-1,ordered=false;
 const send=(kind,a=0,b=0)=>socket.readyState===1&&socket.send(encodeMatchInput(writer,kind,seq++&65535,a,b,host.app.nowMs()>>>0));
 socket.on('message',bytes=>{const m=decodeS2C(bytes);
  if(m.op===S2C.WELCOME){socket.send(encodeReady(writer));socket.send(encodeAction(writer,1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.M4));}
  if(m.op===S2C.EVENT&&m.type===EVENT.M4_CAPS)proof=true;
  if(m.op===S2C.MATCH_STATE&&m.kind===O.START){start={seed:m.vals[2]};ordered=false;}
  if(m.op===S2C.MATCH_STATE&&m.kind===O.TICK)s=unpackPenalty(m.vals);
 });
 socket.send(encodeHello(writer,{proto:PROTO_VERSION,ticket:identity.ticket}));await until(()=>proof);
 const session=host.app.get('sessions').get(identity.id);host.app.get('serverMove').move(session,identity.point);
 const timer=setInterval(()=>{
  if(!s||!start)return;const now=host.app.nowMs();
  if(s.phase===PK.phase.ORDER&&seat%4===0&&!ordered){ordered=true;const order=packOrder([0,1,2,3,0]);send(I.ORDER,order,order);}
  if(s.phase!==PK.phase.CHOOSE)return;const p=policy(start.seed,s,now);
  if(s.kicker===seat&&s.turn!==lastShot&&now>=p.press){if(p.gold)send(I.GOLD,0,s.turn);send(I.SHOT,p.aim,s.turn);lastShot=s.turn;}
  if(s.keeper===seat&&s.turn!==lastDive&&now>=p.turnStart+3100){send(I.DIVE,p.box,s.turn);lastDive=s.turn;}
 },10);
 const ping=setInterval(()=>{if(socket.readyState===1)socket.send(encodePing(writer,performance.now()>>>0));},2000);
 return {identity,send,close:async()=>{clearInterval(timer);clearInterval(ping);socket.close();await pause(30);}};
}
try{
 lease=await acquireGpu('LT4V4B owner Metal T'+tier,45*60*1000);staticHost=await serve();
 const features=FEATURES.map(([name,mod])=>[name,name==='game/match4v4'?{register:app=>register(app,{env:{HPW_LT4V4:'1',HPW_LT4V4_PENALTY:'1'},test:true})}:mod]);
 if(!metricsOnly){host=await bootTestServer({INVITE_REQUIRED:'false',HP_VOICE_CREDENTIALS:'lt4v4b-fixture-no-voice.json'},{features});await until(()=>host.app.get('match4v4').live());}
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',route=>{const url=route.request().url();return url.startsWith(staticHost.origin+'/')||(host&&url.startsWith(host.game+'/'))||/^(blob|data):/.test(url)?route.continue():route.abort();});
 const page=await context.newPage();page.setDefaultTimeout(120000);page.on('pageerror',e=>receipt.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)receipt.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
 await page.goto(staticHost.origin+'/index.html?qa=1&qaTier='+tier+'&quality='+(tier<2?'lite':'full')+'&server=off&assetsrc=local&traffic=off&perfstatic=1&timefreeze=1&time=13:00&weather=clear&aq=0&lt4v4=1&lt4v4pk=1',{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.world?.lmProc,null,{timeout:300000});
 await page.addStyleTag({content:'#coach-overlay,.v2-origin-layer{display:none!important}'});
 await page.evaluate(async()=>{const hp=__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.pinQuality(true);hp.setPR(1);
  document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();for(const d of document.querySelectorAll('dialog[open]'))d.close();
  for(const n of document.body.children)if(n!==hp.renderer.domElement)n.style.display='none';await document.fonts.ready;
  const {FIELD,PENALTY,toWorld}=await import('/js/shared/match4v4/field.js'),{on}=await import('/js/gamehooks.js');
  const {content}=await import('/js/match4v4/content.js'),{default:mode,penaltyCaption}=await import('/js/match4v4/modes/penalty.js');
  const caption=document.createElement('div');caption.style.cssText='position:fixed;z-index:80;top:12px;left:12px;right:12px;padding:12px 16px;background:#102b40ed;color:#fff;border-radius:10px;font:600 18px "Be Vietnam Pro",sans-serif;pointer-events:none;';document.body.append(caption);
  window.ownerB={hp,FIELD,PENALTY,toWorld,content,mode,caption,penaltyCaption,eye:null,target:null,client:null,events:[],auto:false,touch:false,shots:-1,dives:-1,ordered:false,metricsEnv:null};
  ownerB.cameraOff=on('camera',camera=>{if(ownerB.eye){camera.position.copy(ownerB.eye);camera.lookAt(ownerB.target);camera.updateMatrixWorld(true);}});
  hp.teleport(FIELD.x,FIELD.z);hp.player.group.visible=false;
 });
 receipt.boot=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));if(!/Apple|Metal/i.test(receipt.boot.gpu)||/SwiftShader|software|llvmpipe/i.test(receipt.boot.gpu))throw Error('native Metal required');console.log('OWNER_B_NATIVE '+JSON.stringify(receipt.boot));
 async function caption(key){await page.evaluate(key=>{ownerB.caption.hidden=!key;if(key)ownerB.penaltyCaption(ownerB.caption,key,'vi');},key);}
 async function shot(file,key=null){if(statsOnly)return;await dismissTourCoach(page);await caption(key);fs.mkdirSync(path.dirname(path.join(OUT,file)),{recursive:true});await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:85});receipt.stills.push(file);console.log('OWNER_B_SHOT '+file);save();}
 async function view(eye,target){await page.evaluate(({eye,target})=>{const p=ownerB.toWorld(eye.u,eye.d),q=ownerB.toWorld(target.u,target.d);ownerB.eye=new __hp.THREE.Vector3(p.x,eye.y,p.z);ownerB.target=new __hp.THREE.Vector3(q.x,target.y,q.z);}, {eye,target});await page.waitForTimeout(400);}
 // Install through the mode, exactly like the stage. Remove this installation
 // before the real shared client takes ownership of its own stage lifecycle.
 await page.evaluate(()=>{ownerB.metricsEnv={scene:__hp.scene,tier:__hp.tier,penalty:true};ownerB.mode.install(ownerB.metricsEnv);});
 const goalU=await page.evaluate(()=>ownerB.PENALTY[0].goal.u);
 await view({u:0,d:62,y:43},{u:0,d:0,y:2});await shot('B2/khan_dai_w_t'+tier+'.jpg','b2w');
 await view({u:goalU-8,d:11,y:6},{u:goalU+2,d:0,y:3});await shot('B2/sau_cau_mon_t'+tier+'.jpg','b2back');
 await view({u:0,d:.01,y:145},{u:0,d:0,y:2});
 await page.evaluate(()=>{const hp=__hp,points=[];for(const p of ownerB.PENALTY){for(const q of [p.goal,p.mark,...p.waiting])points.push(q.x,2.18,q.z);}const geometry=new hp.THREE.BufferGeometry();geometry.setAttribute('position',new hp.THREE.Float32BufferAttribute(points,3));const dots=new hp.THREE.Points(geometry,new hp.THREE.PointsMaterial({color:0xffc451,size:1.15,sizeAttenuation:true}));hp.scene.add(dots);ownerB.planDots=dots;});
 await shot('B2/chong_mat_bang_B1_t'+tier+'.jpg','b2plan');
 await page.evaluate(()=>{const d=ownerB.planDots;__hp.scene.remove(d);d.geometry.dispose();d.material.dispose();});
 for(const night of [false,true]){
  await page.evaluate(n=>__hp.setTime(n?.88:.54),night);await page.waitForTimeout(350);
  await view({u:goalU+4,d:5.7,y:4.2},{u:goalU-.5,d:2.7,y:3.25});await shot('B3/cot_luoi_vach_t'+tier+'_'+(night?'dem':'ngay')+'.jpg','b3');
  await view({u:goalU-3,d:-5,y:3.1},{u:goalU-.7,d:-2.5,y:3});await shot('B3/luoi_sau_t'+tier+'_'+(night?'dem':'ngay')+'.jpg','b3');
 }
 await page.evaluate(()=>__hp.setTime(.54));
 receipt.furniture=await page.evaluate(async()=>{const {createPitchGoals}=await import('/js/match4v4/pitch_goals.js');const scene=new __hp.THREE.Scene(),goals=createPitchGoals({scene,tier:__hp.tier,penalty:true}),renderer=__hp.renderer,old=renderer.info.autoReset;renderer.info.autoReset=false;renderer.info.reset();renderer.render(scene,__hp.camera);const out={...goals.stats(),rendered:{...renderer.info.render},tier:__hp.tier,gpu:__hp.gpu};renderer.info.autoReset=old;goals.dispose();return out;});
 await page.evaluate(()=>ownerB.mode.uninstall());
 if(metricsOnly){save();console.log('OWNER_B_METRICS '+JSON.stringify(receipt.furniture));}
 else{
  const identity=await fixtureIdentity(host.app,0,{kit:true});
  await page.evaluate(async({ws,identity})=>{
   const codec=await import('/js/shared/codec.js'),p=await import('/js/shared/protocol.js'),{M4_IN:I,M4_OUT:O}=await import('/js/shared/match4v4/consts.js'),{PK,packOrder,unpackPenalty,unpackAim}=await import('/js/shared/match4v4/penalty.js');
   const {createClient}=await import('/js/match4v4/client.js'),{on}=await import('/js/gamehooks.js');
   const {createRemoteAvatars}=await import('/js/net/remote_avatars.js');
   const ra=createRemoteAvatars({scene:__hp.scene,world:__hp.world,camera:__hp.camera,tier:__hp.tier}),snapState=new codec.SnapState(),slots=new Map(),names=new Map();
   const socket=new WebSocket(ws+'/play'),writer=new codec.Writer(2048),listeners=new Set();socket.binaryType='arraybuffer';let proof=false,offset=0,seq=0,netId=0;
   const match={supported:()=>proof,serverNow:()=>Date.now()+offset,on:fn=>(listeners.add(fn),()=>listeners.delete(fn)),send(kind,a=0,b=0,event=null){if(!proof)return false;const stamp=event&&Number.isFinite(event.timeStamp)?performance.timeOrigin+event.timeStamp:Date.now();socket.send(codec.encodeMatchInput(writer,kind,seq++&65535,a,b,(stamp+offset)>>>0));return true;}};
   socket.onopen=()=>socket.send(codec.encodeHello(writer,{proto:p.PROTO_VERSION,ticket:identity.ticket}));
   socket.onmessage=event=>{const msg=codec.decodeS2C(event.data,snapState);
    if(msg.op===p.S2C.WELCOME){netId=msg.netId;ra.self(netId);offset=msg.serverTime-Date.now();socket.send(codec.encodeReady(writer));socket.send(codec.encodeAction(writer,1,p.ACTION.CAPS,0,p.CAPS.SOCIAL1|p.CAPS.M4));}
    if(msg.op===p.S2C.NAMES){for(const row of msg.names||[])names.set(row.netId,row.name);ra.names(msg.names||[]);}
    if(msg.op===p.S2C.SNAPSHOT){const now=match.serverNow();for(const slot of msg.leaves||[]){ra.leave(slots.get(slot));slots.delete(slot);}for(const row of msg.enters||[]){slots.set(row.slot,row.netId);ra.enter(row.netId,row,row.appearance,now);}for(const row of msg.updates||[])ra.update(slots.get(row.slot),row,now);}
    if(msg.op===p.S2C.EVENT&&msg.type===p.EVENT.M4_CAPS)proof=true;
    if(msg.op===p.S2C.MATCH_STATE){ownerB.events.push({kind:msg.kind,vals:msg.vals,serverMs:msg.serverMs});for(const fn of listeners)fn(msg);}
   };
   await new Promise((resolve,reject)=>{const start=performance.now(),timer=setInterval(()=>{if(proof){clearInterval(timer);resolve();}else if(performance.now()-start>15000){clearInterval(timer);reject(Error('no local M4 proof'));}},20);});
   const ctx=await new Promise(resolve=>{const off=on('frame',(_dt,_t,current)=>{off();resolve(current);});});
   ctx.net={match,social:{myNetId:()=>netId,nameOf:id=>names.get(id)||'',action(){}},ra:()=>ra,voice:{leave(){}},economy:async()=>({ok:true})};ctx.isTouch=()=>ownerB.touch;
   const {DUGOUTS}=await import('/js/shared/match4v4/field.js');__hp.teleport(DUGOUTS[0].seats[0].x,DUGOUTS[0].seats[0].z);__hp.player.group.visible=true;
   ownerB.ra=ra;ownerB.remoteFrame=on('frame',dt=>ra.frame(dt,match.serverNow(),__hp.camera.position));
   ownerB.ctx=ctx;ownerB.match=match;ownerB.socket=socket;ownerB.I=I;ownerB.O=O;ownerB.PK=PK;ownerB.unpackPenalty=unpackPenalty;ownerB.unpackAim=unpackAim;
   ownerB.client=await createClient(ctx,{search:'?lt4v4=1&lt4v4pk=1'});ownerB.ping=setInterval(()=>socket.readyState===1&&socket.send(codec.encodePing(writer,performance.now()>>>0)),2000);
  },{ws:host.ws,identity});
  await until(()=>host.app.get('sessions').get(identity.id)?.state==='active');host.app.get('serverMove').move(host.app.get('sessions').get(identity.id),identity.point);
  for(const seat of [1,4,5])bots.push(await bot(seat));
  await page.evaluate(()=>ownerB.match.send(ownerB.I.SEAT,0));for(const b of bots)b.send(I.SEAT,b.identity.seat);
  await page.waitForFunction(()=>ownerB.client.model.seated(),null,{timeout:20000});await page.evaluate(()=>{ownerB.client.tutorial.skip();ownerB.client.view.close();ownerB.match.send(ownerB.I.PICK_MODE,2);});
  await page.waitForFunction(()=>ownerB.client.model.lobby.mode===2);
  await page.evaluate(()=>ownerB.match.send(ownerB.I.READY,1));for(const b of bots)b.send(I.READY,1);
  await page.waitForFunction(()=>ownerB.client.model.active?.mode===2,null,{timeout:35000});
  await page.evaluate(()=>{ownerB.eye=null;ownerB.caption.hidden=true;ownerB.client.tutorial.skip();ownerB.client.view.close();});
  console.log('OWNER_B_LIVE '+JSON.stringify({humans:4,bots:3,npc:4}));
  // Independent browser clock keeps honest presses on time while Node captures
  // the phone HUD; it never changes or pre-reveals another side's choices.
  await page.evaluate(async()=>{
   const {packAim,resolveKick,pointBox}=await import('/js/shared/match4v4/penalty.js'),{fromLo32}=await import('/js/shared/match4v4/wire.js');let shot=-1,dive=-1;
   ownerB.autoTimer=setInterval(()=>{const tick=ownerB.events.findLast(e=>e.kind===ownerB.O.TICK),start=ownerB.client.model.active;if(!tick||!start)return;const s=ownerB.unpackPenalty(tick.vals),now=ownerB.match.serverNow();if(s.phase!==ownerB.PK.phase.CHOOSE)return;
    const at=fromLo32(s.turnStartLo32,now),press=at+2750,kind=s.turn%6,desired=kind===1||kind===4?{x:0,y:1.2}:kind===2?{x:3.66,y:1.2}:kind===5?{x:0,y:2.44}:{x:2,y:1.2};
    if(s.kicker===0&&s.turn!==shot&&now>=press){const err=resolveKick({seed:start.seed,turn:s.turn,ax:0,ay:0,press,box:0,dive:press,turnStart:at});const aim=packAim((desired.x-err.p.x)/4.758*1000,(desired.y-err.p.y)/2.806*1000);ownerB.client.action('aim',null,ownerB.unpackAim(aim));if(s.turn===0)ownerB.client.action('gold');ownerB.client.action('shot');shot=s.turn;}
    if(s.keeper===0&&s.turn!==dive&&now>=at+3100){ownerB.client.action('dive',null,kind===1||kind===4?pointBox(desired):0);dive=s.turn;}
   },8);
  });
  let ordered=false,lastTurn=-1;
  const roleShots=new Set(),started=Date.now(),videoStart=Date.now(),frameCount=noVideo?0:450,frameTimes=[];
  fs.mkdirSync(path.join(OUT,'pk_live'),{recursive:true});
  for(let index=0;Date.now()-started<180000;index++){
   const info=await page.evaluate(()=>{const msg=ownerB.events.findLast(m=>m.kind===ownerB.O.TICK),start=ownerB.client.model.active;return {now:ownerB.match.serverNow(),s:msg?ownerB.unpackPenalty(msg.vals):null,seed:start?.seed,result:!!ownerB.client.model.result,seat:start?.mySeat};});
   if(info.result){await shot('ket_qua_t'+tier+'.jpg');break;}
   const s=info.s;if(!s){await pause(20);continue;}
   if(s.phase===PK.phase.ORDER&&!ordered){ordered=true;await shot('hud/order_pc_t'+tier+'.jpg');const order=packOrder([0,1,2,3,0]);await page.evaluate(({a})=>ownerB.match.send(ownerB.I.ORDER,a,a),{a:order});}
   if(s.phase===PK.phase.CHOOSE){const p=policy(info.seed,s,info.now);
    if(s.turn!==lastTurn){lastTurn=s.turn;const role=s.kicker===0?'kicker':s.keeper===0?'keeper':'waiting';
     if(!roleShots.has(role)){roleShots.add(role);await page.waitForTimeout(1200);await shot('hud/'+role+'_pc_t'+tier+'.jpg');await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{ownerB.touch=true;ownerB.client.view.setTouch(true);});await page.waitForTimeout(80);await shot('hud/'+role+'_phone_t'+tier+'.jpg');
      receipt.metrics.push(await page.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight},tier:__hp.tier,gpu:__hp.gpu,overflow:document.documentElement.scrollWidth>innerWidth,panel:document.querySelector('.m4-penalty-panel')?.getBoundingClientRect().toJSON()})));
      await page.setViewportSize({width:1280,height:720});await page.evaluate(()=>{ownerB.touch=false;ownerB.client.view.setTouch(false);});}
    }

   }
   if(receipt.frames.length<frameCount){const elapsed=Date.now()-videoStart,target=receipt.frames.length*1000/15;
    // Playwright reapplies the requested viewport after phone stills. A raw
    // CDP surface readback can retain a 633px visual viewport on this Mac.
    if(elapsed>=target){const file='pk_live/'+String(receipt.frames.length).padStart(5,'0')+'.jpg';await page.screenshot({path:path.join(OUT,file),type:'jpeg',quality:85,fullPage:false});receipt.frames.push(file);frameTimes.push(Date.now()-videoStart);}
   }
   if(index%40===0)save();await pause(8);
  }
  receipt.live=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,events:ownerB.events.filter(e=>e.kind===ownerB.O.EVENT),result:ownerB.client.model.result,humans:4,nodeBots:3,npc:4,remote:ownerB.ra.positions(),stage:ownerB.client.stage.stats()}));
  receipt.events=receipt.live.events.map(e=>({vals:e.vals,serverMs:e.serverMs}));receipt.video={width:1280,height:720,fps:15,quality:85,frames:receipt.frames.length,frameTimes,elapsedMs:frameTimes.at(-1)||0};
  if(receipt.frames.length!==frameCount)throw Error('incomplete 30s frame package');
  if(frameCount){
   // Readback can fall below 15 fps on a busy shared Mac. Preserve real time:
   // nearest-frame resampling repeats captured JPEGs instead of accelerating
   // the replay. Receipt retains every native acquisition timestamp.
   const sources=receipt.frames.map(file=>fs.readFileSync(path.join(OUT,file))),origin=frameTimes[0],duration=frameTimes.at(-1)-origin;
   for(const bytes of sources)if(jpegSize(bytes).join('x')!=='1280x720')throw Error('live frame must be 1280x720');
   const count=Math.max(450,Math.floor(duration*15/1000)+1),sampleTimes=[];let source=0;
   receipt.frames=[];
   for(let i=0;i<count;i++){
    const at=origin+i*1000/15;while(source+1<frameTimes.length&&Math.abs(frameTimes[source+1]-at)<=Math.abs(frameTimes[source]-at))source++;
    const file='pk_live/'+String(i).padStart(5,'0')+'.jpg';fs.writeFileSync(path.join(OUT,file),sources[source]);receipt.frames.push(file);sampleTimes.push(source);
   }
   Object.assign(receipt.video,{sourceFrames:sources.length,sourceFrameTimes:frameTimes,sourceElapsedMs:duration,frames:count,dimensionsValidated:count,elapsedMs:count*1000/15,sampleTimes,resampling:'nearest captured JPEG; duplicates retain real-time 15-fps output'});
   delete receipt.video.frameTimes;
  }
  if(!receipt.live.result)throw Error('local match did not finish');
  save();console.log('OWNER_B_DONE '+JSON.stringify({stills:receipt.stills.length,frames:receipt.frames.length,errors:receipt.errors,furniture:receipt.furniture}));
 }
}catch(error){receipt.failure=error.stack;save();throw error;}
finally{
 try{if(browser){for(const context of browser.contexts())for(const page of context.pages())await page.evaluate(()=>{if(window.ownerB){clearInterval(ownerB.ping);clearInterval(ownerB.autoTimer);ownerB.remoteFrame?.();ownerB.ra?.dispose();ownerB.client?.dispose();ownerB.socket?.close();ownerB.cameraOff?.();}}).catch(()=>{});await browser.close();}}finally{
  for(const b of bots)await b.close().catch(()=>{});await host?.app.stop('LT4V4B owner cleanup');await staticHost?.close();lease?.();fs.rmSync(TMP,{recursive:true,force:true});
 }
}
