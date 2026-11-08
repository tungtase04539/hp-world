// Pass 7 owns ground spill only. Other producers are consumed through state, never imported.
import {STREET_KIT, STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {reservePlacement} from './layout.js';

const KIT = new Map(STREET_KIT.items.map(item => [item.id, item]));
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const BINS = new Set(['bin_240', 'bin_120', 'bin_pedal']);
const frozen = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(frozen); Object.freeze(value); } return value; };

// These three kit members have only pass-4 sources. bin_120 also has a residential source.
// Keeping ownership explicit makes all fourteen kit members auditable without extra kerb bins.
export const CLUTTER_OWNERS = frozen(Object.fromEntries(STREET_KIT.items.filter(i => i.cat === 'clutter').map(i =>
  [i.id, ['bin_240', 'bin_pedal', 'bollard'].includes(i.id) ? [4] : i.id === 'bin_120' ? [4, 7] : [7]])));

function kitBounds(item) {
  const vertices = [];
  for (const p of item.parts) {
    let half;
    if (p.t === 'c') half = [Math.max(p.s[0], p.s[1]), p.s[2]/2, Math.max(p.s[0], p.s[1])];
    else if (p.t === 'hemi') half = [p.s[0], p.s[0], p.s[0]];
    else if (p.t === 'p') half = [p.s[0]/2, p.s[1]/2, p.billboard === 'cross' ? p.s[0]/2 : .02];
    else if (['b', 'blob'].includes(p.t)) {
      half = p.s.map(n => n/2);
      // The existing kit renderer interprets taper entries != 1 as absolute top widths.
      if (p.t === 'b' && p.taper) for (const [axis,k] of [[0,0],[2,1]]) if (p.taper[k] !== 1) half[axis] = Math.max(half[axis],p.taper[k]/2);
    }
    else throw Error('Unsupported ground spill primitive: ' + p.t);
    const [rx, ry, rz] = [p.rx || 0, p.ry || 0, p.rz || 0].map(n => n*Math.PI/180);
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
      let [x,y,z] = [a*half[0], b*half[1], c*half[2]];
      [x,y] = [x*Math.cos(rz)-y*Math.sin(rz), x*Math.sin(rz)+y*Math.cos(rz)];
      [x,z] = [x*Math.cos(ry)+z*Math.sin(ry), -x*Math.sin(ry)+z*Math.cos(ry)];
      [y,z] = [y*Math.cos(rx)-z*Math.sin(rx), y*Math.sin(rx)+z*Math.cos(rx)];
      vertices.push([x+p.p[0], y+p.p[1], z+p.p[2]]);
    }
  }
  return {min: [0,1,2].map(i => Math.min(...vertices.map(p => p[i]))), max: [0,1,2].map(i => Math.max(...vertices.map(p => p[i])))};
}
const bounds = new Map(STREET_KIT.items.filter(i => i.cat === 'clutter' || i.id === 'ice_box').map(i => [i.id, kitBounds(i)]));
function eligible(B, C) {
  return B.eligible && C && !['gated','vacant'].includes(C.groundUse) && (!C.gateOnly || C.gate) &&
    (B.family !== 'pagoda' || B.isGate) && (C.groundUse === 'residential' || C.hourFactor > 0);
}
function lunarDay(state) { return state.lunar?.confirmed === true && [1,15].includes(state.lunar.day); }
function note(state, id, reason, source) {
  state.clutterDiagnostics.push({id, reason, source});
}
function worldBounds(row) {
  const body = row.body || row.bodyFootprint || row.footprint, pose = row.pose;
  if (!body || !pose) return null;
  let points, world = Array.isArray(body) || body.space === 'world';
  if (body.min && body.max) points = [body.min,body.max];
  else if (Array.isArray(body) || body.polygon) {
    points = (Array.isArray(body) ? body : body.polygon).flatMap(p=>p.length === 3 ? [p] : [[p[0],body.minY ?? (world?pose.y:0),p[1]],[p[0],body.maxY ?? (world?pose.y+1:1),p[1]]]);
  } else if (Number.isFinite(body.x0)) { world=true; points=[[body.x0,body.minY ?? pose.y,body.z0],[body.x1,body.maxY ?? pose.y+1,body.z1]]; }
  if (!points?.length || points.some(p=>p.length !== 3 || !p.every(Number.isFinite))) return null;
  const lo = [0,1,2].map(i=>Math.min(...points.map(p=>p[i]))), hi = [0,1,2].map(i=>Math.max(...points.map(p=>p[i])));
  if (world) return {min:lo,max:hi};
  const vertices = [], scale = typeof row.scale === 'number' ? [row.scale,row.scale,row.scale] : row.scale || [1,1,1];
  const pitch=pose.pitch || 0, roll=pose.roll || 0, yaw=pose.yaw || 0;
  for (const a of [lo[0],hi[0]]) for (const b of [lo[1],hi[1]]) for (const c of [lo[2],hi[2]]) {
    let [x,y,z]=[a*scale[0],b*scale[1],c*scale[2]];
    [y,z]=[y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)];
    [x,y]=[x*Math.cos(roll)-y*Math.sin(roll),x*Math.sin(roll)+y*Math.cos(roll)];
    vertices.push([pose.x+x*Math.cos(yaw)+z*Math.sin(yaw),pose.y+y,pose.z-x*Math.sin(yaw)+z*Math.cos(yaw)]);
  }
  return {min:[0,1,2].map(i=>Math.min(...vertices.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...vertices.map(p=>p[i])))};
}
function blockerIndex(rows) {
  const cells = new Map();
  for (const row of rows) {
    const body=worldBounds(row); if (!body) continue;
    for(let x=Math.floor(body.min[0]/8);x<=Math.floor(body.max[0]/8);x++)for(let z=Math.floor(body.min[2]/8);z<=Math.floor(body.max[2]/8);z++) {
      const key=x+':'+z,list=cells.get(key) || [];list.push(body);cells.set(key,list);
    }
  }
  return body=>{
    for(let x=Math.floor(body.min[0]/8);x<=Math.floor(body.max[0]/8);x++)for(let z=Math.floor(body.min[2]/8);z<=Math.floor(body.max[2]/8);z++)
      for(const other of cells.get(x+':'+z) || []) if(body.min.every((v,i)=>v<other.max[i]-1e-8&&body.max[i]>other.min[i]+1e-8))return true;
    return false;
  };
}
function groundFits(state, B, P, body) {
  const I = state.input, S = I.sides.find(s => s.id === B.side), cs = Math.cos(P.yaw), sn = Math.sin(P.yaw);
  if (!S) return 'missing-side';
  const e=.04, gx=(I.groundY(P.x+e,P.z)-I.groundY(P.x-e,P.z))/(2*e), gz=(I.groundY(P.x,P.z+e)-I.groundY(P.x,P.z-e))/(2*e);
  if (![gx,gz].every(Number.isFinite) || Math.hypot(gx,gz) > .2) return 'slope';
  const heights = [], nx = Math.max(1, Math.ceil((body.max[0]-body.min[0])/.15)), nz = Math.max(1, Math.ceil((body.max[2]-body.min[2])/.15));
  for (let i=0; i<=nx; i++) for (let j=0; j<=nz; j++) {
    const u = body.min[0]+i/nx*(body.max[0]-body.min[0]), v = body.min[2]+j/nz*(body.max[2]-body.min[2]);
    const x = P.x+cs*u+sn*v, z = P.z-sn*u+cs*v;
    if (Math.floor(x/300)+':'+Math.floor(z/300) !== B.cell) return 'cell-edge';
    const along = (x-S.ax)*S.ux+(z-S.az)*S.uz, lat = (x-S.ax)*S.nx+(z-S.az)*S.nz;
    const slot = Math.floor((along-S.off)/(I.CELL || 3));
    if (along < 0 || along > S.L || lat < S.xs.curb || lat > S.xs.fac || !S.ok[slot]) return 'pavement-edge';
    if (I.openReal(x,z)) return 'water-or-open-space';
    if (I.featured(x,z)) return 'landmark';
    if (I.nearPano(x,z,3)) return 'pano';
    for (const door of I.nearDoors(x,z,.1)) {
      const n = door.normal, dx = x-door.x, dz = z-door.z;
      if (Math.abs(dx*n[2]-dz*n[0]) < door.width/2 && dx*n[0]+dz*n[2] > -.3 && dx*n[0]+dz*n[2] < door.depth) return 'door';
    }
    const y = I.groundY(x,z); if (!Number.isFinite(y)) return 'nonfinite-surface'; heights.push(y);
  }
  // Upright kit props cannot bridge a step or sink into a sloping support surface.
  if (Math.max(...heights)-Math.min(...heights) > .04) return 'uneven-support';
  return null;
}

