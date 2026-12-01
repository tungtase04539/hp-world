await import('../../../tests/net/register.mjs');
// NQEND1: reuse the INTEG2 packaged before/after, native Metal, loopback-only, owned browser cleanup.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {NQ_PLAN as P} from '../../../js/lm/thptnq_plan.js';
const {frame,junctionRoutes}=await import('../nqlink/graph.mjs');
const {at}=await import('../../../js/lm/thptnq_geometry.js');
const {stairInputRoute}=await import('../staircam/input_route.mjs');
const keyboardRoute=(page,route,options)=>stairInputRoute(page,route,{...options,phone:tier===1});
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const root=path.resolve(arg('--root','E/dist-base')),out=path.resolve(arg('--out','/Users/macstudio/hp-world-work/jobs-out/NQEND_SHARED')),phase=arg('--phase','before'),tier=+arg('--tier','1');
fs.mkdirSync(out,{recursive:true});const version=JSON.parse(fs.readFileSync(path.join(root,'version.json'))),report={phase,tier,version,pageErrors:[],consoleErrors:[],shots:[],routes:[],complete:false};
const save=()=>fs.writeFileSync(path.join(out,`${phase}-T${tier}.json`),JSON.stringify(report,null,2)+'\n');
const resume=arg('--resume','');
if(resume){
 Object.assign(report,JSON.parse(fs.readFileSync(path.join(out,`${phase}-T${tier}.json`))));
 assert.equal(report.version.sha,version.sha,'resume the same immutable package');
 if(report.error){report.previousError=report.error;delete report.error;}
 if(resume==='routes'){
  report.previousRoutes=report.routes.filter(r=>r.id!=='yard-performance');
  report.routes=report.routes.filter(r=>r.id==='yard-performance');
  report.shots=report.shots.filter(s=>s.item!==4);
 }
 report.complete=false;
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(rel==='favicon.ico'){res.writeHead(204).end();return;}const f=path.resolve(root,rel);if(!f.startsWith(root+'/')||rel.split('/').some(v=>v.startsWith('.')))throw Error('path');res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(f).on('error',()=>res.writeHead(404).end()).pipe(res);}catch{res.writeHead(404).end();}});
const centre=R=>R.reduce((s,p)=>s.map((v,i)=>v+p[i]/R.length),[0,0]),yard=centre(P.elements.Y1.poly),poses=[];
for(let i=0;i<P.lot.length;i++){
 const a=P.lot[i],b=P.lot[(i+1)%P.lot.length],u=b.map((v,k)=>v-a[k]),L=Math.hypot(...u),mid=a.map((v,k)=>(v+b[k])/2),n=[-u[1]/L,u[0]/L],c=centre(P.lot),sign=(c[0]-mid[0])*n[0]+(c[1]-mid[1])*n[1]>0?1:-1;
 for(const side of ['inside','street'])for(const direction of [-1,1]){const offset=(side==='inside'?2:-4)*sign,eye=[mid[0]+n[0]*offset,3.65,mid[1]+n[1]*offset];poses.push({item:1,id:`boundary-${i}-${side}-${direction}`,eye,target:[eye[0]+u[0]/L*direction*10-n[0]*offset,3.65,eye[2]+u[1]/L*direction*10-n[1]*offset]});}
}
const f6=frame(P.elements.D6);
for(const floor of [0,1])for(const fraction of [.06,.5,.94])for(let direction=0;direction<4;direction++){
 const p=at(f6,f6.L*fraction,-1.2),y=2.08+floor*P.elements.D6.upperFloor+1.6,a=direction*Math.PI/2;poses.push({item:2,id:`D6-L${floor+1}-${fraction}-${direction}`,eye:[p[0],y,p[1]],target:[p[0]+Math.sin(a)*10,y+.2,p[1]+Math.cos(a)*10]});
}
// INTEG2 with NQWIN2 (--windows 1): veranda interiors of the arcaded wings and yard panoramas of the facades.
if(arg('--windows','0')==='1'){
 for(const id of ['D7','D8']){const f=frame(P.elements[id]);for(const floor of [0,1])for(const fraction of [.2,.5,.8])for(let direction=0;direction<4;direction++){
  const p=at(f,f.L*fraction,-1.2),y=2.08+floor*P.elements[id].upperFloor+1.6,a=direction*Math.PI/2;poses.push({item:6,id:`${id}-L${floor+1}-${fraction}-${direction}`,eye:[p[0],y,p[1]],target:[p[0]+Math.sin(a)*10,y+.2,p[1]+Math.cos(a)*10]});}}
 for(const h of [1.7,6.5])for(let d=0;d<8;d++){const a=d*Math.PI/4;poses.push({item:7,id:`yard-${h}-${d}`,eye:[yard[0],2.08+h,yard[1]],target:[yard[0]+Math.sin(a)*20,2.08+h+1.5,yard[1]+Math.cos(a)*20]});}
 // Frontal yard facades, street sides, and a camera inside a room shell looking out through the veranda wall.
 const unit2=v=>{const l=Math.hypot(...v);return [v[0]/l,v[1]/l];};
 for(const id of ['D1','D4','D6','D7','D8']){const c=centre(P.elements[id].poly),d=unit2([yard[0]-c[0],yard[1]-c[1]]);poses.push({item:8,id:`facade-yard-${id}`,eye:[c[0]+d[0]*26,2.08+5,c[1]+d[1]*26],target:[c[0],2.08+4.5,c[1]]});}
 for(const id of ['D1','D2','D3','D4']){const c=centre(P.elements[id].poly),d=unit2([yard[0]-c[0],yard[1]-c[1]]);for(const side of [-1,1]){const t=[-d[1]*side,d[0]*side];poses.push({item:9,id:`facade-street-${id}-${side}`,eye:[c[0]-d[0]*17+t[0]*9,2.08+3.5,c[1]-d[1]*17+t[1]*9],target:[c[0],2.08+4.5,c[1]]});}}
 for(const id of ['D7','D8'])for(const floor of [0,1]){const f=frame(P.elements[id]),depth=P.elements[id].verandaDepth??2.4,p=at(f,f.L*.5,-depth-2.2),q=at(f,f.L*.5,6),y=2.08+floor*P.elements[id].upperFloor+1.6;poses.push({item:10,id:`room-out-${id}-L${floor+1}`,eye:[p[0],y,p[1]],target:[q[0],y,q[1]]});}
}
for(const side of [-1,1])poses.push({item:3,id:'roofs-'+side,eye:[yard[0]+side*75,82,yard[1]+side*68],target:[yard[0],5,yard[1]]});
// NQEND1: identical framed detail views for door and paint comparisons.
const details=arg('--details','0')==='1';
if(details){
 poses.length=0;
 const entries=JSON.parse(fs.readFileSync(path.join(root,'content/nq/entries.json'))).rooms;
 for(const id of ['gym','P24','P25','P26','P27','A2-1','A2-2','P11','P32']){
  const e=entries.find(e=>e.id===id),a=e.door,yaw=a.yaw*Math.PI/180;
  poses.push({item:8,id:'door-'+id,eye:[a.x+Math.sin(yaw)*1.65,a.y+1.6,a.z+Math.cos(yaw)*1.65],target:[a.x,a.y+1.6,a.z],fov:90});
 }
 poses.push({item:7,id:'yard',eye:[yard[0]+8,6.5,yard[1]+20],target:[yard[0]-12,6,yard[1]-5]});
}
let browser,context,page;
async function shot(id,item,time){const file=`${phase}-T${tier}-${time}-${id}.jpg`;await page.screenshot({path:path.join(out,file),type:'jpeg',quality:80,timeout:30000});report.shots.push({id,item,time,file});save();}
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 context=await browser.newContext({viewport:tier===1&&!details?{width:390,height:844}:{width:1280,height:800},hasTouch:tier===1,isMobile:tier===1,deviceScaleFactor:1,serviceWorkers:'block'});
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await context.addInitScript(()=>{let seed=73041;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};localStorage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'student',name:'Minh An',khoa:'2026–2029',at:Date.now()}));});
 page=await context.newPage();page.on('pageerror',e=>{report.pageErrors.push(e.message);save();});page.on('console',m=>{if(m.type()==='error'){report.consoleErrors.push(m.text());save();}});
 await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&server=off&time=10.5&timefreeze=1&assetsrc=pages&memtour=0&nq2011=1&nq2011sync=0&nq2011date=2026-11-20T07:46&nq2011ceremony=flag`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.teleport&&__hp.world?.lmProc?.built?.thptnq,null,{timeout:300000});
 await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();__hp.pinQuality(true);__hp.setPR(1);__hp.weather.force('clear',true);});
 await page.waitForFunction(()=>__hp.world.lmProc.complete,null,{timeout:240000});await page.evaluate(()=>__hp.nq?.ready);await page.evaluate(()=>{document.getElementById('rotateDismiss')?.click();});await page.waitForTimeout(3000);
 Object.assign(report,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})));assert.equal(report.tier,tier);assert.match(report.gpu,/Apple|Metal/);assert.doesNotMatch(report.gpu,/SwiftShader|software|llvmpipe/i);save();
 // Real yard input while collecting RAF frame time and CPU/GPU main-scene render cost.
 if(!resume&&!details){
 await page.evaluate(()=>{const h=__hp,r=h.renderer,g=r.getContext(),ext=g.getExtension('EXT_disjoint_timer_query_webgl2'),render=r.render;window.__i2perf={frames:[],cpu:[],gpu:[],pending:[],hidden:0,running:true};const s=__i2perf;let last=0;function frame(t){if(!s.running)return;if(last)s.frames.push(t-last);last=t;if(!h.player.group.visible)s.hidden++;for(const q of [...s.pending])if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)){if(!g.getParameter(ext.GPU_DISJOINT_EXT))s.gpu.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);g.deleteQuery(q);s.pending.splice(s.pending.indexOf(q),1);}requestAnimationFrame(frame);}requestAnimationFrame(frame);r.render=function(scene,camera){if(scene!==h.scene)return render.call(this,scene,camera);const q=ext&&!g.getQuery(ext.TIME_ELAPSED_EXT,g.CURRENT_QUERY)?g.createQuery():null;if(q)g.beginQuery(ext.TIME_ELAPSED_EXT,q);const start=performance.now();try{return render.call(this,scene,camera);}finally{s.cpu.push(performance.now()-start);if(q){g.endQuery(ext.TIME_ELAPSED_EXT);s.pending.push(q);}}};s.stop=()=>{s.running=false;r.render=render;};});
 const yardRoute={id:'yard-performance',points:[{x:yard[0]+4,y:2.08,z:yard[1]-6},{x:yard[0]+4,y:2.08,z:yard[1]+6},{x:yard[0]+4,y:2.08,z:yard[1]-6}]};
 report.routes.push(await keyboardRoute(page,yardRoute,{timeoutMs:45000,tolerance:.2}));await page.waitForTimeout(300);
 report.perf=await page.evaluate(()=>{const s=__i2perf;s.stop();const stats=a=>{a=a.slice(30).sort((a,b)=>a-b);return {n:a.length,median:a[Math.floor(a.length/2)],p95:a[Math.floor(a.length*.95)]};};return {frame:stats(s.frames),cpu:stats(s.cpu),gpu:stats(s.gpu),hiddenFrames:s.hidden,render:{...__hp.renderer.info.render}};});save();
 }
 if(arg('--perf-only','0')==='1'){report.complete=true;save();}
 else {
  if(resume!=='shots'&&!details){
  // Keep the production camera and avatar for all movement proof.
  const {prepare}=await import('../nqcampus/collision_audit.mjs');
  const {ctx:walkCtx}=await prepare();const ctx={E:P.elements};
  for(const floor of [1]){
   const [right,left]=junctionRoutes(ctx,floor),cf=frame(P.elements.D6),y=floor?7.08:2.08;
   const bridge=[.08,.35,.65,.92].map(t=>{const p=at(cf,cf.L*t,floor?-1.2:1.3);return {x:p[0],y,z:p[1]};});
   const points=[...left.points,...bridge,...right.points.slice().reverse()].map(p=>floor?p:{...p,y:walkCtx.surfaceY(p.x,p.z,p.y)});
   for(const reverse of [false,true]){
    await page.evaluate(()=>{__hp._aerialCam=null;window.__i2walk={frames:0,hidden:0,trace:[],running:true};const s=__i2walk;function tick(){if(!s.running)return;s.frames++;if(!__hp.player.group.visible)s.hidden++;s.trace.push({p:[__hp.pState.pos.x,__hp.pState.pos.y,__hp.pState.pos.z],yaw:__hp.camYaw(),hidden:!__hp.player.group.visible});requestAnimationFrame(tick);}requestAnimationFrame(tick);});
    const walking=keyboardRoute(page,{id:`corridor-L${floor+1}-${reverse?'back':'forward'}`,points:reverse?points.slice().reverse():points},{timeoutMs:90000,tolerance:.16});
    for(let i=0;i<3;i++){await page.waitForTimeout(700);await shot(`walk-L${floor+1}-${reverse}-${i}`,4,'day');}
    const row=await walking;row.visibility=await page.evaluate(()=>{__i2walk.running=false;return {frames:__i2walk.frames,hidden:__i2walk.hidden,trace:__i2walk.trace};});report.routes.push(row);save();
   }
  }
  // Existing perimeter route uses production joystick input, one initial placement.
  if(arg('--perimeter','0')==='1'){
   const {walkPerimeter}=await import('../nqfence/walk-live.mjs'),plan=JSON.parse(fs.readFileSync('E/integ2-perimeter.json'));
   report.perimeter=await walkPerimeter(page,plan.route,P.lot);save();
  }
  }
  // Action strips are recorded by actions.mjs under the appropriate ceremony phase.
  for(const time of arg('--walk-only','0')==='1'?[]:['day','night']){
   await page.evaluate(time=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.setTime(time==='day'?12/24:21/24);const c=__hp.renderer.domElement;c.dataset.integ2='1';let s=document.getElementById('integ2-capture-style');if(!s){s=document.createElement('style');s.id='integ2-capture-style';s.textContent='body *{visibility:hidden!important}canvas[data-integ2]{visibility:visible!important}';document.head.append(s);}},time);
   for(const pose of poses){if(report.shots.some(s=>s.id===pose.id&&s.time===time))continue;await page.evaluate(async pose=>{const T=await import('/lib/three.module.js'),cam=new T.PerspectiveCamera(pose.fov||75,innerWidth/innerHeight,.06,3000);cam.position.fromArray(pose.eye);cam.lookAt(...pose.target);cam.updateMatrixWorld(true);__hp._aerialCam=cam;},pose);await page.waitForTimeout(180);await shot(pose.id,pose.item,time);}
  }
  report.complete=true;save();
 }
}catch(e){report.error=e.stack;process.exitCode=1;save();}
finally{await context?.close();await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));save();}
console.log('NQEND1_GPU '+JSON.stringify({phase,tier,complete:report.complete,gpu:report.gpu,perf:report.perf,pageErrors:report.pageErrors,consoleErrors:report.consoleErrors,routes:report.routes.map(({samples,visibility,...r})=>({...r,...(visibility?{visibility:{frames:visibility.frames,hidden:visibility.hidden}}:{})})),error:report.error}));
process.exit(process.exitCode||0);
