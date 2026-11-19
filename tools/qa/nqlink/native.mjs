// NQLINK1 native Metal evidence. Run only through tools/qa/gpulock.mjs.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {ROOT,junctionRoutes,frame} from './graph.mjs';
const {at}=await import('../../../js/lm/thptnq_geometry.js');
import {prepare,stairRoutes} from '../nqcampus/collision_audit.mjs';
import {keyboardRoute} from '../nqcampus/collision_tour.mjs';
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const base=arg('--base'),dist=arg('--dist'),tier=+arg('--tier','3'),quick=process.argv.includes('--quick'),junctionsOnly=process.argv.includes('--junctions-only'),junctionFloor=+arg('--junction-floor','1');
if(![0,1].includes(junctionFloor))throw Error('--junction-floor must be 0 or 1');
const out=path.resolve(arg('--out','E/native')),serve=path.resolve(dist||ROOT);
fs.mkdirSync(out,{recursive:true});
const report={base:base||null,dist:dist||null,tierRequested:tier,junctionFloor,pageErrors:[],httpErrors:[],routes:[],stills:[],complete:false};
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(report,null,2)+'\n');
if(dist){
 const {packagedManifest}=await import('../nqcampus/collision_package.mjs');
 const {MERGE_RUNTIME_FILES}=await import('../nqcampus/collision_manifest.mjs');
 const hashes=Object.fromEntries(MERGE_RUNTIME_FILES.map(f=>[f,createHash('sha256').update(base?execFileSync('git',['show',base+':'+f],{cwd:ROOT,timeout:30000,maxBuffer:16<<20}):fs.readFileSync(path.join(ROOT,f))).digest('hex')]));
 report.packaged=packagedManifest(ROOT,serve,hashes);if(!report.packaged.pass)throw Error('packaged/source manifest mismatch');
}
const campusFile='js/lm/thptnq_campus.js',campus=base?execFileSync('git',['show',base+':'+campusFile],{cwd:ROOT,timeout:30000}):fs.readFileSync(path.join(ROOT,campusFile));
report.campusSha=createHash('sha256').update(campus).digest('hex');
const assetSha=/ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))[1];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(serve,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(serve+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
 if(name==='/favicon.ico'){res.writeHead(204).end();return;}
 if(base&&!dist&&name==='/'+campusFile){res.end(campus);return;}
 if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
 if(!dist&&/^\/assets(_lite)?\//.test(name))try{res.end(execFileSync('git',['show',assetSha+':'+name.slice(1)],{cwd:ROOT,timeout:60000,maxBuffer:256<<20,stdio:['ignore','pipe','ignore']}));return;}catch{}
 res.writeHead(404).end();
});
let browser,release,deadline,ownedTemp;const prevTmp=process.env.TMPDIR;
try{
 const {ctx}=await prepare();release=await acquireGpu('NQLINK1 junction loop',1200000);
 ownedTemp=fs.mkdtempSync('/Users/macstudio/hp-world-work/tmp/NQLINK1/chrome-');process.env.TMPDIR=ownedTemp;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 deadline=setTimeout(()=>{report.deadline=true;void browser.close();server.closeAllConnections();},1200000);
 const context=await browser.newContext({viewport:tier===1?{width:932,height:430}:{width:1280,height:720},deviceScaleFactor:tier===1?2:1,hasTouch:tier===1,isMobile:tier===1,serviceWorkers:'block'});
 await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 const page=await context.newPage();page.on('pageerror',e=>{report.pageErrors.push(e.message);save();});page.on('response',r=>{if(r.status()>=400)report.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
 await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&server=off&qaTier=${tier}&nq2011=1&nq2011sync=0&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq,null,{timeout:180000});await page.evaluate(()=>window.__hp.nq.ready);
 await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
 await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
 await page.waitForTimeout(1500);if(await page.locator('#rotateDismiss').isVisible().catch(()=>false))await page.locator('#rotateDismiss').click();
 await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');window.__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,14);});
 await page.waitForFunction(()=>window.__hp.world.lmProc?.built?.thptnq,null,{timeout:120000});await page.waitForTimeout(6000);
 Object.assign(report,await page.evaluate(()=>{const h=window.__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');window.__nqlinkRescues=0;const c=h.world.landmarkCollision,old=c.rescue;c.rescue=(...a)=>{const yes=old(...a);if(yes)window.__nqlinkRescues++;return yes;};return {tier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)};}));
 if(!/Metal|Apple/.test(report.renderer)||/SwiftShader|llvmpipe|software/i.test(report.renderer))throw Error('native Metal renderer required');
 for(const route of junctionRoutes(ctx,junctionFloor).filter(r=>!quick||r.wing==='D7')){
   const before=await page.evaluate(()=>window.__nqlinkRescues),strip=[];
   const walking=keyboardRoute(page,route,{timeoutMs:45000,tolerance:.08});
   for(let i=0;i<12;i++){await page.waitForTimeout(250);const file=route.id+'-'+String(i).padStart(2,'0')+'.png';await page.screenshot({path:path.join(out,file),timeout:30000});strip.push(file);}
   const row=await walking;row.rescues=(await page.evaluate(()=>window.__nqlinkRescues))-before;row.strip=strip;report.routes.push(row);save();
 }
 if(!quick){
   const stairs=stairRoutes(ctx),by=id=>stairs.find(r=>r.id===id).points;
   for(const floor of junctionsOnly?[]:[0,1]){
     const [right,left]=junctionRoutes(ctx,floor),s9=by('S9_up'),s8=by('S8_down');
     const points=floor?[...s9,...left.points,...right.points.slice().reverse(),...s8]:[s9[0],...left.points,...right.points.slice().reverse(),s8.at(-1)];
     for(const reverse of [false,true]){const route={id:`loop_L${floor+1}_${reverse?'reverse':'forward'}`,points:reverse?points.slice().reverse():points};const before=await page.evaluate(()=>window.__nqlinkRescues),r=await keyboardRoute(page,route,{timeoutMs:300000,tolerance:.1});r.rescues=(await page.evaluate(()=>window.__nqlinkRescues))-before;report.routes.push(r);save();}
   }
   for(const hour of [10,22])for(const route of junctionRoutes(ctx,junctionFloor))for(const view of ['yard','corridor']){
     const target=route.points[1],near=route.points[0],jf=frame(ctx.E[route.junction]),yard=at(jf,jf.L/2,9);
     await page.evaluate(({target,near,view,hour,yard})=>{const h=window.__hp;h.setTime?.(hour/24);const x=view==='yard'?yard[0]:near.x,z=view==='yard'?yard[1]:near.z;h.teleport(x,z,Math.atan2(x-target.x,z-target.z),view==='yard'?.3:.15,view==='yard'?12:4);h.pState.pos.y=view==='yard'?2.08:near.y;h.pState.vy=0;}, {target,near,view,hour,yard});
     await page.waitForTimeout(700);const file=`${route.wing}-${view}-${hour}.png`;await page.screenshot({path:path.join(out,file),timeout:30000});report.stills.push(file);save();
   }
 }
 report.complete=true;await context.close();
}catch(e){report.error=e.stack;process.exitCode=1;}
finally{clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));release?.();if(prevTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=prevTmp;if(ownedTemp)fs.rmSync(ownedTemp,{recursive:true,force:true});save();}
console.log('NQLINK1_NATIVE '+JSON.stringify({complete:report.complete,tier:report.tier,renderer:report.renderer,pageErrors:report.pageErrors,routes:report.routes.map(r=>({id:r.id,pass:r.pass,reached:r.reached,waypoints:r.waypoints,rescues:r.rescues})),error:report.error}));process.exit(process.exitCode??0);
