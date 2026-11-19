// HVTTURN2: packaged build, native Metal, actual keyboard events and RAF poses.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];};
const root=path.resolve(arg('--dist','E/dist')),out=path.resolve(arg('--out','E/capture')),tiers=arg('--tiers','3,1').split(',').map(Number);
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}if(name==='/favicon.ico'){res.writeHead(204).end();return;}res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');if(fs.existsSync(file)&&fs.statSync(file).isFile())fs.createReadStream(file).pipe(res);else res.writeHead(404).end();});
let browser;const receipts={dist:root,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8')),errors:[],tiers:[]};
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(receipts,null,2));
const temp=fs.mkdtempSync('/Users/macstudio/hp-world-work/tmp/HVTTURN2/chrome-');
process.env.TMPDIR=temp;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling']});
 for(const tier of tiers){
 const context=await browser.newContext({viewport:tier===1?{width:932,height:430}:{width:1280,height:720},hasTouch:tier===1,isMobile:tier===1,deviceScaleFactor:1,serviceWorkers:'block'});
 await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 const page=await context.newPage();page.on('pageerror',e=>{receipts.errors.push(e.message);save();});
 await page.goto(`http://127.0.0.1:${server.address().port}/?qa=1&server=off&qaTier=${tier}&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:240000});
 await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
 await page.waitForTimeout(2000);if(await page.locator('#rotateDismiss').isVisible().catch(()=>false))await page.locator('#rotateDismiss').click();
 const row={tier,...await page.evaluate(()=>{const h=__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {actualTier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)};}),probes:[]};receipts.tiers.push(row);save();
 if(!/Metal|Apple/.test(row.renderer)||/SwiftShader|llvmpipe/i.test(row.renderer))throw Error('native GPU required');
 // A RAF observer samples production poses; it never advances or repairs motion.
 await page.evaluate(()=>{window.__turnFrames=[];function sample(){const h=__hp,p=h.pState.mounted?.pos??h.pState.pos;if(window.__turnRecording)__turnFrames.push({deckY:h.world.decks.yAt(p.x,p.z,window.__turnRefY),t:performance.now(),x:p.x,y:p.y,z:p.z,speed:h.pState.mounted?.vel??0,heading:h.pState.mounted?.heading??h.pState.yaw});requestAnimationFrame(sample);}requestAnimationFrame(sample);});
 for(const night of (arg('--time','both')==='both'?[false,true]:[arg('--time')==='night'])){
 await page.evaluate(n=>__hp.setTime((n?19.5:10)/24),night);
 await page.waitForTimeout(300);const actualHours=await page.evaluate(()=>__hp.dayNight.hours);if(Math.abs(actualHours-(night?19.5:10))>.1)throw Error('day/night clock mismatch');
 const scenarios=arg('--profile','edges')==='manoeuvres'?[['reverse-end',-47,-1566,0],['reverse-median',-46,-1529,Math.PI/2],['wide-turn',-44.9,-1548,Math.PI],['tight-turn',-46.7,-1548,Math.PI]]:[['curved-seam',-58.970000396765,-936.275059266728,.79208702685112],['fork-seam-east',73.98707378323023,-896.9529876967435,1.7487482270852612],['end',-47.1,-1566,Math.PI],['corner-east',-45.8,-1567,Math.PI*.75],['corner-west',-59.4,-1567,Math.PI*1.25],['outer-east',-45.5,-1550,Math.PI/2],['outer-west',-62,-1550,-Math.PI/2],['median-east',-50,-1529,-Math.PI/2],['median-west',-57.5,-1529,Math.PI/2],['median-tip',-53.8,-1541,0],['crossing',-59,-1568,Math.PI/2],['return-entry',-60,-1541,Math.PI],['normal-turn',-45.3,-1548,Math.PI]];
 for(const kind of ['motorbike','car','foot'])for(const [id,x,z,heading] of scenarios){
 if(arg('--kinds','all')!=='all'&&!arg('--kinds').split(',').includes(kind))continue;
 if(night&&kind==='foot')continue;
 if(arg('--cases','all')!=='all'&&!arg('--cases').split(',').includes(id))continue;
 const p={kind,id,x:kind==='car'&&id==='median-east'?-47:kind==='car'&&id==='median-west'?-60.5:x,z,heading,night,actualHours,turning:id.endsWith('turn'),turnRadius:id==='wide-turn'?9:id==='tight-turn'?7.2:8.6,reverse:id.startsWith('reverse-')},name=`t${tier}-${night?'night':'day'}-${kind}-${id}`;
 // Controlled repeat when ambient traffic intercepted the initial approach.
 // Keep live collision/traffic enabled; move only the starting QA pose.
 if(arg('--retry-clear','0')==='1'){
   if(kind==='car'&&id==='corner-east'){p.x=-50;p.z=-1564.5;}
   if(kind==='car'&&id==='corner-west'){p.x=-61.9;p.z=-1569.3;}
   if(kind==='car'&&id==='outer-west'){p.x=-53.9;p.z=-1556;}
   if(kind==='motorbike'&&id==='outer-west'){p.x=-53.9;p.z=-1560;}
   if(kind==='motorbike'&&id==='outer-east'){p.x=-53.9;p.z=-1560;}
 }
 await page.evaluate(async q=>{const h=__hp;h.teleport(q.x,q.z,q.heading-Math.PI,.42,10);const y=h.world.decks.topAt(q.x,q.z);h.pState.pos.y=y;h.pState.onGround=true;h.pState.vy=0;if(q.kind!=='foot'){const v=h.vehicles.find(v=>v.type===q.kind);if(!v)throw Error('missing '+q.kind);v.pos.set(q.x,y,q.z);v.heading=q.heading;v.vel=q.turning?3:q.reverse?-v.rev:v.speed;v.feel=(await import('/js/vehfeel.js')).createFeel(q.kind==='motorbike'?'moto':'car');h.mount(v);}window.__turnRefY=y;window.__turnFrames=[];window.__turnRecording=true;},p);
 let turnComplete=false;const frames=[];await page.keyboard.down(p.reverse?'KeyS':'KeyW');if(kind==='foot')await page.keyboard.down('ShiftLeft');if(p.turning)await page.keyboard.down('KeyA');
 for(let i=0;i<12;i++){
   if(p.turning&&kind!=='foot')for(let k=0;k<10;k++){
     const v=await page.evaluate(()=>({speed:__hp.pState.mounted.vel,heading:__hp.pState.mounted.heading,x:__hp.pState.mounted.pos.x,z:__hp.pState.mounted.pos.z}));
     // Latch completion before atan2 wraps at the exit; never steer back into the turn.
     const dx=v.x+53.9,dz=v.z+1548,angle=Math.atan2(-dz,dx),turnDone=turnComplete=turnComplete||angle>Math.PI-.12||v.heading>Math.PI*2-.12;
     const target=turnDone?Math.PI*2:Math.PI+Math.max(0,angle)+Math.max(-.4,Math.min(.4,(Math.hypot(dx,dz)-p.turnRadius)*.15))+.10;
     const error=Math.atan2(Math.sin(target-v.heading),Math.cos(target-v.heading));
     if(error>.025){await page.keyboard.up('KeyD');await page.keyboard.down('KeyA');}
     else if(error<-.06){await page.keyboard.up('KeyA');await page.keyboard.down('KeyD');}
     else {await page.keyboard.up('KeyA');await page.keyboard.up('KeyD');}
     if(v.speed<3){await page.keyboard.up('KeyS');await page.keyboard.down('KeyW');}
     else {await page.keyboard.up('KeyW');if(v.speed>3.8)await page.keyboard.down('KeyS');else await page.keyboard.up('KeyS');}
     await page.waitForTimeout(80);
   }else await page.waitForTimeout(p.reverse?250:125);
   frames.push((await page.screenshot({type:'jpeg',quality:60,timeout:30000})).toString('base64'));
 }
 await page.keyboard.up('KeyS');await page.keyboard.up('KeyD');
 await page.keyboard.up('KeyW');await page.keyboard.up('ShiftLeft');await page.keyboard.up('KeyA');
 const poses=await page.evaluate(()=>{window.__turnRecording=false;return __turnFrames;});
 const probe={name,...p,frames:poses,minY:Math.min(...poses.map(p=>p.y)),start:poses[0],end:poses.at(-1)};probe.belowDeck=poses.filter(p=>p.y<p.deckY-.4).length;probe.maxSpeed=Math.max(...poses.map(p=>Math.abs(p.speed)));row.probes.push(probe);save();
 // A standalone contact sheet; original frames embedded, no image dependencies.
 const html=`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#162334;color:white;font:16px sans-serif}h3{margin:8px}main{display:grid;grid-template-columns:repeat(4,320px)}img{width:320px}</style><h3>${name} · ${row.renderer}</h3><main>${frames.map(f=>`<img src="data:image/jpeg;base64,${f}">`).join('')}</main>`;
 fs.writeFileSync(path.join(out,name+'.html'),html);
 }
 await page.evaluate(()=>{const h=__hp;h.teleport(-53.5,-1549,0,1.4,43);h.pState.pos.y=h.world.decks.topAt(-53.5,-1549);});await page.waitForTimeout(800);await page.screenshot({path:path.join(out,`t${tier}-${night?'night':'day'}-overhead.png`),timeout:30000});
 await page.evaluate(()=>{const h=__hp;h.teleport(-47,-1540,0,.18,13);h.pState.pos.y=h.world.decks.topAt(-47,-1540);});await page.waitForTimeout(800);await page.screenshot({path:path.join(out,`t${tier}-${night?'night':'day'}-street.png`),timeout:30000});
 (row.lamps??=[]).push({night,actualHours,lights:await page.evaluate(()=>['left','right'].map(side=>{const l=__hp.scene.getObjectByName('hvtturn2_lamp_'+side);return l?{visible:l.visible,intensity:l.intensity}:null;}))});save();
 if(arg('--profile','edges')==='views')for(const [id,x,z,pitch,distance] of [['advance',-47,-1446,.25,14],['join-east',74.84,-898.18,1.25,20],['join-west',-183.22,-889.34,1.25,20]]){
  await page.evaluate(q=>{const h=__hp;h.teleport(q.x,q.z,0,q.pitch,q.distance);h.pState.pos.y=h.world.decks.topAt(q.x,q.z);h.pState.onGround=true;}, {x,z,pitch,distance});await page.waitForTimeout(600);await page.screenshot({path:path.join(out,`t${tier}-${night?'night':'day'}-${id}.png`),timeout:30000});
 }
 }
 // Inject a lost height only after the production frame hook recorded a valid deck pose.
 const rescue=await page.evaluate(async()=>{const h=__hp;h.teleport(-47,-1550,0,.3,10);const v=h.vehicles.find(v=>v.type==='car'),y=h.world.decks.topAt(-47,-1550);v.pos.set(-47,y,-1550);v.vel=0;v.heading=Math.PI;h.mount(v);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const before={x:v.pos.x,y:v.pos.y,z:v.pos.z};v.pos.y=2;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {before,after:{x:v.pos.x,y:v.pos.y,z:v.pos.z},heading:v.heading,vehicle:h.pState.mounted?.type,message:document.getElementById('toast')?.textContent};});
 row.rescue=rescue;save();await page.screenshot({path:path.join(out,`t${tier}-rescue.png`),timeout:30000});
 await context.close();
 }
 receipts.complete=true;
}catch(e){receipts.error=e.stack;process.exitCode=1;}
finally{await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));fs.rmSync(temp,{recursive:true,force:true});save();}
console.log('HVTTURN2_NATIVE '+JSON.stringify({complete:receipts.complete,errors:receipts.errors,error:receipts.error,tiers:receipts.tiers.map(t=>({tier:t.actualTier,renderer:t.renderer,probes:t.probes.length}))}));process.exit(process.exitCode??0);
