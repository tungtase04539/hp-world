// UI3-PERF: paired, alternating A/B on exact Git source, real ANGLE GPUs.
// npm ci --prefix server && npm ci --prefix tools/qa
// node tools/qa/ui3_perf_ab.mjs --smoke
// node tools/qa/ui3_perf_ab.mjs --calibrate --out <external directory>
// node tools/qa/ui3_perf_ab.mjs --out <external directory> [--lane igpu-t2]
// No agents, production services, synthetic renderer flags, or gameplay writes.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {execFileSync, spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openGame} from './launch.mjs';

export const BASE = 'c99e43901a804087fc96945680fae785e3615d30';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const git = (...args) => execFileSync('git', args, {cwd:ROOT, maxBuffer:256*1024*1024, stdio:['ignore','pipe','pipe']});
// Two-sided Student t, df 1..30, then conservative finite-df critical values.
const T95 = [NaN,12.706205,4.302653,3.182446,2.776445,2.570582,2.446912,2.364624,2.306004,2.262157,2.228139,2.200985,2.178813,2.160369,2.144787,2.131450,2.119905,2.109816,2.100922,2.093024,2.085963,2.079614,2.073873,2.068658,2.063899,2.059539,2.055529,2.051831,2.048407,2.045230,2.042272];
export function ci95(values) {
  if (!Array.isArray(values) || values.length < 2 || !values.every(Number.isFinite)) throw new TypeError('CI95 requires at least two finite independent pair differences');
  const n=values.length, mean=values.reduce((a,b)=>a+b,0)/n;
  const sd=Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/(n-1));
  const df=n-1, t=df<=30?T95[df]:df<60?T95[30]:df<120?2.000298:1.979930;
  const half=t*sd/Math.sqrt(n);
  return {n,mean,sd,se:sd/Math.sqrt(n),low:mean-half,high:mean+half,width:2*half};
}
export function pairedCI(a,b) {
  if(a.length!==b.length)throw new TypeError('Pair counts must match');
  return ci95(b.map((v,i)=>v-a[i]));
}
export function summarize(runs) {
  const cells=[];
  for(const lane of [...new Set(runs.map(r=>r.lane))]) {
    const rows=runs.filter(r=>r.lane===lane&&r.status==='measured');
    const keys=[...new Set(rows.flatMap(r=>Object.keys(r.cells||{})))];
    for(const cell of keys) {
      const pairs=[];
      for(const a of rows.filter(r=>r.variant==='A'&&r.cells?.[cell])) {
        const b=rows.find(r=>r.variant==='B'&&r.pair===a.pair&&r.cells?.[cell]);
        if(b&&a.tier===b.tier&&a.gpu===b.gpu)pairs.push([a.cells[cell],b.cells[cell]]);
      }
      if(pairs.length<2){cells.push({lane,cell,pairs:pairs.length,complete:false});continue;}
      const metrics={};
      for(const key of ['fps','p95','layoutCountPerSecond','recalcCountPerSecond','layoutMsPerSecond','recalcMsPerSecond']) {
        const av=pairs.map(p=>p[0][key]),bv=pairs.map(p=>p[1][key]);
        if(av.every(Number.isFinite)&&bv.every(Number.isFinite))metrics[key]={a:av.reduce((a,b)=>a+b)/av.length,b:bv.reduce((a,b)=>a+b)/bv.length,delta:pairedCI(av,bv)};
      }
      cells.push({lane,cell,pairs:pairs.length,complete:pairs.length>=5,metrics,
        regression:metrics.fps.delta.high<0||metrics.p95.delta.low>0});
    }
  }
  return cells;
}
const LANES={
  'igpu-t1':{gpu:'igpu',tier:1}, 'igpu-t2':{gpu:'igpu',tier:2},
  'dgpu-t3':{gpu:'dgpu',tier:3}, 'touch-auto':{gpu:'igpu',mobile:true}
};
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const BLOBS={'171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','e268b8ebb2c5a4d71e621709130e0a44':'hudDay.jpg','ec0e2f6aff5f7b4d96afe035f23db954':'hudNight.jpg','c2ac607396db0668d8d78b35994998a6':'hudPhone.jpg','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp'};
const cpuTimes=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
export async function idleGate(log) {
  let consecutive=[];
  for(;;) {
    const a=cpuTimes();await sleep(1000);const b=cpuTimes();
    const percent=100*(1-(b.idle-a.idle)/(b.total-a.total));
    log.push({at:new Date().toISOString(),percent});
    consecutive=percent<20?[...consecutive,percent]:[];
    if(consecutive.length>=10)return;
    if(log.length%30===0)console.log('Waiting for CPU <20% for ten consecutive seconds; latest='+percent.toFixed(1));
  }
}
function sampler() {
  const src=fs.readFileSync(path.join(ROOT,'tools/perf.mjs'),'utf8');
  const start=src.indexOf('async ([x, z, yaw, pitch, dist]) => {'),end=src.indexOf('}, [x, z, yaw, pitch, dist]);',start);
  if(start<0||end<0)throw Error('Review changed tools/perf.mjs sampler');
  return {sample:Function(`return (${src.slice(start,end+1)})`)(),views:Function(`return ${src.match(/const VIEWS = (\[[\s\S]*?\n\]);/)[1]}`)(),sha256:createHash('sha256').update(src).digest('hex')};
}
function snapshot(out) {
  const dir=path.join(out,'baseline-'+BASE.slice(0,8));
  if(!fs.existsSync(path.join(dir,'.complete'))) {
    fs.mkdirSync(dir,{recursive:true});const archive=path.join(out,'baseline.tar');
    git('archive','--format=tar',`--output=${archive}`,BASE);
    execFileSync('tar',['-xf',path.basename(archive),'-C',path.basename(dir)],{cwd:out});fs.writeFileSync(path.join(dir,'.complete'),BASE);
  }
  return dir;
}
async function serve(root,port,design) {
  const assets=fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
  const audio=JSON.parse(fs.readFileSync(path.join(root,'content/audio/manifest.json'),'utf8')).storageSha;
  const cache=new Map();
  const server=http.createServer((req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      const name=decodeURIComponent(url.pathname).slice(1)||'index.html';
      let file=path.resolve(root,name),body;
      if(!file.startsWith(root+path.sep))throw Error('path');
      if(name.startsWith('reference/')) {
        const key=path.basename(name).replace('.html','');
        body=fs.readFileSync(path.join(design,'canvas',key+'.dc.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]+fonts.googleapis[^>]*>/g,'').replace(/<\/?(?:x-dc|helmet)>/g,'');
        body=body.replace('</head>','<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/fonts.css"></head>');file+=' .html';
      }else if(name.startsWith('_blob/')){file=path.join(design,'img',BLOBS[name.slice(6)]||'missing');body=fs.readFileSync(file);}
      else if(fs.existsSync(file))body=fs.readFileSync(file);
      else if(/^(assets|assets_lite)\//.test(name)) {
        const part=name.match(/\.part(\d+)$/),original=part?name.slice(0,part.index):name;
        const key=(name.includes('/audio/')?audio:assets)+':'+original;
        if(!cache.has(key)) {
          const local=path.resolve(root,original);
          cache.set(key,fs.existsSync(local)?fs.readFileSync(local):git('show',key));
        }
        body=cache.get(key);
        if(part) {
          const size=Number(url.searchParams.get('p'))||24*1024*1024,index=Number(part[1]);
          if(!Number.isSafeInteger(size)||size<=0||size>25*1024*1024||index*size>=body.length)throw Error('Invalid GLB part');
          body=body.subarray(index*size,Math.min((index+1)*size,body.length));
        }
      }else throw Error('missing');
      res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':'public, max-age=3600'}).end(body);
    }catch{res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return server;
}
async function dismiss(p) {
  await p.evaluate(()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.getElementById('rotateDismiss')?.click();
    [...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();
    document.querySelector('[data-coach="resident.later"]')?.click();
  });
}
async function prepare(p,scene) {
  await p.evaluate(async scene=>{
    const phone=await import('/js/phone/registry.js'),ui=await import('/js/ui.js');
    phone.closePhone();ui.closeDialogue();__hp.setTime(.5);
    if(scene==='home')phone.openPhone();
    if(scene==='map')phone.openPhone('maps');
    if(scene==='dialogue') {
      const {NPC_DATA}=await import('/js/npcs.js');
      ui.startDialogue({data:NPC_DATA[0],rig:{group:{position:{y:0}}}});
    }
    if(scene==='dusk') {
      // Force actual game time through 18:00..18:30, not UI-only theme overrides.
      __hp.setTime(17.99/24);
    }
  },scene);
  await dismiss(p);await p.waitForTimeout(900);
}
async function measure(g,cdp,sample,view,scene) {
  if(scene==='walk')await g.pg.keyboard.down('KeyW');
  if(scene==='dusk')await g.pg.evaluate(()=>{
    let tick=0;window.__perfDusk=setInterval(()=>{__hp.setTime((17.99+(tick++%65)/120)/24);},100);
  });
  const a=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const value=await g.pg.evaluate(sample,view);
  const b=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  if(scene==='walk')await g.pg.keyboard.up('KeyW');
  if(scene==='dusk')await g.pg.evaluate(()=>clearInterval(window.__perfDusk));
  const seconds=b.Timestamp-a.Timestamp;
  return {...value,seconds,layoutCountPerSecond:(b.LayoutCount-a.LayoutCount)/seconds,recalcCountPerSecond:(b.RecalcStyleCount-a.RecalcStyleCount)/seconds,layoutMsPerSecond:1000*(b.LayoutDuration-a.LayoutDuration)/seconds,recalcMsPerSecond:1000*(b.RecalcStyleDuration-a.RecalcStyleDuration)/seconds};
}
async function evidence(g,out,lane,port) {
  const mobile=lane==='touch-auto',pairs=[];
  for(const [theme,hour] of [['Day',12],['Night',22]]) {
    await prepare(g.pg,'hud');await g.pg.evaluate(hour=>__hp.setTime(hour/24),hour);await g.pg.waitForTimeout(1400);
    for(const scene of ['hud','home','map','dialogue']) {
      if(scene!=='hud'){await prepare(g.pg,scene);await g.pg.evaluate(hour=>__hp.setTime(hour/24),hour);await g.pg.waitForTimeout(1200);}
      const actual=`${lane}-${scene}-${theme.toLowerCase()}.png`;
      await g.pg.screenshot({path:path.join(out,actual)});
      const ref=scene==='hud'?`HUD-${mobile?'Mobile-Portrait':'PC'}-${theme}`:scene==='dialogue'?'HUD-PC-Dialogue-Day':`Phone-${scene==='home'?'Home':'Map'}-${theme}`;
      const refName=`reference-${ref}.png`;
      if(!fs.existsSync(path.join(out,refName))) {
        const p=await g.ctx.newPage();await p.goto(`http://127.0.0.1:${port}/reference/${ref}.html`);
        await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(out,refName)});await p.close();
      }
      pairs.push({actual,reference:refName});
    }
  }
  fs.writeFileSync(path.join(out,`${lane}-comparison.html`),`<!doctype html><meta charset="utf-8"><title>UI3 PERF actual / reference</title>${pairs.map(p=>`<h2>${p.actual}</h2><div style="display:flex;gap:16px;align-items:start"><img style="max-width:49%" src="${p.reference}"><img style="max-width:49%" src="${p.actual}"></div>`).join('')}`);
  return pairs;
}
async function launch(port,config,row) {
  process.env.HPW_GPU=config.gpu;
  return openGame({port,quality:'auto',mobile:!!config.mobile,viewport:config.mobile?{width:390,height:844}:{width:1280,height:720},seed:314159,extra:`&time=12&timefreeze=1&assetsrc=pages${config.tier===undefined?'':'&qaTier='+config.tier}`,blockServiceWorkers:true,captureNetwork:true,
    beforeLaunch:async()=>{row.cpuGate=[];await idleGate(row.cpuGate);},
    beforeNavigate:async p=>{
      await p.addInitScript(()=>{
        const check=()=>{
          const hp=window.__hp,title=document.getElementById('titleScreen');
          if(hp?.renderer?.info?.render?.frame>0&&title?.classList.contains('hidden')) {
            window.__perfStreetFrameMs=performance.now();
            setTimeout(()=>{window.__perfHeap60={atMs:performance.now(),sinceStreetMs:performance.now()-window.__perfStreetFrameMs,bytes:performance.memory?.usedJSHeapSize,tier:window.__hp?.tier,gpu:window.__hp?.gpu};},60000);
          }
          else requestAnimationFrame(check);
        };requestAnimationFrame(check);
      });
    }});
}
async function laneRun(opts,baseline,config,lane) {
  const out=opts.out,port=opts.port,report={baseline:BASE,head:git('rev-parse','HEAD').toString().trim(),lane,smoke:opts.smoke,method:'Exact tools/perf.mjs 90 RAF + 120 MessageChannel, 2.5s camera warmup; HUD visible; paired B-A Student t CI95; seed 314159; release graphics defaults',sampler:sampler().sha256,runs:[]};
  const prior=path.join(out,lane+'.json');
  if(opts.resume&&fs.existsSync(prior)) {
    const saved=JSON.parse(fs.readFileSync(prior));
    if(saved.head!==report.head||saved.baseline!==BASE||saved.sampler!==report.sampler||saved.smoke!==opts.smoke)throw Error('Cannot resume different source/method');
    report.runs=saved.runs.filter(r=>r.status==='measured');
  }
  const servers=[await serve(baseline,port,opts.design),await serve(ROOT,port+1,opts.design)];
  const save=()=>{report.summary=summarize(report.runs);fs.writeFileSync(path.join(out,lane+'.json'),JSON.stringify(report,null,2));};
  const {sample,views}=sampler();
  try {
    for(let pair=0;pair<opts.pairs;pair++)for(const variant of ['A','B']) {
      if(report.runs.some(r=>r.pair===pair&&r.variant===variant))continue;
      const row={lane,pair,variant,cells:{},startedAt:new Date().toISOString()};report.runs.push(row);save();let g;
      try {
        console.log(`${lane} pair ${pair+1}/${opts.pairs} ${variant} start`);
        g=await launch(port+(variant==='B'?1:0),config,row);
        Object.assign(row,{tier:g.tier,gpu:g.gpu,hpReadyMs:g.hpReadyMs,startReadyMs:g.startReadyMs});save();
        if(!g.hpReadyMs||!g.startReadyMs)throw Error('Game not ready');
        if(/SwiftShader|Software|Basic Render/i.test(g.gpu||''))throw Error('Hardware GPU required');
        if(config.gpu==='dgpu'?!/NVIDIA|GeForce|RTX/i.test(g.gpu):!/Radeon.*890M/i.test(g.gpu))throw Error('Wrong physical adapter: '+g.gpu);
        if(config.tier!==undefined&&g.tier!==config.tier)throw Error('Requested TIER mismatch');
        const cdp=await g.ctx.newCDPSession(g.pg);await cdp.send('Performance.enable');
        await g.pg.waitForTimeout(8000);await dismiss(g.pg);
        row.firstFrame=await g.pg.evaluate(()=>({timing:__hp.timing,streetMs:window.__perfStreetFrameMs,glass:document.documentElement.dataset.glass,theme:document.documentElement.dataset.theme}));
        if(variant==='B'&&((g.tier>=2&&row.firstFrame.glass!=='blur')||(g.tier<=1&&row.firstFrame.glass!=='solid')))throw Error('Unexpected glass policy');
        const entries=config.mobile?[['walk',views[0].slice(1),'walk'],['home',views[0].slice(1),'home']]:[...views.map(([id,...v])=>['hud/'+id,v,'hud']),['walk',views[1].slice(1),'walk'],...['home','map','dialogue','dusk'].map(s=>[s,views[0].slice(1),s])];
        for(const [id,view,scene] of entries.filter(([id])=>!opts.only||opts.only.includes(id))) {
          await prepare(g.pg,scene);
          row.cells[id]=await measure(g,cdp,sample,view,scene);save();
          console.log(`${lane} ${variant}${pair} ${id}: ${row.cells[id].fps} FPS p95 ${row.cells[id].p95}`);
          if(opts.smoke)break;
        }
        if(!opts.smoke) {
          await g.pg.waitForFunction(()=>window.__perfHeap60,null,{timeout:65000});
          row.heap60=await g.pg.evaluate(()=>window.__perfHeap60);
        }
        row.resources=await g.pg.evaluate(()=>performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,encoded:r.encodedBodySize,decoded:r.decodedBodySize,transfer:r.transferSize,type:r.initiatorType})));
        row.errors=[...g.errors];row.httpErrors=[...g.failedResponses];row.networkFailures=[...g.networkFailures];
        row.status=row.errors.length||row.httpErrors.length||row.networkFailures.length?'errors':'measured';
        if(opts.evidence&&variant==='B'&&pair===0)row.shots=await evidence(g,out,lane,port+1);
      }catch(e){row.status='failed';row.failure=e.stack;console.error(row.failure);}
      finally{await g?.close();row.finishedAt=new Date().toISOString();save();}
      if(row.status!=='measured')throw Error(`${lane} ${variant}${pair} invalid: ${row.failure||JSON.stringify(row.errors)}`);
    }
  }finally{for(const server of servers){server.closeAllConnections();await new Promise(r=>server.close(r));}save();}
  return report;
}
async function aaWorker(opts,baseline) {
  const config=LANES[opts.lane],server=await serve(baseline,opts.port,opts.design),row={mode:opts.mode,lane:opts.lane,values:[]};let g;
  const file=path.join(opts.out,`aa-${opts.mode}-${opts.lane}.json`);
  try {
    g=await launch(opts.port,config,row);row.tier=g.tier;row.gpu=g.gpu;
    if(!g.hpReadyMs||g.errors.length)throw Error('A/A launch failed: '+g.errors.join(';'));
    if(config.gpu==='dgpu'?!/NVIDIA|GeForce|RTX/i.test(g.gpu):!/Radeon.*890M/i.test(g.gpu))throw Error('A/A wrong adapter');
    if(g.tier!==config.tier)throw Error('A/A wrong tier');
    await g.pg.waitForTimeout(8000);await dismiss(g.pg);
    // Parent releases both workers at a common future wall time after warmup.
    const ready=file+'.ready';fs.writeFileSync(ready,'ready');
    if(opts.mode==='parallel') {
      const go=path.join(opts.out,'aa-go.json');while(!fs.existsSync(go))await sleep(250);
      const at=JSON.parse(fs.readFileSync(go)).at;await sleep(Math.max(0,at-Date.now()));
    }
    const {sample,views}=sampler();
    for(let i=0;i<10;i++){const v=await g.pg.evaluate(sample,views[0].slice(1));row.values.push(v);}
    row.fps=pairedCI(row.values.filter((_,i)=>i%2===0).map(v=>v.fps),row.values.filter((_,i)=>i%2===1).map(v=>v.fps));
    row.p95=pairedCI(row.values.filter((_,i)=>i%2===0).map(v=>v.p95),row.values.filter((_,i)=>i%2===1).map(v=>v.p95));row.errors=g.errors;
    if(g.errors.length||g.failedResponses.length||g.networkFailures.length)throw Error('A/A browser/network errors');
  }catch(e){row.failure=e.stack;throw e;}
  finally{await g?.close();server.closeAllConnections();await new Promise(r=>server.close(r));fs.writeFileSync(file,JSON.stringify(row,null,2));}
}
function child(args) {
  const p=spawn(process.execPath,[fileURLToPath(import.meta.url),...args],{cwd:ROOT,stdio:'inherit',windowsHide:true});
  return {process:p,done:new Promise((resolve,reject)=>{p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error('Worker exit '+code)));})};
}
async function calibrate(opts) {
  const common=['--aa-worker','--out',opts.out,'--design',opts.design];
  for(const [lane,port] of [['igpu-t2',15964],['dgpu-t3',15966]])await child([...common,'--lane',lane,'--port',String(port),'--mode','solo']).done;
  const go=path.join(opts.out,'aa-go.json');if(fs.existsSync(go))fs.unlinkSync(go);
  for(const lane of ['igpu-t2','dgpu-t3']){const f=path.join(opts.out,`aa-parallel-${lane}.json.ready`);if(fs.existsSync(f))fs.unlinkSync(f);}
  const workers=[child([...common,'--lane','igpu-t2','--port','15964','--mode','parallel']),child([...common,'--lane','dgpu-t3','--port','15966','--mode','parallel'])];
  const both=Promise.all(workers.map(w=>w.done));both.catch(()=>{});
  const deadline=Date.now()+180000;
  while(!['igpu-t2','dgpu-t3'].every(l=>fs.existsSync(path.join(opts.out,`aa-parallel-${l}.json.ready`)))) {if(Date.now()>deadline)throw Error('A/A ready timeout');await sleep(500);}
  fs.writeFileSync(go,JSON.stringify({at:Date.now()+2000}));await both;
  const result={lanes:[],allowed:true};
  for(const lane of ['igpu-t2','dgpu-t3']) {
    const solo=JSON.parse(fs.readFileSync(path.join(opts.out,`aa-solo-${lane}.json`))),parallel=JSON.parse(fs.readFileSync(path.join(opts.out,`aa-parallel-${lane}.json`)));
    const allowed=['fps','p95'].every(k=>parallel[k].width<=1.5*solo[k].width);
    result.lanes.push({lane,solo,parallel,allowed});result.allowed&&=allowed;
  }
  fs.writeFileSync(path.join(opts.out,'parallel-calibration.json'),JSON.stringify(result,null,2));console.log('Parallel allowed: '+result.allowed);
}
function writeReport(opts) {
  const reports=Object.keys(LANES).flatMap(l=>{const f=path.join(opts.out,l+'.json');return fs.existsSync(f)?[JSON.parse(fs.readFileSync(f))]:[];});
  const all=reports.flatMap(r=>r.runs),cells=summarize(all),n=v=>Number.isFinite(v)?v.toFixed(3):'—',interval=d=>d?`[${n(d.low)}, ${n(d.high)}]`:'—';
  const calFile=path.join(opts.out,'parallel-calibration.json'),cal=fs.existsSync(calFile)?JSON.parse(fs.readFileSync(calFile)):null;
  const missing=Object.keys(LANES).filter(l=>!reports.some(r=>r.lane===l&&!r.smoke));
  const regressions=cells.filter(c=>c.regression),incomplete=cells.filter(c=>!c.complete),expectedCells=32;
  const valid=missing.length===0&&cells.length===expectedCells&&!incomplete.length&&!regressions.length&&all.every(r=>r.status==='measured')&&!!cal;
  const lines=['# UI3-PERF — A/B hiệu năng', '', `Mốc A: \`${BASE}\`. B: ${[...new Set(reports.map(r=>r.head))].map(h=>'`'+h+'`').join(', ')}.`,
    '', 'Cấu hình mặc định renderer, không tắt hậu kỳ/bóng/AA. `qaTier` chỉ ép TIER trong localhost; touch dùng `quality=auto`, không ép TIER. Seed 314159, game clock đóng băng lúc 12:00 trừ ô dusk (ép 17:59–18:32). Chrome ANGLE d3d11 qua gpulock; CPU <20% đủ 10 giây liên tục trước mỗi Chrome. HUD giữ hiển thị. Mỗi ô có ít nhất 5 cặp A/B xen kẽ, mỗi lượt là context/browser mới; khởi động ấm 8s và 2.5s trước mẫu. Sampler nguyên bản tools/perf.mjs: 90 RAF +120 MessageChannel. CI95 Student t hai phía trên hiệu số B−A theo cặp (không gộp frame thành lần lặp độc lập).',
    '', 'FPS dương tốt hơn; p95 âm tốt hơn. Có hồi quy khi CI95 FPS hoàn toàn <0 hoặc CI95 p95 hoàn toàn >0. HUD 5 góc là góc chuẩn tĩnh của perf.mjs; ô walk giữ phím W thật trong cửa sổ đo. NPC dùng controller + nội dung NPC thật, fixture thị giác không cấp tiến độ. Dusk chạy đồng hồ game thật qua hai phía mốc đổi theme.',
    '', '## GPU và TIER thực nhận', '', '| Làn | TIER | GPU | Lượt hợp lệ/tổng |', '|---|---|---|---|'];
  for(const r of reports)lines.push(`| ${r.lane} | ${[...new Set(r.runs.map(v=>v.tier))].join(',')} | ${[...new Set(r.runs.map(v=>v.gpu))].join(';')} | ${r.runs.filter(v=>v.status==='measured').length}/${r.runs.length} |`);
  lines.push('','## FPS và thời gian khung','','| Làn / ô | Cặp | FPS A → B | ΔFPS CI95 | p95 ms A → B | Δp95 CI95 | Kết quả |','|---|---:|---:|---|---:|---|---|');
  for(const c of cells){const m=c.metrics||{};lines.push(`| ${c.lane} / ${c.cell} | ${c.pairs} | ${n(m.fps?.a)} → ${n(m.fps?.b)} | ${interval(m.fps?.delta)} | ${n(m.p95?.a)} → ${n(m.p95?.b)} | ${interval(m.p95?.delta)} | ${!c.complete?'thiếu cặp':c.regression?'CHẬM':'trong nhiễu / nhanh hơn'} |`);}
  lines.push('','## Chi phí DOM (toàn trang, HUD đang bật)','','CDP Performance.getMetrics: hiệu LayoutCount/RecalcStyleCount, LayoutDuration/RecalcStyleDuration chia cho thời gian thực của ô (bao gồm 2.5s ổn định camera). Không quy toàn bộ chi phí này riêng cho HUD. Số thô và CI95 từng metric có trong JSON.','','| Làn / ô | Layout/s A → B | Recalc/s A → B | Layout ms/s A → B | Recalc ms/s A → B |','|---|---:|---:|---:|---:|');
  for(const c of cells){const m=c.metrics||{};lines.push(`| ${c.lane} / ${c.cell} | ${n(m.layoutCountPerSecond?.a)} → ${n(m.layoutCountPerSecond?.b)} | ${n(m.recalcCountPerSecond?.a)} → ${n(m.recalcCountPerSecond?.b)} | ${n(m.layoutMsPerSecond?.a)} → ${n(m.layoutMsPerSecond?.b)} | ${n(m.recalcMsPerSecond?.a)} → ${n(m.recalcMsPerSecond?.b)} |`);}
  lines.push('','## Heap, vào phố, tài nguyên','','Heap chụp bởi timer trang sau 60s kể từ lần đầu phố hiển thị; không ép GC. Tải là loopback lạnh cache HTTP của mỗi browser mới, dung lượng body chưa nén trên server nguồn (không giả là tốc độ mạng production). Tài nguyên đo trước chụp ảnh mẫu.','','| Làn / bản | Heap MB | Frame renderer đầu ms | Phố hiển thị ms | Request | Font KiB | Sprite KiB | Logo/nền KiB |','|---|---:|---:|---:|---:|---:|---:|---:|');
  const mean=(rows,f)=>{const v=rows.map(f).filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:NaN;};
  for(const r of reports)for(const variant of ['A','B']) {
    const rows=r.runs.filter(v=>v.variant===variant&&v.status==='measured'),size=(row,re)=>row.resources?.filter(v=>re.test(v.path)).reduce((a,v)=>a+v.encoded,0)/1024;
    lines.push(`| ${r.lane} / ${variant} | ${n(mean(rows,v=>v.heap60?.bytes/1e6))} | ${n(mean(rows,v=>v.firstFrame?.timing?.firstFrameMs))} | ${n(mean(rows,v=>v.firstFrame?.streetMs))} | ${n(mean(rows,v=>v.resources?.length))} | ${n(mean(rows,v=>size(v,/\.woff2?$/)))} | ${n(mean(rows,v=>size(v,/icons\.svg$/)))} | ${n(mean(rows,v=>size(v,/(logo|wall|hero|brand).+\.(webp|png|jpe?g)$/i)))} |`);
  }
  lines.push('','## Thử A/A song song','');
  if(cal){lines.push('| GPU/TIER | Độ rộng CI95 FPS riêng → song song | Độ rộng CI95 p95 riêng → song song | Cho phép |','|---|---:|---:|---|');for(const c of cal.lanes)lines.push(`| ${c.lane} | ${n(c.solo.fps.width)} → ${n(c.parallel.fps.width)} | ${n(c.solo.p95.width)} → ${n(c.parallel.p95.width)} | ${c.allowed} |`);lines.push('',`Kết luận phép thử: ${cal.allowed?'đủ điều kiện ≤1.5× ở cả hai GPU và hai metric':'không đủ điều kiện, đo ma trận tuần tự'}.`);}else lines.push('Chưa có phép A/A hoàn tất; chỉ cho phép chạy tuần tự.');
  lines.push('','## Bằng chứng, kiểm thử và tái hiện','','- Bộ đo: `tools/qa/ui3_perf_ab.mjs`; test CI: `node --test tests/ui3_perf_ab.test.mjs`.','- Cài trước: `npm ci --prefix server` và `npm ci --prefix tools/qa`.','- Smoke: `node tools/qa/ui3_perf_ab.mjs --smoke --lane igpu-t2 --out <thư-mục-riêng>`.','- A/A: `node tools/qa/ui3_perf_ab.mjs --calibrate --out <thư-mục>`.','- Đo: `node tools/qa/ui3_perf_ab.mjs --evidence --out <thư-mục>` (tuần tự); `--parallel` chỉ chạy nếu A/A cùng thư mục đạt.','- Đo lại ô: `--lane igpu-t2 --only home,map --out <thư-mục-mới>`; giữ đủ 5 cặp. `--resume` chỉ dùng với cùng source và sampler.','- Kết xuất báo cáo: `--report --out <thư-mục>`.','- Ảnh thật/ngày/đêm và ảnh mẫu đặt cạnh nhau trong `*-comparison.html`; JSON lưu log CPU/GPU, mọi mẫu và lỗi.','', '## Hạn chế / ô chưa đạt','',missing.length?`Thiếu làn đầy đủ: ${missing.join(', ')}.`:'Đủ bốn cấu hình.',`Số ô: ${cells.length}/${expectedCells}; ô thiếu 5 cặp: ${incomplete.length}.`,regressions.length?`Hồi quy còn lại: ${regressions.map(c=>c.lane+'/'+c.cell).join(', ')}.`:'Chưa thấy hồi quy có ý nghĩa trong các ô đã đo.', '', valid?'STATUS: GO':`STATUS: NO-GO: ${missing.length?'thiếu làn '+missing.join(', '):incomplete.length||cells.length!==expectedCells?'chưa đủ ma trận 5 cặp':regressions.length?'ô chậm '+regressions.map(c=>c.lane+'/'+c.cell).join(', '):'phép A/A hoặc lượt đo chưa hợp lệ'}`);
  const file=path.resolve(opts.out,'../UI3-PERF_REPORT.md');fs.writeFileSync(file,lines.join('\n')+'\n');console.log(file);
}
async function main() {
  const argv=process.argv.slice(2),has=k=>argv.includes('--'+k),get=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
  const opts={out:path.resolve(get('out','C:/Users/Admin/hp-world-work/phaseD/ui3/ui3-perf')),design:path.resolve(get('design','C:/Users/Admin/hp-world-work/design/v3')),port:+get('port',15960),lane:get('lane'),mode:get('mode','solo'),smoke:has('smoke'),pairs:+get('pairs',has('smoke')?1:5),evidence:has('evidence'),only:get('only')?.split(','),resume:has('resume')};
  if(!Number.isInteger(opts.pairs)||opts.pairs<(opts.smoke?1:5))throw Error('Full acceptance needs >=5 pairs; --smoke permits one');
  if(opts.lane&&!LANES[opts.lane])throw Error('Unknown lane');
  if(opts.port<15960||opts.port>15978)throw Error('Use assigned ports 15960..15979');
  fs.mkdirSync(opts.out,{recursive:true});
  if(has('report'))return writeReport(opts);
  const baseline=snapshot(opts.out);
  if(has('aa-worker'))return aaWorker(opts,baseline);
  if(has('calibrate'))return calibrate(opts);
  if(has('serve')) {await serve(ROOT,opts.port,opts.design);console.log('Source server ready '+opts.port);return;}
  // Serial is always valid. Concurrency requires the measured A/A gate first.
  let concurrent;
  if(has('parallel')) {
    const calibration=JSON.parse(fs.readFileSync(path.join(opts.out,'parallel-calibration.json')));
    if(!calibration.allowed)throw Error('A/A rejected parallel measurement');
    if(opts.lane)throw Error('--parallel runs the full matrix');
    concurrent=child(['--lane','dgpu-t3','--out',opts.out,'--port','15968',...(opts.smoke?['--smoke']:[]),...(opts.evidence?['--evidence']:[])]).done;
    concurrent.catch(()=>{});
  }
  const lanes=opts.lane?[opts.lane]:Object.keys(LANES).filter(l=>!concurrent||l!=='dgpu-t3');
  for(const lane of lanes)await laneRun(opts,baseline,LANES[lane],lane);
  if(concurrent)await concurrent;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e);process.exitCode=1;});
