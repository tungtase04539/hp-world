#!/usr/bin/env node
/** Deterministic school tour and native, leased-GPU acceptance probes. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {SCHOOLS, SCHOOL_ANCHORS} from '../../js/schools/data.js';

const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const round = v => Math.round(v * 1e6) / 1e6 || 0;
function polygonArea(school) {
  if (school.synth === 2) return 0;
  const p = school.poly || [];
  let twice = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    twice += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(twice) / 2;
}
function roadPoint(gate, road = []) {
  let best, bestDistance = Infinity;
  for (let i = 1; i < road.length; i++) {
    const [ax, az] = road[i - 1], [bx, bz] = road[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((gate.x - ax) * dx + (gate.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const point = {x: ax + t * dx, z: az + t * dz}, d = distance(point, gate);
    if (d < bestDistance) {best = point; bestDistance = d;}
  }
  return best;
}
function stopFor(id, lv, school, gate = school.gate) {
  const target = {x: round(gate.x), z: round(gate.z)}, point = roadPoint(target, school.road);
  let dx = point ? point.x - target.x : 0, dz = point ? point.z - target.z : 0;
  const length = Math.hypot(dx, dz);
  if (length > 1e-6) {dx /= length; dz /= length;}
  else {dx = Math.sin(school.gate.th || 0); dz = Math.cos(school.gate.th || 0);}
  const camera = metres => {
    const x = round(target.x + dx * metres), z = round(target.z + dz * metres);
    return {x, z, yaw: round(Math.atan2(target.x - x, target.z - z)), pitch: 0, height: 1.6};
  };
  return {id, lv, schoolId: school.id, gate: target, near: camera(18), far: camera(80)};
}

export function tourStops(schools, anchors) {
  const core = schools.filter(s => s.zone === 'core' && Math.hypot(s.gate.x, s.gate.z) <= 1500)
    .slice().sort((a, b) => order(a.id, b.id));
  const levels = [...new Set(core.map(s => s.lv))].sort(order);
  const stops = levels.map(lv => {
    const school = core.filter(s => s.lv === lv).sort((a, b) => polygonArea(b) - polygonArea(a) || order(a.id, b.id))[0];
    return stopFor(lv, lv, school);
  });
  // A maximum fixed-radius cover has a centre at an input point or at an
  // intersection of two radius-150 circles. Include both intersections, then
  // choose the closest-to-origin maximum for a stable, in-bounds tour pose.
  const centres = core.map(s => ({x: s.gate.x, z: s.gate.z}));
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) {
    const a = core[i].gate, b = core[j].gate, d = distance(a, b);
    if (d <= 1e-8 || d > 300) continue;
    const mid = {x: (a.x + b.x) / 2, z: (a.z + b.z) / 2}, h = Math.sqrt(Math.max(0, 150 ** 2 - d ** 2 / 4));
    for (const sign of [-1, 1]) centres.push({x: mid.x - sign * (b.z - a.z) / d * h, z: mid.z + sign * (b.x - a.x) / d * h});
  }
  const ranked = centres.filter(p => Math.hypot(p.x, p.z) <= 1500).map(gate => ({gate,
    count: core.filter(s => distance(s.gate, gate) <= 150 + 1e-6).length})).sort((a, b) =>
    b.count - a.count || Math.hypot(a.gate.x, a.gate.z) - Math.hypot(b.gate.x, b.gate.z) || a.gate.x - b.gate.x || a.gate.z - b.gate.z);
  if (ranked[0]?.count >= 2) {
    const gate = ranked[0].gate;
    const school = core.slice().sort((a, b) => distance(a.gate, gate) - distance(b.gate, gate) || order(a.id, b.id))[0];
    stops.push(stopFor('cluster', 'cluster', school, gate));
  }
  const anchor = anchors.find(a => a.id === 'thcsnq');
  if (anchor) stops.push(stopFor('thcsnq', 'anchor', anchor));
  return stops;
}

export function viewsFor(stops) {
  const chosen = ['cluster', 'thpt', 'voc', ...stops.map(s => s.id)];
  const unique = [...new Set(chosen)].map(id => stops.find(s => s.id === id)).filter(Boolean).slice(0, 3);
  return unique.map(stop => ({id: 'sc_' + stop.id, kind: 'golden', camera: {...stop.near}, conditions: {hour: 10}}));
}

/** Runtime alternatives; the committed tour/performance cameras remain canonical. */
export function poseCandidates(stop, kind) {
  if (!['near', 'far', 'over'].includes(kind)) throw new TypeError('Pose kind must be near, far or over');
  const gate = stop.gate, target = stop.overTarget || gate;
  const nearLength = gate && stop.near ? distance(stop.near, gate) : 0;
  const roadNormal = nearLength ? {x:(stop.near.x-gate.x)/nearLength,z:(stop.near.z-gate.z)/nearLength} : null;
  const overview = (d, height, angle = 0) => {
    const nx=roadNormal.x*Math.cos(angle)-roadNormal.z*Math.sin(angle),nz=roadNormal.x*Math.sin(angle)+roadNormal.z*Math.cos(angle);
    const x=round(gate.x+nx*d),z=round(gate.z+nz*d);
    return {x,z,height,yaw:round(Math.atan2(target.x-x,target.z-z)),pitch:round(Math.atan2(height-1.5,Math.hypot(target.x-x,target.z-z)))};
  };
  const canonical = kind === 'over' ? roadNormal && overview(30,12) : stop[kind];
  if (!canonical || !gate) return [];
  const length = distance(canonical, gate) || 1;
  const normal = {x:(canonical.x-gate.x)/length,z:(canonical.z-gate.z)/length};
  const tangent = {x:normal.z,z:-normal.x}, result = [], keys = new Set();
  const add = camera => {
    if (Math.hypot(camera.x,camera.z) > 1588) return;
    const key = [camera.x,camera.z,camera.height].join('/');
    if (keys.has(key) || result.length >= 48) return;
    keys.add(key);
    const dx = round(camera.x-canonical.x), dz = round(camera.z-canonical.z), dy = round(camera.height-canonical.height);
    result.push({...camera,kind,delta:{dx,dz,dy,dist:round(Math.hypot(dx,dz,dy))}});
  };
  add({...canonical});
  if (kind === 'near') {
    for (const d of [18,14,22,26,12,30]) for (const lateral of [0,3,-3,6,-6,9,-9]) {
      const x = round(gate.x+normal.x*d+tangent.x*lateral), z = round(gate.z+normal.z*d+tangent.z*lateral);
      if (Math.hypot(x-gate.x,z-gate.z)>30+1e-6) continue;
      add({x,z,height:1.6,yaw:round(Math.atan2(gate.x-x,gate.z-z)),pitch:0});
    }
  } else if (kind === 'over') {
    // Stratify distance, heading and height before the 48-pose ceiling. A
    // reversed heading also supplies an in-radius fallback at boundary gates.
    const headings=[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI,3*Math.PI/4,-3*Math.PI/4];
    for(const [di,d] of [30,24,18,36,42,48].entries())for(const [hi,angle] of headings.entries())
      add(overview(d,[12,18,24][(di+Math.floor(hi/2))%3],angle));
  } else {
    // Cycle direction and height before increasing distance so the 48-pose
    // ceiling still covers both road tangents, the normal and every distance.
    const school = SCHOOLS.find(s=>s.id===stop.schoolId)||SCHOOL_ANCHORS.find(s=>s.id===stop.schoolId);
    const th=stop.gate.th??school?.gate.th;
    const gateNormal=Number.isFinite(th)?{x:Math.sin(th),z:Math.cos(th)}:normal;
    const directions = [gateNormal,tangent,{x:-tangent.x,z:-tangent.z}],distances=[80,70,90,60,100,120],heights=[1.6,6,12];
    const far=(d,height,n)=>{
      const x=round(gate.x+n.x*d),z=round(gate.z+n.z*d);
      add({x,z,height,yaw:round(Math.atan2(gate.x-x,gate.z-z)),pitch:round(Math.atan2(height-1.5,d))});
    };
    // Cover every distance/height and all directions before filling the grid.
    for(const [di,d] of distances.entries())for(const [hi,height] of heights.entries())far(d,height,directions[(di+hi)%3]);
    for(const d of distances)for(const height of heights)for(const n of directions)far(d,height,n);
  }
  return result;
}

