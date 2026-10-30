// Real game UI3 H-PC evidence. Visual clock/actor fixtures never write progress.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {leanServer} from './lean_hud_server.mjs';
const lean=process.env.LEAN_PC_PRESHIP==='1',port=Number(process.env.HPC_PORT||15400);
if(lean)assert.ok(Number.isInteger(port)&&((port>=17840&&port<=17879)||(port>=17920&&port<=17959)));
const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/h-pc');fs.mkdirSync(out,{recursive:true});
const root=process.cwd(),design='C:/Users/Admin/hp-world-work/design';
const fallback='C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens/pages';
const base=execFileSync('git',['rev-parse','tonghop'],{encoding:'utf8'}).trim();
const overrides=Object.fromEntries(['index.html','js/main.js','js/ui.js','js/ui/game-hud.js','css/game-ui.css'].map(f=>[f,execFileSync('git',['show',`${base}:${f}`],{maxBuffer:8e6})]));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const blobs={e268b8ebb2c5a4d71e621709130e0a44:'hudDay.jpg',ec0e2f6aff5f7b4d96afe035f23db954:'hudNight.jpg',c2ac607396db0668d8d78b35994998a6:'hudPhone.jpg'};
const server=lean?await leanServer(root,port):http.createServer((req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(name.includes('..')){res.writeHead(403).end();return;}
  try{if(name.endsWith('support.js')){res.writeHead(200,{'Content-Type':'text/javascript'}).end('');return;}
    const file=name.startsWith('_blob/')?path.join(design,'v3/img',blobs[name.slice(6)]||'missing'):name.startsWith('__design/')?path.join(design,name.slice(9)):path.join(root,name);
    const backup=path.join(fallback,name),data=fs.existsSync(file)?fs.readFileSync(file):fs.existsSync(backup)?fs.readFileSync(backup):gunzipSync(fs.readFileSync(backup+'.gz'));
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  }catch{res.writeHead(404).end();}});
if(!lean)await new Promise(r=>server.listen(port,'127.0.0.1',r));
const report={base,fixture:'Visual game clock only; dialogue uses authored NPC content, no rewards/completion claims.',runs:[],references:[]};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
const samplerSource=fs.readFileSync('tools/perf.mjs','utf8'),begin=samplerSource.indexOf('async ([x, z, yaw, pitch, dist]) => {'),end=samplerSource.indexOf('}, [x, z, yaw, pitch, dist]);',begin);
const sampler=new Function(`return (${samplerSource.slice(begin,end+1)})`)();
const cpuTimes=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
const reviewOnly=process.argv.includes('--review');
let g;
try{
 for(const tier of process.argv.includes('--smoke')?[1]:[1,3])for(const variant of process.argv.includes('--smoke')||reviewOnly?['new']:['baseline','new']){
  const run={tierRequested:tier,variant,shots:[],checks:[]};report.runs.push(run);save();
  const a=cpuTimes();await new Promise(r=>setTimeout(r,1000));const b=cpuTimes();run.hostCpu=100*(1-(b.idle-a.idle)/(b.total-a.total));
  g=await openGame({port,quality:tier===1?'lite':'full',viewport:{width:1280,height:720},seed:1828,extra:`&qaTier=${tier}&time=12&timefreeze=1&assetsrc=pages&perfstatic=1&weather=clear`,captureNetwork:true,blockServiceWorkers:true,beforeNavigate:async page=>{
    if(variant==='baseline')await page.route('**/*',route=>{const f=new URL(route.request().url()).pathname.slice(1);return overrides[f]?route.fulfill({body:overrides[f],contentType:mime[path.extname(f)]}):route.continue();});
  }});
  const page=g.pg;run.ready=g.hpReadyMs;assert.ok(run.ready,'real game ready');run.tier=g.tier;run.gpu=g.gpu;
  const cdp=await g.ctx.newCDPSession(page);
  if(reviewOnly)await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'no-preference'}]});
  await page.waitForTimeout(2000);await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});
  const shot=async name=>{const f=`${variant}-tier${tier}-${name}.png`;await page.screenshot({path:path.join(out,f)});run.shots.push(f);save();};
  if(variant==='new'){
   for(const viewport of [{width:1280,height:720},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    for(const [theme,hour] of [['day',12],['night',22]]){
     await page.evaluate(hour=>{__hp.setTime(hour/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},hour);await page.waitForTimeout(1200);
     const state=await page.evaluate(()=>({theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass,overflow:document.documentElement.scrollWidth>innerWidth,identity:getComputedStyle(document.querySelector('.hud-identity')).backgroundColor,filter:getComputedStyle(document.querySelector('.hud-identity')).backdropFilter}));
     assert.equal(state.theme,theme);assert.equal(state.overflow,false);if(tier===1)assert.equal(state.filter,'none');if(reviewOnly){assert.equal(state.glass,tier===1?'solid':'blur');if(viewport.width===1280&&tier===3)assert.match(state.filter,/blur/);}run.checks.push({viewport,theme,...state});await shot(`${theme}-${viewport.width}`);
    }
   }
   await page.setViewportSize({width:1280,height:720});await page.keyboard.press('Escape');await page.waitForSelector('#hud-pc-menu[open]');await shot('menu');
   run.menu=await page.locator('#hud-pc-menu button:visible').allTextContents();if(!lean)assert.ok(run.menu.some(x=>x.includes('Tủ đồ')));else assert.match(await page.locator('.lean-shortcut-list').textContent(),/B Tủ đồ/);assert.ok(run.menu.some(x=>x.includes('Ngôn ngữ')));await page.keyboard.press('Escape');
   // Authored ordinary NPC content; direct controller invocation is a visual
   // fixture, not a claim of proximity, quest completion or earned stamps.
   await page.evaluate(async()=>{__hp.setTime(.5);const ui=await import('/js/ui.js');const {NPC_DATA}=await import('/js/npcs.js');const data=NPC_DATA[0];ui.startDialogue({data,rig:{group:{position:{y:0}}}});});
   await page.waitForTimeout(300);await shot('dialogue');run.dialogue=await page.locator('#dlgText').textContent();if(tier===1)assert.equal(await page.locator('#dialogue').evaluate(n=>getComputedStyle(n).backdropFilter),'none');
   await page.keyboard.press('Space');await page.keyboard.press('Digit2');assert.equal(await page.locator('#dialogue').evaluate(n=>n.classList.contains('hidden')),true);
   await page.evaluate(async()=>{__hp.setTime(22/24);document.getElementById('btnMoto').click();const {setDestination}=await import('/js/map2/index.js');const {LM}=await import('/js/mapdata.js');setDestination({x:LM.market[0],z:LM.market[1],label:'Chợ Sắt'});});await page.waitForTimeout(1000);run.mounted=await page.evaluate(()=>!!__hp.pState.mounted);assert.ok(run.mounted);
   await page.keyboard.down('KeyW');await page.waitForTimeout(1500);await shot('driving');run.driving=await page.evaluate(()=>({displayed:document.querySelector('.u3-pc-driving strong').textContent,actualKmh:Math.abs(__hp.pState.mounted.vel)*3.6,turn:document.getElementById('map2Turn').textContent}));await page.keyboard.up('KeyW');await page.evaluate(async()=>{document.getElementById('btnMoto').click();(await import('/js/map2/index.js')).clearDestination();});
   await page.evaluate(()=>document.dispatchEvent(new Event('hp:hud-wake')));await page.waitForTimeout(6600);assert.equal(await page.locator('#hud').evaluate(n=>n.classList.contains('u3-pc-idle')),true);await page.locator(lean?'#hud-map > .hud-toggle':'#minimap').focus();await page.waitForTimeout(300);assert.equal(await page.locator('#hud-map').evaluate(n=>getComputedStyle(n).opacity),'1');
   await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#hud-map').evaluate(n=>getComputedStyle(n).transitionDuration),'0s');
   await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});await page.waitForTimeout(300);
   assert.equal(await page.locator('.hud-identity').evaluate(n=>getComputedStyle(n).backdropFilter),'none');run.reducedTransparency='pass';
   // Render approved HTML directly. Local self-hosted fonts replace canvas CDN.
   if(!lean){const ref=await g.ctx.newPage();await ref.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
   for(const name of ['HUD-PC-Day','HUD-PC-Night','HUD-PC-Dialogue-Day','HUD-PC-Driving-Night','HUD-Mobile-Portrait-Day','HUD-Mobile-Portrait-Night']){
    await ref.setViewportSize(name.includes('Mobile')?{width:390,height:844}:{width:1280,height:720});await ref.goto(`http://127.0.0.1:15400/__design/v3/canvas/${name}.dc.html`);await ref.addStyleTag({url:'http://127.0.0.1:15400/css/ui3/fonts.css'});await ref.evaluate(()=>document.fonts.ready);await ref.waitForTimeout(300);const f=`reference-${name}.png`;await ref.screenshot({path:path.join(out,f)});report.references.push(f);
   }await ref.close();}
  }
  await page.setViewportSize({width:1280,height:720});await page.evaluate(()=>{__hp.setTime(.5);document.dispatchEvent(new Event('hp:hud-wake'));});
  // Existing perf.mjs sampler is unchanged; keep HUD visible to include its cost.
  if(!process.argv.includes('--smoke')&&!reviewOnly){run.performance=[];for(const view of [[0,60,0,.12,12],[-20,162,1.2,.09,9]])run.performance.push(await page.evaluate(sampler,view));}
  run.errors=g.errors;run.failedResponses=g.failedResponses;save();assert.deepEqual(g.errors,[]);await g.close();g=null;
 }
}catch(e){report.failure=e.stack;if(g)await g.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
finally{await g?.close();await new Promise(r=>server.close(r));save();
 const pairs=[['HUD-PC-Day','new-tier1-day-1280.png'],['HUD-PC-Night','new-tier1-night-1280.png'],['HUD-PC-Dialogue-Day','new-tier1-dialogue.png'],['HUD-PC-Driving-Night','new-tier1-driving.png'],['HUD-Mobile-Portrait-Day','new-tier1-day-390.png'],['HUD-Mobile-Portrait-Night','new-tier1-night-390.png']];
 fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><meta charset="utf-8"><title>H-PC · approved / actual game</title><style>body{font:16px system-ui;background:#13263a;color:#f2f6fa}section{margin:24px 0}.pair{display:flex;gap:12px}.pair img{width:49%;object-fit:contain;object-position:top}h2{margin:8px 0}</style><h1>H-PC · mẫu / game thật</h1>${pairs.map(([ref,actual])=>`<section><h2>${ref}</h2><div class="pair"><img src="reference-${ref}.png"><img src="${actual}"></div></section>`).join('')}`);
}
