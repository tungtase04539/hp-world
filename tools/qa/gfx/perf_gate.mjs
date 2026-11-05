#!/usr/bin/env node
/** Host ABBA gate, CSV schema 5 (CSV_HEADER in perf_gate_lib.mjs).
 * Both roots are served independently. Host runs acquire/release openGame's GPU lock.
 * Software is schema/count smoke only: invalid timing rows never produce a timing verdict.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from '../launch.mjs';
import { abba,CSV_HEADER,csvRow,validRow,pairedSummary,compareD13,d13Views,staticServer,enterSolo } from './perf_gate_lib.mjs';
const argv=process.argv.slice(2),has=k=>argv.includes('--'+k),arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];},args=k=>argv.flatMap((a,i)=>a==='--'+k?[argv[i+1]]:[]);
const software=has('software'),pairs=+arg('pairs','5'),tier=+arg('tier','2'),targetFps=+arg('targetFps','60'),oledCare=arg('oled-care','unknown');
if(!Number.isInteger(pairs)||pairs<(software?1:5))throw new RangeError('--pairs must be >=5 (>=1 for software smoke)');
if(![0,1,2,3].includes(tier)||![60,120].includes(targetFps)||!['off','unknown'].includes(oledCare))throw new RangeError('Invalid tier, targetFps or oled-care');
const roots={A:path.resolve(arg('a-root','.')),B:path.resolve(arg('b-root','.'))};
const out=path.resolve(arg('out','/work/evidence/x0b/perf_gate'));fs.mkdirSync(out,{recursive:true});
const phones=JSON.parse(fs.readFileSync(new URL('./phone_profiles.json',import.meta.url))),phoneId=arg('phone',null),phone=phoneId?phones[phoneId]:null;
if(phoneId&&!phone)throw new RangeError('Unknown phone profile');
if(!software)console.log('Nhắc chủ dự án tắt OLED Care trước lượt chạy dài; Claude hỏi chủ dự án, công cụ không đổi cài đặt hệ thống.');
if(phone?.method==='device-lan'){
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({method:'device-lan',phone:phoneId,url:phone.url,oledCare,note:phone.note},null,2));console.log(phone.url);process.exit(0);
}
const vp=args('viewport');if(!vp.length)vp.push(phone?`${phone.viewport.width}x${phone.viewport.height}`:'1280x720');
const viewports=vp.map(s=>{const m=/^(\d+)x(\d+)$/.exec(s);if(!m)throw new RangeError('viewport must be WxH');return {width:+m[1],height:+m[2]};});
let views;const viewArg=arg('views','d13'),std=JSON.parse(fs.readFileSync(new URL('../views_std.json',import.meta.url)));
if(viewArg==='std')views=std;else if(viewArg==='d13')views=d13Views(std);else if(viewArg==='golden'){
  const file=path.join(roots.A,'tools/qa/gfx/golden_scenes.json');if(!fs.existsSync(file))throw new Error('golden scenes are not installed; supply --views <file>');
  const data=JSON.parse(fs.readFileSync(file)),list=Array.isArray(data)?data:data.scenes;
  views=list.flatMap(s=>['walk','high'].map(camera=>({id:`${s.id}_${camera}`,kind:'golden',camera:s.cameras[camera],conditions:s.conditions.main})));
}else views=JSON.parse(fs.readFileSync(viewArg));
if(!Array.isArray(views)||!views.length)throw new Error('No views');if(has('limit'))views=views.slice(0,+arg('limit'));
const profile=arg('profile',null),hide=arg('hide-sys',null);
const servers={},rows=[],summary={schema:5,software,method:phone?'emulation':software?'software':'host',phone:phoneId,oledCare,viewport:vp,tier,profile,targetFps,pairs,order:abba(pairs),rows:0,framesPerView:60,errors:[],timingVerdict:null,renderSideDelta:hide?{subsystem:hide,label:'render-side delta; simulation CPU stays'}:null};
const csv=path.join(out,'perf.csv');fs.writeFileSync(csv,CSV_HEADER+'\n');
const save=()=>{summary.rows=rows.length;fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({...summary,...pairedSummary(rows)},null,2));};
async function launch(side,viewport){
  console.log(`Boot ${side} ${viewport.width}x${viewport.height}`);
  const g=await openGame({port:servers[side].port,quality:null,software,viewport,mobile:!!phone,deviceScaleFactor:phone?.deviceScaleFactor??1,start:false,pin:false,blockServiceWorkers:true,seed:314159,
    chromeArgs:['--no-sandbox','--disable-dev-shm-usage',...(software?[]:['--disable-gpu-vsync','--disable-frame-rate-limit'])],
    extra:`&qaTier=${tier}&time=10&timefreeze=1&weather=clear&traffic=off&aq=0${profile?'&qaProfile='+profile:''}`,
    beforeNavigate:phone?async page=>{const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:phone.cpuThrottle});}:null});
  if(!g.hpReadyMs){await g.close();throw new Error(`${side}: game not ready`);}await enterSolo(g.pg);
  await g.pg.evaluate(async({profile,targetFps})=>{const h=__hp;const b=h.gfx?.budget;if(!b)throw new Error('Root does not contain X0b harness');const {resolveProfile}=await import('/js/gfx/bench.js');const p=resolveProfile(h,profile).profile;b.budgetFor(p,{targetFps});h.gfx.stats.start();h.pinQuality(true);},{profile,targetFps});return g;
}
async function measure(g,run,viewport){
  for(const v of views){
    console.log(`${run.side} ${run.run} ${v.id}: settle then 60 rendered frames`);
    const errorsBefore=g.errors.length;
    await g.pg.evaluate(async({v,hide,side})=>{
      const h=__hp;h.weather.force(v.conditions?.weather||'clear',true);h.setTime(v.conditions?.hour!=null?v.conditions.hour/24:v.time??.55);h.camOcclusion(false);h.traffic?.setEnabled?.(false);
      window.__gateCamera?.();window.__gateCamera=null;
      if(v.kind==='aerial')h.aerial(v.x,v.z,v.half||400);else{h.aerialOff();const c=v.camera||v;h.teleport(c.X??c.x,c.Z??c.z,c.kind==='pano'?-c.h*Math.PI/180:c.yaw??0,c.pitch??.02,c.dist??.1);
        if(v.kind==='golden'){const {groundHeight}=await import('/js/terrain.js');window.__gateCamera=h.hooks.on('camera',()=>{const y=c.y??groundHeight(c.x,c.z)+(c.height??1.6);h.camera.position.set(c.x,y,c.z);h.camera.lookAt(c.x+Math.sin(c.yaw||0),y-Math.tan(c.pitch||0),c.z+Math.cos(c.yaw||0));});}}
      if(hide){const {tagRoots,hideSys}=await import('/js/gfx/subsys.js');tagRoots(h.scene,h);hideSys(h.scene,hide,side==='B');}
      h.player.group.visible=false;
    },{v,hide,side:run.side});
    await g.pg.waitForTimeout(1800);
    const measurement=await g.pg.evaluate(async()=>{
      const h=__hp,s=h.gfx.stats,start=performance.now();let b=s.bytes();
      const timer=setInterval(()=>{b=s.bytes();},100);
      try {
        await new Promise((resolve,reject)=>{let frames=0;const watchdog=setTimeout(()=>{off();reject(new Error('60 rendered frames timed out after 20 min'));},1200000);const off=h.hooks.on('rendered',()=>{if(++frames>=60){off();clearTimeout(watchdog);resolve();}});});
        // Finish the cooperative scan outside render callbacks. No synchronous whole-scene scan.
        while(b.pending){await new Promise(r=>setTimeout(r,0));b=s.bytes();}
        const w=s.window(performance.now()-start);const {resolveProfile}=await import('/js/gfx/bench.js');return {w,bytes:b,tier:h.tier,gpu:h.gpu,...resolveProfile(h,new URLSearchParams(location.search).get('qaProfile'))};
      }finally{clearInterval(timer);}
    });
    const {w,bytes}=measurement,resolved=measurement.profile;
    const row={schema:5,phase:hide?'render-side delta':'abba',...run,GPU:measurement.gpu,TIER:measurement.tier,profile:resolved,profileSource:measurement.profileSource,renderScale:w.renderScale,viewport:`${viewport.width}x${viewport.height}`,view:v.id,targetFps,valid:validRow(measurement.gpu,software),frame_p50:w.frameP50,frame_p95:w.frameP95,frame_p99:w.frameP99,frame_min:w.frameMin,cpu_frame_p50:w.cpuFrameP50,cpu_frame_p95:w.cpuFrameP95,cpu_render_p95:w.cpuRenderP95,gpu_p50:w.gpuP50,gpu_p95:w.gpuP95,calls_main:w.callsP95.main,calls_shadow:w.callsP95.shadow,calls_post:w.callsP95.post,calls_total:w.callsP95.total,tris_main:w.trisP95.main,tris_shadow:w.trisP95.shadow,tris_post:w.trisP95.post,tris_total:w.trisP95.total,programs:w.programs,tex_MiB:bytes.texMiB,geo_MiB:bytes.geoMiB,rt_MiB:bytes.rtMiB,host_stalls:w.hostStalls,errors:g.errors.length-errorsBefore};
    if(w.n<60)throw new Error('Fewer than 60 rendered frames retained');rows.push(row);fs.appendFileSync(csv,csvRow(row)+'\n');save();console.log(`${run.side} ${run.run} ${v.id}: calls ${row.calls_main}/${row.calls_shadow}/${row.calls_post}/${row.calls_total}; valid=${row.valid}`);
  }
}
try {
  servers.A=await staticServer(roots.A);servers.B=await staticServer(roots.B);
  for(const viewport of viewports){
    if(software){
      // Exactly two sequential boots for schema smoke. ABBA is meaningful only on the host;
      // retain two A and two B records for schema/pair checks, label execution order honestly.
      summary.execution='software grouped AA/BB (two boots); no timing verdict';
      for(const side of ['A','B']){const g=await launch(side,viewport);try{for(const run of abba(pairs).filter(r=>r.side===side))await measure(g,run,viewport);}finally{summary.errors.push(...g.errors);await g.close();}}
    }else for(const run of abba(pairs)){const g=await launch(run.side,viewport);try{await measure(g,run,viewport);}finally{summary.errors.push(...g.errors);await g.close();}}
  }
  if(has('compare-d13')){const comparison=compareD13(rows,fs.readFileSync(arg('compare-d13'),'utf8'),tier);fs.writeFileSync(path.join(out,'d13_ratios.json'),JSON.stringify(comparison,null,2));console.log(JSON.stringify({d13Ratios:comparison}));}
  save();const stats=pairedSummary(rows);console.log(JSON.stringify({rows:rows.length,invalidRows:stats.invalidRows,pairedCounts:Object.fromEntries(Object.entries(stats.overall).filter(([k])=>!k.startsWith('frame_')&&!k.startsWith('cpu_')&&!k.startsWith('gpu_'))),...(stats.invalidRows?{note:'Schema/count smoke: no timing verdict'}:{paired:stats})}));
}catch(error){summary.fatal=String(error.stack||error);save();throw error;}finally{for(const s of Object.values(servers))await s.close();}
