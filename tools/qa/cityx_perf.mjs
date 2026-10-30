// Paired real-Chrome measurements. One browser at a time, always openGame/gpulock.
// Hosts: cityx_host.mjs (CITYX-2 @38babb22 17520, current source 17521).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame,args} from './launch.mjs';
const A=args(),mode=A.get('mode','core'),out=path.resolve(A.get('out','C:/Users/Admin/hp-world-work/cityx-out/perf'));
fs.mkdirSync(out,{recursive:true});
const tiers=A.get('tiers','2,3').split(',').map(Number),pairs=+A.get('pairs','4'),file=path.join(out,mode+'.json');
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const runtimeFiles=['main','world','footprints','roadnet','horizon_city','cityx','cityx_policy','cityx_loader','cityx_handoff','cityx_worker','cityx_collision','cityx_materials','cityx_resources'];
const sourceHash=createHash('sha256').update(runtimeFiles.map(f=>fs.readFileSync(`js/${f}.js`,'utf8').replace(/\r\n/g,'\n')).join('\n')).update(fs.readFileSync(path.join(process.env.CITYX_DATA_DIR||'content/cityx','manifest.json'))).digest('hex');
const report=fs.existsSync(file)&&A.has('resume')?JSON.parse(fs.readFileSync(file,'utf8')):{mode,revision,sourceHash,at:new Date().toISOString(),runs:[],method:'Fresh browsers, seed 314159, clear/noon, HUD visible. Completed main-scene render intervals (60fps cap), not compositor passes or raw RAF. Host CPU before launch is background; during samples includes this browser. WDDM is process allocation, not exact mesh VRAM. Route has one explicitly labelled initial bike/position fixture, then real keyboard only.'};
report.baseline='38babb22';report.logicalCpus=os.cpus().length;report.pairOrder='AB, BA, AB; no quiet-host gate and no load exclusions';
if(report.sourceHash!==sourceHash)throw Error('Resume requires identical runtime sources');
const save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
const times=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function cpuSample(){const a=times();await wait(1000);const b=times();return 100*(1-(b.idle-a.idle)/(b.total-a.total));}
async function wddm(g){
  try{
    const cdp=await g.br.newBrowserCDPSession(),r=await cdp.send('SystemInfo.getProcessInfo');await cdp.detach();
    const pid=r.processInfo.find(p=>p.type.toLowerCase()==='gpu')?.id;if(!Number.isSafeInteger(pid))return {unavailable:'GPU pid absent'};
    const cmd=`$v=@(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory | Where-Object Name -Like 'pid_${pid}_*' | Select-Object Name,DedicatedUsage,SharedUsage,TotalCommitted); ConvertTo-Json -InputObject $v -Compress`;
    const adapters=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command',cmd],{encoding:'utf8',timeout:20000}));
    return {pid,adapters,dedicatedBytes:adapters.reduce((n,a)=>n+Number(a.DedicatedUsage),0),sharedBytes:adapters.reduce((n,a)=>n+Number(a.SharedUsage),0),committedBytes:adapters.reduce((n,a)=>n+Number(a.TotalCommitted),0)};
  }catch(e){return {unavailable:e.message.slice(0,150)};}
}
async function snapshot(p){return p.evaluate(()=>{
  const h=__hp,arrays=new Set(),geometries=new Set();let bytes=0;
  h.scene.traverse(o=>{if(!o.geometry)return;geometries.add(o.geometry);for(const a of [...Object.values(o.geometry.attributes),o.geometry.index,o.instanceMatrix,o.instanceColor])if(a?.array&&!arrays.has(a.array)){arrays.add(a.array);bytes+=a.array.byteLength;}});
  return {tier:h.tier,gpu:h.gpu,position:h.pState.pos.toArray(),mounted:h.pState.mounted?.type,heap:performance.memory?.usedJSHeapSize,sceneGeometryBytes:bytes,geometries:geometries.size,cityx:h.cityx?.stats()||null,cityxError:h.cityxError||null,hlod:h.horizonCity.stats(),traffic:h.traffic.stats()};
});}
async function begin(p){await p.evaluate(()=>{
  const h=__hp,old=h.scene.onAfterRender,s={start:performance.now(),last:null,intervals:[],calls:[],triangles:[],old};window.__cityxMeasure=s;
  h.scene.onAfterRender=function(...a){old.apply(this,a);const t=performance.now();if(s.last!==null)s.intervals.push(t-s.last);s.last=t;s.calls.push(h.renderer.info.render.calls);s.triangles.push(h.renderer.info.render.triangles);};
});}
async function end(p){return p.evaluate(()=>{
  const h=__hp,s=window.__cityxMeasure;h.scene.onAfterRender=s.old;delete window.__cityxMeasure;
  const v=s.intervals.slice().sort((a,b)=>a-b),q=f=>v[Math.min(v.length-1,Math.floor(v.length*f))]??null,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  return {durationMs:performance.now()-s.start,frames:s.calls.length,fps:1000/mean(s.intervals),p50:q(.5),p95:q(.95),maxMs:v.at(-1),stalls50:v.filter(x=>x>50).length,callsMean:mean(s.calls),callsMax:Math.max(...s.calls),trianglesMean:mean(s.triangles),intervals:s.intervals};
});}
async function dismiss(p){await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();document.querySelector('[data-coach="resident.later"]')?.click();});}
async function identity(p){return p.evaluate(async()=>{
  const h=__hp,hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),rows=[];
  const meshes=[];h.scene.traverse(o=>{if(o.isMesh&&/^(roads_|sidewalk_|fab_main_|ground_local$|ground_mid$)/.test(o.name))meshes.push(o);});
  for(const o of meshes.sort((a,b)=>a.name.localeCompare(b.name))){
    const attrs={...o.geometry.attributes,...(o.geometry.index?{index:o.geometry.index}:{})},parts=[];
    for(const k of Object.keys(attrs).sort()){const a=attrs[k],v=a.array&&new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength),digest=v?crypto.subtle.digest('SHA-256',v):globalThis.__cityxUploadedDigests?.get(a);if(!digest)throw Error(`Missing uploaded buffer digest: ${o.name}/${k}`);parts.push([k,a.itemSize,a.count,a.normalized,hex(await digest)]);}
    rows.push([o.name,o.geometry.drawRange,parts]);
  }
  return {meshes:meshes.length,sha256:hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows))))};
});}
const route=[[ -24,1201],[10,1512],[118,2393],[124,2467],[116,2501]];
const lengths=route.slice(1).map((p,i)=>Math.hypot(p[0]-route[i][0],p[1]-route[i][1])),total=lengths.reduce((a,b)=>a+b,0);
function routeTarget(pos){
  let best=Infinity,progress=0,cum=0;
  lengths.forEach((l,i)=>{const a=route[i],b=route[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((pos[0]-a[0])*dx+(pos[2]-a[1])*dz)/(l*l))),d=Math.hypot(pos[0]-a[0]-t*dx,pos[2]-a[1]-t*dz);if(d<best){best=d;progress=cum+t*l;}cum+=l;});
  let s=Math.min(total,progress+22),target=route.at(-1);for(let i=0;i<lengths.length;i++){if(s<=lengths[i]){const t=s/lengths[i];target=route[i].map((v,k)=>v+(route[i+1][k]-v)*t);break;}s-=lengths[i];}
  return {target,progress,lateral:best};
}
async function drive(g,row){
  const p=g.pg,heading=Math.atan2(34,311);row.route={path:route,total,initialFixture:'Place and mount the existing motorbike at the southbound Ho Sen carriageway inside the old core; no pose/velocity/clock writes after this setup.',controller:'Real W/A/D keys. After 6 seconds without 1 m progress, aim 4 m left of the route for 9 seconds to pass a stopped vehicle; allow 60 seconds of traffic waiting and 300 seconds overall. Same controller in both variants.',samples:[]};
  await p.evaluate(({heading,point})=>{const h=__hp,v=h.vehicles.find(v=>v.type==='motorbike');h.teleport(...point,heading+Math.PI,.13,7);v.pos.set(point[0],h.gh(...point),point[1]);v.mesh.position.copy(v.pos);v.heading=heading;v.vel=0;h.mount(v);},{heading,point:route[0]});
  await p.waitForTimeout(6000);row.before=await snapshot(p);row.wddmBefore=await wddm(g);await p.screenshot({path:path.join(out,`${row.id}-start.png`)});
  const held=new Set();async function keys(wanted){for(const k of held)if(!wanted.includes(k)){await p.keyboard.up(k);held.delete(k);}for(const k of wanted)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}}
  await begin(p);const t0=Date.now();let savedBoundary=false,lastSaved=0,lastProgress=0,stuckAt=0,avoidUntil=0;
  try{
    for(;;){
      const state=await p.evaluate(()=>({position:__hp.pState.pos.toArray(),heading:__hp.pState.mounted?.heading,speed:__hp.pState.mounted?.vel,cityx:__hp.cityx?.stats()}));
      const plan=routeTarget(state.position),elapsed=Date.now()-t0;
      if(elapsed-lastSaved>1000){lastSaved=elapsed;row.route.samples.push({elapsed,...state,progress:plan.progress,lateral:plan.lateral,passing:elapsed<avoidUntil});save();}
      if(plan.progress>=total-12){row.route.completed=true;break;}
      if(elapsed>300000){row.route.failure='300-second route timeout';break;}
      if(Math.abs(plan.progress-lastProgress)>1){lastProgress=plan.progress;stuckAt=elapsed;}
      if(elapsed-stuckAt>60000){row.route.failure='No forward progress for 60 seconds';break;}
      if(elapsed-stuckAt>6000&&elapsed>=avoidUntil)avoidUntil=elapsed+9000;
      if(!savedBoundary&&Math.hypot(state.position[0],state.position[2])>1650){savedBoundary=true;await p.screenshot({path:path.join(out,`${row.id}-boundary.png`)});}
      const dx=plan.target[0]-state.position[0],dz=plan.target[1]-state.position[2],len=Math.hypot(dx,dz)||1,offset=elapsed<avoidUntil?4:0;
      const desired=Math.atan2(dx-dz/len*offset,dz+dx/len*offset),error=Math.atan2(Math.sin(desired-state.heading),Math.cos(desired-state.heading));
      await keys(Math.abs(error)<.025?['w']:['w',error>0?'a':'d']);await p.waitForTimeout(100);
    }
  }finally{await keys([]);row.measure=await end(p);}
  row.after=await snapshot(p);row.wddmAfter=await wddm(g);await p.screenshot({path:path.join(out,`${row.id}-end.png`)});
}
const queue=[];
for(const tier of tiers)for(let pair=0;pair<pairs;pair++)for(const variant of mode==='identity'?(pair%2?['off','baseline']:['baseline','off']):mode==='route'?(pair%2?['on','baseline']:['baseline','on']):(pair%2?['on','off']:['off','on']))queue.push({tier,pair,variant,id:`t${tier}-p${pair}-${variant}`});
let game;
try{
 for(const item of queue){
  if(report.runs.some(r=>r.id===item.id&&r.done))continue;
  const row={...item,at:new Date().toISOString(),backgroundCpu:[],hostCpu:[]};report.runs.push(row);save();console.log('start',mode,row.id);
  game=await openGame({port:row.variant==='baseline'?17520:17521,quality:'auto',seed:314159,extra:`&qaTier=${row.tier}&cityx=${mode==='route'||row.variant==='on'?1:0}&assetsrc=pages&weather=clear&time=12&timefreeze=1&server=`,blockServiceWorkers:true,captureNetwork:true,beforeLaunch:async()=>{for(let i=0;i<3;i++)row.backgroundCpu.push(await cpuSample());},beforeNavigate:async p=>{
    if(mode!=='identity')return;
    // Read the real fabric buffers immediately before its existing CPU release.
    // Preserve release and upload behavior in both variants; the hashes outlive
    // the arrays. This observer is absent from every core/route performance run.
    await p.route('**/js/citygen.js',async r=>{const response=await r.fetch(),source=await response.text(),needle='const freeArr = function () { this.array = null; };';if(!source.includes(needle))throw Error('Fabric release observer no longer matches');row.identityObserver='SHA-256 before the unchanged onUpload CPU release, WeakMap keyed by actual BufferAttribute';await r.fulfill({response,body:source.replace(needle,'const freeArr = function () { (globalThis.__cityxUploadedDigests ||= new WeakMap()).set(this,crypto.subtle.digest("SHA-256",new Uint8Array(this.array.buffer,this.array.byteOffset,this.array.byteLength))); this.array = null; };')});});
  }});
  if(!game.hpReadyMs)throw Error('Game did not boot');if(game.tier!==row.tier)throw Error(`Unexpected tier ${game.tier}`);
  await dismiss(game.pg);await game.pg.waitForTimeout(8000);row.boot={hpReadyMs:game.hpReadyMs,startReadyMs:game.startReadyMs};
  let cpuAlive=true;const sampler=(async()=>{while(cpuAlive)row.hostCpu.push(await cpuSample());})();
  try{
    if(mode==='route')await drive(game,row);
    else{
      await game.pg.evaluate(()=>__hp.teleport(0,0,.35,.35,25));await game.pg.waitForTimeout(5000);
      if(mode==='identity')row.identity=await identity(game.pg);
      row.before=await snapshot(game.pg);row.wddmBefore=await wddm(game);await begin(game.pg);await game.pg.waitForTimeout(+A.get('seconds','16')*1000);row.measure=await end(game.pg);row.after=await snapshot(game.pg);row.wddmAfter=await wddm(game);
      await game.pg.screenshot({path:path.join(out,`${mode}-${row.id}.png`)});
    }
  }finally{cpuAlive=false;await sampler;}
  row.errors=game.errors;row.failedResponses=game.failedResponses;row.networkFailures=game.networkFailures.map(e=>({path:new URL(e.url).pathname,error:e.error}));
  row.cityxRequests=game.networkRequests.map(u=>new URL(u).pathname).filter(u=>/\/cityx[/.]|\/cityx_/.test(u));
  row.done=true;save();console.log('done',row.id,JSON.stringify({fps:row.measure.fps,p95:row.measure.p95,stalls50:row.measure.stalls50,errors:row.errors.length,route:row.route?.completed}));await game.close();game=null;
  if(row.errors.length||row.route&&!row.route.completed||row.after.cityxError||row.after.cityx?.errors?.length)process.exitCode=1;
 }
}catch(e){report.failure=e.stack;save();throw e;}
finally{await game?.close();save();}
