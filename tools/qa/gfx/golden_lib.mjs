// Local QA data helpers. The existing spawn checker is dependency-free and is
// intentionally reused read-only; no duplicate terrain/footprint policy.
import { makeSpawnChecker } from '../../../server/test/helpers/spawn_check.mjs';
import { roadHW } from '../../../js/xsection.js';
import { STYLE } from '../../../js/buildings_data.js';
import { STATES } from '../../../js/weather.js';
export const VERSION = '1.0.0';
export async function loadScenes(source = new URL('./golden_scenes.json', import.meta.url)) {
  if (source && typeof source === 'object' && !(source instanceof URL)) return structuredClone(source);
  const { readFile } = await import('node:fs/promises');
  return JSON.parse(await readFile(source, 'utf8'));
}
export function conditionToHook(c) {
  const [h, m] = c.hour.split(':').map(Number), [, month, day] = c.date.split('-').map(Number);
  return { time: (h * 60 + m) / 1440, weather: c.weather, date: { month, day }, wetness: c.wetness ?? null };
}
// yaw is the LOOK direction: 0 = +Z; positive pitch looks down. dist is
// horizontal trailing distance, so bike eye is ten metres behind the target.
export function resolveCamera(scene, key, LM) {
  const c = scene.cameras[key], p = LM[c.lm];
  if (!p) throw Error('Unknown landmark: ' + c.lm);
  const x = p[0] + c.dx, z = p[1] + c.dz, sx = Math.sin(c.yaw), sz = Math.cos(c.yaw);
  if (c.targetAboveGround !== undefined) return {
    eye: [x - sx * c.dist, c.targetAboveGround + Math.tan(c.pitch) * c.dist, z - sz * c.dist],
    target: [x, c.targetAboveGround, z], fov: c.fov,
  };
  return { eye: [x, c.eyeAboveGround, z], target: [x + sx * 100, c.eyeAboveGround - Math.tan(c.pitch) * 100, z + sz * 100], fov: c.fov };
}
export function nearestRoad(x, z, roads) {
  let best = { distance: Infinity };
  for (const road of roads) for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz || 1)));
    const distance = Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
    if (distance < best.distance) best = { distance, yaw: Math.atan2(dx,dz), road, point: [a[0]+t*dx,a[1]+t*dz] };
  }
  return best;
}
export function findKtt(anchor, LM, D) {
  // Select by geometry and named STYLE, never a generated building index.
  const [x,z] = LM[anchor.lm], hint = anchor.subjectOffset;
  let best = null;
  for (let b = 0; b < D.nB; b++) {
    if (D.style[b] !== STYLE.KTT || D.dead?.[b]) continue;
    let cx = 0, cz = 0; const s = D.vStart[b], e = D.vStart[b+1];
    for (let v=s;v<e;v++) { cx+=D.x[v];cz+=D.z[v]; } cx/=e-s;cz/=e-s;
    if (Math.hypot(cx-LM.opera[0],cz-LM.opera[1])>1200) continue;
    const distance = Math.hypot(cx-x-(hint?.[0]||0),cz-z-(hint?.[1]||0));
    if (!best || distance < best.distance) best={index:b,x:cx,z:cz,distance,style:'KTT'};
  }
  return best;
}
export function validateScenes(json, {LM, roads, footprints}) {
  const problems = [], bad = (s,m) => problems.push(s+': '+m), checker=makeSpawnChecker();
  if (json.schema !== 'hp-golden-scenes/1') bad('schema','expected hp-golden-scenes/1');
  if (json.scenes?.map(s=>s.id).join(',') !== 'C1,C2,C3,C4,C5,C6,C7,C8') bad('scenes','expected C1–C8 in order');
  for (const s of json.scenes || []) {
    if (!LM[s.anchor?.lm]) { bad(s.id,'missing anchor'); continue; }
    const named = s.anchor.road ? roads.filter(r=>r.name===s.anchor.road) : null;
    if (named && !named.length) bad(s.id,'unknown road');
    if (s.anchor.style && (s.anchor.style !== 'KTT' || !footprints || !findKtt(s.anchor,LM,footprints) || findKtt(s.anchor,LM,footprints).distance>5)) bad(s.id,'KTT subject missing near anchor offset');
    for (const key of ['main','variant']) {
      const c = s.conditions?.[key];
      if (!c || !/^([01]?\d|2[0-3]):[0-5]\d$/.test(c.hour)) { bad(s.id,key+' hour');continue; }
      if (!STATES.includes(c.weather)||c.weather==='thunderstorm') bad(s.id,key+' weather');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date)||Number.isNaN(Date.parse(c.date))) bad(s.id,key+' date');
      if (c.wetness!==undefined && !(c.wetness>=0 && c.wetness<=1)) bad(s.id,key+' wetness');
    }
    for (const key of ['walk','bike','high']) {
      const c=s.cameras?.[key];
      if (!c || !LM[c.lm]) { bad(s.id,key+' landmark');continue; }
      if (!['dx','dz','yaw','pitch','fov'].every(k=>Number.isFinite(c[k])) || !c.note) {bad(s.id,key+' pose/note');continue;}
      for(const [render,overrides]of Object.entries(c.renders||{})){
        if(!['pc','phone'].includes(render)||Object.keys(overrides).some(k=>!['fov','yaw'].includes(k))||
          Object.values(overrides).some(v=>!Number.isFinite(v))||overrides.fov!==undefined&&!(overrides.fov>0&&overrides.fov<=110))bad(s.id,key+' render override');
      }
      const r=resolveCamera(s,key,LM);
      if (key==='high') {
        const [lo,hi]=s.id==='C8'?[280,320]:[40,80];
        if (!(c.eyeAboveGround>=lo&&c.eyeAboveGround<=hi)) bad(s.id,'high height');
        if (s.id!=='C8' && !(c.pitch>=20*Math.PI/180 && c.pitch<=35*Math.PI/180)) bad(s.id,'high pitch');
      } else {
        const q=checker(r.eye[0],r.eye[2]);if (!q.ok) bad(s.id,key+' '+q.reasons.join(','));
        if (named?.length) {
          const n=nearestRoad(r.eye[0],r.eye[2],named);
          if(n.distance>25)bad(s.id,key+' road distance');
          if(key==='walk'&&n.distance<roadHW(n.road))bad(s.id,'walk inside carriageway');
        }
        if (key==='walk' && (c.eyeAboveGround!==1.6 || Math.abs(c.pitch)>.1 || c.fov!==62)) bad(s.id,'walk posture');
        if (key==='bike') {const r0=nearestRoad(r.target[0],r.target[2],roads);if(r0.distance>roadHW(r0.road))bad(s.id,'bike target outside road');}
        if (key==='bike' && (c.targetAboveGround!==2.2 || c.pitch!==.30 || c.dist!==10)) bad(s.id,'bike posture');
      }
    }
  }
  return problems;
}
export function renderProfile(json, render, env) {
  if (!['box','host'].includes(env)||!json.renders[render]) throw Error('Unknown environment/render');
  const {box,...p}=json.renders[render]; return {...p,...(env==='box'?box:{})};
}
export function bootUrl(json, render, {flags='',env='box',port=18270}={}) {
  if (env==='host' && !(port>=18270 && port<=18279)) throw Error('Host port must be 18270–18279');
  const p=renderProfile(json,render,env), q=new URLSearchParams(json.boot.params);
  for (const [k,v] of Object.entries(p.params)) q.set(k,String(v));
  for (const [k,v] of new URLSearchParams(flags.replace(/^\?/,''))) {
    if (k!=='gfx2') throw Error('Only gfx2 may be passed with --flags'); q.set(k,v);
  }
  return 'http://127.0.0.1:'+port+'/index.html?'+q;
}
export function imageName(scene,cond,cam,label) {
  const parts=[typeof scene==='string'?scene:scene.id,cond,cam];
  if (parts.some(p=>!/^[-\w]+$/.test(p)) || label && !/^[-\w]+$/.test(label)) throw Error('Unsafe image name');
  return parts.join('_')+'.png';
}
export function mulberry32(seed) { let a=seed>>>0;return()=>{let t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}; }
