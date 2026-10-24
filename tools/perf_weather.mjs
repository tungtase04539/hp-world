// ENV5 A/B in ONE pinned Chrome session per GPU/TIER. See qa/weather/run.sh.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openGame, args } from './qa/launch.mjs';
const A=args(), out=A.get('out','../weather_qa'), quality=A.get('quality','full');
fs.mkdirSync(out,{recursive:true});
const views=[['street',-165,482,0,.07,7],['junction',-20,162,1.2,.09,9],['opera',0,60,0,.12,12],['center',-150,150,.6,.12,12],['lake',-500,230,2.4,.12,12],['river',-1180,-700,1.2,.12,12],['quay',-1080,-650,3,.12,12],['east',180,100,4.5,.12,12]];
const software=A.has('software');
const g=await openGame({port:A.get('port','9925'),quality,extra:'&time=8&timefreeze=1&weather=clear',
  viewport:software?{width:640,height:360}:{width:1280,height:720}, software});
const report={tier:g.tier,gpu:g.gpu,quality,viewport:software?'640x360 DPR1 (software fallback only)':'1280x720 DPR1',views,perf:[],errors:g.errors};
try {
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
  report.runtime=await g.pg.evaluate(async()=>{
    let events=0;const cb=()=>events++;window.addEventListener('weatherchange',cb);
    const memory={...__hp.renderer.info.memory};
    const changes=__hp.tier===0?12:100;
    for(let i=0;i<changes;i++){__hp.weather.force(i%2?'clear':'showers',true);await new Promise(requestAnimationFrame);}
    window.removeEventListener('weatherchange',cb);
    return {events,before:memory,after:{...__hp.renderer.info.memory},flags:{...__hp.weather.flags}};
  });
  await g.pg.waitForTimeout(5000);
  if(!A.has('no-shots')) for(const state of A.get('shot-states','clear,showers,fog').split(',')){
    await g.pg.evaluate(state=>{__hp.weather.setEnabled(true);__hp.weather.force(state,true);__hp.traffic.setEnabled(false);},state);
    for(const [id,x,z,yaw,pitch,dist] of views.filter(v=>!A.get('view')||v[0]===A.get('view'))){
      await g.pg.evaluate(v=>{__hp.camOcclusion(false);__hp.teleport(...v);},[x,z,yaw,pitch,dist]);
      await g.pg.waitForTimeout(2500);await g.pg.screenshot({path:path.join(out,`${state}_${id}.png`)});
    }
  }
  if(!A.has('no-perf'))for(const state of A.get('perf-states','off,clear,cloudy,overcast,drizzle,showers,thunderstorm,fog,cold,humid,off').split(',')){
    await g.pg.evaluate(state=>{__hp.weather.setEnabled(state!=='off');__hp.weather.force(state==='off'?'clear':state,true);__hp.camOcclusion(false);__hp.teleport(-165,482,0,.07,7);__hp.traffic.setEnabled(true);},state);
    await g.pg.waitForTimeout(4500);
    const r=await g.pg.evaluate(async(samples)=>{
      const hp=__hp,r=hp.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      let frame=0;const pending=[],gpu=[],ts=[],cpu=[],weatherCpu=[],calls=[],tris=[];
      const weatherMethods=['update','visuals'].map(k=>[k,hp.weather[k]]);
      for(const [k,fn] of weatherMethods)hp.weather[k]=function(...a){const t=performance.now();try{return fn.apply(this,a);}finally{weatherCpu[frame]=(weatherCpu[frame]||0)+performance.now()-t;}};
      const render=r.render;
      if(ext) r.render=function(...a){const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);try{return render.apply(this,a);}finally{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({q,frame});}};
      const channel=new MessageChannel();let done;channel.port1.onmessage=()=>done?.();
      let last=performance.now();r.info.autoReset=false;r.info.reset();
      try{for(frame=0;frame<samples;frame++){
        const start=await new Promise(requestAnimationFrame);const now=performance.now();ts.push(now-last);last=now;
        calls.push(r.info.render.calls);tris.push(r.info.render.triangles);r.info.reset();
        await new Promise(s=>{done=s;channel.port2.postMessage(0);});cpu.push(performance.now()-start);
      }}finally{r.render=render;for(const [k,fn] of weatherMethods)hp.weather[k]=fn;r.info.autoReset=true;channel.port1.close();channel.port2.close();}
      await new Promise(s=>setTimeout(s,300));
      const disjoint=ext&&gl.getParameter(ext.GPU_DISJOINT_EXT);
      for(const {q,frame} of pending){if(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))gpu[frame]=(gpu[frame]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);}
      const pct=(a,p)=>{a=a.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?+a[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(3):null;};
      return {frames:ts.length,fps:+(1000/(ts.reduce((a,b)=>a+b,0)/ts.length)).toFixed(1),p50:pct(ts,.5),p95:pct(ts,.95),cpuP95:pct(cpu,.95),weatherCpuP95:pct(weatherCpu,.95),gpuP95:pct(gpu,.95),gpuSamples:gpu.filter(Number.isFinite).length,disjoint:!!disjoint,calls:pct(calls,.5),callsP95:pct(calls,.95),triangles:pct(tris,.5),heapMB:performance.memory?.usedJSHeapSize/1e6,weather:{...hp.weather.current},tier:hp.tier,gpu:hp.gpu};
    },+A.get('samples',software?'30':'120'));
    report.perf.push({state,...r});
    console.log(`${g.tier} ${state}: frame ${r.p95} CPU ${r.cpuP95} GPU ${r.gpuP95} calls ${r.calls}`);
  }
}catch(e){report.errors.push(e.stack);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await g.close();}
if(report.errors.length)process.exitCode=1;
