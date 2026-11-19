// STAIRCAM1: packaged native-GPU walks; only the starting pose is placed.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {setup} from '../nqcampus/cam_audit.mjs';
import {stairRoutes} from '../nqcampus/collision_audit.mjs';
import {stairInputRoute} from './input_route.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];};
const serveRoot=path.resolve(arg('--dist','E/dist')),out=path.resolve(arg('--out')),tier=+arg('--tier','3'),phone=tier===1;
const result={dist:serveRoot,sha:JSON.parse(fs.readFileSync(path.join(serveRoot,'version.json'))).sha,runtimeHashes:Object.fromEntries(['js/main.js','js/footprints.js','js/lm/thptnq_campus.js','js/lm/thptnq_r1.js','js/cam_stairs.js'].filter(f=>fs.existsSync(path.join(serveRoot,f))).map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(serveRoot,f))).digest('hex')])),tier,routes:[],pageErrors:[],httpErrors:[],externalBlocked:[]};
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(result,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(serveRoot,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(serveRoot+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
  res.writeHead(404).end();
});
let browser;
const tmp=fs.mkdtempSync('/Users/macstudio/hp-world-work/tmp/STAIRCAM1/browser-');
const prior=process.env.TMPDIR;
try {
  const ctx=await setup(arg('--runtime-root'));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  process.env.TMPDIR=tmp;
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const context=await browser.newContext({viewport:phone?{width:932,height:430}:{width:1280,height:720},deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
  await context.addInitScript(()=>localStorage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at:Date.now()})));
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1')return route.continue();result.externalBlocked.push(u.origin+u.pathname);return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>{result.pageErrors.push(e.message);save();});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&server=off&qaTier=${tier}&nq2011=1&nq2011sync=0&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq,null,{timeout:180000});
  await page.evaluate(()=>window.__hp.nq.ready);
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
  await page.waitForTimeout(1500);
  if(await page.locator('#rotateDismiss').isVisible().catch(()=>false))await page.locator('#rotateDismiss').click();
  await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');window.__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,14);});
  await page.waitForFunction(()=>window.__hp.world.lmProc?.built?.thptnq,null,{timeout:120000});
  await page.waitForTimeout(6000);
  Object.assign(result,await page.evaluate(()=>{const h=window.__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {tier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER),playerSolidPlans:h.world.decks.terraces.filter(t=>t.playerSolids).map(t=>({id:t.id,volumes:t.playerSolids.length}))};}));
  if(!/Metal|Apple/.test(result.renderer)||/SwiftShader|llvmpipe|software/i.test(result.renderer))throw Error('native Metal renderer required');
  await page.evaluate(()=>{
    const h=__hp,render=h.renderer.render;
    window.__stairFrames=[];window.__stairShots=[];window.__stairRecording=false;
    h.renderer.render=function(scene,camera,...rest){
      if(scene===h.scene&&camera===h.camera&&window.__stairRecording){
        const p=h.pState.pos,c=h.camera.position;
        if(h.input.forward||h.input.right)window.__stairFrames.push({t:performance.now(),visible:h.player.group.visible,p:[p.x,p.y,p.z],c:[c.x,c.y,c.z],yaw:h.camYaw()});
      }
      return render.call(this,scene,camera,...rest);
    };
    h.hooks.on('rendered',()=>{
      const n=window.__stairFrames.length;
      if(window.__stairRecording&&(h.input.forward||h.input.right)&&n&&n%4===0){const p=h.pState.pos;window.__stairShots.push({frame:n,p:[p.x,p.y,p.z],data:h.renderer.domElement.toDataURL('image/jpeg',.8).split(',')[1]});}
    });
  });
  for(const route of stairRoutes(ctx).sort((a,b)=>b.id.localeCompare(a.id)).filter(q=>!arg('--only')||q.id.startsWith(arg('--only')))){
    await page.evaluate(()=>{window.__stairFrames=[];window.__stairShots=[];window.__stairRecording=true;});
    const row=await stairInputRoute(page,route,{tolerance:.05,timeoutMs:60000,phone});
    const captured=await page.evaluate(()=>{window.__stairRecording=false;return {frames:window.__stairFrames,shots:window.__stairShots};});
    row.rendered=captured.frames;row.hidden=row.rendered.filter(q=>!q.visible).length;row.inputFrames=row.rendered.length;row.shots=[];row.strips=[];result.routes.push(row);save();
    for(const [i,shot]of captured.shots.entries()){const name=route.id+'_'+String(i).padStart(3,'0')+'.jpg';fs.writeFileSync(path.join(out,name),Buffer.from(shot.data,'base64'));row.shots.push({name,frame:shot.frame,p:shot.p});}
    for(const part of ['lower','upper']){
      const t=ctx.b.pend.terraces.find(t=>t.id===route.id.split('_')[0]+'_'+part),f=t.frame;
      const eligible=captured.shots.filter(s=>{const [x,,z]=s.p,dx=x-f.ox,dz=z-f.oz,u=dx*Math.cos(f.th)-dz*Math.sin(f.th),v=dx*Math.sin(f.th)+dz*Math.cos(f.th);return u>=t.u0&&u<=t.u1&&v>=t.rows[0].d0&&v<=t.rows.at(-1).d1;});
      if(eligible.length<12)throw Error(route.id+' '+part+' needs 12 distinct rendered frames, got '+eligible.length);
      const frames=Array.from({length:12},(_,i)=>eligible[Math.round(i*(eligible.length-1)/11)]),name=route.id+'_'+part+'_strip.jpg';
      const data=await page.evaluate(async frames=>{const images=await Promise.all(frames.map(src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src='data:image/jpeg;base64,'+src;}))),c=document.createElement('canvas'),w=480,h=Math.round(w*images[0].height/images[0].width);c.width=w*4;c.height=h*3;const g=c.getContext('2d');images.forEach((q,i)=>g.drawImage(q,i%4*w,Math.floor(i/4)*h,w,h));return c.toDataURL('image/jpeg',.82).split(',')[1];},frames.map(s=>s.data));
      fs.writeFileSync(path.join(out,name),Buffer.from(data,'base64'));row.strips.push({part,name,frames:frames.map(s=>s.frame)});
    }
    save();console.log('STAIRCAM1_WALK '+JSON.stringify({tier,id:row.id,pass:row.pass,hidden:row.hidden,frames:row.inputFrames}));
  }
  await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.34,13);});
  await page.waitForTimeout(2000);
  result.frameTime=await page.evaluate(async()=>{
    const samples=[];await new Promise(resolve=>{let last;function tick(t){if(last)samples.push(t-last);last=t;if(samples.length<360)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
    const sorted=samples.slice().sort((a,b)=>a-b);return {mean:samples.reduce((a,b)=>a+b,0)/samples.length,median:sorted[180],p95:sorted[342],samples};
  });
  await page.evaluate(()=>{const h=__hp,d=h.nq.qa.drum;h.teleport(d.pose.standPoint.x,d.pose.standPoint.z,d.pose.yaw,.3,3);h.pState.pos.y=d.y0+d.pose.floorY;h.pState.yaw=d.pose.yaw;});
  await page.waitForTimeout(800);await page.keyboard.press('e');
  await page.waitForFunction(()=>__hp.nq.qa.drum.snapshot().state==='menu',null,{timeout:10000});
  await page.locator('.nqDrumMenu button').first().click();
  await page.waitForFunction(()=>__hp.nq.qa.drum.snapshot().t>=.65,null,{timeout:10000});await page.keyboard.press('j');
  result.drum=await page.evaluate(()=>({snapshot:__hp.nq.qa.drum.snapshot(),visible:__hp.player.group.visible,player:__hp.pState.pos.toArray(),camera:__hp.camera.position.toArray()}));
  await page.screenshot({path:path.join(out,'drum-playing.jpg'),type:'jpeg',quality:85});
  const drumWorld=await page.evaluate(()=>new Promise(resolve=>{const off=__hp.hooks.on('rendered',()=>{off();resolve(__hp.renderer.domElement.toDataURL('image/jpeg',.85).split(',')[1]);});}));
  fs.writeFileSync(path.join(out,'drum-world.jpg'),Buffer.from(drumWorld,'base64'));await page.keyboard.press('Escape');
  result.complete=true;save();
} finally {await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));if(prior===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=prior;fs.rmSync(tmp,{recursive:true,force:true});save();}
