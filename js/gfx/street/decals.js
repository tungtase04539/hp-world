// Surface descriptors only: no meshes, global clock, calendar, or sibling producer imports.
import {STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {reservePlacement} from './layout.js';
import {finishDressingPlan} from './context.js';

const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const collections = ['items','facades','bikes','bikeRows','seats'];
const freeze = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const poseOf = row => row.pose || {x:row.x,y:row.y,z:row.z,yaw:row.yaw || 0};
function footprint(row) {
  const body = row.body || row.bodyFootprint || row.footprint, pose = poseOf(row);
  if (!body || !pose || [pose.x,pose.z,pose.yaw ?? 0].some(v => !Number.isFinite(v))) return null;
  let P, world = Array.isArray(body) || body.space === 'world';
  if (Array.isArray(body)) P = body;
  else if (body.polygon || body.points || body.footprint) P = body.polygon || body.points || body.footprint;
  else if (body.min && body.max) P = [[body.min[0],body.min[2]],[body.max[0],body.min[2]],[body.max[0],body.max[2]],[body.min[0],body.max[2]]];
  else if (Number.isFinite(body.x0)) { world = true; P = [[body.x0,body.z0],[body.x1,body.z0],[body.x1,body.z1],[body.x0,body.z1]]; }
  if (!P || P.length < 3 || P.some(p => !p.every(Number.isFinite))) return null;
  if (!world && (pose.pitch || pose.roll)) return null; // Never guess a slanted parent's contact patch.
  const scale = typeof row.scale === 'number' ? [row.scale,row.scale,row.scale] : row.scale || [1,1,1], cs = Math.cos(pose.yaw || 0), sn = Math.sin(pose.yaw || 0);
  return P.map(p => { const x = p[0], z = p.length === 3 ? p[2] : p[1]; return world ? [x,z] : [pose.x+cs*x*scale[0]+sn*z*scale[2],pose.z-sn*x*scale[0]+cs*z*scale[2]]; });
}
function inside(x,z,P) {
  let hit = false;
  for (let i=0,j=P.length-1;i<P.length;j=i++) {
    const [ax,az] = P[i], [bx,bz] = P[j], cross = (x-ax)*(bz-az)-(z-az)*(bx-ax);
    if (Math.abs(cross) < 1e-7 && x >= Math.min(ax,bx)-1e-7 && x <= Math.max(ax,bx)+1e-7 && z >= Math.min(az,bz)-1e-7 && z <= Math.max(az,bz)+1e-7) return true;
    if ((az > z) !== (bz > z) && x < (bx-ax)*(z-az)/(bz-az)+ax) hit = !hit;
  }
  return hit;
}
function allowedBay(B,C) { return B?.eligible && C && !['vacant','gated'].includes(C.groundUse) && (!C.gateOnly || C.gate) && (B.family !== 'pagoda' || B.isGate) && (C.groundUse === 'residential' || C.hourFactor > 0); }
function note(state,id,reason) { state.decalDiagnostics.push({id,reason}); }
function sampleSurface(state, source, center, size, yaw, clip) {
  const I = state.input, S = I.sides.find(s => s.id === source.side), cs = Math.cos(yaw), sn = Math.sin(yaw);
  if (!S) return {reason:'missing-side'};
  const point = (u,v) => [center.x+cs*u+sn*v,center.z-sn*u+cs*v];
  const h = I.groundY(center.x,center.z), e = .04;
  const gx = (I.groundY(center.x+e,center.z)-I.groundY(center.x-e,center.z))/(2*e), gz = (I.groundY(center.x,center.z+e)-I.groundY(center.x,center.z-e))/(2*e);
  if (![h,gx,gz].every(Number.isFinite)) return {reason:'nonfinite-surface'};
  if (Math.hypot(gx,gz) > .2) return {reason:'slope'};
  const nx = Math.max(2,Math.ceil(size[0]/.12)), nz = Math.max(2,Math.ceil(size[1]/.12));
  if (nx*nz > 4096) return {reason:'footprint-too-large'};
  for (let i=0;i<=nx;i++) for (let j=0;j<=nz;j++) {
    const [x,z] = point((i/nx-.5)*size[0],(j/nz-.5)*size[1]);
    if (clip && !inside(x,z,clip)) return {reason:'parent-edge'};
    const along = (x-S.ax)*S.ux+(z-S.az)*S.uz, lat = (x-S.ax)*S.nx+(z-S.az)*S.nz, slot = Math.floor((along-S.off)/(I.CELL || 3));
    if (along < 0 || along > S.L || lat < S.xs.curb || lat > S.xs.fac || !S.ok[slot]) return {reason:'pavement-edge'};
    if (I.openReal(x,z)) return {reason:'water-or-open-space'};
    if (I.featured(x,z) || I.nearPano(x,z,3)) return {reason:'landmark-or-pano'};
    if (I.onCarriage(x,z) || I.inBuilding(x,z)) return {reason:'carriageway-or-wall'};
    for (const door of I.nearDoors(x,z,.1)) {
      const n = door.normal, dx = x-door.x, dz = z-door.z;
      if (Math.abs(dx*n[2]-dz*n[0]) < door.width/2 && dx*n[0]+dz*n[2] > -.3 && dx*n[0]+dz*n[2] < door.depth) return {reason:'door'};
    }
    const y = I.groundY(x,z);
    if (!Number.isFinite(y) || Math.abs(y-h-gx*(x-center.x)-gz*(z-center.z)) > .0005) return {reason:'step-or-curved-surface'};
  }
  const P = [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([u,v]) => { const [x,z] = point(u*size[0],v*size[1]); return [x,I.groundY(x,z),z]; });
  const len = Math.hypot(gx,1,gz);
  return {height:h,gradient:[gx,gz],normal:[-gx/len,1/len,-gz/len],footprint:P,materialRow:source.surface?.materialRow ?? source.surfaceMaterialRow ?? null,
    bounds:{min:[0,1,2].map(i => Math.min(...P.map(p=>p[i]))),max:[0,1,2].map(i => Math.max(...P.map(p=>p[i])))}};
}
function add(state, parent, {key,materialRow,source,probability=1,center,size=[.6,.6],yaw=0,clip=null,collection='bays'}) {
  const id = parent.id+'/decal/'+key;
  if (rng(parent.side,parent.id+'/'+key,8)() >= probability) return;
  const surface = sampleSurface(state,parent,center,size,yaw,clip);
  if (surface.reason) { note(state,id,surface.reason); return; }
  const cell = Math.floor(center.x/300)+':'+Math.floor(center.z/300);
  // A cell owns its whole patch; rejecting a boundary patch avoids worker-dependent overlap.
  if (surface.footprint.some(([x,,z]) => Math.floor(x/300)+':'+Math.floor(z/300) !== cell)) { note(state,id,'cell-edge'); return; }
  const min = [...surface.bounds.min], max = [...surface.bounds.max]; min[1] += .002; max[1] += .003;
  reservePlacement(state,{id,pass:8,kind:'decal',side:parent.side,cell,bayId:parent.bayId ?? (collection === 'bays' ? parent.id : undefined),
    parentId:parent.id,parentGroupId:parent.groupId || parent.id,parentCollection:collection,groupId:id,source,sourceProbability:probability,materialRow,
    pose:{x:center.x,y:surface.height,z:center.z,yaw},scale:[1,1,1],size,surface,depthBias:.002,
    bounds:{min,max},body:{min,max,space:'world'}});
}
function sourceMaps(C) {
  const result = {...STREET_RULES.ground_uses[C.groundUse]?.decals}, own = STREET_SIGN_SYSTEM.shop_types[C.shopType]?.decal;
  if (own && !Object.hasOwn(result,own)) result[own] = 1;
  return result;
}

export const decalsPass = {id:8,name:'decals',run(state) {
  state.decalDiagnostics = [];
  const bays = new Map(state.input.bays.map(b => [b.id,b])), selected = new Set(state.bays.map(b=>b.id));
  for (const pole of state.items.filter(p => p.kind === 'pole').sort((a,b)=>cmp(a.id,b.id))) {
    const p = poseOf(pole); add(state,pole,{key:'pole-base',materialRow:'xd3_d_pole_base',source:'pole',probability:.7,center:p,collection:'items'});
  }
  for (const row of [...state.bikeRows].sort((a,b)=>cmp(a.id,b.id))) {
    const P = footprint(row), p = poseOf(row);
    if (!P) { note(state,row.id,'missing-parent-footprint'); continue; }
    const B = bays.get(row.bayId), C = B && state.choices[B.id];
    if (B && !allowedBay(B,C)) continue;
    const yaw = p.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const local = P.map(([x,z])=>[(x-p.x)*cs-(z-p.z)*sn,(x-p.x)*sn+(z-p.z)*cs]);
    const lo = [0,1].map(i=>Math.min(...local.map(p=>p[i]))), hi = [0,1].map(i=>Math.max(...local.map(p=>p[i])));
    for (let k=0;k<Math.floor((hi[0]-lo[0]+1e-8)/4);k++) {
      const u = lo[0]+2+k*4, v = (lo[1]+hi[1])/2;
      add(state,row,{key:'oil/'+k,materialRow:'xd3_d_oil_drips',source:'bike-row',center:{x:p.x+cs*u+sn*v,z:p.z-sn*u+cs*v},
        size:[Math.min(1,hi[0]-lo[0]),Math.min(.6,hi[1]-lo[1])],yaw,clip:P,collection:'bikeRows'});
    }
    const probability = C && sourceMaps(C).xd3_d_oil_drips;
    if (probability) {
      const u = lo[0]+Math.min(1,(hi[0]-lo[0])/2), v = (lo[1]+hi[1])/2;
      add(state,row,{key:'shop-oil',materialRow:'xd3_d_oil_drips',source:'shop:moto',probability,
        center:{x:p.x+cs*u+sn*v,z:p.z-sn*u+cs*v},size:[Math.min(.4,hi[0]-lo[0]),Math.min(.4,hi[1]-lo[1])],yaw,clip:P,collection:'bikeRows'});
    }
  }
  const covered = new Set(), groups = new Set(), teaGroups = new Set(state.seats.filter(row=>row.item === 'tea_kit').map(row=>row.groupId || row.id));
  for (const seat of state.seats.filter(row=>!row.supportId).sort((a,b)=>cmp(a.id,b.id))) {
    const group = seat.groupId || seat.id; if (groups.has(group)) continue;
    const B = bays.get(seat.bayId), C = B && state.choices[B.id];
    const tea = teaGroups.has(group);
    if (B ? !allowedBay(B,C) : !(tea && Number.isFinite(state.hour) && STREET_RULES.hours.tea[Math.floor(state.hour)] > 0)) continue;
    const P = footprint(seat); if (!P) { note(state,seat.id,'missing-parent-footprint'); continue; }
    groups.add(group);
    const p = poseOf(seat);
    for (const [materialRow,probability] of Object.entries(C ? sourceMaps(C) : STREET_RULES.ground_uses.tea.decals)) {
      if (materialRow === 'xd3_d_oil_drips') continue;
      if (B) covered.add(B.id+'|'+materialRow);
      add(state,seat,{key:materialRow,materialRow,source:'seating',probability,center:p,size:[.24,.24],yaw:p.yaw || 0,clip:P,collection:'seats'});
    }
  }
  for (const B of state.input.bays) {
    if (!selected.has(B.id)) continue;
    const C = state.choices[B.id]; if (!allowedBay(B,C)) continue;
    const maps = sourceMaps(C);
    for (const overlay of C.overlays) if (overlay !== 'MARKET' || C.marketMorning) for (const [id,p] of Object.entries(STREET_RULES.overlays[overlay]?.decals || {})) maps[id] = Math.max(maps[id] || 0,p);
    for (const [materialRow,probability] of Object.entries(maps)) {
      if (materialRow === 'xd3_d_oil_drips' || covered.has(B.id+'|'+materialRow)) continue;
      const yaw = Math.atan2(B.normal[0],B.normal[2]);
      add(state,B,{key:materialRow,materialRow,source:C.overlays.includes('MARKET') && materialRow.includes('market') || materialRow === 'xd3_d_wet_wash' ? 'market' : 'shop',probability,
        center:{x:B.pose.x+B.normal[0]*.65,z:B.pose.z+B.normal[2]*.65},size:[.6,.6],yaw});
    }
  }
  state.decalDiagnostics.sort((a,b)=>cmp(a.id,b.id)||cmp(a.reason,b.reason));
}};

/** Join children after XB5b1's atomic profile trim. Its stable-ID seq is preserved.
 * No refill after a removed parent: lower tiers remain canonical subsets. Composition must
 * use this finalizer for passes 7/8; plain finishDressingPlan predates parent relationships.
 */
export function finishStreetDecalPlan(state,profile='T3') {
  const plan = finishDressingPlan(state,profile), parents = new Map();
  for (const key of collections) parents.set(key,new Set(plan[key].map(row=>row.id)));
  parents.set('bays',new Set(plan.input.bays.map(row=>row.id)));
  const decals = plan.decals.filter(d=>parents.get(d.parentCollection)?.has(d.parentId));
  const ids = new Set(decals.map(d=>d.id)), removed = new Set(plan.decals.filter(d=>!ids.has(d.id)).map(d=>d.id));
  const groups = plan.groups.map(g=>({...g,members:g.members.filter(id=>!removed.has(id))})).filter(g=>g.members.length);
  return freeze({...plan,decals,groups,ownership:plan.ownership.filter(row=>!removed.has(row.id)),passCounts:{...plan.passCounts,8:decals.length},
    stats:{...plan.stats,collections:{...plan.stats.collections,decals:decals.length,groups:groups.length},
      decalParents:{beforeJoin:plan.decals.length,retained:decals.length,removed:removed.size}},
    decalDiagnostics:[...(state.decalDiagnostics || []).map(d=>({...d})),...plan.decals.filter(d=>removed.has(d.id)).map(d=>({id:d.id,reason:'parent-trimmed'}))].sort((a,b)=>cmp(a.id,b.id)),
    clutterDiagnostics:(state.clutterDiagnostics || []).map(d=>({...d}))});
}
