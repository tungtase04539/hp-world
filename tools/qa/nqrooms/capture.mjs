await import('../../../tests/net/register.mjs');
// Packaged local game only. Invoke through gpulock; one browser, ephemeral ports.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const {deriveRooms,roomPoint}=await import('../../../js/lm/thptnq_rooms_plan.js');

const ROOT=path.resolve(new URL('../../../',import.meta.url).pathname),out=path.resolve(process.argv[2]||'E/rooms-capture');
const shared='/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED';
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(shared,{recursive:true});
const candidateOnly=process.argv.includes('--candidate-only');
const receipt=candidateOnly?JSON.parse(fs.readFileSync(path.join(out,'receipt.json'),'utf8')):{at:new Date().toISOString(),runs:[],stage:'stage1-closed-fallback',walkable:false};
if(candidateOnly){receipt.runs=receipt.runs.filter(row=>row.version==='base');receipt.candidateRefreshedAt=new Date().toISOString();}
const save=()=>fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
async function serve(root){
  const server=http.createServer((req,res)=>{
    const name=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(root+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
    if(name==='/favicon.ico'){res.writeHead(204).end();return;}
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server;
}
const layout=deriveRooms(),r=layout.rooms.find(r=>r.number===8&&r.level===0),l=layout.lobby;
const cameras=[
  {id:'inside-along',eye:roomPoint(l,l.width/2,1.2,1.65),target:roomPoint(l,-9,1.2,1.65)},
  {id:'inside-out',eye:roomPoint(l,l.width/2,4.2,1.65),target:roomPoint(l,l.width/2,-8,1.65)},
  {id:'veranda',eye:roomPoint(l,l.width/2,-5,2.1),target:roomPoint(l,l.width/2,6,1.7)},
  {id:'cutaway',eye:roomPoint(l,l.width/2,4,35),target:roomPoint(l,l.width/2,4,0),cutaway:true},
  {id:'classroom-board',eye:roomPoint(r,r.width/2,.8,1.65),target:roomPoint(r,r.width/2,r.depth-1,1.7)},
  {id:'classroom-door',eye:roomPoint(r,r.width-.9,r.depth-2,1.65),target:roomPoint(r,r.width/2,.3,1.5)}
];
receipt.cameras=cameras;
let browser;const servers=[];
const {chromium}=await import(PW_URL);
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(const version of candidateOnly?['candidate']:['base','candidate']){
    const root=path.join(ROOT,'E',version==='base'?'dist-base':'dist'),server=await serve(root);servers.push(server);
    for(const tier of [3,1]){
      const row={version,tier,errors:[],http:[],consoleErrors:[],sheets:[],timings:[],packageVersion:JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'))};
      row.servedHashes=Object.fromEntries(['js/lm/thptnq_campus.js','js/lm/thptnq_rooms.js','js/lm/thptnq_rooms_plan.js','js/lm/thptnq_rooms_atlas.js','js/lm/thptnq_rooms_kit.js'].filter(f=>fs.existsSync(path.join(root,f))).map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));receipt.runs.push(row);save();
      const context=await browser.newContext({viewport:tier===3?{width:1280,height:800}:{width:932,height:430},deviceScaleFactor:1,serviceWorkers:'block',isMobile:tier===1,hasTouch:tier===1});
      await context.addInitScript(()=>{let seed=20112026;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
      await context.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='127.0.0.1'?route.continue():route.abort();});
      const page=await context.newPage();page.setDefaultTimeout(180000);
      page.on('pageerror',e=>{row.errors.push(e.message);save();});page.on('console',m=>{if(m.type()==='error')row.consoleErrors.push(m.text().slice(0,500));});
      page.on('response',r=>{if(r.status()>=400)row.http.push({path:new URL(r.url()).pathname,status:r.status()});});
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&server=off&qaTier=${tier}&nq2011=1&nq2011sync=0&time=10:00&timefreeze=1&perfstatic=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:180000});
      await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq);
      await page.evaluate(()=>window.__hp.nq.ready);
      await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'));
      await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);__hp.setPR(1);__hp.teleport(-245,285,0,.3,14);});
      await page.waitForFunction(()=>window.__hp?.world?.lmProc?.built?.thptnq);
      if(version==='candidate')await page.waitForFunction(()=>window.__hp?.world?.nqRooms);
      await page.waitForTimeout(2500);
      Object.assign(row,await page.evaluate(()=>{const h=__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {tier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER),summary:h.world.nqRooms?.summary??null,campusTriangles:h.world.lmProc.built.thptnq.tris};}));
      assert.equal(row.tier,tier);assert.match(row.renderer,/Metal|Apple/);assert.doesNotMatch(row.renderer,/SwiftShader|llvmpipe|software/i);
      await page.addStyleTag({content:'body *{visibility:hidden!important}canvas[data-rooms-render]{visibility:visible!important}'});
      await page.evaluate(()=>__hp.renderer.domElement.setAttribute('data-rooms-render',''));
      async function camera(view){
        await page.evaluate(view=>{const h=__hp,c=h._aerialCam??h.camera.clone();c.fov=view.cutaway?65:62;c.aspect=innerWidth/innerHeight;c.position.set(...view.eye);c.up.set(0,1,0);c.lookAt(...view.target);c.updateProjectionMatrix();c.updateMatrixWorld(true);h._aerialCam=c;h.renderer.clippingPlanes=view.cutaway?[new h.THREE.Plane(new h.THREE.Vector3(0,-1,0),5.1)]:[];},view);
        await page.waitForTimeout(650);
      }
      for(const [label,hour]of [['day',10],['night',21]]){
        await page.evaluate(hour=>__hp.setTime(hour/24),hour);await page.waitForTimeout(1200);
        const pictures=[];
        for(const view of cameras){await camera(view);const bytes=await page.screenshot({type:'jpeg',quality:80,timeout:30000});const name=`NQROOMS1_${version}_T${tier}_${label}_${view.id}.jpg`;fs.writeFileSync(path.join(out,name),bytes);pictures.push(bytes.toString('base64'));}
        const sheet=await page.evaluate(async pictures=>{const images=await Promise.all(pictures.map(async s=>createImageBitmap(await(await fetch('data:image/jpeg;base64,'+s)).blob())));const c=document.createElement('canvas');c.width=images[0].width*3;c.height=images[0].height*2;const g=c.getContext('2d');images.forEach((im,i)=>g.drawImage(im,(i%3)*im.width,Math.floor(i/3)*im.height));return c.toDataURL('image/jpeg',.78).split(',')[1];},pictures);
        const bytes=Buffer.from(sheet,'base64'),name=`NQROOMS1_${version}_T${tier}_${label}.jpg`;assert.ok(bytes.length<=2*1024*1024);fs.writeFileSync(path.join(shared,name),bytes);row.sheets.push({name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});save();
      }
      await page.evaluate(()=>__hp.setTime(10/24));
      for(const view of [{id:'yard',eye:roomPoint(l,l.width/2,-28,8),target:roomPoint(l,l.width/2,2,2)},{id:'room',eye:roomPoint(r,r.width/2,.8,1.65),target:roomPoint(r,r.width/2,r.depth-1,1.7)}]){
        await camera(view);
        for(let repeat=0;repeat<3;repeat++)row.timings.push(await page.evaluate(async ({id,repeat})=>{
          const h=__hp,intervals=[],cpu=[],original=h.renderer.render;let frameCPU=0,last;
          h.renderer.render=function(...args){const begin=performance.now();const result=original.apply(this,args);frameCPU+=performance.now()-begin;return result;};
          try{await new Promise(resolve=>{function tick(t){if(last!==undefined){intervals.push(t-last);cpu.push(frameCPU);}frameCPU=0;last=t;if(intervals.length>=120)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});}
          finally{h.renderer.render=original;}
          const q=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.floor((a.length-1)*p)];return {view:id,repeat,frames:intervals.length,medianMs:q(intervals,.5),p95Ms:q(intervals,.95),renderCpuMedianMs:q(cpu,.5)};
        },{id:view.id,repeat}));save();
      }
      await page.evaluate(()=>{__hp._aerialCam=null;__hp.renderer.clippingPlanes=[];});
      await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js'),a=SITE.doors.L1,yaw=a.yaw*Math.PI/180;__hp.teleport(a.x+Math.sin(yaw)*.7,a.z+Math.cos(yaw)*.7,yaw,.25,4);__hp.pState.pos.y=2.08;__hp.pState.vy=0;});
      await page.waitForTimeout(700);await page.keyboard.press('KeyE');
      try{await page.waitForFunction(()=>__hp.nq.state().indoor,null,{timeout:12000});row.eKey={entered:true,cell:await page.evaluate(()=>__hp.nq.state().cell)};await page.keyboard.press('Escape');await page.waitForFunction(()=>!__hp.nq.state().indoor,null,{timeout:12000});row.eKey.exited=true;}
      catch(error){row.eKey={error:error.message};}
      row.threeRoomWalk={done:false,reason:'Pinned blanket blockers retained; no claim of walking through furnished rooms.'};
      save();await context.close();
    }
  }
}finally{await browser?.close();for(const server of servers)await new Promise(resolve=>server.close(resolve));save();}
console.log('NQROOMS1_CAPTURE '+JSON.stringify({runs:receipt.runs.length,pageErrors:receipt.runs.reduce((n,r)=>n+r.errors.length,0),receipt:path.join(out,'receipt.json')}));
