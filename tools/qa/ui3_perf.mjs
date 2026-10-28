// UI3-PERF: exact pre-UI3 source, real Chrome/GPU, serial OFF/ON/OFF/ON.
// node tools/qa/ui3_perf.mjs --smoke | --quartets 3 [--gpu igpu|dgpu] [--tier 1|3]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openGame,args} from './launch.mjs';
import {VIEWS,metricDelta,percentile,mean} from './ui3_perf_stats.mjs';
import {externalWork,processSnapshot} from './ui3_perf_host.mjs';
const A=args(),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.resolve(A.get('out','C:/Users/Admin/hp-world-work/phaseD/ui3/u3-perf'));
const baseline=path.resolve(A.get('baseline',path.join(out,'baseline'))),base='c99e43901a804087fc96945680fae785e3615d30';
const design='C:/Users/Admin/hp-world-work/design/v3';
fs.mkdirSync(out,{recursive:true});
const git=(...args)=>execFileSync('git',args,{cwd:root,windowsHide:true,maxBuffer:300*1024*1024,stdio:['ignore','pipe','pipe']});
if(git('-C',baseline,'rev-parse','HEAD').toString().trim()!==base)throw Error('Baseline revision mismatch');
const head=git('rev-parse','HEAD').toString().trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=data=>createHash('sha256').update(data).digest('hex');
function fingerprint(){
  const hash=createHash('sha256');
  for(const name of git('ls-files','--cached','--others','--exclude-standard','-z','--','index.html','js','css','assets').toString().split('\0').filter(Boolean).sort()){
    hash.update(name+'\0');hash.update(sha(fs.readFileSync(path.join(root,name))));
  }
  return hash.digest('hex');
}
const sourceFingerprint=fingerprint();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'};
const blobs={e268b8ebb2c5a4d71e621709130e0a44:'hudDay.jpg',ec0e2f6aff5f7b4d96afe035f23db954:'hudNight.jpg',c2ac607396db0668d8d78b35994998a6:'hudPhone.jpg','171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg'};
const hosts=[],assetReads=[];
function serve(source,port){
  const assetPin=fs.readFileSync(path.join(source,'js/assets.js'),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
  const audioPin=JSON.parse(fs.readFileSync(path.join(source,'content/audio/manifest.json'),'utf8')).storageSha;
  const partExpr=fs.readFileSync(path.join(source,'js/glbparts.js'),'utf8').match(/GLB_PART_BYTES\s*=\s*([\d\s*]+);/)[1];
  const partSize=partExpr.split('*').map(Number).reduce((a,b)=>a*b,1);
  const server=http.createServer((req,res)=>{
    try{
      const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
      if(name.split(/[\\/]/).some(p=>p.startsWith('.'))||name.startsWith('server/'))throw Error('Forbidden');
      let file=path.resolve(source,name),bytes;
      if(name.startsWith('__reference/')){
        const key=name.slice(12).replace('.html','');if(!/^(HUD|Phone)-[\w-]+$/.test(key))throw Error('Bad reference');
        let html=fs.readFileSync(path.join(design,'canvas',key+'.dc.html'),'utf8');
        html=html.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]+fonts.googleapis[^>]*>/g,'').replace(/<\/?(?:x-dc|helmet)>/g,'');
        html=html.replace('</head>','<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/fonts.css"></head>');
        bytes=Buffer.from(html);file='reference.html';
      }else if(name.startsWith('_blob/')){file=path.join(design,'img',blobs[name.slice(6)]||'missing');bytes=fs.readFileSync(file);}
      else{
        if(!file.startsWith(source+path.sep))throw Error('Path');
        if(fs.existsSync(file))bytes=fs.readFileSync(file);
        else if(/^(assets|assets_lite)\//.test(name)){
          const part=/^(.*\.glb)\.part(\d+)$/.exec(name),actual=part?part[1]:name,pin=name.includes('/audio/')?audioPin:assetPin;
          const cached=path.join(out,'asset-cache',pin,actual);
          if(!fs.existsSync(cached)){
            const data=git('show',`${pin}:${actual}`);fs.mkdirSync(path.dirname(cached),{recursive:true});fs.writeFileSync(cached,data);
            assetReads.push({pin,name:actual,bytes:data.length,sha256:sha(data)});
            fs.writeFileSync(path.join(out,'asset-sources.json'),JSON.stringify(assetReads,null,2));
          }
          bytes=fs.readFileSync(cached);if(part)bytes=bytes.subarray(Number(part[2])*partSize,(Number(part[2])+1)*partSize);
        }else throw Error('Missing source');
      }
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);
    }catch{res.writeHead(404).end();}
  });
  hosts.push({source,port,assetPin,audioPin,server});return new Promise(r=>server.listen({port,host:'127.0.0.1',exclusive:true},r));
}
const samplerText=fs.readFileSync(path.join(root,'tools/perf.mjs'),'utf8');
const begin=samplerText.indexOf('async ([x, z, yaw, pitch, dist]) => {'),end=samplerText.indexOf('\n    }, [x, z, yaw, pitch, dist]);',begin);
if(begin<0||end<0)throw Error('Review changed perf sampler');
const sampler=Function('return ('+samplerText.slice(begin,end)+'\n})')();
const cpu=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
async function idle(label){
  const processes=processSnapshot(),blockers=externalWork(processes,process.pid);
  const rows=[];for(let i=0;i<3;i++){const a=cpu();await sleep(1000);const b=cpu();rows.push(100*(1-(b.idle-a.idle)/(b.total-a.total)));}
  fs.appendFileSync(path.join(out,'host.jsonl'),JSON.stringify({at:new Date().toISOString(),label,cpu:rows,blockers})+'\n');
  if(blockers.length)throw Error('external_work '+JSON.stringify(blockers));
  if(Math.max(...rows)>10)throw Error('machine_busy '+JSON.stringify(rows));return rows;
}
const save=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2));
const config={base,head,sourceFingerprint,samplerSha256:sha(samplerText),views:VIEWS,seed:314159,quartets:Number(A.get('quartets','3')),method:'Serial GPUs; three <=10% idle samples before each cold context; unchanged five-view perf sampler with HUD visible. Additional 90-frame windows with CDP DOM counters. No GPU timer claim. OFF=exact pre-UI3; ON=current worktree. UI3 automatic theme; transitions are QA clock fixtures. Touch is a real hasTouch/isMobile context at DPR2. CDP counters cover the full page including HUD; HUD MutationObserver counts are not an isolated layout-cost estimate.'};
save('config.json',config);
let g;
async function measureState(id,setup,{walking=false,transition=false}={}){
  await setup();await g.pg.waitForTimeout(700);
  if(id.startsWith('phone-'))await g.pg.waitForFunction(()=>{
    const phone=document.getElementById('phone');return phone&&!phone.hidden&&phone.getBoundingClientRect().width>0;
  });
  if(id.startsWith('dialogue-'))await g.pg.waitForFunction(()=>!document.getElementById('dialogue').classList.contains('hidden'));
  const cdp=await g.ctx.newCDPSession(g.pg);await cdp.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
  const before=await metrics(),start=performance.now();
  if(walking)await g.pg.keyboard.down('KeyW');
  let data;
  try{data=await g.pg.evaluate(async transition=>{
    const hp=window.__hp,frames=[],position=()=>({x:hp.pState.pos.x,z:hp.pState.pos.z});
    const initial=position();let last=performance.now();
    const observer=new MutationObserver(rows=>{for(const row of rows)mutations+=1;});let mutations=0;
    observer.observe(document.getElementById('hud'),{subtree:true,childList:true,attributes:true,characterData:true});
    const states=[];
    for(let i=0;i<90;i++){
      if(transition&&i%30===0){hp.setTime(i===30?22/24:.5);states.push({frame:i,theme:document.documentElement.dataset.theme});}
      await new Promise(r=>requestAnimationFrame(r));const now=performance.now();frames.push(now-last);last=now;
    }
    observer.disconnect();return {frames,mutations,initial,final:position(),tier:hp.tier,gpu:hp.gpu,states,theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass,hudVisible:getComputedStyle(document.getElementById('hud')).display!=='none'};
  },transition);}finally{if(walking)await g.pg.keyboard.up('KeyW');}
  const seconds=(performance.now()-start)/1000,after=await metrics();await cdp.detach();
  if(walking&&Math.hypot(data.final.x-data.initial.x,data.final.z-data.initial.z)<.1)throw Error('Walking input did not move player');
  return {id,...data,fps:1000/mean(data.frames),p95:percentile(data.frames),seconds,dom:metricDelta(before,after,seconds),hudMutationsPerSecond:data.mutations/seconds};
}
async function closeUI(){await g.pg.evaluate(async()=>{
  (await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue?.();
  for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();
  document.querySelector('[data-coach="resident.skip"]')?.click();
  [...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();
});}
async function run({gpu,tier,variant,q,slot,mobile=false,smoke=false}){
  process.env.HPW_GPU=gpu;process.env.HPW_GPU_SLOTS='1';
  const name=`${gpu}-t${tier}-q${q}-${slot}-${variant}-${mobile?'touch':'pc'}`,filename=name+'.json';
  if(!smoke&&fs.existsSync(path.join(out,filename))){const prior=JSON.parse(fs.readFileSync(path.join(out,filename)));if(prior.status==='measured'&&prior.head===head&&prior.sourceFingerprint===sourceFingerprint)return;}
  const row={name,gpuRequested:gpu,tierRequested:tier,variant,q,slot,mobile,head,sourceFingerprint,at:new Date().toISOString(),states:[],views:{}};
  console.log('START',name);
  try{
    row.hostCpu=await idle(name);const port=variant==='off'?15960:15961;
    g=await openGame({port,quality:tier===1?'lite':'full',seed:314159,mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},extra:`&server=off&assetsrc=pages&qaTier=${tier}&time=12&timefreeze=1&perfstatic=1&weather=clear`,captureNetwork:true,blockServiceWorkers:true,chromeArgs:['--enable-precise-memory-info']});
    row.tier=g.tier;row.gpu=g.gpu;row.hpReadyMs=g.hpReadyMs;row.startReadyMs=g.startReadyMs;
    if(!g.hpReadyMs||!g.startReadyMs)throw Error('Game not ready');
    if(row.tier!==tier||!(gpu==='igpu'?/Radeon.*890M/i:/RTX 4060/i).test(row.gpu))throw Error('Wrong actual GPU/TIER');
    await closeUI();await g.pg.waitForTimeout(8000);
    row.boot=await g.pg.evaluate(()=>__hp.bootProfile);
    row.payload=await g.pg.evaluate(()=>performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,transfer:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize,initiator:r.initiatorType})));
    const state=async(id,fn,options)=>row.states.push(await measureState(id,fn,options));
    if(!smoke)for(const [id,...view]of VIEWS)row.views[id]=await g.pg.evaluate(sampler,view);
    await g.pg.evaluate(()=>{__hp.camOcclusion(false);__hp.teleport(-165,482,0,.07,7);});
    await state('walk-hud',()=>closeUI(),{walking:true});
    for(const theme of ['day','night']){
      await g.pg.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);window.hp3dTheme?.setMode('auto');},theme);
      await state('phone-home-'+theme,()=>g.pg.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone()));
      if(variant==='on'&&(smoke||q===0&&slot===1))await g.pg.screenshot({path:path.join(out,`${name}-phone-home-${theme}.png`)});
      await state('phone-map-'+theme,()=>g.pg.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('maps')));
      if(variant==='on'&&(smoke||q===0&&slot===1))await g.pg.screenshot({path:path.join(out,`${name}-phone-map-${theme}.png`)});
      await closeUI();
      await state('dialogue-'+theme,()=>g.pg.evaluate(async()=>{const ui=await import('/js/ui.js'),{NPC_DATA}=await import('/js/npcs.js');ui.startDialogue({data:NPC_DATA[0],rig:{group:{position:{y:0}}}});}));
      if(variant==='on'&&(smoke||q===0&&slot===1))await g.pg.screenshot({path:path.join(out,`${name}-dialogue-${theme}.png`)});
      await closeUI();
      await state('hud-'+theme,()=>g.pg.evaluate(()=>document.dispatchEvent(new Event('hp:hud-wake'))));
      if(variant==='on'&&(smoke||q===0&&slot===1))await g.pg.screenshot({path:path.join(out,`${name}-hud-${theme}.png`)});
    }
    await state('day-night-transition',()=>closeUI(),{transition:true});
    row.payloadFinal=await g.pg.evaluate(()=>performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,transfer:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize})));
    row.errors=g.errors;row.failedResponses=g.failedResponses;row.networkFailures=g.networkFailures.map(r=>({path:new URL(r.url).pathname,error:r.error}));
    if(row.errors.length||row.failedResponses.length||row.networkFailures.length)throw Error('Strict JS/HTTP/network gate failed');
    row.externalAfter=externalWork(processSnapshot(),process.pid);
    if(row.externalAfter.length)throw Error('External work started during measurement');
    if(fingerprint()!==sourceFingerprint)throw Error('Product source changed during measurement');
    row.status='measured';console.log('DONE',name,row.states.map(s=>s.id+':'+s.p95.toFixed(1)).join(' '));
  }catch(e){row.status='invalid';row.failure=e.stack;if(g){row.errors=g.errors;row.failedResponses=g.failedResponses;row.networkFailures=g.networkFailures.map(r=>({path:new URL(r.url).pathname,error:r.error}));await g.pg.screenshot({path:path.join(out,name+'-failure.png')}).catch(()=>{});}console.error('INVALID',name,e.message);}
  finally{await g?.close();g=null;row.finished=new Date().toISOString();save((smoke?'smoke-'+Date.now()+'-':'')+filename,row);}
  return row;
}
try{
  if(A.has('preflight')){
    const checks=[];
    for(let i=0;i<3;i++){
      try{checks.push({at:new Date().toISOString(),status:'idle',cpu:await idle('preflight-'+i)});}
      catch(e){checks.push({at:new Date().toISOString(),status:'rejected',reason:e.message});}
      if(i<2)await sleep(20000);
    }
    save('preflight-'+Date.now()+'.json',{head,base,checks});console.log(JSON.stringify(checks));
    if(checks.some(c=>c.status!=='idle'))process.exitCode=2;
  }else{
   await serve(baseline,15960);await serve(root,15961);save('hosts.json',hosts.map(({server,...h})=>h));
   if(A.has('smoke')){
    for(const variant of ['off','on']){const result=await run({gpu:A.get('gpu','igpu'),tier:Number(A.get('tier','1')),variant,q:0,slot:variant==='off'?0:1,mobile:A.has('mobile'),smoke:true});if(result.status!=='measured'){process.exitCode=2;break;}}
   }else{
    for(const gpu of A.has('gpu')?[A.get('gpu')]:['igpu','dgpu'])for(const tier of A.has('tier')?[Number(A.get('tier'))]:[1,3])for(let q=0;q<config.quartets;q++)for(let slot=0;slot<4;slot++)for(const mobile of [false,true]){
      const result=await run({gpu,tier,variant:slot%2?'on':'off',q,slot,mobile});if(result?.status==='invalid'){process.exitCode=2;throw Error(result.name+' invalid; preserve evidence and resolve before resuming');}
    }
   }
  }
}finally{for(const {server}of hosts){server.closeAllConnections();await new Promise(r=>server.close(r));}}
