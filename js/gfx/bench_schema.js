/** Pure schema v1 validator. No DOM, storage or game imports. */
export const BENCH_SCHEMA_VERSION=1;
const finite=v=>typeof v==='number'&&Number.isFinite(v),record=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function validateBench(json) {
  const errors=[];
  let r=json;if(typeof r==='string')try{r=JSON.parse(r);}catch{return {ok:false,errors:['invalid JSON']};}
  if(!record(r))return {ok:false,errors:['result must be an object']};
  const check=(ok,key)=>{if(!ok)errors.push(key);};
  check(r.schema===1,'schema must be 1');check(['route','soak'].includes(r.mode),'mode');check(typeof r.survived==='boolean','survived');
  check(typeof r.abortReason==='string'||r.abortReason===null,'abortReason');check(!r.survived||r.abortReason===null,'survived cannot carry an abort');check(['golden','bench_route'].includes(r.routeSource),'routeSource');
  check(finite(r.startedAt)&&r.startedAt>=0,'startedAt');check(finite(r.endedAt)&&r.endedAt>=r.startedAt,'endedAt');
  check(['T3','T2','T2M','T1','T0'].includes(r.profile),'profile');check(['qaProfile','gfx.profile','provisional-tier'].includes(r.profileSource),'profileSource');
  const d=r.device;
  if(!record(d))errors.push('device');else {
    check(Number.isInteger(d.tier)&&d.tier>=0&&d.tier<=3,'device.tier');check(typeof d.gpu==='string','device.gpu');
    check(['ios','android','desktop','other'].includes(d.platform),'device.platform');check(['none','webgl2'].includes(d.gpuTimer),'device.gpuTimer');
    check(d.gpuTimer==='none'?d.gpuMs===null:finite(d.gpuMs)&&d.gpuMs>=0,'device.gpuMs must be null iff no timer result');
    for(const k of ['width','height','dpr'])check(finite(d.screen?.[k])&&d.screen[k]>0,`device.screen.${k}`);
    for(const k of ['hardwareConcurrency','deviceMemory','cap','refreshHz'])check(d[k]===null||(finite(d[k])&&d[k]>0),`device.${k}`);
  }
  function window(s,path) {
    if(!record(s)){errors.push(path);return;}
    check(Number.isInteger(s.n)&&s.n>=0,`${path}.n`);
    for(const k of ['frameP50','frameP95','frameP99','frameMin','cpuFrameP50','cpuFrameP95','cpuRenderP95','gpuP95'])check(s[k]===null||(finite(s[k])&&s[k]>=0),`${path}.${k}`);
    const known=['frameMin','frameP50','frameP95','frameP99'].filter(k=>finite(s[k]));
    for(let i=1;i<known.length;i++)check(s[known[i-1]]<=s[known[i]],`${path}.${known[i]} must be >= ${path}.${known[i-1]}`);
    for(const k of ['callsP95','trisP95'])for(const part of ['main','shadow','post','total'])check(s[k]?.[part]===null||(finite(s[k]?.[part])&&s[k][part]>=0),`${path}.${k}.${part}`);
    for(const k of ['programs','droppedFrames','hostStalls'])check(Number.isInteger(s[k])&&s[k]>=0,`${path}.${k}`);
    check(finite(s.renderScale)&&s.renderScale>0&&s.renderScale<=1,`${path}.renderScale`);
    if(d?.gpuTimer==='none')check(s.gpuP95===null,`${path}.gpuP95 must be null without timer results`);
  }
  window(r.overall,'overall');
  function evaluatedRow(row,path,share) {
    if(!record(row)){errors.push(path);return;}
    check(typeof row.key==='string',path+'.key');
    if(share){check(typeof row.group==='string',path+'.group');check(finite(row.share),path+'.share');}
    else check(typeof row.unit==='string',path+'.unit');
    check(row.value===null||finite(row.value),path+'.value');
    check(row.limit===null||finite(row.limit),path+'.limit');
    check(typeof row.ok==='boolean'||row.ok===null,path+'.ok');
    if(typeof row.ok==='boolean'){
      check(finite(row.value),path+'.value must be finite for an evaluated row');
      check(finite(row.limit),path+'.limit must be finite for an evaluated row');
      check(!row.skipped,path+'.skipped must be inactive for an evaluated row');
      if(finite(row.value)&&finite(row.limit))check(row.ok===(row.value<=row.limit),path+'.ok must equal value <= limit');
    }else if(row.ok===null){
      check(['no-gpu-timer','not-applicable','missing'].includes(row.skipped),path+'.skipped');
      if(row.skipped==='not-applicable')check(row.limit===null,path+'.limit must be null when not-applicable');
      else if(row.skipped==='missing'||row.skipped==='no-gpu-timer'){
        check(row.value===null,path+'.value must be null when skipped');
        check(finite(row.limit),path+'.limit must be finite when missing');
      }
    }
  }
  function evaluation(value,path){
    if(!record(value)){errors.push(path);return;}
    check(typeof value.pass==='boolean',path+'.pass');check(Array.isArray(value.rows),path+'.rows');check(Array.isArray(value.shares),path+'.shares');
    if(value.profile!==undefined)check(value.profile===r.profile,path+'.profile');
    if(Array.isArray(value.rows)){
      for(const [i,row] of value.rows.entries())evaluatedRow(row,`${path}.rows[${i}]`,false);
      check(value.pass!==true||!value.rows.some(row=>row?.ok===false),path+'.pass cannot be true with a failed row');
    }
    // Provisional allocations have the same data contract, but do not decide pass.
    if(Array.isArray(value.shares))for(const [i,row] of value.shares.entries())evaluatedRow(row,`${path}.shares[${i}]`,true);
  }
  evaluation(r.evaluation,'evaluation');
  check(Array.isArray(r.scenes),'scenes');
  if(Array.isArray(r.scenes))for(const [i,s] of r.scenes.entries()){
    const path=`scenes[${i}]`;
    if(!record(s)){errors.push(path);continue;}
    check(typeof s.id==='string',path+'.id');check(['walk','high'].includes(s.camera),path+'.camera');window(s.stats,path+'.stats');
    check(s.teleportHitchMs===null||(finite(s.teleportHitchMs)&&s.teleportHitchMs>=0),path+'.teleportHitchMs');
    for(const k of ['texMiB','geoMiB','rtMiB','gfx2TexMiB'])check(finite(s.bytes?.[k])&&s.bytes[k]>=0,`${path}.bytes.${k}`);
    evaluation(s.evaluation,path+'.evaluation');
  }
  check(Array.isArray(r.minutes),'minutes');
  if(r.survived)check(Array.isArray(r.scenes)&&r.scenes.length>0&&r.scenes.every(s=>s?.stats?.n>0),'completed run requires steady frames for every camera');
  if(Array.isArray(r.minutes))for(const [i,m] of r.minutes.entries()){
    const path=`minutes[${i}]`;
    if(!record(m)){errors.push(path);continue;}
    check(Number.isInteger(m.minute)&&m.minute>=1,path+'.minute');
    for(const k of ['frameP50','frameP95','cpuFrameP95','texMiB','geoMiB','rtMiB','jsHeapMiB','geometries','textures'])check(m[k]===null||(finite(m[k])&&m[k]>=0),`${path}.${k}`);
    check(m.renderScale===null||(finite(m.renderScale)&&m.renderScale>0&&m.renderScale<=1),path+'.renderScale');
    check(m.programs===null||(Number.isInteger(m.programs)&&m.programs>=0),path+'.programs');
  }
  if(r.previousSoakInterrupted!==null)check(record(r.previousSoakInterrupted)&&finite(r.previousSoakInterrupted.minute)&&r.previousSoakInterrupted.minute>=0&&finite(r.previousSoakInterrupted.lastBeatAt),'previousSoakInterrupted');
  return {ok:errors.length===0,errors};
}
