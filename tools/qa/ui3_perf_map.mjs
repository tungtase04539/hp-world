// Focused map diagnostics, not the five-pair UI3 acceptance benchmark.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.resolve(process.env.UI3_PERF_MAP_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/ui3-perf-map');
const functional=process.argv.includes('--functional');
const variant=process.argv[2]||'after',port=Number(process.env.UI3_PERF_MAP_PORT||15976);
const lanes=(process.argv[3]||'igpu-t1,igpu-t2,dgpu-t3,touch-auto').split(',');
const design='C:/Users/Admin/hp-world-work/design/v3';
fs.mkdirSync(out,{recursive:true});
const before=path.join(out,'before-index.js');
if(variant==='before'&&!fs.existsSync(before))fs.copyFileSync(path.join(root,'js/map2/index.js'),before);
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:256*1024*1024});
const assets=fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
const audio=JSON.parse(fs.readFileSync(path.join(root,'content/audio/manifest.json'),'utf8')).storageSha;
const cache=new Map(),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const host=http.createServer((req,res)=>{try{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
 let file=path.resolve(root,name),body;
 if(!file.startsWith(root+path.sep))throw Error('path');
 if(name.startsWith('reference/')){
  file=path.join(design,'canvas',path.basename(name));
  body=fs.readFileSync(file,'utf8').replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]+fonts.googleapis[^>]*>/g,'<link rel="stylesheet" href="/css/ui3/fonts.css">').replace('</head>','<meta name="viewport" content="width=device-width,initial-scale=1"></head>');
 }else if(variant==='before'&&name==='js/map2/index.js')body=fs.readFileSync(before);
 else if(fs.existsSync(file))body=fs.readFileSync(file);
 else if(/^(assets|assets_lite)\//.test(name)){
  const part=name.match(/\.part(\d+)$/),original=part?name.slice(0,part.index):name,key=(name.includes('/audio/')?audio:assets)+':'+original;
  if(!cache.has(key))cache.set(key,git('show',key));body=cache.get(key);
  if(part){const size=24*1024*1024;body=body.subarray(Number(part[1])*size,(Number(part[1])+1)*size);}
 }else throw Error('missing');
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
}catch{res.writeHead(404).end();}});
await new Promise(r=>host.listen(port,'127.0.0.1',r));
const existing=path.join(out,process.env.UI3_PERF_MAP_REPORT||variant+'.json');
const report={variant,revision:git('rev-parse','HEAD').toString().trim(),rows:fs.existsSync(existing)?JSON.parse(fs.readFileSync(existing,'utf8')).rows.filter(r=>!lanes.includes(r.lane)):[]};
const save=()=>fs.writeFileSync(existing,JSON.stringify(report,null,2));
const metrics=async cdp=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
try{for(const lane of lanes){
 process.env.HPW_GPU=lane.startsWith('dgpu')?'dgpu':'igpu';
 const mobile=lane==='touch-auto',tier=mobile?undefined:Number(lane.at(-1));
 console.log('waiting/launching',variant,lane);
 const g=await openGame({port,quality:'auto',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},seed:314159,extra:`&time=12&timefreeze=1&assetsrc=pages${tier?'&qaTier='+tier:''}`,blockServiceWorkers:true,
  chromeArgs:process.env.UI3_PERF_MAP_DEBUG_PORT?['--remote-debugging-port='+process.env.UI3_PERF_MAP_DEBUG_PORT]:[],
  beforeNavigate:async p=>{console.log('navigating',lane);p.on('pageerror',e=>console.error('pageerror',lane,e.message));p.on('console',m=>{if(m.type()==='error')console.error('console',lane,m.text().slice(0,300));});}});
 try{
  console.log('started',lane,g.hpReadyMs,g.startReadyMs,g.errors);
  assert.ok(g.hpReadyMs&&g.startReadyMs,'real game starts');
  await g.pg.evaluate(async()=>{
   for(const d of document.querySelectorAll('dialog[open]'))d.close();
   document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();
   (await import('/js/ui.js')).closeDialogue();
   (await import('/js/phone/registry.js')).openPhone('maps');__hp.setTime(.5);
  });
  await g.pg.waitForTimeout(2500);
  const row={lane,tier:g.tier,gpu:g.gpu,revision:git('rev-parse','HEAD').toString().trim(),mapSourceSHA256:createHash('sha256').update(fs.readFileSync(variant==='before'?before:path.join(root,'js/map2/index.js'))).digest('hex'),functionalOnly:functional,windows:[]};
  if(!functional){
  const cdp=await g.ctx.newCDPSession(g.pg);await cdp.send('Performance.enable');
  for(let i=0;i<2;i++){
   const a=await metrics(cdp);await g.pg.waitForTimeout(10000);const b=await metrics(cdp),seconds=b.Timestamp-a.Timestamp;
   row.windows.push({seconds,layoutCountPerSecond:(b.LayoutCount-a.LayoutCount)/seconds,recalcCountPerSecond:(b.RecalcStyleCount-a.RecalcStyleCount)/seconds,layoutMsPerSecond:1000*(b.LayoutDuration-a.LayoutDuration)/seconds,recalcMsPerSecond:1000*(b.RecalcStyleDuration-a.RecalcStyleDuration)/seconds});
  }
  console.log('metrics',lane,JSON.stringify(row.windows));
  // Trace + profile are separate from the metric windows to avoid their overhead.
  const events=[];cdp.on('Tracing.dataCollected',e=>events.push(...e.value));
  await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
  await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline.stack',options:'record-as-much-as-possible'});
  await g.pg.waitForTimeout(5000);
  const finished=new Promise(r=>cdp.once('Tracing.tracingComplete',r));await cdp.send('Tracing.end');await finished;
  const {profile}=await cdp.send('Profiler.stop');
  fs.writeFileSync(path.join(out,`${variant}-${lane}.cpuprofile`),JSON.stringify(profile));
  fs.writeFileSync(path.join(out,`${variant}-${lane}-trace.json`),JSON.stringify({traceEvents:events}));
  row.trace=events.filter(e=>/^(Layout|UpdateLayoutTree)$/.test(e.name)).map(e=>({name:e.name,dur:e.dur,args:e.args}));
  row.mapMutationProbe=await g.pg.evaluate(async()=>{
   const map=document.querySelector('#map2'),counts={attributes:0,childList:0,characterData:0},byTarget={};
   const observer=new MutationObserver(records=>{for(const r of records){counts[r.type]++;const key=r.target.id||r.target.className;byTarget[key]=(byTarget[key]||0)+1;}});
   observer.observe(map,{subtree:true,attributes:true,childList:true,characterData:true});
   await new Promise(r=>setTimeout(r,2000));observer.disconnect();return {counts,byTarget};
  });
  await cdp.detach();
  }
  report.rows.push(row);save();
  for(const [theme,hour] of [['day',12],['night',22]]){
   await g.pg.evaluate(hour=>__hp.setTime(hour/24),hour);await g.pg.waitForTimeout(1200);
   await g.pg.screenshot({path:path.join(out,`${variant}-${lane}-${theme}.png`)});
   // Stable map-only bitmap allows exact before/after comparison without a moving world/clock.
   await g.pg.locator('#map2').screenshot({path:path.join(out,`${variant}-${lane}-${theme}-map.png`)});
   const ref=await g.ctx.newPage();await ref.setViewportSize({width:390,height:844});
   await ref.goto(`http://127.0.0.1:${port}/reference/Phone-Map-${theme==='day'?'Day':'Night'}.dc.html`);await ref.evaluate(()=>document.fonts.ready);
   const reference=path.join(out,`reference-${theme}.png`);await ref.screenshot({path:reference});
   const png=f=>fs.readFileSync(f).toString('base64');
   await ref.setViewportSize({width:mobile?780:1670,height:900});
   await ref.setContent(`<body style="margin:0;display:flex;align-items:flex-start"><img src="data:image/png;base64,${png(path.join(out,`${variant}-${lane}-${theme}.png`))}" width="${mobile?390:1280}"><img width="390" src="data:image/png;base64,${png(reference)}"></body>`);
   await ref.screenshot({path:path.join(out,`${variant}-${lane}-${theme}-comparison.png`),fullPage:true});await ref.close();
  }
  if(variant==='after'){
   row.drawProbe=await g.pg.evaluate(async()=>{
    const m=await import('/js/map2/index.js'),p=m.getMapInfo().position;
    m.map2State.lastLargeFrame=0;m.drawMinimap(p.x,p.z,p.yaw,m.map2State.markers);
    let reads=0;const canvases=['map2Canvas','minimap'].map(id=>document.getElementById(id));
    for(const canvas of canvases)for(const key of ['clientWidth','clientHeight']){
     const descriptor=Object.getOwnPropertyDescriptor(Element.prototype,key);
     Object.defineProperty(canvas,key,{configurable:true,get(){reads++;return descriptor.get.call(this);}});
    }
    const observer=new MutationObserver(()=>{});observer.observe(document.getElementById('map2'),{attributes:true,childList:true,characterData:true,subtree:true});
    try{for(let i=0;i<120;i++){m.map2State.lastLargeFrame=0;m.drawMinimap(p.x,p.z,p.yaw,m.map2State.markers);}
     return {draws:120,layoutReads:reads,mutations:observer.takeRecords().length};
    }finally{observer.disconnect();for(const canvas of canvases)for(const key of ['clientWidth','clientHeight'])delete canvas[key];}
   });
   assert.equal(row.drawProbe.layoutReads,0);assert.equal(row.drawProbe.mutations,0);
   await g.pg.locator('#map2Search').fill('Quán Hoa');await g.pg.locator('#map2Results button').first().click();
   await g.pg.locator('#map2Place button').filter({hasText:'Chỉ đường'}).click();
   // A moving native tray folds the secondary sheet after Directions. Open
   // its actual handle before focusing the now-collapsed transport radios.
   if(mobile&&!await g.pg.locator('#map2Sheet').evaluate(e=>e.classList.contains('expanded')))await g.pg.locator('#map2SheetHandle').click();
   await g.pg.locator('#map2Modes [data-mode=walk]').focus();await g.pg.keyboard.press('ArrowRight');
   assert.equal(await g.pg.locator('#map2Modes [data-mode=drive]').getAttribute('aria-checked'),'true');await g.pg.keyboard.press('ArrowLeft');
   row.route=await g.pg.evaluate(async()=>{const m=await import('/js/map2/index.js'),r=m.getMapInfo().route;return r&&{metres:r.metres,points:r.points.length};});
   assert.ok(row.route?.metres>0&&row.route.points>1,'actual street graph route');
   for(const [theme,hour] of [['day',12],['night',22]]){
    await g.pg.evaluate(hour=>__hp.setTime(hour/24),hour);await g.pg.waitForTimeout(1200);
    await g.pg.screenshot({path:path.join(out,`after-${lane}-${theme}-route.png`)});
   }
   const original=mobile?{width:390,height:844}:{width:1280,height:720};
   await g.pg.setViewportSize(mobile?{width:844,height:390}:{width:1000,height:800});await g.pg.waitForTimeout(600);
   row.resize=await g.pg.locator('#map2Canvas').evaluate(c=>({css:[c.clientWidth,c.clientHeight],backing:[c.width,c.height],dpr:devicePixelRatio}));
   const dpr=Math.min(g.tier<=1?1:2,row.resize.dpr);assert.deepEqual(row.resize.backing,row.resize.css.map(n=>Math.round(n*dpr)));
   await g.pg.setViewportSize(original);
  }
  row.errors=g.errors;row.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);save();
 }finally{await g.close();}
}}finally{save();await new Promise(r=>host.close(r));}
