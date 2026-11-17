// Native Metal owner package, one rendered client and three websocket humans.
// Usage: timeout 5400 node tools/match4v4/owner_c.mjs --out <own output>/owner
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {acquireGpu,gpuChromeArgs} from '../qa/gpulock.mjs';
import {PW_URL} from '../qa/pw.mjs';
import {serve} from './b1_plan.mjs';
import {startLocalMatchServer,fixtureIdentity,createBot,until} from './bot_c.mjs';
import {M4_IN as I} from '../../js/shared/match4v4/consts.js';
const argv=process.argv.slice(2),opt=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d;
const OUT=path.resolve(opt('--out','/Users/macstudio/hp-world-work/jobs-out/LT4V4C/owner'));
const fixShots=argv.includes('--fix-shots');
const video=!fixShots&&!argv.includes('--no-video'),spectatorStill=argv.includes('--spectator-still'),tier=+opt('--tier','1'),metrics=argv.includes('--stage-metrics');
fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(path.join(OUT,'tmp'),{recursive:true});process.env.TMPDIR=path.join(OUT,'tmp');
const receipts={tier,platform:process.platform,arch:process.arch,errors:[],httpErrors:[],stills:[],sequences:[],layouts:[],notes:['QA-only raw websocket adapter: production net.match lacks PARTY/history and remote pose ports.']};
const save=(name,value)=>fs.writeFileSync(path.join(OUT,name),JSON.stringify(value,null,2)+'\n');
let lease,browser,staticHost,host;const bots=[];
try{
 lease=await acquireGpu('LT4V4C owner Metal',45*60*1000);
 staticHost=await serve();if(!metrics)host=await startLocalMatchServer();
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 const context=await browser.newContext({viewport:{width:1280,height:720},hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
 await context.route('**/*',route=>{const url=route.request().url();return url.startsWith(staticHost.origin+'/')||(host&&url.startsWith(host.game+'/'))||/^(blob|data):/.test(url)?route.continue():route.abort();});
 const page=await context.newPage();page.setDefaultTimeout(120000);page.on('pageerror',error=>receipts.errors.push(error.message));page.on('response',r=>{if(r.status()>=400)receipts.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
 await page.goto(staticHost.origin+'/index.html?qa=1&qaTier='+tier+'&quality='+(tier<=1?'lite':'full')+'&server=off&assetsrc=local&traffic=off&perfstatic=1&timefreeze=1&time=13:00&weather=clear&aq=0',{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.world?.lmProc,null,{timeout:300000});
 await page.evaluate(async()=>{const hp=__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.pinQuality(true);hp.setPR(1);
  document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  for(const n of document.body.children)if(n!==hp.renderer.domElement)n.style.display='none';
  const clean=document.createElement('style');clean.textContent='#coach-overlay,#resident-coach,#coach,#coachHint,.coachBubble,.coach-tip,.resident-toast{display:none!important}.owner-spectator .m4-hud,.owner-spectator .m4-controls{display:none!important}';document.head.append(clean);
  await document.fonts.load('700 24px "Be Vietnam Pro"','Đội Đỏ · Đội Xanh · Hướng dẫn');await document.fonts.ready;
 });
 receipts.boot=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));if(!/Apple|Metal/i.test(receipts.boot.gpu)||/SwiftShader|software|llvmpipe/i.test(receipts.boot.gpu))throw Error('native Metal required');console.log('OWNER_C_NATIVE '+JSON.stringify(receipts.boot));
 if(metrics){
  await page.setViewportSize({width:390,height:844});
  receipts.stageMetrics=await page.evaluate(async()=>{
   const hp=__hp,{createStage}=await import('/js/match4v4/stage.js'),{content}=await import('/js/match4v4/content.js'),{FIELD,TUG,CAMERAS,NOTICEBOARD}=await import('/js/shared/match4v4/field.js'),{on}=await import('/js/gamehooks.js'),{createRemoteAvatars}=await import('/js/net/remote_avatars.js');
   const stage=createStage({ctx:hp,content,tier:hp.tier,penalty:true}),ra=createRemoteAvatars({scene:hp.scene,world:hp.world,camera:hp.camera,tier:hp.tier}),rows=[];
   hp.teleport(TUG[0].teams[0][0].x,TUG[0].teams[0][0].z);const view=CAMERAS[0].tug;
   const offCamera=on('camera',camera=>{camera.position.set(view.eye.x,view.eye.y,view.eye.z);camera.lookAt(view.target.x,view.target.y,view.target.z);camera.updateMatrixWorld(true);});
   const offFrame=on('frame',dt=>{stage.frame(hp.pState.pos,Date.now());ra.frame(dt,Date.now(),hp.camera.position);});
   const stats=async label=>{const values=[];for(let i=0;i<120;i++){await new Promise(requestAnimationFrame);values.push(stage.stats().poseCpuMs);}values.sort((a,b)=>a-b);rows.push({label,stage:stage.stats(),renderer:{...hp.renderer.info.render},avatars:ra.stats(),stageCpuP50:values[60],stageCpuP95:values[114],viewport:{width:innerWidth,height:innerHeight}});};
   await stats('idle');
   const start=slot=>({mode:1,slot,seed:171+slot,mySeat:0,npcMask:254,netIds:[1,0,0,0,0,0,0,0],matchRef:slot+1,startAt:Date.now()});
   stage.start(start(0));await stats('one tug: 7 NPC');stage.start(start(1));await stats('two tug: 14 NPC');
   stage.end(1);stage.end(2);stage.start({...start(0),npcMask:0});
   // An existing tracksuit outfit exercises actual instanced bodies without
   // depending on missing local N1 source GLBs. It is a valid player look.
   const now=Date.now(),app=new Uint8Array([12,16,2,0,4,127,1,0]);
   for(let i=1;i<8;i++){const p=TUG[0].teams[i>>2][i%4];ra.enter(i+100,{x:p.x,z:p.z,y:2,yaw:p.yaw,spd:0,state:0},app,now);}
   for(let i=0;i<50;i++){const C=Math.cos(FIELD.th),S=Math.sin(FIELD.th),u=-43+i%25*1.4,d=10+Math.floor(i/25)*2;ra.enter(i+200,{x:FIELD.x+C*u+S*d,z:FIELD.z-S*u+C*d,y:2,yaw:FIELD.th,spd:0,state:0},app,now);}
   await new Promise(r=>setTimeout(r,2000));await stats('8 players including local + 50 spectators; production remote cap');
   // Return the close atlas to the renderer for the owner's T3 comparison.
   offCamera();const C=Math.cos(FIELD.th),S=Math.sin(FIELD.th),eye=new hp.THREE.Vector3(NOTICEBOARD.x-S*3,3.65,NOTICEBOARD.z-C*3);hp.teleport(eye.x,eye.z);
   const close=on('camera',camera=>{camera.position.copy(eye);camera.lookAt(NOTICEBOARD.x,3.65,NOTICEBOARD.z);camera.updateMatrixWorld(true);});stage.end(1);stage.frame(eye,Date.now());
   window.ownerMetrics={stage,ra,offFrame,close};return {tier:hp.tier,gpu:hp.gpu,rows,notes:['Synthetic rendering fixture, no gameplay or remote custom pose claim.','The production city renderer still uses its existing 40/96 cap; the 16 spectator cap is not integrated.']};
  });
  await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(150);const name=tier<2?'bang_gan_t1.jpg':'bang_gan_t3.jpg';await page.screenshot({path:path.join(OUT,name),type:'jpeg',quality:85});receipts.stills.push(name);
 }else{
 const identity=await fixtureIdentity(host.app,0,{kit:fixShots});
 await page.evaluate(async({wsUrl,identity})=>{
  const codec=await import('/js/shared/codec.js'),p=await import('/js/shared/protocol.js'),{M4_IN:I,M4_OUT:O}=await import('/js/shared/match4v4/consts.js');
  const {createClient}=await import('/js/match4v4/client.js'),{on}=await import('/js/gamehooks.js'),{FIELD,DUGOUTS,TUG,CAMERAS}=await import('/js/shared/match4v4/field.js');
  const {createRemoteAvatars}=await import('/js/net/remote_avatars.js');
  const hp=__hp,w=new codec.Writer(2048),snapState=new codec.SnapState(),slots=new Map(),ra=createRemoteAvatars({scene:hp.scene,world:hp.world,camera:hp.camera,tier:hp.tier}),socket=new WebSocket(wsUrl+'/play');socket.binaryType='arraybuffer';
  let seq=0,netId=0,proof=false,offset=0;const listeners=new Set(),phrases=new Set(),names=new Map();
  const match={supported:()=>proof,serverNow:()=>Date.now()+offset,on:fn=>(listeners.add(fn),()=>listeners.delete(fn)),
    send(kind,a=0,b=0,event=null){if(!proof)return false;const timestamp=event&&Number.isFinite(event.timeStamp)?performance.timeOrigin+event.timeStamp:Date.now();socket.send(codec.encodeMatchInput(w,kind,seq++&65535,a,b,(timestamp+offset)>>>0));return true;},
    phrase(index){const q=window.ownerQuick.phrases[index];socket.send(codec.encodeChat(w,p.CHANNEL.PARTY,q.vi));return true;},onPhrase:fn=>(phrases.add(fn),()=>phrases.delete(fn)),enter(){socket.send(codec.encodeAction(w,10,p.ACTION.M4_ENTER));}};
  const {content}=await import('/js/match4v4/content.js');window.ownerQuick=content.quick;
  window.owner={hp,match,socket,names,ra,I,O,FIELD,DUGOUTS,TUG,CAMERAS,eye:null,target:null,client:null,netId:0,auto:false,lastBeat:-1,events:[],humanIds:[],touch:false};
  socket.onopen=()=>socket.send(codec.encodeHello(w,{proto:p.PROTO_VERSION,ticket:identity.ticket}));
  socket.onmessage=event=>{const msg=codec.decodeS2C(event.data,snapState);if(msg.op===p.S2C.WELCOME){netId=msg.netId;owner.netId=netId;ra.self(netId);offset=msg.serverTime-Date.now();socket.send(codec.encodeReady(w));socket.send(codec.encodeAction(w,1,p.ACTION.CAPS,0,p.CAPS.SOCIAL1|p.CAPS.M4));}
    if(msg.op===p.S2C.NAMES){for(const row of msg.names||[])names.set(row.netId,row.name);ra.names(msg.names||[]);}
    if(msg.op===p.S2C.SNAPSHOT){const now=match.serverNow();for(const slot of msg.leaves||[]){ra.leave(slots.get(slot));slots.delete(slot);}for(const row of msg.enters||[]){slots.set(row.slot,row.netId);ra.enter(row.netId,row,row.appearance,now);}for(const row of msg.updates||[])ra.update(slots.get(row.slot),row,now);}
    if(msg.op===p.S2C.EVENT&&msg.type===p.EVENT.M4_CAPS)proof=true;
    if(msg.op===p.S2C.CHAT&&msg.channel===p.CHANNEL.PARTY)for(const fn of phrases)fn(msg);
    if(msg.op===p.S2C.MATCH_STATE){owner.events.push({kind:msg.kind,vals:msg.vals,serverMs:msg.serverMs,matchRef:msg.matchRef});if(owner.events.length>600)owner.events.shift();for(const fn of listeners)fn(msg);}
  };
  await new Promise((resolve,reject)=>{const at=performance.now(),timer=setInterval(()=>{if(proof){clearInterval(timer);resolve();}else if(performance.now()-at>10000){clearInterval(timer);reject(Error('no M4 proof'));}},20);});
  // Use the actual frame-hook context, so main's addPose lookup accepts this
  // client exactly as it does the ONLINE loader. A cloned context would leave
  // the rendered local avatar standing despite unit-level pose assertions.
  const ctx=await new Promise(resolve=>{const off=on('frame',(_dt,_time,current)=>{off();resolve(current);});});
  ctx.isTouch=()=>owner.touch;ctx.net={match,social:{myNetId:()=>netId,nameOf:id=>names.get(id)||'',action:(type,target,arg)=>socket.send(codec.encodeAction(w,100+seq++,type,target,arg)),report:(target,reason)=>socket.send(codec.encodeReport(w,target,reason,0))},voice:{leave(){}},economy:async()=>({ok:true}),ra:()=>ra};
  hp.teleport(DUGOUTS[0].seats[0].x,DUGOUTS[0].seats[0].z);owner.ctx=ctx;
  owner.client=await createClient(ctx,{search:'?lt4v4=1&lt4v4pk=1',ports:{onPhrase:match.onPhrase,phrase:match.phrase}});
  owner.cameraOff=on('camera',camera=>{if(owner.eye){camera.position.copy(owner.eye);camera.lookAt(owner.target);if(owner.spectatorZoom&&camera.fov!==35){camera.fov=35;camera.updateProjectionMatrix();}camera.updateMatrixWorld(true);}});
  owner.frameOff=on('frame',async dt=>{ra.frame(dt,match.serverNow(),hp.camera.position);if(owner.eye)owner.client.stage.frame(owner.eye,match.serverNow());if(owner.auto&&owner.client.model.active){const msg=owner.events.findLast(m=>m.kind===O.TICK);if(msg){const {unpackTug}=await import('/js/shared/match4v4/wire.js'),{beatAt}=await import('/js/match4v4/modes/tug.js'),now=match.serverNow(),beat=beatAt(unpackTug(msg.vals),0,now),jitter=((beat.index*19)%67)-33;if(beat.index!==owner.lastBeat&&Math.abs(now-beat.time-jitter)<35){owner.lastBeat=beat.index;match.send(I.TAP,beat.index);}}}});
  owner.ping=setInterval(()=>socket.readyState===1&&socket.send(codec.encodePing(w,performance.now()>>>0)),2000);
 },{wsUrl:host.ws,identity});
 await until(()=>host.app.get('sessions').get(identity.id)?.state==='active');host.app.get('serverMove').move(host.app.get('sessions').get(identity.id),identity.point);
 for(const seat of [1,4,5])bots.push(await createBot(host,seat,{kit:fixShots}));
 await page.evaluate(async()=>{owner.match.send(owner.I.SEAT,0);});for(const bot of bots)bot.send(I.SEAT,bot.identity.seat);
 await page.waitForFunction(()=>owner.client.model.seated(),null,{timeout:20000});
 await page.evaluate(()=>owner.client.tutorial.skip());
 async function shot(name){await page.screenshot({path:path.join(OUT,name),type:'jpeg',quality:85});receipts.stills.push(name);console.log('OWNER_C_SHOT '+name);}
 async function viewport(phone){await page.setViewportSize(phone?{width:390,height:844}:{width:1280,height:720});await page.evaluate(phone=>{owner.touch=phone;owner.client.view.setTouch(phone);},phone);await page.waitForTimeout(120);}
 async function look(which,distance=3){await page.evaluate(({which,distance})=>{const hp=owner.hp,THREE=hp.THREE;if(which==='guide'){
    const s=owner.FIELD.th,C=Math.cos(s),S=Math.sin(s),u=7,d=45.8-distance;hp.pState.pos.set(owner.FIELD.x+C*u+S*d,2,owner.FIELD.z-S*u+C*d);owner.eye=new THREE.Vector3(hp.pState.pos.x,3.65,hp.pState.pos.z);const p=owner.DUGOUTS[0];owner.target=new THREE.Vector3(owner.FIELD.x+C*7+S*45.8,3.65,owner.FIELD.z-S*7+C*45.8);
   }else if(which==='cushions'||which==='cushionsBlue'){const s=owner.DUGOUTS[which==='cushionsBlue'?1:0],C=Math.cos(owner.FIELD.th),S=Math.sin(owner.FIELD.th),u=(s.seats[0].u+s.seats[3].u)/2,d=44.25;
    hp.pState.pos.set(s.x,2,s.z);owner.eye=new THREE.Vector3(owner.FIELD.x+C*(u+1.2)+S*(d-3.8),3.7,owner.FIELD.z-S*(u+1.2)+C*(d-3.8));owner.target=new THREE.Vector3(owner.FIELD.x+C*u+S*d,2.7,owner.FIELD.z-S*u+C*d);}
   else if(which==='rope'){const g=owner.TUG[0],C=Math.cos(owner.FIELD.th),S=Math.sin(owner.FIELD.th);owner.eye=new THREE.Vector3(g.centre.x+S*9-C*3,3.7,g.centre.z+C*9+S*3);owner.target=new THREE.Vector3(g.centre.x,2.85,g.centre.z);}
   else{const c=owner.CAMERAS[0].tug;owner.eye=new THREE.Vector3(c.eye.x,c.eye.y,c.eye.z);owner.target=new THREE.Vector3(c.target.x,c.target.y,c.target.z);hp.pState.pos.set(c.eye.x,2,c.eye.z);}
  },{which,distance});await page.waitForTimeout(250);}
 if(fixShots){
  await viewport(false);await page.evaluate(()=>owner.client.view.close());
  receipts.lobby=await page.evaluate(()=>({seats:owner.client.model.lobby.rows.map(r=>({seat:r.index,netId:r.netId,occupied:r.occupied})),remote:owner.ra.positions(),tutorial:owner.client.tutorial.current()}));
  await look('cushions');await shot('fix_lobby_red.jpg');
  await look('cushionsBlue');await shot('fix_lobby_blue.jpg');
  await page.evaluate(()=>{owner.hp.pState.pos.set(owner.DUGOUTS[0].seats[0].x,2,owner.DUGOUTS[0].seats[0].z);owner.match.send(owner.I.READY,1);});for(const bot of bots)bot.send(I.READY,1);
  await page.waitForFunction(()=>!!owner.client.model.active,null,{timeout:30000});
  await page.evaluate(()=>{owner.auto=true;owner.client.view.close();});await look('rope');await page.waitForTimeout(1200);await shot('fix_match.jpg');
  receipts.live=await page.evaluate(()=>({humans:4,bots:3,npc:4,tier:__hp.tier,gpu:__hp.gpu,stage:owner.client.stage.stats(),receivedTicks:owner.events.filter(e=>e.kind===owner.O.TICK).length}));
  receipts.notes.push('LT4V4CF: three owner frames only. Occupied remote cushions are hidden; remote rig poses and npc4 base factory require separate hooks.');
  save('capture-receipt.json',receipts);console.log('OWNER_CF_DONE '+JSON.stringify({stills:receipts.stills.length,errors:receipts.errors}));
 }else{
 await shot('sanh_pc.jpg');await viewport(true);await shot('sanh_dt.jpg');
 for(const phone of [false,true]){await viewport(phone);for(const tab of ['A','B','C']){
  await page.evaluate(tab=>owner.client.view.guide(tab),tab);await shot('huong_dan_'+tab+'_'+(phone?'dt':'pc')+'.jpg');
  const scroll=await page.locator('.m4-panel').evaluate(el=>({max:el.scrollHeight-el.clientHeight,step:Math.floor(el.clientHeight*.85)}));let number=0;
  for(let offset=scroll.step;offset<scroll.max+scroll.step;offset+=scroll.step){await page.locator('.m4-panel').evaluate((el,y)=>el.scrollTop=y,Math.min(offset,scroll.max));await shot('huong_dan_'+tab+'_'+(phone?'dt':'pc')+'_'+String(++number).padStart(2,'0')+'.jpg');}
  receipts.layouts.push(await page.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight},overflow:[...document.querySelectorAll('.m4-panel,.m4-guide-body')].some(e=>e.scrollWidth>e.clientWidth+1),font:getComputedStyle(document.querySelector('.m4-guide-body')).fontSize})));
 }}
 for(const size of [{width:360,height:640},{width:390,height:540},{width:844,height:390}]){
  await page.setViewportSize(size);await page.evaluate(()=>{owner.client.view.setTouch(true);owner.client.view.guide('B');});
  const row=await page.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight},overflow:[...document.querySelectorAll('.m4-panel,.m4-guide-body')].some(e=>e.scrollWidth>e.clientWidth+1),font:getComputedStyle(document.querySelector('.m4-guide-body')).fontSize,smallButtons:[...document.querySelectorAll('.m4-panel button')].filter(e=>{const r=e.getBoundingClientRect();return r.width<56||r.height<56;}).length}));
  receipts.layouts.push(row);if(row.overflow||parseFloat(row.font)<15||row.smallButtons)throw Error('phone guide layout failed: '+JSON.stringify(row));
 }
 await viewport(false);await page.evaluate(()=>owner.client.view.close());
 for(const tab of ['A','B'])for(let step=1;step<=3;step++){await page.evaluate(({tab,step})=>{owner.client.tutorial.start(tab,true);for(let i=1;i<step;i++)owner.client.tutorial.advance();},{tab,step});await shot('tap_dau_'+tab+'-T'+step+'.jpg');}
 await page.evaluate(()=>{owner.client.tutorial.skip();owner.client.view.close();});
 await look('guide',3);await shot(tier<2?'bang_gan_t1.jpg':'bang_gan_t3.jpg');await look('guide',15.2);await shot('bang_15m.jpg');await look('cushions');await shot('B2_cushions.jpg');await look('cushionsBlue');await shot('B2_cushions_blue.jpg');await look('guide',4);await shot('B2_guide.jpg');
 await page.evaluate(()=>{owner.hp.pState.pos.set(owner.DUGOUTS[0].seats[0].x,2,owner.DUGOUTS[0].seats[0].z);owner.match.send(owner.I.READY,1);});for(const bot of bots)bot.send(I.READY,1);
 await page.waitForFunction(()=>!!owner.client.model.active,null,{timeout:30000});await page.evaluate(()=>{owner.auto=true;owner.client.view.close();});
 console.log('OWNER_C_LIVE '+JSON.stringify({bots:bots.length,humans:4,npc:4}));
 async function sequence(dir,seconds,fps){fs.mkdirSync(path.join(OUT,dir),{recursive:true});const start=Date.now(),times=[];for(let i=0;i<seconds*fps;i++){const wait=start+i*1000/fps-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));await page.screenshot({path:path.join(OUT,dir,String(i).padStart(5,'0')+'.jpg'),type:'jpeg',quality:85});times.push(Date.now()-start);}receipts.sequences.push({dir,seconds,fps,frames:times.length,times,...page.viewportSize(),elapsedMs:Date.now()-start});}
 await look('rope');await shot('B2_rope.jpg');
 await page.evaluate(()=>{const hp=owner.hp,g=owner.TUG[0],THREE=hp.THREE;owner.eye=new THREE.Vector3(g.centre.x-7,5,g.centre.z+10);owner.target=new THREE.Vector3(g.centre.x,3,g.centre.z);});if(video)await sequence('keo_co_hud',10,15);
 await viewport(true);if(video)await sequence('keo_co_dt',10,15);await viewport(false);
 receipts.performance=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,stage:owner.client.stage.stats(),renderer:{...__hp.renderer.info.render}}));
 await page.waitForFunction(()=>!!owner.client.model.result,null,{timeout:320000});await shot('ket_qua_pc.jpg');await viewport(true);await shot('ket_qua_dt.jpg');
 if(video||spectatorStill){
  // A second live round is viewed by the actual SPECTATE receiver. The player
  // HUD sequences above retain four humans; this view has three bot humans.
  await viewport(false);await page.evaluate(()=>{owner.auto=false;owner.client.view.close();});
  await until(()=>!host.app.get('sessions').get(identity.id)?.inMatch4v4,45000);
  for(const bot of bots){host.app.get('serverMove').move(bot.session,bot.identity.point);bot.send(I.SEAT,bot.identity.seat);}
  await page.waitForTimeout(800);for(const bot of bots)bot.send(I.READY,1);
  const centre=await page.evaluate(()=>owner.TUG[0].centre);host.app.get('serverMove').move(host.app.get('sessions').get(identity.id),{x:centre.x,z:centre.z+12});
  await page.waitForFunction(()=>[...owner.client.model.matches.values()].some(m=>m.spectator)&&owner.events.some(m=>m.kind===owner.O.SPECTATE),null,{timeout:30000});
  await look('spectator');await page.evaluate(()=>{owner.spectatorZoom=true;});await shot('khan_gia_pc.jpg');await viewport(true);await shot('khan_gia_dt.jpg');await viewport(false);
  await page.evaluate(()=>document.body.classList.add('owner-spectator'));if(video)await sequence('keo_co',30,15);
  receipts.liveSpectator=await page.evaluate(()=>({humans:3,npc:5,bots:3,activePlayer:!!owner.client.model.active,receivedSpectate:owner.events.filter(e=>e.kind===owner.O.SPECTATE).length}));
  await page.evaluate(()=>document.body.classList.remove('owner-spectator'));
 }
 fs.writeFileSync(path.join(OUT,'tom_tat.txt'),'Trận 4v4 tại sân Lạch Tray, cờ mặc định tắt.\nĐỏ ở cabin u −23, Xanh ở u +23.\nBảng bên phải hầm, đọc đầy đủ bằng E.\nBa mục hướng dẫn có bản máy tính và điện thoại.\nTập thử không gửi lệnh ghi điểm.\nKéo Co theo nhịp máy chủ; Bám trụ còn 1 m.\nGhì tối đa 3 nhịp, nhả qua một nhịp để hồi lượt.\nChạy một người vẽ và ba người qua socket, thêm bốn Hàng xóm.\nChờ nối PARTY, lịch sử và tư thế người ở xa trước phát hành.\nXin duyệt B2/B3 trước bật cờ.\n');
 save('capture-receipt.json',receipts);console.log('OWNER_C_DONE '+JSON.stringify({stills:receipts.stills.length,sequences:receipts.sequences.length,errors:receipts.errors}));
 }
 }
}finally{
 save('capture-receipt.json',receipts);
 await browser?.close();for(const bot of bots)await bot.close();await host?.app.stop('LT4V4C owner finished');await staticHost?.close();lease?.();
}
