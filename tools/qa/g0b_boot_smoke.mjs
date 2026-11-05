// G0b functional smoke: one CPU Chromium, at most three world loads. No performance claims.
// Uses the hp-box game-shot.mjs launch flags, UI3 solo entry and static-server pattern.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const root=path.resolve(arg('root',fileURLToPath(new URL('../../',import.meta.url))));
const base=path.resolve(arg('base','/work/base')),out=path.resolve(arg('out','/work/evidence/g0b'));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
fs.mkdirSync(out,{recursive:true});
const summary={note:'SwiftShader functional checks only; real GPU screenshot review required.',loads:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'boot_summary.json'),JSON.stringify(summary,null,2));
const servers=[];let browser;
function serve(tree,port){
  const server=http.createServer((req,res)=>{
    let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400).end();return;}
    let file=path.resolve(tree,rel);
    if(!file.startsWith(tree+path.sep)||rel.includes('\0')){res.writeHead(403).end();return;}
    // Both trees use the identical supplied, ignored assets; never substitute source files.
    if(!fs.existsSync(file)&&tree===base&&/^(assets|assets_lite)\//.test(rel))file=path.resolve(root,rel);
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });servers.push(server);return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
}

// Run the unchanged diag assertions on the already loaded page. The loader replaces
// only the Windows launch adapter; it never opens or navigates another browser page.
fs.writeFileSync(path.join(out,'diag-register.mjs'),"import {register} from 'node:module';register('./diag-loader.mjs',import.meta.url);\n");
fs.writeFileSync(path.join(out,'diag-loader.mjs'),"export async function resolve(s,c,n){const r=await n(s,c);return r.url.endsWith('/tools/qa/launch.mjs')?{url:new URL('./diag-host.mjs',import.meta.url).href,shortCircuit:true}:r;}\n");
fs.writeFileSync(path.join(out,'diag-host.mjs'),`
import fs from 'node:fs';
export const args=()=>({get:(k,d)=>k==='settle'?'0':d,has:()=>false});
export async function openGame(){
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 const browser=await chromium.connectOverCDP('http://127.0.0.1:18264');
 const state=JSON.parse(fs.readFileSync(process.env.G0B_DIAG_STATE,'utf8'));
 const pg=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url()===state.url);
 if(!pg)throw Error('smoke page missing');
 return {pg,errors:state.pageerrors,hpReadyMs:state.hpReadyMs,startReadyMs:state.startReadyMs,tier:state.tier,gpu:state.gpu,close:async()=>{}};
}
`);
async function diag(tree,row,label){
  const state=path.join(out,'diag_context.json');fs.writeFileSync(state,JSON.stringify(row));
  const output=fs.openSync(path.join(out,'diag_'+label+'.txt'),'w');
  try{return await new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,['--import',path.join(out,'diag-register.mjs'),'tools/diag.mjs'],{cwd:tree,env:{...process.env,G0B_DIAG_STATE:state},stdio:['ignore',output,output]});
    const timer=setTimeout(()=>{p.kill('SIGTERM');},120000);
    p.on('error',reject);p.on('exit',(code,signal)=>{clearTimeout(timer);resolve({code,signal});});
  });}finally{fs.closeSync(output);}
}

try{
  await serve(root,18262);if(fs.existsSync(path.join(base,'index.html')))await serve(base,18263);
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,
    args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--remote-debugging-port=18264']});
  const loads=[...(servers.length===2?[['base',base,18263,'']]:[]),['off',root,18262,''],['on',root,18262,'&v2=1']];
  for(const [name,tree,port,flag]of loads){
    const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),pg=await context.newPage();
    const row={name,url:`http://127.0.0.1:${port}/index.html?quality=lite&qa=1&aq=0${flag}`,pageerrors:[],consoleErrors:[],failedRequests:[],v2Requests:[],jsRequests:[],phase:'navigation'};
    summary.loads.push(row);save();const started=Date.now();
    pg.on('pageerror',e=>row.pageerrors.push(e.message));
    pg.on('console',m=>{if(m.type()==='error')row.consoleErrors.push(m.text());});
    pg.on('request',r=>{const p=new URL(r.url()).pathname;if(p.endsWith('.js'))row.jsRequests.push(p);if(/\/js\/v2\/|\/v2_apps\.js$/.test(p))row.v2Requests.push(p);});
    pg.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))row.failedRequests.push([r.url(),r.failure()?.errorText]);});
    try{
      await pg.goto(row.url,{waitUntil:'domcontentloaded',timeout:300000});row.phase='world';save();
      await pg.waitForFunction(()=>!!window.__hp?.teleport,{},{timeout:900000});row.hpReadyMs=Date.now()-started;save();
      await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),{},{timeout:900000});
      row.entry=await pg.evaluate(()=>{
        document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
        const ok=el=>el&&!el.disabled&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';
        const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
        if(ok(solo)){solo.click();return 'mpSolo';}if(ok(start)){start.click();return 'startBtn';}return 'none';
      });
      await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),{},{timeout:300000});
      await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));row.startReadyMs=Date.now()-started;
      Object.assign(row,await pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu})));
      row.apps=await pg.evaluate(async()=>{const m=await import('./js/phone/registry.js');return m.visiblePhoneApps(false).map(a=>a.id);});
      if(name==='on'){
        await pg.waitForFunction(async()=>{const m=await import('./js/phone/registry.js');return m.visiblePhoneApps(false).some(a=>a.id==='npc-contacts');},{},{timeout:60000});
        row.v2Enabled=await pg.evaluate(async()=>(await import('./js/v2/registry.js')).getV2Enabled());
        row.apps=await pg.evaluate(async()=>(await import('./js/phone/registry.js')).visiblePhoneApps(false).map(a=>a.id));
        await pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone();});
      }
      row.screenshot=`boot_${name}.png`;await pg.screenshot({path:path.join(out,row.screenshot),timeout:180000});
      row.assetFailures=await pg.evaluate(()=>{
        const log=window.__hp.assetFetchLog?.()||[];const rows=Array.isArray(log)?log:log.entries||[];
        const latest=new Map(rows.map(r=>[r.url,r]));return [...latest.values()].filter(r=>r.error||r.ok===false);
      });
      if(name!=='on')row.diag=await diag(tree,row,name==='base'?'base':'final');
      row.phase='complete';
    }catch(e){row.error=e.message;row.phase='failed';}
    save();console.log(JSON.stringify({name,phase:row.phase,pageerrors:row.pageerrors.length,consoleErrors:row.consoleErrors.length,v2Requests:row.v2Requests,error:row.error}));await context.close();
  }
  const off=summary.loads.find(r=>r.name==='off'),on=summary.loads.find(r=>r.name==='on'),baseline=summary.loads.find(r=>r.name==='base');
  summary.pass=summary.loads.every(r=>r.phase==='complete'&&!r.pageerrors.length&&!r.consoleErrors.length&&!r.failedRequests.length&&!r.assetFailures?.length)&&off.v2Requests.length===0&&on.v2Requests.length>0&&on.v2Enabled===true;
  if(baseline)summary.defaultModuleRequestsEqual=JSON.stringify([...new Set(baseline.jsRequests)].sort())===JSON.stringify([...new Set(off.jsRequests)].sort());
  if(summary.defaultModuleRequestsEqual===false)summary.pass=false;
}catch(e){summary.error=e.message;}
finally{save();await browser?.close();for(const server of servers)server.close();}
console.log(JSON.stringify({pass:summary.pass,loads:summary.loads.length,out}));process.exitCode=summary.pass?0:1;
