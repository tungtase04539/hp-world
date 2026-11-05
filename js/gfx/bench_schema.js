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
    for(const k of ['callsP95','trisP95'])for(const part of ['main','shadow','post','total'])check(s[k]?.[part]===null||(finite(s[k]?.[part])&&s[k][part]>=0),`${path}.${k}.${part}`);
    for(const k of ['programs','renderScale','droppedFrames','hostStalls'])check(finite(s[k])&&s[k]>=0,`${path}.${k}`);
  }
  window(r.overall,'overall');
  function evaluation(value,path){
    if(!record(value)){errors.push(path);return;}
    check(typeof value.pass==='boolean',path+'.pass');check(Array.isArray(value.rows),path+'.rows');check(Array.isArray(value.shares),path+'.shares');
    if(Array.isArray(value.rows))for(const row of value.rows){if(!record(row)){errors.push(path+'.row');continue;}check(typeof row.key==='string'&&typeof row.unit==='string',path+'.row.key/unit');check(row.value===null||finite(row.value),path+'.row.value');check(row.limit===null||finite(row.limit),path+'.row.limit');check(typeof row.ok==='boolean'||row.ok===null,path+'.row.ok');if(row.skipped)check(['no-gpu-timer','not-applicable','missing'].includes(row.skipped)&&row.ok===null,path+'.row.skipped');}
  }
  evaluation(r.evaluation,'evaluation');
  check(Array.isArray(r.scenes),'scenes');
  if(Array.isArray(r.scenes))for(const s of r.scenes){if(!record(s)){errors.push('scene');continue;}check(typeof s.id==='string','scene.id');check(['walk','high'].includes(s.camera),'scene.camera');window(s.stats,'scene.stats');check(s.teleportHitchMs===null||(finite(s.teleportHitchMs)&&s.teleportHitchMs>=0),'scene.teleportHitchMs');for(const k of ['texMiB','geoMiB','rtMiB','gfx2TexMiB'])check(finite(s.bytes?.[k])&&s.bytes[k]>=0,`scene.bytes.${k}`);evaluation(s.evaluation,'scene.evaluation');}
  check(Array.isArray(r.minutes),'minutes');
  if(r.survived)check(Array.isArray(r.scenes)&&r.scenes.length>0&&r.scenes.every(s=>s?.stats?.n>0),'completed run requires steady frames for every camera');
  if(d?.gpuTimer==='none')check(r.overall?.gpuP95===null,'overall GPU must be null without timer results');
  if(Array.isArray(r.minutes))for(const m of r.minutes){if(!record(m)){errors.push('minute');continue;}check(Number.isInteger(m.minute)&&m.minute>=1,'minute');for(const k of ['frameP50','frameP95','cpuFrameP95','renderScale','programs','texMiB','geoMiB','rtMiB','jsHeapMiB','geometries','textures'])check(m[k]===null||(finite(m[k])&&m[k]>=0),`minute.${k}`);}
  if(r.previousSoakInterrupted!==null)check(record(r.previousSoakInterrupted)&&finite(r.previousSoakInterrupted.minute)&&r.previousSoakInterrupted.minute>=0&&finite(r.previousSoakInterrupted.lastBeatAt),'previousSoakInterrupted');
  return {ok:errors.length===0,errors};
}
