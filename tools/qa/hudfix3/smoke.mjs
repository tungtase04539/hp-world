// HUDFIX3: offline packaged before/after on native Metal; all services blocked.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {setup} from '../nqcampus/cam_audit.mjs';
import {movementPoses} from '../camkeys/poses.mjs';
import {execFileSync} from 'node:child_process';
import {releaseText} from '../../build_pages.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];};
const serveRoot=path.resolve(arg('--dist','E/dist')),out=path.resolve(arg('--out')),tier=+arg('--tier','3'),phone=tier===1;
const baseline=process.argv.includes('--base'),overrides=new Map();
if(baseline)for(const file of ['js/main.js','js/cam_stairs.js','js/ui/port-kit.js','js/ui/voice.js','js/ui/notice-center.js','js/ui/notice-state.js','cam-nang/index.html'])overrides.set('/'+file,releaseText(file,execFileSync('git',['show','0e002001d2b34427d134d35538e02da0ca2c4199:'+file],{encoding:'utf8',timeout:10000,maxBuffer:4<<20})).out);
const result={baseline,dist:serveRoot,sha:JSON.parse(fs.readFileSync(path.join(serveRoot,'version.json'))).sha,runtimeHashes:Object.fromEntries(['js/main.js','js/footprints.js','js/lm/thptnq_campus.js','js/lm/thptnq_r1.js','js/cam_stairs.js','js/ui/port-kit.js','js/ui/voice.js','js/ui/notice-center.js','js/ui/notice-state.js','cam-nang/index.html'].filter(f=>fs.existsSync(path.join(serveRoot,f))).map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(serveRoot,f))).digest('hex')])),tier,routes:[],pageErrors:[],httpErrors:[],externalBlocked:[]};
fs.mkdirSync(out,{recursive:true});
result.runtimeSha=baseline?'0e002001d2b34427d134d35538e02da0ca2c4199':result.sha;
for(const file of Object.keys(result.runtimeHashes))result.runtimeHashes[file]=createHash('sha256').update(overrides.get('/'+file)??fs.readFileSync(path.join(serveRoot,file))).digest('hex');
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(result,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(serveRoot,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(serveRoot+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  if(overrides.has(name)){res.end(overrides.get(name));return;}
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
  res.writeHead(404).end();
});
let browser;
const tmp=fs.mkdtempSync('/Users/macstudio/hp-world-work/tmp/HUDFIX3-browser-');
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
  const shot=async name=>{await page.screenshot({path:path.join(out,name+'.png')});};
  const pose=movementPoses(ctx).find(p=>p.volume==='D7_upper_veranda'&&!p.reverse)||movementPoses(ctx).find(p=>p.volume.includes('D7')&&!p.reverse);
  if(!pose)throw Error('D7 upper veranda pose missing');
  result.pose=pose;
  await page.evaluate(pose=>{__hp.teleport(pose.x,pose.z,Math.PI/2,.34,4);__hp.pState.pos.y=pose.y;__hp.pState.vy=0;},{...pose});
  await page.waitForTimeout(500);await shot('veranda-before-drag');
  await page.evaluate(()=>{
    const h=__hp,canStep=h.world.landmarkCollision.canStep,render=h.renderer.render;let requested=false;window.__hudfix3Frames=[];
    h.renderer.render=function(scene,camera,...rest){if(scene===h.scene&&camera===h.camera)requested=false;return render.call(this,scene,camera,...rest);};
    h.world.landmarkCollision.canStep=function(p,x,z,...rest){
      if(!requested&&p===h.pState.pos&&h.input.forward){requested=true;const dx=x-p.x,dz=z-p.z;window.__hudfix3Frames.push({t:performance.now(),x:p.x,z:p.z,y:p.y,yaw:h.camYaw(),moveYaw:Math.atan2(-dx,-dz)});}
      return canStep.call(this,p,x,z,...rest);
    };
  });
  await page.keyboard.down('KeyW');
  try{
    await page.waitForTimeout(300);await page.mouse.move(1000,280);await page.mouse.down();
    await page.mouse.move(1000-Math.PI/.0052,280,{steps:40});await page.mouse.up();
    await page.waitForTimeout(700);await shot('veranda-held-after-drag');
    result.dragFrames=await page.evaluate(()=>window.__hudfix3Frames.splice(0));
    // Place at the adjacent volume exit without a camera reset or key release.
    // Production movement/camera then complete the transition continuously.
    const hall=ctx.b.pend.terraces.flatMap(t=>t.stairCameras||[]).find(h=>h.id===pose.volume);
    const [a,b,,d]=hall.ring,exit={x:a[0]+(b[0]-a[0])*.5+(d[0]-a[0])*1.1,z:a[1]+(b[1]-a[1])*.5+(d[1]-a[1])*1.1};
    await page.evaluate(p=>{__hp.pState.pos.x=p.x;__hp.pState.pos.z=p.z;},exit);
    await page.waitForTimeout(700);await shot('held-after-volume-exit');
    result.exitFrames=await page.evaluate(()=>window.__hudfix3Frames.splice(0));
  }finally{await page.keyboard.up('KeyW');await page.mouse.up();}
  await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,14);});
  await page.waitForTimeout(500);
  await page.evaluate(async()=>{for(const id of ['updateNotice','gpuHelp'])document.getElementById(id)?.remove();for(const n of document.querySelectorAll('.pc-save'))n.remove();document.activeElement?.blur();(await import('/js/ui/notice-center.js')).noticeCenter().pump();});
  await page.evaluate(async()=>{
    const {toast}=await import('/js/ui/port-kit.js');window.__hudfix3Root=document.createElement('section');__hudfix3Root.className='pc-kit';document.body.append(__hudfix3Root);
    window.__hudfix3Dismiss=toast(__hudfix3Root,'HUDFIX3 error',{error:true});toast(__hudfix3Root,'HUDFIX3 normal',{duration:2500});
  });
  await shot('error-and-queued-normal');await page.waitForTimeout(9400);
  result.afterErrorWindow=await page.evaluate(async()=>(await import('/js/ui/notice-center.js')).noticeCenter().snapshot());
  if(!baseline)await page.waitForFunction(()=>[...document.querySelectorAll('.pc-toast[data-nq-notice-held="false"]')].some(n=>n.textContent.includes('HUDFIX3 normal')),null,{timeout:10000});
  await shot('error-expired-normal-visible');
  result.notices=await page.evaluate(async()=>({state:(await import('/js/ui/notice-center.js')).noticeCenter().snapshot(),local:__hudfix3Root.querySelector('.pc-toasts')?.textContent??''}));
  if(!baseline&&result.notices.state.active?.source!=='port-kit')throw Error('normal notice not delivered after error expiry');
  await page.evaluate(()=>window.__hudfix3Dismiss());await page.waitForTimeout(3000);
  await page.evaluate(async()=>{
    const dialog=document.createElement('dialog');dialog.className='pc-dialog';window.__hudfix3Dialog=dialog;__hudfix3Root.append(dialog);dialog.showModal();
    (await import('/js/ui/port-kit.js')).toast(__hudfix3Root,'HUDFIX3 dialog success',{duration:6000});
    const initial={policy:{enabled:true,proximity:true,calls:true},microphone:false,peers:[],speaking:false};
    const ui=(await import('/js/ui/voice.js')).createVoiceUI({snapshot:()=>initial,answer(){window.__hudfix3Answered=true;},hangup(){},hold(){}},{friends:async()=>[],nameOf:()=> 'HUDFIX3'});
    ui.update({...initial,call:{action:'incoming',callId:'hudfix3',peer:2}});
  });
  await page.waitForTimeout(200);await shot('dialog-success-and-incoming-call');
  result.dialog=await page.evaluate(async()=>({state:(await import('/js/ui/notice-center.js')).noticeCenter().snapshot(),local:__hudfix3Dialog.querySelector('.pc-toasts')?.textContent??'',voice:[...__hudfix3Dialog.querySelectorAll('[data-nq-voice-notice]')].some(n=>getComputedStyle(n).display!=='none')}));
  if(!baseline&&(!result.dialog.voice||!result.dialog.local))throw Error('dialog feedback or incoming call is hidden');
  if(!baseline){await page.locator('[data-nq-voice-notice] button').first().click();if(!await page.evaluate(()=>window.__hudfix3Answered))throw Error('answer action inert');}
  result.complete=true;save();
  if(result.pageErrors.length)throw Error('page errors: '+result.pageErrors.join('; '));
  console.log('HUDFIX3_SMOKE '+JSON.stringify({baseline,renderer:result.renderer,pageErrors:result.pageErrors.length,notices:result.notices,dialog:result.dialog}));
} finally {await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));if(prior===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=prior;fs.rmSync(tmp,{recursive:true,force:true});save();}