/** Probe is synchronous and supplied by the caller; no scene/browser dependency. */
export function pickPose(cands, probe) {
  if (!cands.length) return {camera:null,clearView:false,hitOwner:'radius',tries:[]};
  const tries=[];
  for (const [index,camera] of cands.entries()) {
    const result=probe(camera,index); tries.push({camera,result});
    if (result?.clear === true) return {...result,camera,clearView:true,tries};
  }
  return {...tries[0].result,camera:cands[0],clearView:false,tries};
}

export function shotVerdict(facts) {
  const checks={clearView:facts.clearView===true,coach:facts.coachVisible===false,
    luma:Number.isFinite(facts.lumaStddev)&&facts.lumaStddev>=4,
    tier:Number.isInteger(facts.tier)&&facts.tier===facts.requestedTier,console:Array.isArray(facts.errors)&&facts.errors.length===0,
    http:(facts.failedResponses||[]).length===0,
    visible:facts.anchorExempt===true||facts.visibleSchoolObjects>0,
    decor:facts.decor==='on'?facts.decorInstances>0:facts.decor==='off'&&facts.decorInstances===0,
    font:facts.vietnameseFontLoaded===true,context:(facts.contextLosses??0)===0};
  const failed=Object.keys(checks).filter(k=>!checks[k]);
  return {pass:failed.length===0,why:!checks.clearView?'blocked:'+(facts.hitOwner||'unknown'):failed.join(','),checks};
}

export function sweepVerdict(row, tier) {
  return row.shot?.pass === true && Object.values(row.checklist).every(c=>['PASS','NA'].includes(c.status)) &&
    (tier !== 3 || row.over?.pass === true);
}

/** Full coverage is deliberately separate from the stable perf-view selection. */
export function sweepStops(schools, anchors) {
  return [...schools.filter(s=>s.zone==='core').map(s=>({...stopFor(s.id,s.lv,s),anchor:false})),
    ...anchors.map(s=>({...stopFor(s.id,'anchor',s),anchor:true}))].sort((a,b)=>order(a.schoolId,b.schoolId));
}

export function captureFlags(mode) {
  // Citygen's supported diagnostic switch retains CPU triangles for raycasting.
  return ['all','shots'].includes(mode) ? '&fabfree=0' : '';
}

export function coachInit() {
  try {localStorage.setItem('hp3d.coach.enabled', 'off');} catch {}
  const install=()=>{
    if (document.getElementById('sc08-coach-off')) return;
    const style=document.createElement('style'); style.id='sc08-coach-off';
    style.appendChild(document.createTextNode('#coach-overlay,#resident-coach,[class*="lean-coach"]{display:none!important}'));
    (document.head||document.documentElement)?.appendChild(style);
  };
  if (document.documentElement) install();
  document.addEventListener('DOMContentLoaded',install,{once:true});
}