export const clutterPass = {id: 7, name: 'clutter', run(state) {
  const selected = new Set(state.bays.map(B => B.id)), canonical = state.input.bays;
  const canonicalBySide = new Map();
  for (const B of canonical) { const rows = canonicalBySide.get(B.side) || []; rows.push(B); canonicalBySide.set(B.side,rows); }
  const existing = [...state.items, ...state.seats, ...state.facades, ...state.bikes, ...state.bikeRows];
  // A synthetic or upstream producer may supply admitted rows directly instead of reserving
  // through this state's private index. Read a fixed snapshot, never prior pass-7 arrivals.
  const blocks = blockerIndex(existing.filter(row=>row.pass !== 7));
  state.clutterDiagnostics = [];
  const byBay = new Map();
  for (const row of existing) if (row.bayId) { const list = byBay.get(row.bayId) || []; list.push(row); byBay.set(row.bayId,list); }
  const trash = new Set();
  if (state.hour >= 18 && state.hour < 21) for (const S of state.input.sides.filter(s => ['p','s','t'].includes(s.c))) {
    for (let slot=0; slot<Math.floor(S.L/50); slot++) {
      const choices = (canonicalBySide.get(S.id) || []).filter(B => B.along >= slot*50 && B.along < (slot+1)*50 && eligible(B,state.choices[B.id]))
        .sort((a,b) => Math.abs(a.along-(slot+.5)*50)-Math.abs(b.along-(slot+.5)*50) || cmp(a.id,b.id));
      if (choices.length) trash.add(choices[0].id);
    }
  }
  for (const B of canonical) {
    if (!selected.has(B.id)) continue;
    const C = state.choices[B.id]; if (!eligible(B,C)) continue;
    const S = state.input.sides.find(s => s.id === B.side), U = STREET_RULES.ground_uses[C.groundUse], F = STREET_RULES.families[B.family];
    const candidates = new Map(), rows = byBay.get(B.id) || [];
    const add = (item, probability, source) => {
      const old = candidates.get(item); if (!old || probability > old.probability) candidates.set(item,{item,probability,source});
    };
    for (const item of STREET_SIGN_SYSTEM.shop_types[C.shopType]?.spill || []) {
      if (item === 'bikes_display') { note(state,B.id,'reference-pass6',item); continue; }
      const K = KIT.get(item);
      if (!K) { note(state,B.id,'unknown-spill',item); continue; }
      if (K.cat === 'clutter' && !['bin_240','bin_pedal','bollard'].includes(item) || item === 'ice_box') add(item,1,'shop:'+C.shopType);
      else note(state,B.id, K.cat === 'sign' || K.cat === 'facade' ? 'reference-pass3' : 'reference-pass4',item);
    }
    for (const [item,p] of Object.entries(U.items || {})) add(item,p,'use:'+C.groundUse);
    if (B.family !== 'pagoda' || lunarDay(state)) for (const [item,p] of Object.entries(F?.items || {})) {
      if (KIT.get(item)?.cat === 'clutter') add(item,p,'family:'+B.family);
      else note(state,B.id,'reference-pass4',item);
    }
    for (const overlay of C.overlays) for (const item of STREET_RULES.overlays[overlay]?.clutter_extra || []) add(item,1,'overlay:'+overlay);
    if (B.family === 'market_hall' && state.bikeRows.some(r => r.bayId === B.id)) add('helmet_rack',1,'family:market_hall');
    if (trash.has(B.id)) add('trash_bags',1,'trash:50m');
    const list = [...candidates.values()].sort((a,b) => cmp(a.item,b.item));
    for (const candidate of list) {
      const {item,source} = candidate, id = B.id+'/clutter/'+item;
      if (item === 'burn_bin' && (!lunarDay(state) || !(state.hour >= 17 && state.hour < 20))) { note(state,id,'offering-calendar-or-hour',source); continue; }
      if (rows.some(r => r.item === item || BINS.has(item) && BINS.has(r.item))) { note(state,id,'existing-owner',source); continue; }
      const probability = Math.min(1, candidate.probability*(source === 'trash:50m' ? 1 : (STREET_RULES.classes[S.c.toUpperCase()].clutter)*(C.multipliers.clutter ?? 1)));
      const r = rng(B.side,id,7); if (r() >= probability) continue;
      const box = bounds.get(item); if (!box) { note(state,id,'unsupported-spill',source); continue; }
      const yaw = Math.atan2(B.normal[0],B.normal[2]), cs = Math.cos(yaw), sn = Math.sin(yaw);
      const width = box.max[0]-box.min[0], depth = box.max[2]-box.min[2];
      if (width+.16 > B.width || depth+.08 > S.xs.sw) { note(state,id,'spill-too-wide',source); continue; }
      const u = (r()-.5)*(B.width-width-.16)-(box.min[0]+box.max[0])/2, v = .08-box.min[2];
      const x = B.pose.x+cs*u+sn*v, z = B.pose.z-sn*u+cs*v;
      const pose = {x,y:state.input.groundY(x,z),z,yaw}, reason = groundFits(state,B,pose,box);
      if (reason) { note(state,id,reason,source); continue; }
      if (blocks(worldBounds({pose,body:box}))) { note(state,id,'prior-pass-occupancy',source); continue; }
      reservePlacement(state,{id,pass:7,kind:'clutter',item,side:B.side,cell:Math.floor(x/300)+':'+Math.floor(z/300),bayId:B.id,
        parentId:B.id,parentGroupId:B.id+'/shop',groupId:id,source,sourceProbability:probability,pose,scale:[1,1,1],body:box});
    }
  }
  state.clutterDiagnostics.sort((a,b) => cmp(a.id,b.id) || cmp(a.source,b.source));
}};
