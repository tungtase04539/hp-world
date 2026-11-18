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
import {prepare,floorTwoSamples,COLLISION_RUNTIME_FILES} from './collision_audit.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const out=path.resolve(arg('--out','E/NQCOLLIDE2')),base=arg('--base'),runtimeRoot=arg('--runtime-root'),tier=Number(arg('--tier','1')),tmpRoot=arg('--tmp-root');
if(base&&runtimeRoot)throw Error('choose --base or --runtime-root');
fs.mkdirSync(out,{recursive:true});
const result={base:base??null,runtimeRoot:runtimeRoot??null,requestedTier:tier,probes:[],pageErrors:[],httpErrors:[],externalBlocked:[],complete:false,runtimeSha:{}};
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(result,null,2)+'\n');
const baseFiles=new Map();
for(const f of COLLISION_RUNTIME_FILES){ // NQCOLLIDE2: replace every permitted runtime seam, including main and room exit.
  const bytes=base?execFileSync('git',['show',base+':'+f],{cwd:ROOT,timeout:30000,maxBuffer:16<<20}):fs.readFileSync(path.join(runtimeRoot??ROOT,f));
  result.runtimeSha[f]=createHash('sha256').update(bytes).digest('hex');
  if(base||runtimeRoot)baseFiles.set('/'+f,bytes);
}
const assetSha=/ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))[1];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(ROOT,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(ROOT+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  if(baseFiles.has(name)){res.end(baseFiles.get(name));return;}
  if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
  if(/^\/assets(_lite)?\//.test(name))try{res.end(execFileSync('git',['show',assetSha+':'+name.slice(1)],{cwd:ROOT,timeout:60000,maxBuffer:256<<20,stdio:['ignore','pipe','ignore']}));return;}catch{}
  res.writeHead(404).end();
});
let browser,release,deadline,ownedTemp;const previousTmp=process.env.TMPDIR;
try{
  const {ctx}=await prepare(),samples=floorTwoSamples(ctx).filter(q=>q.id==='D7_7'||q.id==='D8_7');
  release=await acquireGpu('NQCOLLIDE2 keyboard wall probe',600000);
  // Change only the browser's scratch location, AFTER acquiring the host GPU
  // lease. Never redirect the shared lock into a private temporary directory.
  if(tmpRoot){fs.mkdirSync(tmpRoot,{recursive:true});ownedTemp=fs.mkdtempSync(path.join(path.resolve(tmpRoot),'capture-'));process.env.TMPDIR=ownedTemp;}
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  deadline=setTimeout(()=>{result.deadline=true;void browser?.close();server.closeAllConnections();},600000);
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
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
  for(const sample of samples){
    const row={id:sample.id,start:sample.start};result.probes.push(row);
    await page.evaluate(q=>{const hp=window.__hp;hp.teleport(q.start.x,q.start.z,Math.atan2(-q.direction.x,-q.direction.z),.2,3);hp.pState.pos.y=q.start.y;hp.pState.vy=0;},sample);
    await page.waitForTimeout(1200);await page.screenshot({path:path.join(out,sample.id+'-before.png'),timeout:30000});
    await page.keyboard.down('KeyW');await page.waitForTimeout(3000);await page.keyboard.up('KeyW');await page.waitForTimeout(500);
    row.end=await page.evaluate(()=>({x:window.__hp.pState.pos.x,y:window.__hp.pState.pos.y,z:window.__hp.pState.pos.z,inputForward:window.__hp.input.forward,room:window.__hp.nq.state()}));
    row.signedWallDistance=(row.end.x-sample.wall.a[0])*sample.wall.n[0]+(row.end.z-sample.wall.a[1])*sample.wall.n[1];row.entered=row.signedWallDistance<-.2;
    await page.screenshot({path:path.join(out,sample.id+'-after.png'),timeout:30000});save();
  }
  result.complete=true;await context.close();
}catch(e){result.error=e.stack;process.exitCode=1;}
finally{clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));release?.();if(previousTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=previousTmp;if(ownedTemp)fs.rmSync(ownedTemp,{recursive:true,force:true});save();}
console.log('NQCOLLIDE2_NATIVE '+JSON.stringify({complete:result.complete,tier:result.tier,renderer:result.renderer,pageErrors:result.pageErrors,probes:result.probes.map(r=>({id:r.id,entered:r.entered,end:r.end?{x:r.end.x,y:r.end.y,z:r.end.z}:null})),error:result.error}));