function json(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
function safeError(value, root, out) {
  return String(value).replaceAll(root, '<checkout>').replaceAll(out, '<output>')
    .replace(/https?:\/\/[^\s)"']+/g, text => {try {return new URL(text).pathname;} catch {return '<url>';}})
    .replace(/(^|[\s("'=])(?:\/[\w./~:@%+ -]+|[a-z]:[\\/][^\n"')]+)/gi, '$1<path>');
}
async function setPose(page, camera, hour) {
  await page.evaluate(async ({camera: c, hour}) => {
    const h = globalThis.__hp, {groundHeight} = await import('/js/terrain.js');
    h.setTime(hour / 24); h.weather?.force('clear', true); h.camOcclusion(false); h.aerialOff();
    h.traffic?.setEnabled?.(false); h.teleport(c.x, c.z, c.yaw, c.pitch, .1); h.player.group.visible = false;
    globalThis.__sc08Camera?.();
    globalThis.__sc08Camera = h.hooks.on('camera', () => {
      const y = groundHeight(c.x, c.z) + c.height;
      h.camera.position.set(c.x, y, c.z);
      h.camera.lookAt(c.x + Math.sin(c.yaw), y - Math.tan(c.pitch), c.z + Math.cos(c.yaw));
    });
  }, {camera, hour});
  await page.waitForTimeout(2500);
}
async function sceneFacts(page) {
  return page.evaluate(async () => {
    const h = globalThis.__hp, T = await import('/lib/three.module.js');
    h.scene.updateMatrixWorld(true); h.camera.updateMatrixWorld(true);
    const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(h.camera.projectionMatrix, h.camera.matrixWorldInverse));
    let visibleSchoolObjects = 0, decorInstances = 0;
    const decorNames = ['lmp_school_decor_banner', 'lmp_school_decor_bunting'];
    h.scene.traverseVisible(object => {
      if (!object.isMesh || !/^lmp_school_/.test(object.name) || object.material?.visible === false) return;
      if (object.isInstancedMesh && !object.count) return;
      let visible = false;
      if (object.isInstancedMesh) {
        object.geometry.computeBoundingBox();
        for (let i = 0; i < object.count; i++) {
          const matrix = new T.Matrix4(); object.getMatrixAt(i, matrix); matrix.premultiply(object.matrixWorld);
          const box = object.geometry.boundingBox.clone().applyMatrix4(matrix);
          if (frustum.intersectsBox(box)) {visible = true; if (decorNames.includes(object.name)) decorInstances++;}
        }
      } else visible = frustum.intersectsObject(object);
      if (visible) visibleSchoolObjects++;
    });
    const faces = [...document.fonts].filter(face => /Be Vietnam Pro/i.test(face.family)).map(face =>
      ({family: face.family, status: face.status, unicodeRange: face.unicodeRange, weight: face.weight}));
    const covers = range => {
      const intervals = range.split(',').map(part => {
        const m = /^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i.exec(part.trim());
        return m ? [parseInt(m[1].replace(/\?/g, '0'), 16), parseInt(m[2] || m[1].replace(/\?/g, 'f'), 16)] : [0, -1];
      }).sort((a, b) => a[0] - b[0]);
      let next = 0x1ea0;
      for (const [a, b] of intervals) {if (a > next) break; if (b >= next) next = b + 1;}
      return next > 0x1ef9;
    };
    return {tier: h.tier, gpu: h.gpu, visibleSchoolObjects, decorInstances, fonts: faces,
      vietnameseFontLoaded: faces.some(f => f.status === 'loaded' && covers(f.unicodeRange)),
      coachVisible: [...document.querySelectorAll('#coach-overlay,#resident-coach,[class*=\"lean-coach\"]')].some(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)!==0&&r.width>0&&r.height>0;}),
      stats: h.world.schools?.stats() ?? null, debug: h.world.schools?.debug() ?? null,
      contextLosses: globalThis.__sc08ContextLosses || 0};
  });
}
/** Raycaster sees the actual visible mesh and instance transforms, never just a frustum. */
export async function probePoses(page, stop, cameras, planned = null, checklist = false, stopAtClear = false) {
  const auditNames=checklist?[...new Set([...fs.readFileSync(new URL('../../tests/schools/sc07r_legacy.test.mjs',import.meta.url),'utf8').matchAll(/\"name\":\"([^\"]+)\"/g)].map(m=>m[1]))]:[];
  return page.evaluate(async ({stop,cameras,p,checklist,auditNames,stopAtClear}) => {
    const h=__hp,T=await import('/lib/three.module.js'),{groundHeight}=await import('/js/terrain.js');
    h.scene.updateMatrixWorld(true); h.camera.updateMatrixWorld(true);
    const owner=o=>{for(let a=o;a;a=a.parent)if(a.name)return a.name;return '(unnamed)';};
    const ancestry=o=>{const a=[];for(let n=o;n;n=n.parent)a.push(n.name||'');return a.join(' ');};
    const klass=name=>/tree|leaf|leaves|foliage|bush|grass|veg/i.test(name)?'veg':/^lmp_school_/.test(name)?'school':/gate|cong|sign|bien|truong|school|lhp_|tvo_/i.test(name)?'legacy':/terrain|ground|road|water/i.test(name)?'terrain':/build|real_|rb_|house|wall|roof|prop/i.test(name)?'building':'other';
    const meshes=[];
    h.scene.traverseVisible(o=>{
      if(!o.isMesh||o.isInstancedMesh&&!o.count)return;
      const names=ancestry(o);
      if(/sky|player|particle|nq-player/i.test(names))return;
      for(let a=o;a;a=a.parent)if(a===h.player?.group)return;
      if((Array.isArray(o.material)?o.material:[o.material]).every(m=>m?.visible===false))return;
      // Streaming changes count/matrices without necessarily refreshing the
      // cached instance sphere used by Three's Raycaster.
      if(o.isInstancedMesh&&o.instanceMatrix.array)o.computeBoundingSphere();
      meshes.push(o);
    });
    const ray=new T.Raycaster(),gate=p?.gate||stop.gate,gy=groundHeight(gate.x,gate.z);
    const rayMeshes=new Map();
    for(const o of meshes){
      if(!o.geometry.attributes.position?.array&&!o.geometry.attributes.position?.data?.array)throw Error('QA ray geometry unavailable: '+owner(o));
      if(o.isInstancedMesh&&!o.instanceMatrix.array){
        const a=o.instanceMatrix,data=a.data,copy=new Float32Array(o.count*16);
        if(!data?.array)throw Error('QA instance geometry unavailable: '+owner(o));
        for(let i=0;i<o.count;i++)for(let j=0;j<16;j++)copy[i*16+j]=data.array[i*data.stride+a.offset+j];
        const proxy=new T.InstancedMesh(o.geometry,o.material,o.count);proxy.name=owner(o);proxy.instanceMatrix=new T.InstancedBufferAttribute(copy,16);proxy.matrixWorld.copy(o.matrixWorld);proxy.computeBoundingSphere();rayMeshes.set(o,proxy);
      }else rayMeshes.set(o,o);
    }
    const n={x:Math.sin(gate.th||0),z:Math.cos(gate.th||0)};
    const target=new T.Vector3(gate.x,gy+1.5,gate.z);
    // Locate the painted instance once. Use its actual transform for both
    // screen bounds and all six rays, including the geometry's .45 m offset.
    let signMatrix=null,signInstance=null,nearest=Infinity;
    const signMesh=meshes.find(m=>m.name==='lmp_school_signs');
    if(signMesh){const mesh=rayMeshes.get(signMesh);for(let i=0;i<mesh.count;i++){
      const matrix=new T.Matrix4();mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
      if(Math.abs(matrix.determinant())<1e-10)continue;
      const centre=new T.Vector3(0,0,.45).applyMatrix4(matrix),d=Math.hypot(centre.x-gate.x,centre.z-gate.z);
      if(d>2||d>=nearest)continue;nearest=d;signMatrix=matrix;signInstance=i;
    }}
    // Generic geometry fixtures without a plan retain a virtual plate. Real
    // planned schools require the painted instance; a missing one fails closed.
    if(!signMatrix&&!p&&!stop.anchor)signMatrix=new T.Matrix4().compose(new T.Vector3(gate.x,gy+(gate.h||3.6)+.1,gate.z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),gate.th??Math.atan2(h.camera.position.x-gate.x,h.camera.position.z-gate.z)),new T.Vector3(gate.w||8,.7,1));
    const signPoints=signMatrix?[-.5,.5].flatMap(y=>[-.5,0,.5].map(x=>new T.Vector3(x,y,.45).applyMatrix4(signMatrix))):[];
    const plateFor=(c,from)=>{
      if(!signMatrix)return null;
      const camera=h.camera.clone();camera.position.copy(from);
      if(Number.isFinite(c.yaw))camera.lookAt(c.x+Math.sin(c.yaw),from.y-Math.tan(c.pitch||0),c.z+Math.cos(c.yaw));
      camera.updateMatrixWorld(true);
      const points=[0,2,5,3].map(i=>signPoints[i].clone().project(camera));
      const width=globalThis.innerWidth||1280,height=globalThis.innerHeight||720;
      const xs=points.map(v=>(v.x+1)*width/2),ys=points.map(v=>(1-v.y)*height/2);
      const left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys);
      const normal=new T.Vector3(0,0,1).transformDirection(signMatrix),centre=new T.Vector3(0,0,.45).applyMatrix4(signMatrix);
      return {instanceId:signInstance,source:signMesh?'painted-instance':'geometry-fixture',heightPx:bottom-top,widthPx:right-left,
        frontFacing:normal.dot(from.clone().sub(centre))>0,
        inFrame:points.every(v=>v.z>=-1&&v.z<=1)&&left>=0&&top>=0&&right<=width&&bottom<=height,
        clip:{x:Math.max(0,Math.floor(left)-4),y:Math.max(0,Math.floor(top)-4),width:Math.max(1,Math.min(width-Math.max(0,Math.floor(left)-4),Math.ceil(right-left)+8)),height:Math.max(1,Math.min(height-Math.max(0,Math.floor(top)-4),Math.ceil(bottom-top)+8))}};
    };
    const hits=(origin,direction,far,list=meshes,near=.02)=>{
      ray.set(origin,direction);ray.near=near;ray.far=far;const intersections=[];
      for(const source of list){
        const o=rayMeshes.get(source);
        if(o.isInstancedMesh)T.InstancedMesh.prototype.raycast.call(o,ray,intersections);
        else if(o.isSkinnedMesh)T.SkinnedMesh.prototype.raycast.call(o,ray,intersections);
        else T.Mesh.prototype.raycast.call(o,ray,intersections);
      }
      return intersections.sort((a,b)=>a.distance-b.distance).filter(hit=>{
      const m=Array.isArray(hit.object.material)?hit.object.material[hit.face?.materialIndex||0]:hit.object.material;
      return m?.visible!==false&&!(m?.transparent&&m.opacity===0);
    });};
    const describe=hit=>hit?{hitOwner:owner(hit.object),hitClass:klass(owner(hit.object)),hitDist:hit.distance,instanceId:hit.instanceId??null}:{hitOwner:null,hitClass:null,hitDist:null};
    const sight=(origin,to)=>{
      const d=origin.distanceTo(to),first=hits(origin,to.clone().sub(origin).normalize(),d+.1)[0];
      return {clear:!first||klass(owner(first.object))==='school'||first.distance>=d-1,targetDist:d,...describe(first)};
    };
    const results=[];
    for(const c of cameras){
      const from=new T.Vector3(c.x,groundHeight(c.x,c.z)+c.height,c.z);
      const upDirection=new T.Vector3(0,1,0);
      // A front-sided roof must also reject an interior camera underneath it.
      const above=[...hits(from,upDirection,40,meshes,0),...hits(from.clone().addScaledVector(upDirection,40),new T.Vector3(0,-1,0),40,meshes,0).map(hit=>({...hit,distance:40-hit.distance}))].sort((a,b)=>a.distance-b.distance);
      const up=above.find(hit=>klass(owner(hit.object))!=='veg');
      const circle=(h.world.colliders||[]).find(cir=>Math.hypot(c.x-cir.x,c.z-cir.z)<cir.r+.5);
      const landmark=!!h.world.landmarkHit?.(c.x,c.z,.5);
      const gateRay=sight(from,target),plate=plateFor(c,from);
      const rays=stop.anchor?[]:signPoints.map(point=>({point:{x:point.x,y:point.y,z:point.z},...sight(from,point)}));
      const clearCount=rays.filter(r=>r.clear).length,firstBlocked=rays.find(r=>!r.clear);
      const signRay=stop.anchor?null:{rays,clearCount,plate,
        clear:rays.length===6&&clearCount>=5&&plate?.inFrame===true&&plate.frontFacing&&plate.heightPx>=24,
        ...(firstBlocked?{hitOwner:firstBlocked.hitOwner,hitClass:firstBlocked.hitClass,hitDist:firstBlocked.hitDist,instanceId:firstBlocked.instanceId}:
          {hitOwner:!plate?'missing-sign-plate':!plate.inFrame?'sign-out-of-frame':!plate.frontFacing?'sign-back-face':plate.heightPx<24?'sign-under-24px':null,hitClass:'school',hitDist:null})};
      const valid=!landmark&&!circle&&!up;
      const blocked=up?describe(up):circle?{hitOwner:'world-circle',hitClass:'other',hitDist:0,circle:{x:circle.x,z:circle.z,r:circle.r}}:landmark?{hitOwner:'landmarkHit',hitClass:'building',hitDist:0}:!gateRay.clear?gateRay:signRay&&!signRay.clear?signRay:gateRay;
      const result={...blocked,clear:valid&&gateRay.clear&&(stop.anchor||signRay.clear),cameraValid:valid,landmark,circle:circle?{x:circle.x,z:circle.z,r:circle.r}:null,overhead:up?describe(up):null,gateRay,signRay};
      results.push(result);if(stopAtClear&&result.clear)break;
    }
    if(!checklist)return results;
    const c=cameras[0],origin=new T.Vector3(c.x,groundHeight(c.x,c.z)+c.height,c.z);
    const toPoint=(x,z,height)=>sight(origin,new T.Vector3(x,groundHeight(x,z)+height,z));
    const fence=(p?.fence||[]).map(f=>{
      const a=f.a||f.slice?.(0,2),b=f.b||f.slice?.(2,4);
      return a&&b?{point:{x:(a[0]+b[0])/2,z:(a[1]+b[1])/2},...toPoint((a[0]+b[0])/2,(a[1]+b[1])/2,1)}:null;
    }).filter(Boolean);
    const blocks=(p?.blocks||[]).map(b=>{
      const ring=b.ring,points=Array.from({length:ring.length/2},(_,i)=>({x:ring[2*i],z:ring[2*i+1]}));
      let twice=0,x=0,z=0;
      for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],cross=a.x*b.z-b.x*a.z;twice+=cross;x+=(a.x+b.x)*cross;z+=(a.z+b.z)*cross;}
      const centre=Math.abs(twice)>1e-8?{x:x/(3*twice),z:z/(3*twice)}:points[0];
      return {point:centre,...toPoint(centre.x,centre.z,(b.h||3)/2)};
    });
    const duplicates=[];
    // SC07R audit owners also cover generic legacy names which lack 'school'.
    const legacy=/gate|cong|sign|bien|truong|school|lhp_|tvo_|nvt_|saomai|thcsnq|thcstp|w1_dongbac_gate044/i;
    const seen=new Set();
    for(const m of meshes){
      const name=owner(m);if(/^lmp_school_/.test(name)||!legacy.test(name)&&!auditNames.some(n=>ancestry(m).split(' ').includes(n)))continue;
      const add=(box,instanceId)=>{const q=box.clampPoint(new T.Vector3(gate.x,box.min.y,gate.z),new T.Vector3());if(Math.hypot(q.x-gate.x,q.z-gate.z)>15)return;const key=m.uuid+'/'+instanceId;if(!seen.has(key)){seen.add(key);duplicates.push({owner:name,instanceId,box:{min:box.min.toArray(),max:box.max.toArray()}});}};
      if(m.isInstancedMesh){m.geometry.computeBoundingBox();for(let i=0;i<m.count;i++){const matrix=new T.Matrix4();m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld);add(m.geometry.boundingBox.clone().applyMatrix4(matrix),i);}}
      else add(new T.Box3().setFromObject(m),null);
    }
    const corridor={samples:0,hits:[]};
    if(!stop.anchor){
      const road=stop.roadPoint,projection=road?Math.max(3,(road.x-gate.x)*n.x+(road.z-gate.z)*n.z-(stop.roadHalfWidth||0)):3;
      const steps=Math.ceil((projection+4)/.1);
      for(let step=0;step<=steps;step++)for(const side of [-.4,0,.4]){
        const d=step===steps?-4:projection-step*.1;
        const x=gate.x+n.x*d+n.z*side,z=gate.z+n.z*d-n.x*side;
        const landmark=!!h.world.landmarkHit(x,z,.4),circles=(h.world.colliders||[]).filter(c=>Math.hypot(x-c.x,z-c.z)<c.r+.4);
        corridor.samples++;if(landmark||circles.length)corridor.hits.push({x,z,d,side,landmark,circles:circles.map(c=>({x:c.x,z:c.z,r:c.r}))});
      }
    }
    const plate=results[0]?.signRay?.plate||null;
    return {probe:results[0],fence,blocks,yard:p?.yard||null,flag:p?.flag?toPoint(p.flag.x,p.flag.z,p.flag.h):null,duplicates,corridor,plate};
  },{stop,cameras,p:planned,checklist,auditNames,stopAtClear});
}

async function settleSchool(page, stop) {
  if(stop.anchor){await page.waitForTimeout(8000);return {ready:true,anchor:true,waitMs:8000};}
  const started=Date.now();let previous=null,last=null;
  while(Date.now()-started<30000){
    last=await page.evaluate(id=>{
      const s=__hp.world.schools;return {resident:s?.resident()||[],stats:s?.stats()||null,debug:s?.debug()||null,id};
    },stop.schoolId);
    const current=JSON.stringify(last.stats);
    if(last.resident.includes(stop.schoolId)&&last.debug?.signSlots>=1&&previous===current)return {...last,ready:true,waitMs:Date.now()-started};
    previous=current;await page.waitForTimeout(500);
  }
  return {...last,ready:false,why:'not resident',waitMs:Date.now()-started};
}

async function resolvedPose(page, stop, kind, planned) {
  const candidates=poseCandidates(stop,kind);
  // The probe moves no camera/player. A single scene snapshot stops at the
  // first clear candidate; an all-blocked result retains every attempt.
  const results=await probePoses(page,stop,candidates,planned,false,true);
  return pickPose(candidates,(_c,i)=>results[i]);
}

async function capture(g,out,file,stop,kind,hour,planned,report,decor='on',selection=null) {
  selection ||= await resolvedPose(g.pg,stop,kind,planned);
  const camera=selection.camera||stop[kind];
  await setPose(g.pg,camera,hour);
  const live=(await probePoses(g.pg,stop,[camera],planned))[0],facts=await sceneFacts(g.pg);
  const buffer=await g.pg.screenshot({path:path.join(out,file),timeout:30000});
  const luma=await g.pg.evaluate(async base64=>{
    const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
    let sum=0,squares=0;for(let i=0;i<data.length;i+=4){const y=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];sum+=y;squares+=y*y;}
    const n=data.length/4;return Math.sqrt(Math.max(0,squares/n-(sum/n)**2));
  },buffer.toString('base64'));
  const errors=g.errors.map(e=>safeError(e,report.root,out));
  const row={file,stop:stop.id,schoolId:stop.schoolId,kind,hour,...facts,lumaStddev:luma,
    clearView:selection.clearView&&live.clear,hitOwner:live.clear?selection.hitOwner:live.hitOwner,
    hitClass:live.hitClass,hitDist:live.hitDist,pose:camera,delta:camera.delta||{dx:0,dz:0,dy:0,dist:0},selection,live,
    requestedTier:report.requestedTier,decor,errors,failedResponses:[...g.failedResponses],anchorExempt:stop.anchor||stop.id==='thcsnq'&&decor==='off'};
  Object.assign(row,shotVerdict(row));return row;
}

const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function imageIndex(out,rows) {
  fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>School QA</title><style>body{background:#222;color:#eee;font:16px sans-serif}article{break-inside:avoid;margin:16px 0}img{max-width:100%}pre{white-space:pre-wrap}section{display:grid;grid-template-columns:1fr 1fr;gap:12px}</style>'+rows.map(s=>`<article><h2>${escapeHTML(s.id||s.stop)}: ${s.pass?'PASS':'FAIL'}</h2><section>${(s.images||[s.file]).filter(Boolean).map(f=>`<a href="${escapeHTML(f)}"><img src="${escapeHTML(f)}"></a>`).join('')}</section>${s.crop?`<img src="${escapeHTML(s.crop)}" alt="2x sign crop">`:''}<pre>${escapeHTML(JSON.stringify(s.checklist||{why:s.why,delta:s.delta,hitOwner:s.hitOwner},null,2))}</pre></article>`).join(''));
}

async function reviewPages(g,out,rows) {
  const page=await g.ctx.newPage(),pages=[];
  try{
    await page.setViewportSize({width:1440,height:1500});
    for(let i=0;i<rows.length;i+=6){
      const tiles=rows.slice(i,i+6),file=`review_${String(pages.length+1).padStart(2,'0')}.png`;
      const html='<style>body{margin:0;background:#ddd;font:18px sans-serif}main{display:grid;grid-template-columns:1fr 1fr;gap:8px}figure{margin:0;padding:6px}img{width:100%}label{display:block}</style><main>'+tiles.map(s=>'<figure><label>'+escapeHTML(s.id)+'</label>'+(s.images?.length?s.images.map(f=>'<img src="data:image/png;base64,'+fs.readFileSync(path.join(out,f)).toString('base64')+'">').join(''):'<p>'+escapeHTML(s.reason||'No image')+'</p>')+(s.crop?'<img style="width:auto;max-width:100%;max-height:145px" src="data:image/png;base64,'+fs.readFileSync(path.join(out,s.crop)).toString('base64')+'">':'')+'</figure>').join('')+'</main>';
      await page.setContent(html);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      await page.screenshot({path:path.join(out,file),fullPage:true,timeout:30000});pages.push({file,schools:tiles.map(s=>s.id)});
    }
  }finally{await page.close();}
  const file=path.join(out,'visual-review.json');
  // Preserve human/agent decisions if a completed run is reopened.
  if(!fs.existsSync(file))json(file,{status:'PENDING',method:'Agent must view every tile; pages contain at most six schools',pages,schools:rows.map(s=>({id:s.id,images:s.images||[],crop:s.crop||null,verdict:'UNMEASURED',items:{},evidence:[],reason:'awaiting image review'}))});
}

async function cropSign(page,out,file,clip) {
  const png=await page.screenshot({clip,timeout:30000});
  const scaled=await page.evaluate(async b64=>{
    const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();const c=document.createElement('canvas');c.width=image.width*2;c.height=image.height*2;
    const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/png').split(',')[1];
  },png.toString('base64'));
  fs.writeFileSync(path.join(out,file),Buffer.from(scaled,'base64'));
}

async function sweep(g,out,tier,report,save) {
  fs.mkdirSync(out,{recursive:true});await g.cleanUI();await g.pg.evaluate(()=>document.fonts.ready);
  const {plan}=await import('../../js/schools/plan.js');
  const names=JSON.parse(fs.readFileSync(new URL('../../content/schools/names.json',import.meta.url),'utf8'));
  const stops=sweepStops(SCHOOLS,SCHOOL_ANCHORS);
  report.coreCount=stops.filter(s=>!s.anchor).length;report.anchorCount=stops.filter(s=>s.anchor).length;report.expectedCount=stops.length;
  const itemNames=['gate','sign','realName','noLogo','fence','osmBlocks','yard','flagpole','noLegacyDuplicate','corridor'];
  for(const stop of stops){
    const school=SCHOOLS.find(s=>s.id===stop.schoolId),p=stop.anchor?null:plan(school,tier);
    const row={id:stop.schoolId,anchor:stop.anchor,lv:stop.lv,synth:school?.synth,gate:stop.gate,expectedName:names[stop.schoolId]?.vi||null,images:[],checklist:{},pass:false};
    const mark=(item,pass,evidence,reason)=>row.checklist[item]={status:pass?'PASS':'FAIL',evidence,reason};
    if(Math.hypot(stop.gate.x,stop.gate.z)>1584){
      row.reason='outside PLAY_RADIUS';for(const item of itemNames)mark(item,false,'data.js gate radius',row.reason);
    }else{
      await setPose(g.pg,stop.near,10);row.settle=await settleSchool(g.pg,stop);
      if(!row.settle.ready){row.reason='not resident';for(const item of itemNames)mark(item,false,'resident()/debug()/stats()',row.reason);}
      else{
        const shot=await capture(g,out,stop.id+'_near_10.png',stop,'near',10,p,report);
        row.images.push(shot.file);report.shots.push(shot);row.shot=shot;
        const extended={...stop,roadPoint:school?roadPoint(school.gate,school.road):null,roadHalfWidth:school?.roads?.[0]?.[4]||0};
        row.facts=await probePoses(g.pg,extended,[shot.pose],p,true);
        const facts=row.facts,proof=shot.file+'; sweep.json facts';
        mark('gate',shot.clearView&&facts.probe.gateRay.clear,proof,shot.why||'gate ray clear');
        if(stop.anchor){
          for(const item of itemNames.filter(i=>i!=='gate'))mark(item,false,proof,'manual image review required for legacy anchor');
        }else{
          const signOK=shot.clearView&&facts.probe.signRay?.clear&&facts.plate?.inFrame&&facts.plate.heightPx>=24;
          mark('sign',signOK,proof,`plate ${facts.plate?.heightPx??0} px; minimum 24 px`);
          if(facts.plate?.inFrame){row.crop=stop.id+'_sign_2x.png';await cropSign(g.pg,out,row.crop,facts.plate.clip);row.checklist.sign.evidence+='; '+row.crop;}
          for(const item of ['realName','noLogo'])mark(item,false,row.crop||proof,'manual comparison with names.json vi and G4 policy required');
          for(const [item,parts,allowed] of [['fence',facts.fence,school.synth===2],['osmBlocks',facts.blocks,school.synth!==0]]){
            if(!parts.length&&allowed)row.checklist[item]={status:'NA',evidence:'plan()',reason:school.synth===2?'gate-only synth 2 has no campus part':'synthetic campus has no OSM block'};
            else mark(item,parts.length>0&&parts.some(x=>x.clear),proof,parts.length+' plan parts; at least one ray clear required');
          }
          if(!p.yard&&school.synth===2)row.checklist.yard={status:'NA',evidence:'plan()',reason:'gate-only synth 2 has no yard'};
          else mark('yard',!!p.yard&&p.yard.area>0,proof,'planned yard with positive area');
          mark('flagpole',!!facts.flag?.clear,proof,'ray to planned pole top');
          mark('noLegacyDuplicate',facts.duplicates.length===0,proof,facts.duplicates.length+' non-school named objects within 15 m');
          mark('corridor',facts.corridor.samples>0&&facts.corridor.hits.length===0,proof,facts.corridor.hits.length+' hits on centre and +/-0.4 m tracks, step 0.1 m, radius 0.4 m');
        }
        if(tier===3){
          const yard=p?.yard?.ring,centre=yard?.length?{x:yard.filter((_,i)=>i%2===0).reduce((a,b)=>a+b,0)/(yard.length/2),z:yard.filter((_,i)=>i%2).reduce((a,b)=>a+b,0)/(yard.length/2)}:stop.gate;
          const overStop={...stop,overTarget:centre};
          const shotOver=await capture(g,out,stop.id+'_over_10.png',overStop,'over',10,p,report);
          row.over=shotOver;row.images.push(shotOver.file);report.shots.push(shotOver);
          mark('overview',shotOver.pass,shotOver.file+'; sweep.json selection/live',shotOver.why||'clear overview');
        }
      }
    }
    // Manual items stay FAIL until an explicit review is recorded; never auto-PASS anchors.
    row.pass=sweepVerdict(row,tier);
    report.stops.push(row);save();imageIndex(out,report.stops);
    console.log('SWEEP '+row.id+' '+(row.pass?'PASS':'FAIL')+' '+(row.reason||row.shot?.why||'manual pending'));
  }
  await reviewPages(g,out,report.stops);
  report.pass=report.stops.length===44&&report.stops.every(s=>s.pass);
}

async function shots(g, out, tier, decor, report, save) {
  fs.mkdirSync(out, {recursive:true});await g.cleanUI();await g.pg.evaluate(()=>document.fonts.ready);
  const {plan}=await import('../../js/schools/plan.js');
  for(const stop of tourStops(SCHOOLS,SCHOOL_ANCHORS)) {
    const school=SCHOOLS.find(s=>s.id===stop.schoolId),p=school?plan(school,tier):null;
    await setPose(g.pg,stop.near,10);const settle=await settleSchool(g.pg,{...stop,anchor:!school});
    for(const kind of decor==='on'?['near','far']:['near'])for(const hour of decor==='on'?[10,21]:[10]) {
      const row=await capture(g,out,`${stop.id}_${kind}_${hour}.png`,{...stop,anchor:!school},kind,hour,p,report,decor);
      row.settle=settle;if(!settle.ready){row.pass=false;row.why='not resident';}
      report.shots.push(row);save();imageIndex(out,report.shots);
      console.log(`SHOT ${row.file} ${row.pass?'PASS':'FAIL'} ${row.why}`);
    }
  }
  report.pass=report.shots.length>0&&report.shots.every(s=>s.pass);
}
async function soak(g, flag, report, save) {
  const gates = SCHOOLS.filter(s => s.zone === 'core').slice().sort((a, b) => Math.hypot(a.gate.x, a.gate.z) - Math.hypot(b.gate.x, b.gate.z) || order(a.id, b.id)).slice(0, 10);
  const start = await g.pg.evaluate(() => ({x: __hp.pState.pos.x, z: __hp.pState.pos.z}));
  const memory = async () => g.pg.evaluate(() => ({...__hp.renderer.info.memory, tier: __hp.tier, gpu: __hp.gpu,
    stats: __hp.world.schools?.stats() ?? null, debug: __hp.world.schools?.debug() ?? null,
    position: {x: __hp.pState.pos.x, z: __hp.pState.pos.z}, contextLosses: globalThis.__sc08ContextLosses || 0}));
  await g.pg.waitForTimeout(20000); report.start = await memory(); save();
  for (const school of gates) {
    await g.pg.evaluate(gate => __hp.teleport(gate.x, gate.z, 0, .02, .1), school.gate);
    await g.pg.waitForTimeout(6000);
    report.stops.push({id: school.id, ...await memory()}); save();
  }
  await g.pg.evaluate(start => __hp.teleport(start.x, start.z, 0, .02, .1), start);
  await g.pg.waitForTimeout(10000); report.end = await memory();
  report.delta = {textures: report.end.textures - report.start.textures, geometries: report.end.geometries - report.start.geometries};
  report.pass = [report.start, ...report.stops, report.end].every(s => s.contextLosses === 0 && (flag === 'off' ||
    (s.stats && s.stats.resident <= 8 && s.stats.texMiB <= 12 && s.debug?.signSlots <= 8)));
}
async function budget(g, tier, flag, report) {
  const stop = tourStops(SCHOOLS, SCHOOL_ANCHORS).find(s => s.id === 'cluster');
  if (!stop) throw new Error('No cluster view');
  await setPose(g.pg, stop.near, 10);
  const result = await g.pg.evaluate(async tier => {
    const h = __hp, {tagRoots} = await import('/js/gfx/subsys.js'), {evaluate} = await import('/js/gfx/budget.js');
    const {resolveProfile} = await import('/js/gfx/bench.js');
    const resolved = resolveProfile(h, tier === 1 ? 'T2M' : null);
    tagRoots(h.scene, h); h.gfx.stats.start(); h.gfx.stats.split(true); h.renderer.shadowMap.needsUpdate = true;
    try {
      const sample = await new Promise((resolve, reject) => {
        let frames = 0;
        const timeout = setTimeout(() => {off(); reject(new Error('Subsystem sample timeout'));}, 60000);
        const off = h.hooks.on('rendered', () => {
          const s = h.gfx.stats.sample();
          if (++frames >= 60 && s?.subsystems) {off(); clearTimeout(timeout); resolve(s);}
        });
      });
      return {tier: h.tier, gpu: h.gpu, sample, resolved, evaluation: evaluate(resolved.profile, sample)};
    } finally {h.gfx.stats.split(false);}
  }, tier);
  Object.assign(report, result);
  report.landmarks = result.evaluation.shares.filter(r => r.group === 'landmarks' && ['callsTotal', 'trisTotal'].includes(r.key));
  report.pass = report.landmarks.length === 2 && report.landmarks.every(r => r.ok === true);
  report.flag = flag;
}

async function main(argv) {
  const get = (key, fallback) => {const i = argv.indexOf('--' + key); return i < 0 ? fallback : argv[i + 1];};
  if (argv.includes('--write-views')) {
    const file = new URL('./schools_views.json', import.meta.url);
    json(fileURLToPath(file), viewsFor(tourStops(SCHOOLS, SCHOOL_ANCHORS)));
    console.log('WROTE tools/qa/schools_views.json'); return;
  }
  const modes = ['all', 'shots', 'soak', 'budget'].filter(k => argv.includes('--' + k));
  const tier = Number(get('tier', '3')), decor = argv.includes('--all') ? 'on' : get('decor', 'on'), flag = get('flag', 'on'), output = get('out');
  if (modes.length !== 1 || ![0, 1, 2, 3].includes(tier) || !['on', 'off'].includes(decor) || !['on', 'off'].includes(flag) || !output)
    throw new Error('Use --write-views or --all|--shots|--soak|--budget [--root DIR] --tier N --decor on|off --flag on|off --out PATH');
  const mode = modes[0], root = path.resolve(get('root', fileURLToPath(new URL('../../', import.meta.url)))), out = path.resolve(output);
  const resultFile = mode === 'all' ? path.join(out, 'sweep.json') : mode === 'shots' ? path.join(out, 'result.json') : out;
  const report = {schema: 'schools.qa/2', sourceSha256:createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'), mode, requestedTier: tier, flag: ['shots','all'].includes(mode) ? 'on' : flag, decor,
    started: new Date().toISOString(), shots: [], stops: [], pass: false, root};
  const save = () => {const {root: ignored, ...publicReport} = report; json(resultFile, publicReport);};
  const {staticServer, enterSolo, validRow} = await import('./gfx/perf_gate_lib.mjs');
  const {openGame} = await import('./launch.mjs');
  let server, game;
  try {
    save(); server = await staticServer(root);
    game = await openGame({port: server.port, quality: null, start: false, pin: true, seed: 314159, blockServiceWorkers: true,
      extra: `&qaTier=${tier}${captureFlags(mode)}${report.flag === 'on' ? '&schools2011=1' : ''}&time=10:00&timefreeze=1&weather=clear&traffic=off&aq=0${tier === 1 ? '&qaProfile=T2M' : ''}&nq2011date=${decor === 'on' ? '2026-11-20T09:00' : '2026-11-25T09:00'}`,
      beforeNavigate: async page => {await page.addInitScript(coachInit); await page.addInitScript(() => {
        globalThis.__sc08ContextLosses = 0;
        document.addEventListener('webglcontextlost', () => globalThis.__sc08ContextLosses++, true);
      });}});
    report.tier = game.tier; report.gpu = game.gpu;
    if (!game.hpReadyMs) throw new Error('Game QA handle unavailable');
    if (!validRow(game.gpu || '') || !game.gpu) {report.status = 'UNMEASURED'; throw new Error('Hardware renderer unavailable');}
    if (game.tier !== tier) throw new Error('Requested tier does not match runtime');
    await enterSolo(game.pg);
    if (report.flag === 'on') await game.pg.waitForFunction(() => __hp.world.schools?.stats().built > 0, null, {timeout: 60000});
    if (mode === 'all') await sweep(game, out, tier, report, save);
    else if (mode === 'shots') await shots(game, out, tier, decor, report, save);
    else if (mode === 'soak') await soak(game, flag, report, save);
    else await budget(game, tier, flag, report);
  } catch (error) {
    const message = String(error?.message || error);
    if (/gpu.*lock.*timeout|gpulock.*timeout/i.test(message)) report.status = 'UNMEASURED';
    report.fatal = safeError(message, root, out); report.pass = false;
  }
  finally {
    if (game) {
      report.errors = game.errors.map(e => safeError(e, root, out));
      report.failedResponses = game.failedResponses;
      try {await game.close();} catch (error) {report.cleanupError = safeError(error.message, root, out); report.pass = false;}
    }
    if (server) await server.close();
    report.finished = new Date().toISOString();
    if (report.errors?.length || report.failedResponses?.length || report.cleanupError) report.pass = false;
    report.status ||= report.pass ? 'PASS' : 'FAIL'; save();
  }
  console.log(`SCHOOLS_QA mode=${mode} tier=${tier} status=${report.status}`);
  if (!report.pass) process.exitCode = 1;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(() => {console.error('SCHOOLS_QA CLI failed'); process.exitCode = 1;});
}
