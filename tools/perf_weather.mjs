// ENV5 A/B in ONE pinned Chrome session per GPU/TIER. See qa/weather/run.sh.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { openGame, args } from './qa/launch.mjs';
const A=args(), out=A.get('out','../weather_qa'), quality=A.get('quality','full');
fs.mkdirSync(out,{recursive:true});
const views=[['street',-165,482,0,.07,7],['junction',-20,162,1.2,.09,9],['opera',0,60,0,.12,12],['center',-150,150,.6,.12,12],['lake',-500,230,2.4,.12,12],['river',-1180,-700,1.2,.12,12],['quay',-1080,-650,3,.12,12],['east',180,100,4.5,.12,12]];
const software=A.has('software');
// page.evaluate has no Playwright default timeout. Keep a Node-side watchdog
// so suspended RAF or a blocked renderer still reaches the owned-browser close.
async function bounded(promise,ms,label){
  let timer;
  try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} timed out after ${ms} ms`)),ms);})]);}
  finally{clearTimeout(timer);}
}
console.log('[weather QA] opening pinned browser');
const g=await openGame({port:A.get('port','9925'),quality,extra:'&time=8&timefreeze=1&weather=clear',
  viewport:software?{width:640,height:360}:{width:1280,height:720}, software});
console.log('[weather QA] browser ready',g.tier,g.hpReadyMs,g.errors.length);
const report={method:{cpu:'actual animate rAF callback wall duration (update + all render passes); rafToTaskP95 is legacy scheduler-inclusive latency',pairing:'adjacent disabled samples, per-state deltas; no thresholds relaxed'},tier:g.tier,gpu:g.gpu,quality,viewport:software?'640x360 DPR1 (software fallback only)':'1280x720 DPR1',views,perf:[],errors:g.errors};
report.sourceHashes=Object.fromEntries(['js/main.js','js/weather.js','js/weatherfx.js','js/skymodel.js','js/daynight.js','js/roadtex.js','tools/perf_weather.mjs'].map(file=>[file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
try {
  if(A.has('trace-cpu')||A.has('trace-user-timing'))report.method.executionCPU='Optional CDP trace marker thread ticks; complete same-thread coverage required. cpuThreadP95 is diagnostic, primary cpuP95/pass.cpu remain callback wall time.';
  if(!g.hpReadyMs)throw new Error('Game did not boot');
  await g.cleanUI();
  const stillTrees=()=>g.pg.evaluate(()=>{if(__hp.world.trees?.uniforms?.uWind)__hp.world.trees.uniforms.uWind.value=0;__hp.renderer.shadowMap.needsUpdate=true;});
  // Capture real pre-change JS in the same GPU/camera/time session (no second checkout).
  if(A.has('baseline')){
    const names=['audio','daynight','main','net/net','roadtex','skymodel','vehfx'];
    for(const name of names){const body=execFileSync('git',['show',`7b8a3046:js/${name}.js`],{encoding:'utf8',maxBuffer:8e6});await g.pg.route(`**/js/${name}.js`,r=>r.fulfill({body,contentType:'text/javascript'}));}
    const intentionalReload=()=>g.pg.evaluate(async()=>{const {NAV_INTENT_KEY}=await import('./js/reloadloop.js');sessionStorage.setItem(NAV_INTENT_KEY,String(Date.now()));});
    await intentionalReload();
    await g.pg.reload({waitUntil:'domcontentloaded'});await g.pg.waitForFunction(()=>!!window.__hp, null, {timeout:120000});
    await g.pg.evaluate(()=>{window.__hp.pinQuality(true);document.getElementById('startBtn')?.click();});
    await g.pg.waitForTimeout(12000);await g.cleanUI();if(A.has('still-trees'))await stillTrees();
    await g.pg.evaluate(()=>{__hp.camOcclusion(false);__hp.teleport(-165,482,0,.07,7);__hp.traffic.setEnabled(false);});
    await g.pg.waitForTimeout(4000);await g.pg.screenshot({path:path.join(out,'before.png')});
    await g.pg.unrouteAll();
    // Fulfil current modules explicitly too, keeping the A/B source exact.
    for(const name of names){const body=fs.readFileSync(`js/${name}.js`,'utf8');await g.pg.route(`**/js/${name}.js`,r=>r.fulfill({body,contentType:'text/javascript',headers:{'cache-control':'no-store'}}));}
    await intentionalReload();
    await g.pg.reload({waitUntil:'domcontentloaded'});await g.pg.waitForFunction(()=>!!window.__hp?.weather, null, {timeout:120000});
    await g.pg.evaluate(()=>{window.__hp.pinQuality(true);document.getElementById('startBtn')?.click();});
    await g.pg.waitForTimeout(12000);await g.cleanUI();if(A.has('still-trees'))await stillTrees();
  }
  // Runtime hooks: same event contract after 100 changes, no new geometry/audio source.
  console.log('[weather QA] runtime switch probe');
  report.runtime=await bounded(g.pg.evaluate(async()=>{
    let events=0;const cb=()=>events++;window.addEventListener('weatherchange',cb);
    const memory={...__hp.renderer.info.memory};
    const changes=__hp.tier===0?12:100;
    for(let i=0;i<changes;i++){__hp.weather.force(i%2?'clear':'showers',true);await new Promise(requestAnimationFrame);}
    window.removeEventListener('weatherchange',cb);
    return {events,before:memory,after:{...__hp.renderer.info.memory},flags:{...__hp.weather.flags}};
  }),software?120000:45000,'runtime weather-switch probe');
  await g.pg.waitForTimeout(5000);
  if(!A.has('no-shots')) for(const state of A.get('shot-states','clear,showers,fog').split(',')){
    await g.pg.evaluate(state=>{__hp.weather.setEnabled(true);__hp.weather.force(state,true);__hp.traffic.setEnabled(false);},state);
    // Allow the existing three-second environment bake to catch the new sky.
    await g.pg.waitForTimeout(3500);
    for(const [id,x,z,yaw,pitch,dist] of views.filter(v=>!A.get('view')||v[0]===A.get('view'))){
      await g.pg.evaluate(v=>{__hp.camOcclusion(false);__hp.teleport(...v);},[x,z,yaw,pitch,dist]);
      await g.pg.waitForTimeout(2500);await g.pg.screenshot({path:path.join(out,`${state}_${id}.png`)});
    }
  }
  const perfStates=A.get('perf-states','off,clear,off,cloudy,off,overcast,off,drizzle,off,showers,off,thunderstorm,off,fog,off,cold,off,humid,off').split(',');
  if(!A.has('no-perf'))for(const state of perfStates){
    await bounded(g.pg.evaluate(state=>{__hp.weather.setEnabled(state!=='off');__hp.weather.force(state==='off'?'clear':state,true);__hp.camOcclusion(false);__hp.teleport(-165,482,0,.07,7);__hp.traffic.setEnabled(true);},state),15000,`setup ${state}`);
    await g.pg.waitForTimeout(4500);
    console.log('[weather QA] sampling',state);
    const traceUserTiming=A.has('trace-user-timing'),traceCpu=A.has('trace-cpu')||traceUserTiming,traceEvents=[];
    const traceSession=traceCpu?await g.ctx.newCDPSession(g.pg):null;
    const tracePrefix=`hp-weather-${report.perf.length}-`;
    let traceComplete;
    if(traceSession){
      traceSession.on('Tracing.dataCollected',({value})=>{for(const e of value)if((traceUserTiming&&e.name?.startsWith(tracePrefix))||(!traceUserTiming&&e.name==='TimeStamp'&&e.args?.data?.message?.startsWith(tracePrefix)))traceEvents.push(e);});
      traceComplete=new Promise(resolve=>traceSession.once('Tracing.tracingComplete',resolve));
      console.log('[weather QA] starting trace',state,traceUserTiming?'blink.user_timing':'devtools.timeline');
      await bounded(traceSession.send('Tracing.start',{categories:traceUserTiming?'blink.user_timing':'devtools.timeline',transferMode:'ReportEvents',options:'record-until-full'}),15000,'Tracing.start');
      console.log('[weather QA] trace started',state);
    }
    const sampleCount=+A.get('samples',software?'30':'120'),sampleTimeout=Math.max(30000,sampleCount*(software?2000:100)+10000);
    let r,traceMeta;
    try{r=await bounded(g.pg.evaluate(async({samples,tracePrefix,traceUserTiming,sampleTimeout})=>{
      const hp=__hp,r=hp.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const mark=label=>{if(!tracePrefix)return;if(traceUserTiming){performance.mark(label);performance.clearMarks(label);}else console.timeStamp(label);};
      let frame=-1,recording=true,last=null;
      const pending=[],gpu=[],invalidGpu=new Set(),ts=[],cpu=[],weatherCpu=[],calls=[],tris=[],rafToTask=[];
      const weatherMethods=['update','visuals'].map(k=>[k,hp.weather[k]]);
      for(const [k,fn] of weatherMethods)hp.weather[k]=function(...a){const t=performance.now();try{return fn.apply(this,a);}finally{if(recording&&frame>=0)weatherCpu[frame]=(weatherCpu[frame]||0)+performance.now()-t;}};
      const render=r.render;
      if(ext) r.render=function(...a){
        if(!recording||frame<0)return render.apply(this,a);
        const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        try{return render.apply(this,a);}finally{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({q,frame});}
      };
      // rAF timestamps precede callback dispatch and can include compositor/scheduler
      // delay. Time the complete application callback directly; retain the old
      // timestamp-to-task latency separately so historical results remain legible.
      const nativeRaf=window.requestAnimationFrame,autoReset=r.info.autoReset;
      const channel=new MessageChannel();channel.port1.onmessage=e=>{rafToTask[e.data.frame]=performance.now()-e.data.timestamp;};
      window.requestAnimationFrame=function(cb){
        if(cb.name!=='animate')return nativeRaf.call(window,cb);
        return nativeRaf.call(window,function(timestamp){
          if(!recording)return cb(timestamp);
          mark(`${tracePrefix}${frame+1}:begin`);
          const start=performance.now();frame++;r.info.reset();
          if(last!==null)ts.push(start-last);last=start;
          try{return cb(timestamp);}finally{
            cpu[frame]=performance.now()-start;
            mark(`${tracePrefix}${frame}:end`);
            calls[frame]=r.info.render.calls;tris[frame]=r.info.render.triangles;
            channel.port2.postMessage({frame,timestamp});
          }
        });
      };
      r.info.autoReset=false;
      const deadline=performance.now()+sampleTimeout-1000;
      try{
        while(cpu.length<samples){
          await new Promise((resolve,reject)=>{
            const watchdog=setTimeout(()=>reject(new Error('No animation frame for 10 seconds')),10000);
            nativeRaf.call(window,()=>{clearTimeout(watchdog);resolve();});
          });
          if(performance.now()>deadline)throw new Error('Timed out measuring animate callback');
        }
      }finally{recording=false;window.requestAnimationFrame=nativeRaf;r.render=render;for(const [k,fn] of weatherMethods)hp.weather[k]=fn;r.info.autoReset=autoReset;}
      await new Promise(s=>setTimeout(s,300));
      channel.port1.close();channel.port2.close();
      const disjoint=ext&&gl.getParameter(ext.GPU_DISJOINT_EXT);
      for(const {q,frame} of pending){if(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))gpu[frame]=(gpu[frame]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;else invalidGpu.add(frame);gl.deleteQuery(q);}
      for(const frame of invalidGpu)delete gpu[frame];
      const pct=(a,p)=>{a=a.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?+a[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(3):null;};
      return {measuredCallbacks:cpu.length,frames:ts.length,fps:+(1000/(ts.reduce((a,b)=>a+b,0)/ts.length)).toFixed(1),p50:pct(ts,.5),p95:pct(ts,.95),cpuP50:pct(cpu,.5),cpuP95:pct(cpu,.95),rafToTaskP95:pct(rafToTask,.95),weatherCpuP95:pct(weatherCpu,.95),gpuP95:pct(gpu,.95),gpuSamples:gpu.filter(Number.isFinite).length,disjoint:!!disjoint,calls:pct(calls,.5),callsP95:pct(calls,.95),triangles:pct(tris,.5),heapMB:performance.memory?.usedJSHeapSize/1e6,traffic:hp.traffic?.stats?.(),weather:{...hp.weather.current},tier:hp.tier,gpu:hp.gpu};
    },{samples:sampleCount,tracePrefix:traceCpu?tracePrefix:null,traceUserTiming,sampleTimeout}),sampleTimeout,`sampling ${state}`);
    }finally{
      if(traceSession){
        console.log('[weather QA] ending trace',state);
        try{traceMeta=await bounded((async()=>{await traceSession.send('Tracing.end');return await traceComplete;})(),30000,'Tracing.end/complete');}
        finally{await bounded(traceSession.detach(),5000,'trace session detach');}
      }
    }
    if(traceCpu){
      // Thread timestamps are optional in Chrome JSON traces. Never reconstruct
      // missing CPU ticks from wall time or silently discard unsupported frames.
      const markers=new Map(),threadCpu=[],invalid=[];
      for(const e of traceEvents){
        const label=(traceUserTiming?e.name:e.args.data.message).slice(tracePrefix.length),[frame,edge]=label.split(':');
        const pair=markers.get(+frame)||{};pair[edge]=e;markers.set(+frame,pair);
      }
      for(let frame=0;frame<r.frames+1;frame++){
        const {begin,end}=markers.get(frame)||{};
        if(!begin||!end||!Number.isFinite(begin.tts)||!Number.isFinite(end.tts)||begin.tts<=0||end.tts<=0||begin.pid!==end.pid||begin.tid!==end.tid||end.tts<begin.tts||end.ts<begin.ts||(end.tts-begin.tts)>(end.ts-begin.ts)+500){invalid.push(frame);continue;}
        threadCpu.push((end.tts-begin.tts)/1000);
      }
      const valid=!traceMeta?.dataLossOccurred&&!invalid.length&&threadCpu.length===r.frames+1&&threadCpu.some(v=>v>0);
      threadCpu.sort((a,b)=>a-b);
      r.cpuThreadP95=valid?+threadCpu[Math.min(threadCpu.length-1,Math.floor(threadCpu.length*.95))].toFixed(3):null;
      r.cpuThreadP50=valid?+threadCpu[Math.floor(threadCpu.length*.5)].toFixed(3):null;
      r.cpuThreadTrace={valid,reason:valid?null:traceMeta?.dataLossOccurred?'trace data loss':invalid.length?'missing, invalid, or unsupported marker thread timestamps':'thread clock did not advance',samples:threadCpu.length,expected:r.frames+1,invalidFrames:invalid,dataLossOccurred:!!traceMeta?.dataLossOccurred,
        method:`${traceUserTiming?'performance.mark blink.user_timing (marks cleared immediately)':'console.timeStamp devtools.timeline TimeStamp'} same-pid/tid end.tts-begin.tts, microseconds to ms; entire animate callback including all update/render passes`,
        limitation:'Thread CPU excludes scheduler/preemption and blocked driver time; callback wall CPU and frame gates remain separately enforced. Tracing adds overhead. Unsupported or missing thread clocks remain null.'};
      fs.writeFileSync(path.join(out,`cpu_trace_${report.perf.length}_${state}.json`),JSON.stringify({meta:r.cpuThreadTrace,markers:traceEvents},null,2));
    }
    report.perf.push({state,...r});
    console.log(`${g.tier} ${state}: frame ${r.p95} CPU ${r.cpuP95} GPU ${r.gpuP95} calls ${r.calls}`);
  }
  const caps={0:{calls:2,cpu:.3,gpu:.7},1:{calls:4,cpu:.5,gpu:1},2:{calls:8,cpu:.7,gpu:1.5},3:{calls:12,cpu:1,gpu:2}};
  report.pairs=report.perf.flatMap((r,i,rows)=>{
    if(r.state==='off')return [];
    const before=rows.slice(0,i).reverse().find(s=>s.state==='off'),after=rows.slice(i+1).find(s=>s.state==='off');
    if(!before||!after)return [{state:r.state,valid:false,reason:'Missing bracketing disabled samples'}];
    const delta=k=>!Number.isFinite(r[k])||!Number.isFinite(before[k])||!Number.isFinite(after[k])?null:+(r[k]-(before[k]+after[k])/2).toFixed(3);
    const cap=caps[r.tier],cpu=delta('cpuP95'),gpu=delta('gpuP95'),calls=delta('callsP95');
    const cpuThread=delta('cpuThreadP95');
    const frameRegression=+(r.p95/((before.p95+after.p95)/2)-1).toFixed(4);
    return [{state:r.state,tier:r.tier,gpu:r.gpu,valid:true,delta:{cpuP95:cpu,gpuP95:gpu,callsP95:calls,frameRegression,cpuThreadP95:Number.isFinite(cpuThread)?cpuThread:null},caps:cap,
      pass:{cpuThread:Number.isFinite(cpuThread)?cpuThread<=cap.cpu:null,cpu:cpu!==null&&cpu<=cap.cpu,gpu:!software&&gpu!==null&&r.gpuSamples>=r.measuredCallbacks&&before.gpuSamples>=before.measuredCallbacks&&after.gpuSamples>=after.measuredCallbacks&&!r.disjoint&&!before.disjoint&&!after.disjoint&&gpu<=cap.gpu,calls:calls<=cap.calls,frame:frameRegression<=.1},
      baseline:{frameP95:(before.p95+after.p95)/2,cpuP95:(before.cpuP95+after.cpuP95)/2}}];
  });
}catch(e){report.errors.push(e.stack);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await g.close();}
if(report.errors.length)process.exitCode=1;
