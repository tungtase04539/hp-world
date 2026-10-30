// LEAN-HUD-3: exact archived revisions, fresh Chrome, no host-idle gate.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {leanServer} from './lean_hud_server.mjs';

export const median = xs => { const a=[...xs].sort((a,b)=>a-b), n=a.length; return n ? (a[(n-1)>>1]+a[n>>1])/2 : null; };
// Exact one-sided P[Binomial(n, .5) >= regressions]; zero differences are ties.
export function signTest(differences) {
  const nonzero=differences.filter(x=>x!==0), n=nonzero.length, k=nonzero.filter(x=>x<0).length;
  let choose=1,p=0;
  for(let i=0;i<=n;i++){if(i>=k)p+=choose/2**n;choose=choose*(n-i)/(i+1);}
  return {n,regressions:k,ties:differences.length-n,p};
}
export function pairedSummary(rows) {
  return ['pc-walk','pc-ride','pc-route','tablet-walk'].map(scenario=>{
    const pairs=[];
    for(const a of rows.filter(r=>r.variant==='baseline'&&r.cells?.[scenario])) {
      const b=rows.find(r=>r.pair===a.pair&&r.variant==='final'&&r.cells?.[scenario]);
      if(!b)continue;
      assert.equal(a.gpu,b.gpu);assert.equal(a.tier,b.tier);
      const av=a.cells[scenario],bv=b.cells[scenario];
      pairs.push({pair:a.pair,order:a.order,baseline:av,final:bv,fpsPct:100*(bv.fps/av.fps-1),p95Pct:100*(bv.p95/av.p95-1)});
    }
    const fpsPct=median(pairs.map(p=>p.fpsPct)),p95Pct=median(pairs.map(p=>p.p95Pct));
    const fpsSign=signTest(pairs.map(p=>p.fpsPct)),p95Sign=signTest(pairs.map(p=>-p.p95Pct));
    return {scenario,n:pairs.length,fpsPct,p95Pct,fpsSign,p95Sign,
      pass:pairs.length>=5&&fpsPct>=-2&&p95Pct<=10&&fpsSign.p>=.1&&p95Sign.p>=.1,pairs};
  });
}
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const git=(...args)=>execFileSync('git',args,{cwd:ROOT,maxBuffer:256*1024*1024,windowsHide:true});
const cpu=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
const cpuPct=(a,b)=>100*(1-(b.idle-a.idle)/(b.total-a.total));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const metrics=async cdp=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
function archive(out,ref) {
  const sha=git('rev-parse',ref).toString().trim(),dir=path.join(out,'sources',sha.slice(0,12));
  if(!fs.existsSync(path.join(dir,'.archive-sha'))){
    fs.mkdirSync(dir,{recursive:true});const tar=path.join(out,'sources',sha+'.tar');
    git('archive','--format=tar','--output='+tar,sha);
    execFileSync('tar',['-xf',path.basename(tar),'-C',path.basename(dir)],{cwd:path.dirname(dir),windowsHide:true});
    fs.writeFileSync(path.join(dir,'.archive-sha'),sha);
  }
  return {sha,dir};
}
async function prepare(g,scenario) {
  const p=g.pg;
  await p.keyboard.up('KeyW');
  await p.evaluate(async scenario=>{
    const hp=__hp,map=await import('/js/map2/index.js');
    (await import('/js/phone/registry.js')).closePhone();
    (await import('/js/ui.js')).closeDialogue();
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.getElementById('rotateDismiss')?.click();
    document.querySelector('[data-coach="resident.later"]')?.click();
    map.clearDestination();
    if(hp.pState.mounted)document.getElementById('btnMoto').click();
    hp.camOcclusion(false);hp.teleport(-165,482,0,.07,7);hp.setTime(.5);
    if(scenario==='pc-ride')document.getElementById('btnMoto').click();
    if(scenario==='pc-route') {
      const {LM}=await import('/js/mapdata.js');
      map.setDestination({x:LM.market[0],z:LM.market[1],label:'Chợ Sắt'});
    }
  },scenario);
  if(scenario==='pc-ride')await p.waitForFunction(()=>!!__hp.pState.mounted);
  if(scenario==='pc-route')await p.waitForFunction(async()=>!!(await import('/js/map2/index.js')).getMapInfo().route);
  await p.evaluate(()=>document.fonts.ready);
  await p.mouse.move(640,400);
  // Fixed warmup, independent of CPU load; no samples are discarded as 'busy'.
  await p.waitForTimeout(5000);
}
async function sampleFrames(p,{duration,observe}) {
  return p.evaluate(async({duration,observe})=>{
    const {on}=await import('/js/gamehooks.js');
    let observer,mutationRecords=0;const mutations={},byAttribute={},nodes=new Map();
    if(observe){
      observer=new MutationObserver(records=>{mutationRecords+=records.length;for(const r of records){
        const el=r.target.nodeType===1?r.target:r.target.parentElement;
        const key=el?.id?'#'+el.id:el?.closest('[id]')?.id+':'+el?.nodeName+'.'+(el?.getAttribute('class')||'');
        mutations[key]=(mutations[key]||0)+1;const attr=r.attributeName||r.type;byAttribute[attr]=(byAttribute[attr]||0)+1;
        if(!nodes.has(el))nodes.set(el,key);
      }});observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});
    }
    const started=performance.now(),frames=[],positions=[];let last=null,movingFrames=0,lastPos={...__hp.pState.pos};
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{off();observer?.disconnect();reject(Error('frame sample timeout'));},duration+30000);
      const off=on('frame',()=>{
        const now=performance.now();if(last!==null)frames.push(now-last);last=now;
        const pos=__hp.pState.pos;if(Math.hypot(pos.x-lastPos.x,pos.z-lastPos.z)>.001)movingFrames++;
        lastPos={x:pos.x,z:pos.z};
        if(!positions.length||now-positions.at(-1).at>=1000)positions.push({at:now-started,x:pos.x,z:pos.z,speed:__hp.pState.mounted?.vel??null});
        if(now-started<duration)return;
        off();clearTimeout(timeout);observer?.disconnect();
        const sorted=[...frames].sort((a,b)=>a-b),seconds=frames.reduce((a,b)=>a+b,0)/1000;
        resolve({fps:frames.length/seconds,p95:sorted[Math.ceil(sorted.length*.95)-1],frames:frames.length,seconds,
          frameMs:frames,positions,movingFrames,mutationRecords,domWritesPerFrame:mutationRecords/frames.length,
          mutations:Object.entries(mutations).sort((a,b)=>b[1]-a[1]),byAttribute});
      });
    });
  },{duration,observe});
}
async function drainTrace(cdp) {
  const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');const {stream}=await done;let trace='';
  for(;;){const chunk=await cdp.send('IO.read',{handle:stream});trace+=chunk.base64Encoded?Buffer.from(chunk.data,'base64').toString():chunk.data;if(chunk.eof)break;}
  await cdp.send('IO.close',{handle:stream});return trace;
}
export function traceSummary(trace) {
  const events=trace.traceEvents,counts={};
  for(const e of events){if(e.ph!=='X')continue;const v=counts[e.name]??={count:0,ms:0};v.count++;v.ms+=(e.dur||0)/1000;}
  const forced=events.filter(e=>['Layout','UpdateLayoutTree'].includes(e.name)&&e.args?.beginData?.stackTrace?.length).map(e=>({name:e.name,ms:(e.dur||0)/1000,stack:e.args.beginData.stackTrace}));
  return {events:counts,forced};
}
function profileSummary(profile) {
  const hits=new Map();for(let i=0;i<(profile.samples?.length||0);i++)hits.set(profile.samples[i],(hits.get(profile.samples[i])||0)+(profile.timeDeltas?.[i]||0)/1000);
  return profile.nodes.map(n=>({name:n.callFrame.functionName||'(anonymous)',url:n.callFrame.url,line:n.callFrame.lineNumber+1,selfMs:hits.get(n.id)||0}))
    .sort((a,b)=>b.selfMs-a.selfMs).slice(0,100);
}
async function surfaces(p) {
  return p.evaluate(()=>{
    const ns=[...document.querySelectorAll('body *')].filter(n=>n.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}));
    const describe=n=>({id:n.id,tag:n.tagName,cls:typeof n.className==='string'?n.className:n.className?.baseVal});
    return {animations:document.getAnimations().map(a=>({target:describe(a.effect.target),state:a.playState,timing:a.effect.getTiming(),frames:a.effect.getKeyframes()})),
      expensive:ns.flatMap(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return s.backdropFilter!=='none'||s.willChange!=='auto'||s.boxShadow!=='none'&&r.width*r.height>20000?[{...describe(n),width:r.width,height:r.height,backdropFilter:s.backdropFilter,willChange:s.willChange,boxShadow:s.boxShadow}]:[];})};
  });
}
async function measure(g,scenario,{profile,out,id,duration}) {
  const cdp=await g.ctx.newCDPSession(g.pg),browser=await g.br.newBrowserCDPSession();
  await cdp.send('Performance.enable');let layerState;
  if(profile){
    await cdp.send('LayerTree.enable');cdp.on('LayerTree.layerTreeDidChange',e=>{layerState=e.layers;});
    await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});
    await cdp.send('Tracing.start',{transferMode:'ReturnAsStream',categories:'devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,v8,cc,disabled-by-default-devtools.timeline.invalidationTracking'});
    await cdp.send('Profiler.start');
  }
  const hostSamples=[];let prev=cpu();const interval=setInterval(()=>{const next=cpu();hostSamples.push({at:new Date().toISOString(),percent:cpuPct(prev,next)});prev=next;},1000);
  const a=await metrics(cdp),hostA=cpu(),nodeA=process.cpuUsage(),procA=(await browser.send('SystemInfo.getProcessInfo')).processInfo;
  if(scenario==='tablet-walk'){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:210,y:680}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:210,y:650}]});
    await g.pg.waitForFunction(async()=>(await import('/js/input.js')).input.forward>.1);
  }else await g.pg.keyboard.down('KeyW');
  let result;
  try{result=await sampleFrames(g.pg,{duration,observe:profile});}
  finally{if(scenario==='tablet-walk')await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await g.pg.keyboard.up('KeyW');clearInterval(interval);}
  const hostB=cpu(),nodeB=process.cpuUsage(nodeA),procB=(await browser.send('SystemInfo.getProcessInfo')).processInfo,b=await metrics(cdp);
  const seconds=b.Timestamp-a.Timestamp,chromeSeconds=procB.reduce((s,p)=>s+Math.max(0,p.cpuTime-(procA.find(q=>q.id===p.id)?.cpuTime||0)),0);
  result.hostCpu={percent:cpuPct(hostA,hostB),samples:hostSamples,chromePercent:100*chromeSeconds/seconds/os.cpus().length,nodePercent:100*(nodeB.user+nodeB.system)/1e6/seconds/os.cpus().length};
  result.hostCpu.backgroundEstimatePercent=Math.max(0,result.hostCpu.percent-result.hostCpu.chromePercent-result.hostCpu.nodePercent);
  result.metrics={};for(const key of ['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration'])result.metrics[key]=b[key]-a[key];
  if(profile){
    const {profile:cpuProfile}=await cdp.send('Profiler.stop');
    fs.writeFileSync(path.join(out,id+'.cpuprofile'),JSON.stringify(cpuProfile));result.cpu=profileSummary(cpuProfile);
    const raw=await drainTrace(cdp);fs.writeFileSync(path.join(out,id+'.trace.json'),raw);result.trace=traceSummary(JSON.parse(raw));
    result.surfaces=await surfaces(g.pg);result.layers=layerState;
    await g.pg.screenshot({path:path.join(out,id+'.png')});
  }
  result.state=await g.pg.evaluate(async()=>({tier:__hp.tier,gpu:__hp.gpu,mounted:!!__hp.pState.mounted,route:!!(await import('/js/map2/index.js')).getMapInfo().route,layout:document.body.dataset.hudLayout,
    sourceDistance:document.querySelector('.hud-objective-open > small')?.textContent??null,guideDistance:document.querySelector('.lean-guide-distance')?.textContent??null,
    position:{x:__hp.pState.pos.x,z:__hp.pState.pos.z},viewport:{width:innerWidth,height:innerHeight},touch:matchMedia('(pointer:coarse)').matches}));
  assert.ok(result.frames>60);assert.equal(result.state.mounted,scenario==='pc-ride');assert.equal(result.state.route,scenario==='pc-route');
  assert.ok(result.movingFrames>result.frames*.1,'sample must contain real movement');
  if(result.state.guideDistance!==null&&!result.state.route&&result.state.sourceDistance)assert.equal(result.state.guideDistance,result.state.sourceDistance,'live quest distance must match its producer');
  await cdp.detach();await browser.detach();return result;
}
async function main() {
  const args=process.argv.slice(2),value=(key,def)=>args.includes(key)?args[args.indexOf(key)+1]:def;
  const out=path.resolve(value('--out','C:/Users/Admin/hp-world-work/lean-hud-out/perf'));
  fs.mkdirSync(out,{recursive:true});
  process.env.HPW_GPU='dgpu';process.env.HPW_GPU_SLOTS='1';
  const profile=args.includes('--profile'),stage=value('--stage',profile?'before':'paired'),pairs=Number(value('--pairs','5')),duration=Number(value('--duration',profile?'8000':'12000'));
  const base=archive(out,'a4824d3a'),phone=profile?archive(out,'1be31313'):null,head=archive(out,stage==='before'?'816d00ac':'HEAD');
  const sources=profile&&stage==='before'?{baseline:base,phone,'pc-before':head}:profile?{final:head}:{baseline:base,final:head};
  const report={method:'Fresh Chrome per variant/pair/device; AB/BA order; fixed warmup5s/sample; actual gamehooks.frame intervals; untraced FPS; no CPU gate or load-based exclusions; exact one-sided sign test on raw paired differences, both endpoints; QA teleport only to set common starting camera, real W movement, real vehicle call and map route.',stage,profile,pairs,duration,startedAt:new Date().toISOString(),sources,sampler:createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),runs:[]};
  const file=path.join(out,stage+'.json'),servers=[];let g;
  const save=()=>{if(!profile)report.summary=pairedSummary(report.runs);fs.writeFileSync(file,JSON.stringify(report,null,2));};
  try{
    let port=17860;for(const source of Object.values(sources)){source.port=port++;servers.push(await leanServer(source.dir,source.port));}
    for(let pair=1;pair<=(profile?1:pairs);pair++)for(const device of (profile?['pc']:['pc','tablet'])){
      const order=Object.keys(sources);if(pair%2===0)order.reverse();
      for(const variant of order){
        const row={pair,device,variant,order:order.join('→'),cells:{},startedAt:new Date().toISOString()};report.runs.push(row);save();
        console.log(stage,pair,device,variant,'launch');
        const before=cpu();await wait(1000);row.cpuBefore=cpuPct(before,cpu());
        g=await openGame({port:sources[variant].port,quality:null,seed:314159,viewport:device==='tablet'?{width:1180,height:820}:{width:1280,height:720},mobile:device==='tablet',deviceScaleFactor:device==='tablet'?2:1,
          extra:'&qaTier=2&time=12&timefreeze=1&weather=clear',blockServiceWorkers:true,chromeArgs:['--disable-gpu-vsync','--disable-frame-rate-limit']});
        assert.ok(g.hpReadyMs,g.errors.join('\n'));assert.equal(g.tier,2);assert.match(g.gpu,/NVIDIA.*RTX 4060/);row.tier=g.tier;row.gpu=g.gpu;row.chrome=g.br.version();
        for(const scenario of (device==='tablet'?['tablet-walk']:profile?['pc-walk','pc-ride']:['pc-walk','pc-ride','pc-route'])){
          await prepare(g,scenario);const id=stage+'-'+variant+'-'+scenario;
          row.cells[scenario]=await measure(g,scenario,{profile,out,id,duration});save();
          const c=row.cells[scenario];console.log(scenario,c.fps.toFixed(2),'FPS p95',c.p95.toFixed(2),'CPU',c.hostCpu.percent.toFixed(1),'background',c.hostCpu.backgroundEstimatePercent.toFixed(1),profile?'mutations/frame '+c.domWritesPerFrame.toFixed(2):'');
        }
        row.errors=[...g.errors];row.httpErrors=[...g.failedResponses];assert.deepEqual(row.errors,[]);assert.deepEqual(row.httpErrors,[]);
        await g.close();g=null;save();
      }
    }
    report.completedAt=new Date().toISOString();report.status=profile?'profiled':report.summary.every(s=>s.pass)?'GO':'NO-GO';save();console.log('STATUS',report.status);
  }catch(error){report.failure=error.stack;save();throw error;}
  finally{await g?.close();for(const s of servers)await new Promise(r=>s.close(r));}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
