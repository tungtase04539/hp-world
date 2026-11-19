// NQFENCE1: offline packaged game, native GPU only; loopback ports are allocated by the OS.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {NQ_PLAN as P} from '../../../js/lm/thptnq_plan.js';
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const root=path.resolve(arg('--root','E/base-dist')),out=path.resolve(arg('--out','/Users/macstudio/hp-world-work/jobs-out/FENCE_SHARED')),phase=arg('--phase','before');
fs.mkdirSync(out,{recursive:true});const version=JSON.parse(fs.readFileSync(path.join(root,'version.json')));if(arg('--commit',version.sha)!==version.sha)throw Error('packaged commit mismatch');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{try{if(req.url==='/__fence_audit.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(new URL('./browser-audit.js',import.meta.url)));return;}const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',f=path.resolve(root,rel);if(!f.startsWith(root+'/')||rel.split('/').some(v=>v.startsWith('.')))throw Error('path');res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']});
 for(const tier of arg('--tiers','3,1').split(',').map(Number)){
  const viewport=tier===1&&arg('--phone','0')==='1'?{width:390,height:844}:{width:1200,height:750};const context=await browser.newContext({viewport,serviceWorkers:'block',deviceScaleFactor:1});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await context.addInitScript(()=>{let seed=73041;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&server=off&time=13.5&timefreeze=1&perfstatic=1&assetsrc=pages&memtour=0`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport&&__hp.world?.lmProc?.built?.thptnq,null,{timeout:300000});
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();__hp.pinQuality(true);__hp.setPR(1);__hp.weather.force('clear',true);__hp.teleport(-220,321,0,.1,.1);});
  await page.waitForFunction(()=>__hp.world.lmProc.complete,null,{timeout:240000});
  const receipt=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));
  if(receipt.tier!==tier||!/Apple|Metal/.test(receipt.gpu)||/SwiftShader/.test(receipt.gpu))throw Error('native GPU/tier mismatch '+JSON.stringify(receipt));
  await page.evaluate(()=>{const c=__hp.renderer.domElement;c.dataset.nqFence='1';const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas[data-nq-fence]{visibility:visible!important}';document.head.append(s);});
  const neighbours=await page.evaluate(async P=>{
   const {treeSystem}=await import('/js/trees.js');const xs=P.lot.map(p=>p[0]),zs=P.lot.map(p=>p[1]),near=(x,z)=>x>Math.min(...xs)-2&&x<Math.max(...xs)+2&&z>Math.min(...zs)-2&&z<Math.max(...zs)+2;
   const trees=treeSystem().recs.filter(r=>near(r.x,r.z)).map(({x,z,H,Rr,src})=>({x,z,H,Rr,src}));
   const props=Object.fromEntries(Object.entries(window.__hpProps?.lists||{}).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.filter(r=>near(r.x,r.z)).map(r=>({x:r.x,z:r.z,kind:r.kind,model:r.model}))]).filter(([,v])=>v.length));
   const masses=__hp.world.lmMasses.filter(m=>m.key!=='thptnq'&&m.ring?.some(p=>near(...p))).map(m=>({key:m.key,ring:m.ring,h:m.h}));const colliders=__hp.world.colliders.filter(r=>near(r.x,r.z)).map(({x,z,r})=>({x,z,r}));const D=__hp.world.rbData,fabric=[];for(let b=0;b<D.nB;b++){const ring=[];for(let i=D.vStart[b];i<D.vStart[b+1];i++)ring.push([D.x[i],D.z[i]]);if(ring.some(p=>near(...p)))fabric.push({id:b,dead:D.dead[b],ring});}return {trees,props,masses,colliders,fabric};
  },P);fs.writeFileSync(path.join(out,`${phase}-T${tier}-neighbours.json`),JSON.stringify(neighbours));
  if(arg('--probe-walk','0')==='1'){
   const end=JSON.parse(fs.readFileSync('/Users/macstudio/hp-world-work/jobs-out/FENCE_SHARED/after-T3-walk.json')).end;
   const data=await page.evaluate(async end=>{const hp=__hp,T=await import('/lib/three.module.js'),fp=await import('/js/footprints.js'),volume=fp.playerVolumeIndex(hp.world),rows=[];
    for(const dx of [0,.1,.3,.6,1]){const start={x:end[0]+dx,y:end[1],z:end[2]},q={...start};hp.world.resolveCollisions(q,.45);const fabric={...start},parcel={...start},city={...start};hp.world.fabric?.collide(fabric,.45);hp.world.parcels?.collide(parcel,.45);hp.world.cityx?.collide(city,.45);rows.push({start,end:q,fabric,parcel,city,volumes:volume.hits(start,.45).map(v=>({id:v.id,ring:v.ring}))});}
    const objects=[];hp.scene.traverse(o=>{if(!o.isMesh||!o.visible)return;const p=o.getWorldPosition(new T.Vector3());if(Math.hypot(p.x-end[0],p.z-end[2])<3)objects.push({name:o.name,pos:p.toArray(),data:Object.keys(o.userData)});});return {rows,objects,parcelSegments:hp.world.parcels?.segs?.filter(s=>Math.min(Math.hypot(s[0]-end[0],s[1]-end[2]),Math.hypot(s[2]-end[0],s[3]-end[2]))<5)};
   },end);fs.writeFileSync(path.join(out,'block-probe.json'),JSON.stringify(data));
  }
  const mid=R=>R.reduce((a,p)=>a.map((v,i)=>v+p[i]/R.length),[0,0]);
  const c=mid(P.lot),shed=mid(P.elements.N1.poly),poses=[{id:'owner-N1',eye:[shed[0],3.6,shed[1]-1.2],target:[shed[0]+12,3.6,shed[1]+4]}];
  for(const [i,v]of P.lot.entries()){const dx=c[0]-v[0],dz=c[1]-v[1],d=Math.hypot(dx,dz);poses.push({id:'corner-'+i,eye:[v[0]+dx/d*2,3.6,v[1]+dz/d*2],target:[v[0],3.6,v[1]]});poses.push({id:'street-'+i,eye:[v[0]-dx/d*5,3.6,v[1]-dz/d*5],target:[v[0],3.6,v[1]]});}
  if(arg('--quick','0')==='1')poses.splice(1);if(arg('--audit-only','0')==='1')poses.splice(0);
  for(const night of [false,true]){if(arg('--quick','0')!=='1'){await page.evaluate(n=>__hp.setTime(n?.88:.56),night);await page.waitForTimeout(300);const audit=await page.evaluate(async P=>{const {gpuPerimeter}=await import('/__fence_audit.js');return gpuPerimeter(__hp,P);},P);fs.writeFileSync(path.join(out,`${phase}-T${tier}-${night?'night':'day'}-pixels.json`),JSON.stringify(audit));console.log(JSON.stringify({phase,tier,night,gpuLeaks:audit.leakingMetres}));}for(const pose of poses){await page.evaluate(async({pose,night})=>{const T=await import('/lib/three.module.js');__hp.setTime(night?.88:.56);const cam=new T.PerspectiveCamera(65,innerWidth/innerHeight,.08,3000);cam.position.fromArray(pose.eye);cam.lookAt(...pose.target);cam.updateMatrixWorld(true);__hp._aerialCam=cam;__hp.player.group.visible=false;},{pose,night});await page.waitForTimeout(450);await page.screenshot({path:path.join(out,`${phase}-T${tier}-${night?'night':'day'}-${pose.id}.jpg`),type:'jpeg',quality:82});}}
  if(arg('--quick','0')!=='1'&&arg('--audit-only','0')!=='1'){
   const pixels=JSON.parse(fs.readFileSync(path.join(out,`${phase}-T${tier}-day-pixels.json`)));
   await page.evaluate(async({P,pixels})=>{const T=await import('/lib/three.module.js'),c=P.lot.reduce((a,p)=>[a[0]+p[0]/P.lot.length,a[1]+p[1]/P.lot.length],[0,0]),cam=new T.OrthographicCamera(-82,82,52,-52,.1,400);cam.position.set(c[0],180,c[1]);cam.up.set(0,0,-1);cam.lookAt(c[0],0,c[1]);cam.updateMatrixWorld(true);__hp._aerialCam=cam;__hp.setTime(.56);
    const group=new T.Group();for(const e of pixels.edges.filter(e=>e.side==='inside')){const a=P.lot[e.edge],b=P.lot[(e.edge+1)%P.lot.length],u=[(b[0]-a[0])/e.length,(b[1]-a[1])/e.length];for(const m of e.metres){const p=t=>new T.Vector3(a[0]+u[0]*t,60,a[1]+u[1]*t),g=new T.BufferGeometry().setFromPoints([p(m.metre),p(m.metre+m.length)]),material=new T.LineBasicMaterial({color:m.pixels?0xe53d43:m.gatePixels?0x2385d1:0x34b46e,depthTest:false});group.add(new T.Line(g,material));}}__hp.scene.add(group);window.__fenceTop=group;
   },{P,pixels});await page.waitForTimeout(300);await page.screenshot({path:path.join(out,`${phase}-T${tier}-top.jpg`),type:'jpeg',quality:85});await page.evaluate(()=>{__hp.scene.remove(window.__fenceTop);window.__fenceTop=null;});
  }
  if(arg('--walk','0')==='1'){const {walkPerimeter}=await import('./walk-live.mjs'),plan=JSON.parse(fs.readFileSync('E/fence-walk.json'));await page.evaluate(()=>{__hp.scene.remove(window.__fenceTop);__hp.setTime(.56);});const walk=await walkPerimeter(page,plan.route,P.lot);fs.writeFileSync(path.join(out,`${phase}-T${tier}-walk.json`),JSON.stringify(walk));console.log(JSON.stringify({phase,tier,walkError:walk.error,reached:walk.reached,waypoints:walk.waypoints,outsideFrames:walk.outsideFrames}));}
  if(JSON.parse(fs.readFileSync(path.join(root,'version.json'))).sha!==version.sha)throw Error('package changed during capture');
  fs.writeFileSync(path.join(out,`${phase}-T${tier}-receipt.json`),JSON.stringify({...receipt,phase,root,version,viewport,errors,poses},null,2));console.log(JSON.stringify({phase,...receipt,errors}));await context.close();
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
