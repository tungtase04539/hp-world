// Explicit native GPU diagnostic. Pose placement only establishes each probe;
// the measured wall crossing is driven by real keyboard events.
// node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --out <dir> [--base <sha>]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {prepare,floorTwoSamples,COLLISION_RUNTIME_FILES,anchorRows} from './collision_audit.mjs';
import {nativeRoutes,keyboardRoute,routeEndpoint} from './collision_tour.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const out=path.resolve(arg('--out','E/NQCOLLIDE3')),base=arg('--base'),runtimeRoot=arg('--runtime-root'),tier=Number(arg('--tier','1')),tmpRoot=arg('--tmp-root');
const dist=arg('--dist'),serveRoot=dist?path.resolve(dist):ROOT; // NQCOLLIDE7: packaged assets only when requested.
const mergeOnly=process.argv.includes('--merge-only'); // NQCOLLIDE4: native checks on the merged runtime.
const stairsOnly=process.argv.includes('--stairs-only'); // NQCOLLIDE6: edge-hugging keyboard receipts.
const naturalOnly=process.argv.includes('--natural-only'),phone=process.argv.includes('--phone');
if(base&&runtimeRoot)throw Error('choose --base or --runtime-root');
if(mergeOnly&&(base||runtimeRoot))throw Error('--merge-only requires the current merged tree');
fs.mkdirSync(out,{recursive:true});
const result={base:base??null,runtimeRoot:runtimeRoot??null,requestedTier:tier,probes:[],pageErrors:[],httpErrors:[],externalBlocked:[],complete:false,runtimeSha:{}};
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(result,null,2)+'\n');
if(mergeOnly){const {mergeHashes}=await import('./collision_merge_checks.mjs');result.mergeRuntimeSha=mergeHashes(ROOT);}
const baseFiles=new Map();
for(const f of COLLISION_RUNTIME_FILES){ // NQCOLLIDE3: replace every permitted runtime seam, including main and room exit.
  const bytes=base?execFileSync('git',['show',base+':'+f],{cwd:ROOT,timeout:30000,maxBuffer:16<<20}):fs.readFileSync(path.join(runtimeRoot??ROOT,f));
  result.runtimeSha[f]=createHash('sha256').update(bytes).digest('hex');
  if(!dist&&(base||runtimeRoot))baseFiles.set('/'+f,bytes);
}
if(dist){const {packagedManifest}=await import('./collision_package.mjs');result.packaged=packagedManifest(ROOT,serveRoot,result.runtimeSha);if(!result.packaged.pass)throw Error('packaged runtime differs from its committed sources');}
const assetSha=/ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))[1];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(serveRoot,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(serveRoot+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  if(baseFiles.has(name)){res.end(baseFiles.get(name));return;}
  if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
  if(!dist&&/^\/assets(_lite)?\//.test(name))try{res.end(execFileSync('git',['show',assetSha+':'+name.slice(1)],{cwd:ROOT,timeout:60000,maxBuffer:256<<20,stdio:['ignore','pipe','ignore']}));return;}catch{}
  res.writeHead(404).end();
});
let browser,release,deadline,ownedTemp;const previousTmp=process.env.TMPDIR;
try{
  const prepared=await prepare(runtimeRoot??ROOT),{ctx}=prepared,fullTour=process.argv.includes('--tour')||process.argv.includes('--boundary-only'),samples=naturalOnly||stairsOnly||mergeOnly||process.argv.includes('--rescues-only')||process.argv.includes('--boundary-only')?[]:floorTwoSamples(ctx).filter(q=>fullTour||q.id==='D7_7'||q.id==='D8_7');
  const tour=fullTour?nativeRoutes(prepared):null;
  release=await acquireGpu('NQCOLLIDE3 keyboard wall probe',600000);
  // Change only the browser's scratch location, AFTER acquiring the host GPU
  // lease. Never redirect the shared lock into a private temporary directory.
  if(tmpRoot){fs.mkdirSync(tmpRoot,{recursive:true});ownedTemp=fs.mkdtempSync(path.join(path.resolve(tmpRoot),'capture-'));process.env.TMPDIR=ownedTemp;}
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  deadline=setTimeout(()=>{result.deadline=true;void browser?.close();server.closeAllConnections();},naturalOnly?3600000:1200000);
  const context=await browser.newContext({viewport:phone?{width:932,height:430}:{width:1280,height:720},deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
  // NQCOLLIDE4: deterministic ceremony calendar; the game's real frame loop and
  // keyboard listeners still drive poses. Only the clock advances between phases.
  if(mergeOnly)await context.addInitScript(()=>{const origin=Date.now();window.__nqCollisionClock=0;Date.now=()=>origin+window.__nqCollisionClock;});
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1')return route.continue();result.externalBlocked.push(u.origin+u.pathname);return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>{result.pageErrors.push(e.message);save();});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&server=off&qaTier=${tier}&nq2011=1&nq2011sync=0&time=10:00&timefreeze=1&weather=clear${mergeOnly?'&nq2011date=2026-11-20T07:31':''}`,{waitUntil:'domcontentloaded',timeout:120000});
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
  const {observeRescues}=await import('./collision_natural_native.mjs');await observeRescues(page); // NQCOLLIDE7: include walls, tours and doors in the counter.
  if(process.argv.includes('--repros')){const {captureRepros}=await import('./collision_natural_native.mjs');result.repros=await captureRepros(page,{out});save();}
  if(process.argv.includes('--edge-repros')){const {captureEdgeRepros}=await import('./collision_natural_native.mjs');result.edgeRepros=await captureEdgeRepros(page,{ctx,out});save();} // NQCOLLIDE8
  if(process.argv.includes('--parapets')){const {captureParapets}=await import('./collision_natural_native.mjs');result.parapets=await captureParapets(page,{samples:floorTwoSamples(ctx).filter(q=>['D7_7','D8_7'].includes(q.id)),out});save();}
  if(naturalOnly){const {captureNatural}=await import('./collision_natural_native.mjs');result.natural=await captureNatural(page,{ctx,out,phone,seeds:Number(arg('--natural-seeds','10')),save:natural=>{result.natural=natural;save();}});save();}
  if(mergeOnly){
    const {verandaSamples,yardWallSample}=await import('./collision_merge_checks.mjs'),{captureMergeChecks}=await import('./collision_merge_native.mjs');
    result.merge=await captureMergeChecks(page,{samples:verandaSamples(prepared),actPoint:await yardWallSample(prepared),out,save:merge=>{result.merge=merge;save();}});save();
  }
  if(stairsOnly){
    const {captureStairs}=await import('./collision_stairs_native.mjs');
    result.stairs=await captureStairs(page,{ctx,out,save:stairs=>{result.stairs=stairs;save();}});save();
  }
  for(const sample of samples){
    const row={id:sample.id,start:sample.start};result.probes.push(row);
    await page.evaluate(q=>{const hp=window.__hp;hp.teleport(q.start.x,q.start.z,Math.atan2(-q.direction.x,-q.direction.z),.2,3);hp.pState.pos.y=q.start.y;hp.pState.vy=0;},sample);
    await page.waitForTimeout(500);if(['D7_7','D8_7'].includes(sample.id))await page.screenshot({path:path.join(out,sample.id+'-before.png'),timeout:30000});
    await page.keyboard.down('KeyW');await page.waitForTimeout(3000);await page.keyboard.up('KeyW');await page.waitForTimeout(500);
    row.end=await page.evaluate(()=>({x:window.__hp.pState.pos.x,y:window.__hp.pState.pos.y,z:window.__hp.pState.pos.z,inputForward:window.__hp.input.forward,room:window.__hp.nq.state()}));
    row.signedWallDistance=(row.end.x-sample.wall.a[0])*sample.wall.n[0]+(row.end.z-sample.wall.a[1])*sample.wall.n[1];row.entered=row.signedWallDistance<-.2;
    if(['D7_7','D8_7'].includes(sample.id))await page.screenshot({path:path.join(out,sample.id+'-after.png'),timeout:30000});save();
  }
  if(fullTour){
    result.tour=[];
    const drum=(await anchorRows(ctx)).find(q=>q.id==='drum'),{drumPose}=await import('../../../js/lm/thptnq_r1_pose.js'),pose=drumPose({elements:ctx.E});
    tour.routes.push({id:'drum_approach',points:[{x:drum.x-pose.axis[0]*1.5,z:drum.z-pose.axis[1]*1.5,y:2.08},{x:drum.x,z:drum.z,y:2.08}]});
    for(const route of process.argv.includes('--boundary-only')?[tour.boundary]:tour.routes){const row=await keyboardRoute(page,route);row.endpoint=routeEndpoint(prepared,tour.nav,row);result.tour.push(row);save();}
    result.interiors=[];
    for(const id of process.argv.includes('--boundary-only')?[]:['L1','L2']){
      const anchor=ctx.SITE.doors[id],y=id==='L2'?6.13:2.08,r=anchor.yaw*Math.PI/180,start={x:anchor.x+Math.sin(r)*.7,z:anchor.z+Math.cos(r)*.7,y,yaw:r};
      await page.evaluate(p=>{const h=window.__hp;h.teleport(p.x,p.z,p.yaw,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;},start);
      await page.waitForTimeout(800);await page.keyboard.press('KeyE');
      const row={id,start};result.interiors.push(row);
      try{await page.waitForFunction(()=>window.__hp.nq.state().indoor,null,{timeout:12000});row.entered=true;row.cell=await page.evaluate(()=>window.__hp.nq.state().cell);
        await page.waitForTimeout(800);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__hp.nq.state().indoor,null,{timeout:12000});
        row.end=await page.evaluate(()=>({x:window.__hp.pState.pos.x,y:window.__hp.pState.pos.y,z:window.__hp.pState.pos.z}));row.endpoint=routeEndpoint(prepared,tour.nav,row);row.pass=row.endpoint.reachable&&Math.abs(row.end.y-y)<.1;
      }catch(e){row.error=e.message;row.pass=false;await page.evaluate(()=>window.__hp.nq.qa.leave());}
      save();
    }
  }
  if(process.argv.includes('--rescues-only')){
    const starts=[{id:'J1_saved',x:-269.3731234457727,y:6.13,z:257.84555090305844},{id:'S8_pocket',x:-222.95,y:2.08,z:245.3},{id:'S9_pocket',x:-205.95,y:2.08,z:311.55},{id:'D4_closed_loggia',x:-197,y:6.58,z:304},{id:'H1_closed_shell',x:-270.6,y:2.08,z:236.395}];
    result.rescues=[];
    for(const start of starts){
      const end=await page.evaluate(async p=>{const h=window.__hp;h.teleport(p.x,p.z,0,.3,4);h.pState.pos.y=p.y;h.pState.vy=0;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z};},start);
      result.rescues.push({id:start.id,start,end});await page.waitForTimeout(400);await page.screenshot({path:path.join(out,start.id+'.png'),timeout:30000});save();
    }
  }
  const total=await page.evaluate(()=>window.__nqNaturalRescues),invalidReproPlacements=(result.repros??[]).reduce((n,r)=>n+r.placementRescues,0);
  result.rescueCounter={total,invalidReproPlacements,other:total-invalidReproPlacements};
  result.complete=true;if(process.argv.includes('--require-safe')&&naturalOnly&&!result.natural?.pass)process.exitCode=2;await context.close();
}catch(e){result.error=e.stack;process.exitCode=1;}
finally{clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));release?.();if(previousTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=previousTmp;if(ownedTemp)fs.rmSync(ownedTemp,{recursive:true,force:true});save();}
console.log('NQCOLLIDE3_NATIVE '+JSON.stringify({complete:result.complete,tier:result.tier,renderer:result.renderer,pageErrors:result.pageErrors,probes:result.probes.map(r=>({id:r.id,entered:r.entered,end:r.end?{x:r.end.x,y:r.end.y,z:r.end.z}:null})),error:result.error}));
// NQCOLLIDE6: all owned resources are closed; imported timers must not retain the GPU CLI lease.
process.exit(process.exitCode??0);
