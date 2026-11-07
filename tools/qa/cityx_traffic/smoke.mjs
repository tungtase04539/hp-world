// The box helper has no attach/reuse option. Use its documented entry sequence
// in one owned browser, recording its exact source/interface as provenance.
// CLI: node tools/qa/cityx_traffic/smoke.mjs --box-helper /opt/box/game-shot.mjs --base /work/e5-base --root /work/repo --tier 1 --port 8177 --out /work/evidence/e5b/smoke
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {compileRules,selectFiles} from '../../build_pages.mjs';
import {heroInput} from './hero_input.mjs';
const a=process.argv.slice(2),opt=(k,d)=>{const i=a.indexOf('--'+k);return i<0?d:a[i+1];};
const helper=opt('box-helper','/opt/box/game-shot.mjs'),root=path.resolve(opt('root',process.cwd())),base=path.resolve(opt('base','/work/e5-base'));
const tier=+opt('tier','1'),port=+opt('port','8177'),out=path.resolve(opt('out','/work/evidence/e5b/smoke'));
fs.mkdirSync(out,{recursive:true});const sha=b=>createHash('sha256').update(b).digest('hex');
const helperSource=fs.readFileSync(helper,'utf8');if(!helperSource.includes('--gender male|female')||!helperSource.includes("serviceWorkers: 'block'"))throw Error('Unrecognised box helper interface');
const selected=new Set(selectFiles(execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8'}).trim().split('\n'),compileRules(JSON.parse(fs.readFileSync(path.join(root,'tools/pages_manifest.json'))))).files);
const report={schema:'hp.e5.smoke/1',root,base,tier,port,helper,helperSha:sha(helperSource),helperMode:'documented entry sequence adapted for one browser; helper has no attach option',started:new Date().toISOString(),oneBrowser:true,pages:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));save();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.gz':'application/gzip','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
let snapshot=base,publicView=false,failure=null,activeRow=null,browser,context,page,cleanupHero=()=>{};
const server=http.createServer((req,res)=>{
  let u;try{u=new URL(req.url,'http://127.0.0.1');}catch{res.writeHead(400).end();return;}
  const rel=decodeURIComponent(u.pathname).replace(/^\/+/,''),row=activeRow;
  let file=path.resolve(snapshot,rel),status=200,body=null;
  if(!file.startsWith(snapshot+path.sep)||rel.split('/').includes('..'))status=403;
  else if(publicView&&!selected.has(rel)&&!/^assets(?:_lite)?\//.test(rel))status=404;
  else if(failure&&rel==='content/cityx/traffic.json.gz'){status=failure==='missing'?404:200;body=Buffer.from(failure==='corrupt'?'{bad':'404');}
  else if(!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
    const shared=path.join(root,rel);if(/^assets(?:_lite)?\//.test(rel)&&fs.statSync(shared,{throwIfNoEntry:false})?.isFile())file=shared;else status=404;
  }
  if(status!==200)body=Buffer.from(String(status));const contentType=status===200?(mime[path.extname(file)]||'application/octet-stream'):'text/plain';
  const entry={url:u.pathname+u.search,status,mime:contentType,method:req.method,source:path.relative(snapshot,file)};row?.served.push(entry);
  const hash=createHash('sha256');let bytes=0;res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',contentType);res.statusCode=status;
  if(body){entry.bytes=body.length;entry.sha256=sha(body);res.end(body);return;}
  const stream=fs.createReadStream(file);stream.on('data',b=>{bytes+=b.length;hash.update(b);});stream.on('end',()=>{entry.bytes=bytes;entry.sha256=hash.digest('hex');});stream.on('error',e=>{entry.error=e.message;res.destroy();});stream.pipe(res);
});
const origin=`http://127.0.0.1:${port}`,wait=ms=>new Promise(r=>setTimeout(r,ms));
let stopping=false;
async function stop(reason){if(stopping)return;stopping=true;report.fatal=reason;cleanupHero();server.close();await Promise.race([browser?.close().catch(()=>{}),wait(15000)]);save();process.exit(124);}
process.once('SIGTERM',()=>{void stop('external deadline or termination');});
const watchdog=setTimeout(()=>{void stop('smoke internal deadline 2350 seconds');},2350000);watchdog.unref();
async function until(fn,ms,label){const end=Date.now()+ms;while(Date.now()<end){if(await fn())return;await wait(500);}throw Error(label+' timeout');}
async function readStats(){return page.evaluate(()=>{const h=__hp;return {tier:h.tier,gpu:h.gpu,hours:h.dayNight.hours,camera:h.camera.matrixWorld.toArray(),cityx:h.cityx?.stats?.(),cityxError:h.cityxError,traffic:h.world.cityxTraffic?.stats?.(),installEnabled:h.world.cityxTraffic?.enabled,installReason:h.world.cityxTraffic?.reason,fleet:h.traffic.stats(),check:h.traffic.check(),assetFetch:h.assetFetchLog?.(),position:h.pState.pos.toArray(),drawCalls:h.renderer.info.render.calls};});}
async function shot(file){
  await page.screenshot({path:file,timeout:120000});
  const pixels=await page.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,img.width,img.height).data;let n=0,sum=0,sq=0;for(let i=0;i<d.length;i+=12){const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];sum+=y;sq+=y*y;n++;}return {width:img.width,height:img.height,std:Math.sqrt(sq/n-(sum/n)**2)};},fs.readFileSync(file).toString('base64'));
  return {file,pixels,nonblank:pixels.std>=4};
}
async function diag(name){
  const file=path.join(out,name+'-diag-details.json'),stats=await readStats();
  fs.writeFileSync(file,JSON.stringify({errors:activeRow.pageerrors,hpReadyMs:activeRow.hpReadyMs,startReadyMs:activeRow.startReadyMs,tier:stats.tier,gpu:stats.gpu}));
  const command=['--import',path.join(root,'tools/qa/cityx_traffic/diag_register.mjs'),'tools/diag.mjs','--port',String(port),'--quality','lite','--settle','0'];
  const row=await new Promise(resolve=>{const p=spawn(process.execPath,command,{cwd:snapshot,env:{...process.env,E5_DIAG_ROOT:snapshot,E5_CDP_ENDPOINT:`http://127.0.0.1:${port+1}`,E5_DIAG_URL:page.url(),E5_DIAG_DETAILS:file},stdio:['ignore','pipe','pipe']});let text='';p.stdout.on('data',b=>text+=b);p.stderr.on('data',b=>text+=b);const timer=setTimeout(()=>p.kill('SIGTERM'),120000);p.on('close',(exit,signal)=>{clearTimeout(timer);fs.writeFileSync(path.join(out,name+'-diag.log'),text);resolve({command,exit,signal,sourceSha:sha(fs.readFileSync(path.join(snapshot,'tools/diag.mjs'))),output:path.join(out,name+'-diag.log')});});});
  return row;
}
async function visit(name,side,{on=false,publicBuild=false,fail=null}={}){
  snapshot=side;publicView=publicBuild;failure=fail;
  if(context)await context.close();context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});page=await context.newPage();
  page.setDefaultTimeout(180000);page.setDefaultNavigationTimeout(180000);
  const row={name,source:side,started:new Date().toISOString(),requests:[],served:[],workers:[],failed:[],pageerrors:[],consoleErrors:[],views:[],pass:false};report.pages.push(row);activeRow=row;save();
  context.on('request',r=>row.requests.push({url:r.url().replace(origin,''),type:r.resourceType()}));context.on('requestfailed',r=>row.failed.push({url:r.url().replace(origin,''),reason:r.failure()?.errorText}));
  page.on('pageerror',e=>row.pageerrors.push(String(e.message||e)));page.on('console',m=>{if(m.type()==='error')row.consoleErrors.push(m.text().slice(0,400));});
  page.on('worker',worker=>row.workers.push(worker.url().replace(origin,'')));
  const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  await context.addInitScript(()=>{let seed=1;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
  try{
    const start=Date.now();row.url=`${origin}/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&time=10&timefreeze=1${on?'&cityx=1':''}`;
    await page.goto(row.url,{waitUntil:'domcontentloaded'});await until(()=>page.evaluate(()=>!!window.__hp?.teleport),300000,'__hp');row.hpReadyMs=Date.now()-start;
    await until(()=>page.evaluate(()=>{const b=document.getElementById('startBtn');return !b||!b.classList.contains('loading');}),300000,'world');
    await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const s=document.getElementById('mpSolo'),b=document.getElementById('startBtn');if(s&&!s.disabled&&getComputedStyle(s).display!=='none')s.click();else b?.click();});
    await until(()=>page.evaluate(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden')),120000,'entry');row.startReadyMs=Date.now()-start;
    if(on)await until(()=>page.evaluate(()=>!!__hp.world.cityxTraffic||__hp.cityxError||document.getElementById('startBtn')?.classList.contains('loading')===false),120000,'CITYX installation');
    await page.evaluate(()=>__hp.pinQuality?.(true));row.stats=await readStats();
    const file=path.join(out,name+'.png');row.screenshot=await shot(file);
    if(!publicBuild&&!fail)row.diag=await diag(name);
    if(on&&!fail){
      for(const [id,x,z] of [['seam',1607,-31],['avenue',1730,-430],['mall',-352.3,3008.4]]){
        await page.evaluate(([x,z])=>__hp.teleport(x,z,0,.1,8),[x,z]);const view={id,x,z};
        try{await until(()=>page.evaluate(([x,z])=>(__hp.cityx?.stats?.().keys||[]).includes(`${Math.floor(x/450)},${Math.floor(z/450)}`),[x,z]),120000,'resident '+id);}catch(e){view.error=e.message;}
        await wait(2000);view.stats=await readStats();view.activeCityx=Object.entries(view.stats.traffic?.byCell||{}).filter(([key])=>view.stats.cityx?.keys?.includes(key)).reduce((s,[,r])=>s+Object.values(r.active).reduce((a,b)=>a+b,0),0);view.screenshot=await shot(path.join(out,name+'-'+id+'.png'));row.views.push(view);save();
      }
      row.dispose=await page.evaluate(()=>{const h=__hp,before=h.world.cityxTraffic?.stats?.();h.cityx?.dispose();const after=h.world.cityxTraffic?.stats?.();return {before,after,signalMeshes:h.scene.children.filter(m=>/^cityx_traffic_/.test(m.name)).length};});
    }
    row.sidecarRequests=row.served.filter(r=>r.url.split('?')[0]==='/content/cityx/traffic.json.gz').length;
    row.httpErrors=row.served.filter(r=>r.status>=400);row.failedJs=row.httpErrors.filter(r=>/\.m?js(?:\?|$)/.test(r.url));row.failedCityx=row.httpErrors.filter(r=>/^\/content\/cityx\//.test(r.url)&&!(fail&&r.url==='/content/cityx/traffic.json.gz'));row.incompleteResponses=row.served.filter(r=>!r.sha256);
    row.pass=row.pageerrors.length===0&&row.failedJs.length===0&&row.failedCityx.length===0&&row.incompleteResponses.length===0&&row.screenshot.nonblank&&(!on||fail?!row.stats.installEnabled:row.stats.installEnabled)&&row.stats.tier===tier;
    if(!on)row.pass&&=!row.requests.some(r=>/cityx_traffic\.js|traffic\.json\.gz/.test(r.url));
    if(on&&!fail)row.pass&&=row.sidecarRequests===1&&row.views.every(v=>!v.error&&v.activeCityx>0&&v.screenshot.nonblank)&&row.dispose?.after?.lifecycle==='disposed'&&row.dispose.signalMeshes===0;
  }catch(error){row.fatal=String(error.stack||error);}
  row.finished=new Date().toISOString();save();return row;
}
try{
  cleanupHero=await heroInput([base,root],'/work/attach/E5b-in/qa-inputs',path.join(out,'hero-provenance.json'));
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--disable-sync','--mute-audio',`--remote-debugging-port=${port+1}`]});report.browserVersion=browser.version();report.browserLaunches=1;
  await visit('base-off',base);await visit('candidate-off',root);await visit('public-off',root,{publicBuild:true});await visit('candidate-on',root,{on:true});await visit('missing-sidecar',root,{on:true,fail:'missing'});await visit('corrupt-sidecar',root,{on:true,fail:'corrupt'});
  const signature=row=>[...new Map(row.served.map(r=>[r.url,[r.status,r.mime,r.bytes,r.sha256]])).entries()].sort(([a],[b])=>a.localeCompare(b));
  const before=signature(report.pages[0]),after=signature(report.pages[1]),aMap=new Map(before),bMap=new Map(after),differences=[];
  for(const url of new Set([...aMap.keys(),...bMap.keys()])){const a=aMap.get(url),b=bMap.get(url);if(JSON.stringify(a)===JSON.stringify(b))continue;const allowed=['/js/main.js','/js/traffic.js'].includes(url)&&a&&b&&a[0]===b[0]&&a[1]===b[1];differences.push({url,before:a,after:b,allowed});}
  report.flagoffRequests={before,after,differences,pass:differences.every(d=>d.allowed)};
  report.inheritedMissingDonors={before:report.pages[0].httpErrors?.filter(r=>/\.glb(?:\?|$)/.test(r.url))||[],after:report.pages[1].httpErrors?.filter(r=>/\.glb(?:\?|$)/.test(r.url))||[]};
  report.inheritedMissingDonors.paired=JSON.stringify(report.inheritedMissingDonors.before.map(r=>[r.url,r.status]).sort())===JSON.stringify(report.inheritedMissingDonors.after.map(r=>[r.url,r.status]).sort());
  report.pass=report.pages.every(p=>p.pass)&&report.flagoffRequests.pass&&report.inheritedMissingDonors.paired&&report.pages.slice(0,2).every(p=>p.diag?.exit===0);
}catch(error){report.fatal=String(error.stack||error);}finally{
  clearTimeout(watchdog);await context?.close().catch(()=>{});await browser?.close().catch(()=>{});server.close();cleanupHero();report.finished=new Date().toISOString();save();console.log(JSON.stringify({pass:report.pass,fatal:report.fatal,pages:report.pages.map(p=>({name:p.name,pass:p.pass,fatal:p.fatal}))}));if(!report.pass)process.exitCode=1;
}
