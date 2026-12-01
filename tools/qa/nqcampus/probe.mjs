// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
import {geometryAudit,points as emittedPoints} from './layout_probe.mjs';
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
import {buildRoutes} from './routes.mjs';
import {routeAudit} from './layout_probe.mjs';
import {overlapAudit} from './copla_probe.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
export const targetRoot = () => path.resolve(process.env.TEST_TARGET_ROOT || ROOT);
const url = (root, rel) => pathToFileURL(path.join(root, rel)).href;
export const readTarget = rel => fs.existsSync(path.join(targetRoot(), rel)) ? fs.readFileSync(path.join(targetRoot(), rel), 'utf8') : '';

export async function buildTarget() {
  const root = targetRoot(), source = readTarget('js/lm/thptnq.js');
  assert.match(source, /export default\s*\{/, 'required default module export before import');
  assert.match(source, /build\(k\)/, 'required production build(k) before import');
  assert.match(readTarget('js/lm/thptnq_campus.js'), /export function campusPlan\b/,
    'missing campusPlan export before import: yard/clock/drum/access replacement');
  const { makeCtx, TARGETS } = await import(url(root, 'js/lm/index.js'));
  const { groundHeightNoDeck } = await import(url(root, 'js/terrain.js'));
  const mod = (await import(url(root, 'js/lm/thptnq.js'))).default;
  const ctx = makeCtx('thptnq', TARGETS.thptnq, { world: { lmMasses: [], facadeMats: [], roadNet: null }, LAND_H: 2, groundHeightNoDeck }, null);
  const saved = new Map();
  for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback']) {
    saved.set(name, globalThis[name]); globalThis[name] = () => { throw Error('per-frame/scheduled campus work: ' + name); };
  }
  let info;
  const createElement=document.createElement;
  document.createElement=function(type,...args){
    const cv=createElement.call(this,type,...args);if(type!=='canvas')return cv;
    const getContext=cv.getContext,contexts=new Map();cv.nqPaintOps=[];
    cv.getContext=function(kind,...rest){if(kind!=='2d')return getContext.call(this,kind,...rest);if(contexts.has(kind))return contexts.get(kind);
      const base=getContext.call(this,kind,...rest),proxy=new Proxy(base,{get(t,key){const value=t[key];return typeof value==='function'?(...args)=>{cv.nqPaintOps.push({method:key,args,width:t.lineWidth,fillStyle:t.fillStyle,strokeStyle:t.strokeStyle});return value.apply(t,args);}:value;},set(t,key,value){t[key]=value;return true;}});contexts.set(kind,proxy);return proxy;};return cv;
  };
  try { info = mod.build(ctx.k); } finally { document.createElement=createElement;for (const [name, value] of saved) globalThis[name] = value; }
  const buffers = new Map();
  for (const B of ctx.pend.builders) for (const [key, b] of B.bufs) {
    assert.ok(!buffers.has(key) || !b.i.length, 'one actual builder/material call');
    if (b.i.length) buffers.set(key, b);
  }
  const site = await import(url(root, 'js/nq/site.js'));
  const {makeDeckIndex}=await import(url(root,'js/bridges.js'));const decks=makeDeckIndex([]);for(const t of ctx.pend.terraces)decks.addTerrace(t);
  const atlas=ctx.pend.builders.flatMap(B=>[...B.custom]).find(([key])=>key==='sign_thptnq')?.[1].m.map.image;
  return { ...ctx, T:ctx.k.THREE,info, mod, source, buffers, site, root, decks, paintOps:atlas?.nqPaintOps||[],atlasSize:atlas?[atlas.width,atlas.height]:null };
}

export function triangles(built, feature) {
  assert.ok(feature?.ranges?.length, 'feature must reference emitted buffers');
  return feature.ranges.flatMap(r => {
    const b = built.buffers.get(r.key);
    assert.ok(b && r.start + r.count <= b.i.length, 'feature range exists in emitted buffers');
    const out = [];
    for (let j = r.start; j < r.start + r.count; j += 3) out.push(b.i.slice(j, j + 3).map(i => b.p.slice(i * 3, i * 3 + 3)));
    return out;
  });
}
export const featureOf = (built, kind) => built.info.campus?.features.filter(f => f.kind === kind) || [];
export function area(t) {
  const a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);
  return Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])/2;
}
function colourHsl(built,feature) {
  const colours=[];
  for(const r of feature.ranges){const b=built.buffers.get(r.key);if(!r.key.startsWith('flat|'))continue;
    for(const i of new Set(b.i.slice(r.start,r.start+r.count))){
      const rgb=b.c.slice(i*3,i*3+3).map(v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055),hi=Math.max(...rgb),lo=Math.min(...rgb),d=hi-lo,l=(hi+lo)/2;
      let h=0;if(d){h=hi===rgb[0]?(rgb[1]-rgb[2])/d+(rgb[1]<rgb[2]?6:0):hi===rgb[1]?(rgb[2]-rgb[0])/d+2:(rgb[0]-rgb[1])/d+4;h*=60;}
      colours.push({h,s:d?d/(1-Math.abs(2*l-1)):0,l});
    }
  }return colours;
}
export function bounds(built, f, side='N') {
  const p = triangles(built, f).flat().map(([x,y,z]) => { const s=built.site.toSide(x,z,side);return [s.u,y-built.k.F.y0,s.v]; });
  assert.ok(p.length && p.flat().every(Number.isFinite));
  return { min:[0,1,2].map(i=>Math.min(...p.map(q=>q[i]))), max:[0,1,2].map(i=>Math.max(...p.map(q=>q[i]))) };
}
export function summary(built) {
  let tris=0,invalid=0,badNormals=0;
  for(const b of built.buffers.values()){
    tris+=b.i.length/3;
    for(const a of [b.p,b.n,b.c,b.u])for(const v of a)if(!Number.isFinite(v))invalid++;
    for(const i of b.i)if(!Number.isInteger(i)||i<0||i>=b.p.length/3)invalid++;
    for(let i=0;i<b.n.length;i+=3)if(Math.abs(Math.hypot(...b.n.slice(i,i+3))-1)>.02)badNormals++;
  }
  return {tier:built.k.tier,triangles:tris,calls:built.buffers.size,invalid,badNormals,plants:built.pend.plants.length,surfaces:built.pend.terraces.length};
}
export function geometryGate(built) {
  if(built.info.layout?.version===4)return geometryGateV4(built);
  assert.ok(built.info.campus, 'production campusPlan yard/clock/drum is missing');
  const s=summary(built);assert.ok(s.triangles<=(s.tier<=1?9000:25000),JSON.stringify(s));assert.ok(s.calls<=6,JSON.stringify(s));
  assert.equal(s.invalid,0);assert.equal(s.badNormals,0);
  for(const B of built.pend.builders)assert.equal(B.tris,[...B.bufs.values()].reduce((n,b)=>n+b.i.length/3,0),'builder counter includes exactly the emitted buffers');
  const ids=built.info.campus.features.map(f=>f.id);assert.equal(new Set(ids).size,ids.length,'one emitted feature instance per id');
  for(const f of built.info.campus.features)assert.ok(triangles(built,f).every(t=>area(t)>1e-10),f.id+' emitted nondegenerate geometry');
  const yard=featureOf(built,'yard');assert.equal(yard.length,1,'one emitted yard');
  const y=bounds(built,yard[0]),spec=built.info.campus.yard;
  for(const [a,b]of [[y.min[0],spec.u0],[y.max[0],spec.u1],[y.min[2],spec.v0],[y.max[2],spec.v1]])assert.ok(Math.abs(a-b)<.001,'C1 reserved rectangular yard');
  assert.ok(Math.abs(triangles(built,yard[0]).reduce((n,t)=>n+area(t),0)-(spec.u1-spec.u0)*(spec.v1-spec.v0))<.01,'C1 single measured surface, no tile meshes');
  assert.equal(featureOf(built,'clock').length,1,'C6 one round clock');
  assert.equal(featureOf(built,'drum').length,1,'C9 one drum');
  assert.equal(featureOf(built,'pole').length,1,'C6 one pole feature');
  const pole=built.site.SITE.flagpole, poles=built.pend.colliders.filter(([x,z,r])=>Math.hypot(x-pole.x,z-pole.z)<.02&&Math.abs(r-.4)<.001);
  assert.equal(poles.length,1,'C6 exactly one installed interaction pole');
  const pb=bounds(built,featureOf(built,'pole')[0]);assert.ok(Math.abs(pb.max[1]-11)<.02,'C6 emitted pole is eleven metres');
  // A copied pole buffer must fail even if its producer forgot the collider.
  const poleTriangles=triangles(built,featureOf(built,'pole')[0]);
  const key=t=>t.map(p=>p.map(v=>v.toFixed(6)).join(',')).join('|');
  const expected=new Map();for(const t of poleTriangles)expected.set(key(t),(expected.get(key(t))||0)+1);
  const actual=new Map();for(const b of built.buffers.values())for(let i=0;i<b.i.length;i+=3){const q=key(b.i.slice(i,i+3).map(j=>b.p.slice(j*3,j*3+3)));if(expected.has(q))actual.set(q,(actual.get(q)||0)+1);}
  assert.deepEqual(actual,expected,'C6 no duplicate emitted pole triangles');
  const flat=built.buffers.get('flat|core');let cloth=0;
  for(let j=flat.i.length-1;j>=0;j--){const i=flat.i[j],p=flat.p.slice(i*3,i*3+3),c=flat.c.slice(i*3,i*3+3);
    if(Math.hypot(p[0]-pole.x,p[2]-pole.z)<=2&&p[1]>=built.k.F.y0+9&&((c[0]>.5&&c[1]<.08&&c[2]<.08)||(c[0]>.7&&c[1]>.5&&c[2]<.1)))cloth++;else break;
  }assert.ok(cloth>=12,'C6 optional NQ cloth adapter retains its trailing red/star indices');
  const beds=featureOf(built,'bed');assert.equal(beds.length,2,'C2 two row beds');
  for(const f of beds){const b=bounds(built,f);assert.ok(b.max[0]-b.min[0]>=4);assert.ok(b.max[1]>=.25&&b.max[1]<=.65);}
  const bedBounds=beds.map(f=>bounds(built,f)).sort((a,b)=>a.min[0]-b.min[0]);assert.ok(bedBounds[1].min[0]-bedBounds[0].max[0]>=1.2,'C2 emitted walk gap between the corrected south row beds');
  assert.equal(featureOf(built,'front-planter').length,2,'C6 both front planters remain');
  for(const f of featureOf(built,'front-planter'))assert.ok(triangles(built,f).reduce((n,t)=>n+area(t),0)>1,'C6 actual planter geometry');
  const cb=bounds(built,featureOf(built,'corner-bed')[0]),cw=cb.max[0]-cb.min[0],cd=cb.max[2]-cb.min[2];
  assert.ok(cw>=1.8&&cd>=1.8&&cw/cd>=.9&&cw/cd<=1.1,'C3 square corner bed');
  assert.ok(featureOf(built,'inward').length>=5);
  for(const f of featureOf(built,'inward')){assert.ok(f.bays>=2&&f.floors>=2);assert.ok(f.riseSpan>=.1&&f.riseSpan<=.3);assert.ok(f.verandaWidth>=1.5);assert.ok(triangles(built,f).length>f.bays*5);}
  assert.equal(featureOf(built,'inward').find(f=>f.id==='west').floors,2,'clock inward elevation has two floors');
  const north=featureOf(built,'inward').find(f=>f.id==='north'),west=featureOf(built,'inward').find(f=>f.id==='west');
  const normal=f=>{const t=triangles(built,f).find(t=>Math.max(...t.map(p=>p[1]))-Math.min(...t.map(p=>p[1]))>.1),a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);return [a[1]*b[2]-a[2]*b[1],a[0]*b[1]-a[1]*b[0]];};
  const na=normal(north),nb=normal(west),angle=Math.acos(Math.min(1,Math.abs((na[0]*nb[0]+na[1]*nb[1])/(Math.hypot(...na)*Math.hypot(...nb)))))*180/Math.PI;
  assert.ok(Math.abs(angle-90)<=5,'C3 emitted wing angle');
  const nf=bounds(built,west,'W'),clock=bounds(built,featureOf(built,'clock')[0],'W');assert.ok(Math.abs((clock.min[0]+clock.max[0]-nf.min[0]-nf.max[0])/2)<=.05*(nf.max[0]-nf.min[0]),'C6 emitted centred west gable');
  const mainSteps=bounds(built,built.info.campus.features.find(f=>f.id==='main_steps'),'W');assert.ok(mainSteps.max[0]-mainSteps.min[0]>=4,'C6 emitted wide steps');
  const st=featureOf(built,'stair')[0];assert.ok(st&&st.treads>=3&&st.width>=1.2&&st.motifs>=3);
  for(const f of built.info.campus.features.filter(f=>['stair','steps','landing','yard','corridor','room-floor'].includes(f.kind)))for(const t of triangles(built,f)){
    if(Math.max(...t.map(p=>p[1]))-Math.min(...t.map(p=>p[1]))<1e-7){
      const a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);assert.ok(a[2]*b[0]-a[0]*b[2]>0,f.id+' walking surface faces upward');
    }
  }
  const sb=bounds(built,st);assert.ok(sb.max[1]-sb.min[1]>3.8,'C9 emitted flight reaches upper landing');
  const drum=bounds(built,featureOf(built,'drum')[0]);assert.ok(drum.max[0]-drum.min[0]>=.6&&drum.max[0]-drum.min[0]<=1.2,'C9 drum diameter');
  const red=c=>(c.h>=350||c.h<=25);
  assert.ok(colourHsl(built,featureOf(built,'drum')[0]).some(c=>red(c)&&c.s>=.45&&c.l>=.20&&c.l<=.65),'C9 emitted owner-only drum colour');
  assert.ok(colourHsl(built,st).some(c=>red(c)&&c.s>=.25&&c.l>=.12&&c.l<=.45),'C9 emitted owner-only tread colour');
  const shed=featureOf(built,'shed');assert.equal(shed.length,1);const sh=bounds(built,shed[0]),shedSides=[sh.max[2]-sh.min[2],sh.max[0]-sh.min[0]].sort((a,b)=>a-b);assert.ok(shedSides[0]>=2&&shedSides[1]>=4);assert.ok(shed[0].corrugations>=4);
  assert.ok(bounds(built,featureOf(built,'rear-wall')[0]).max[1]>=1.8);
  const room=featureOf(built,'classroom');
  if(room.length){assert.equal(room.length,1);assert.ok(room[0].places>=4&&room[0].boards===1&&room[0].fans>=1);assert.ok(triangles(built,room[0]).length<=(s.tier<=1?300:800));
    const colours=colourHsl(built,room[0]);assert.ok(colours.some(c=>c.l<=.30),'C10 actual dark-wood furniture');assert.ok(colours.some(c=>c.h>=90&&c.h<=170&&c.s>=.2&&c.l>=.08&&c.l<=.35),'C10 actual green board');}
  else{const d=built.info.campus.classroom.deferred;assert.ok(d&&d.totalWithRoom>d.limit,'C10 only a measured budget excess defers furniture');}
  return s;
}

export function ringDistance(x,z,ring) {
  let d=Infinity,inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[j],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }return inside?-d:d;
}
export function routeSamples(points,step=.25) {
  const out=[];for(let j=1;j<points.length;j++){const a=points[j-1],b=points[j],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step);for(let i=0;i<=n;i++)out.push(a.map((v,k)=>v+(b[k]-v)*i/n));}return out;
}
export function accessGate(built) {
  if(built.info.layout?.version===4)return routeAudit(built,buildRoutes(built).routes);
  assert.ok(built.info.campus?.routes, 'production campus access routes are missing');
  const {SITE,toWorld,toSide,inYard}=built.site;
  assert.ok(inYard(SITE.yard.centre.x,SITE.yard.centre.z,.45));
  const routes=Object.fromEntries(Object.entries(built.info.campus.routes).map(([id,ps])=>[id,ps.map(([u,v])=>{const p=toWorld(u,v);return [p.x,p.z];})]));
  for(const g of SITE.gateWalkways)routes[g.id]=[[g.x,g.z],[g.inner.x,g.inner.z],[SITE.yard.centre.x,SITE.yard.centre.z]];
  const s=SITE.sideGate;routes.side_anchor=[[s.x,s.z],...routes.centre_side_gate.slice(0,-1).reverse()];
  routes.d1=[[SITE.d1.x,SITE.d1.z],routes.centre_steps.at(-2),[SITE.yard.centre.x,SITE.yard.centre.z]];
  const measurements=[];
  for(const [id,points]of Object.entries(routes)){
    let clearance=Infinity;
    let feet=Math.max(built.k.ground(...points[0]),built.decks.yAt(...points[0],built.k.F.y0+.48));
    for(const [x,z]of routeSamples(points)){
      feet=Math.max(built.k.ground(x,z),built.decks.yAt(x,z,feet));
      for(const s of built.pend.solids)if(built.k.F.y0+s.h>feet+.03)clearance=Math.min(clearance,ringDistance(x,z,s.ring));
      for(const [cx,cz,r]of built.pend.colliders)if(built.k.F.y0+11>feet)clearance=Math.min(clearance,Math.hypot(x-cx,z-cz)-r);
      for(const [,cx,cz,o]of built.pend.plants)if(built.k.F.y0+o.h>feet)clearance=Math.min(clearance,Math.hypot(x-cx,z-cz)-.55);
    }
    assert.ok(clearance>=.45-1e-6,`${id} clearance ${clearance.toFixed(4)} < .45`);
    measurements.push({id,clearance,samples:routeSamples(points).length});
  }
  // Negative crossings are evaluated against the actual installed solid rings.
  for(const f of featureOf(built,'bed')){const b=bounds(built,f),q=toWorld((b.min[0]+b.max[0])/2,(b.min[2]+b.max[2])/2);assert.ok(built.pend.solids.some(s=>ringDistance(q.x,q.z,s.ring)<0),'bed crossing blocked');}
  const wall=toWorld(built.info.campus.rear.wall.u,30);assert.ok(built.pend.solids.some(s=>ringDistance(wall.x,wall.z,s.ring)<0),'rear wall crossing blocked');
  return measurements;
}

export async function installedInventory(built) {
  if(built.info.layout?.version===4)return installedInventoryV4(built);
  const THREE=await import(url(built.root,'lib/three.module.js'));
  const trees=await import(url(built.root,'js/trees.js'));
  const scene=new THREE.Scene();for(const p of built.pend.plants)trees.plant(...p);
  const sys=trees.buildTrees(scene,{facade:false,groundHeight:()=>built.k.F.y0,R:500});
  assert.equal(sys.recs.length,8,'installed plant count, including post-filter drops');
  const rows=sys.recs.map(r=>({x:r.x,z:r.z,height:r.H,kit:r.kit,triangles:sys.kits[r.kit].geo.index.count/3,...built.site.toSide(r.x,r.z)}));
  for(const b of built.info.campus.beds)assert.ok(rows.filter(r=>r.u>=b.u0&&r.u<=b.u1&&r.v>=b.v0&&r.v<=b.v1).length>=3,'C2 three installed trees per bed');
  const c=built.info.campus.corner;assert.equal(rows.filter(r=>r.u>=c.u0&&r.u<=c.u1&&r.v>=c.v0&&r.v<=c.v1&&r.height>=5).length,1,'C3 actual large corner tree');
  const rear=built.info.campus.rear;assert.ok(rows.some(r=>r.u>=rear.u0&&r.u<=rear.u1&&r.v>=rear.v0&&r.v<=rear.v1&&r.height>=5),'C8 actual rear tree');
  assert.ok(rows.reduce((n,r)=>n+r.triangles,0)<=(built.k.tier<=1?4000:8000),'extra installed vegetation triangles');
  assert.equal(new Set(rows.map(r=>r.x.toFixed(3)+','+r.z.toFixed(3))).size,rows.length);
  const plantTriangles=rows.reduce((n,r)=>n+r.triangles,0),schoolTriangles=summary(built).triangles;
  assert.ok(schoolTriangles+plantTriangles<=(built.k.tier<=1?9000:25000),'installed whole-school triangles, including furniture and every tree');
  return {rows,triangles:plantTriangles,schoolTriangles,installedTotal:schoolTriangles+plantTriangles};
}

export async function supportGate(built) {
  if(built.info.layout?.version===4){const rows=routeAudit(built,buildRoutes(built).routes);return {surfaces:built.pend.terraces.length,maxRise:Math.max(...rows.map(r=>r.maxRise))};}
  const {makeDeckIndex}=await import(url(built.root,'js/bridges.js'));
  const decks=makeDeckIndex([]);for(const t of built.pend.terraces)decks.addTerrace(t);
  const paths=['centre_steps','veranda_stair'];let maxRise=0;
  for(const id of paths){const first=built.site.toWorld(...built.info.campus.routes[id][0]);let y=Math.max(built.k.F.y0+.08,decks.yAt(first.x,first.z,built.k.F.y0+.48));for(const [u,v]of routeSamples(built.info.campus.routes[id],.125)){
    const q=built.site.toWorld(u,v),next=decks.yAt(q.x,q.z,y);
    if(Number.isFinite(next)){assert.ok(next-y<=.2+1e-6,`continuous stair support rise <=.20 m: ${id} (${u},${v}) ${y}->${next}`);maxRise=Math.max(maxRise,next-y);y=next;}
    else assert.ok(y<=built.k.F.y0+.2,'no unsupported gap above ground');
  }}
  return {surfaces:decks.terraces.length,maxRise};
}

function geometryGateV4(built){
  // INTEG2 final (with NQWIN2): caps = measured totals + 150 (T0/T1) and + 500 (T2/T3).
  const s=summary(built),a=geometryAudit(built);assert.ok(s.triangles<=[15870,15870,36145,36145][s.tier]);assert.ok(s.calls<=8);assert.equal(s.invalid,0);assert.equal(s.badNormals,0);
  assert.equal(a.degenerate,0,'nondegenerate planter and campus geometry');assert.equal(a.duplicates,0,'duplicate triangles');assert.equal(a.outside,0);assert.deepEqual(overlapAudit(built),[]);
  for(const B of built.pend.builders)assert.equal(B.tris,[...B.bufs.values()].reduce((n,b)=>n+b.i.length/3,0));
  const ids=built.info.campus.features.map(f=>f.id);assert.equal(new Set(ids).size,ids.length);
  for(const kind of ['clock','round-clock','drum','pole','shed','classroom'])assert.equal(featureOf(built,kind).length,1,kind+' one emitted instance');
  assert.equal(featureOf(built,'front-planter').length,2);assert.equal(featureOf(built,'bed').length,4);assert.equal(featureOf(built,'corner-bed').length,2);
  for(const f of featureOf(built,'front-planter'))assert.ok(triangles(built,f).reduce((s,t)=>s+area(t),0)>1,'planter actual area');
  for(const f of featureOf(built,'inward')){assert.equal(f.floors,2);assert.ok(f.bays>=2);assert.ok(f.verandaWidth>=2.1);assert.ok(triangles(built,f).length>f.bays*5);}
  const pole=built.site.SITE.flagpole,installed=built.pend.colliders.filter(([x,z,r])=>Math.hypot(x-pole.x,z-pole.z)<.02&&Math.abs(r-.4)<1e-9);assert.equal(installed.length,1);
  const polePts=emittedPoints(built,featureOf(built,'pole')[0]);assert.ok(Math.abs(Math.max(...polePts.map(p=>p[1]))-2-pole.h)<.02);
  const room=featureOf(built,'classroom')[0];assert.ok(room.places>=4&&room.boards===1&&room.fans>=1);assert.ok(triangles(built,room).length<=(s.tier<=1?300:800));
  for(const f of built.info.campus.features.filter(f=>['stair','landing','yard','corridor','room-floor'].includes(f.kind)))for(const t of triangles(built,f))if(Math.max(...t.map(p=>p[1]))-Math.min(...t.map(p=>p[1]))<1e-7){const a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);assert.ok(a[2]*b[0]-a[0]*b[2]>0,f.id+' upward walking surface');}
  return s;
}
async function installedInventoryV4(built){
  const THREE=await import(url(built.root,'lib/three.module.js')),trees=await import(url(built.root,'js/trees.js')),scene=new THREE.Scene();for(const p of built.pend.plants)trees.plant(...p);
  const sys=trees.buildTrees(scene,{facade:false,groundHeight:()=>2,R:500}),expected=built.info.campus.treeInfo;
  assert.equal(sys.recs.length,expected.length,'every v2b tree survives real installation');
  const rows=sys.recs.map(r=>({x:r.x,z:r.z,height:r.H,kit:r.kit,triangles:sys.kits[r.kit].geo.index.count/3}));
  for(const q of expected)assert.ok(rows.some(r=>Math.hypot(r.x-q.point[0],r.z-q.point[1])<.01),q.id+' rooted at plan anchor');
  assert.equal(new Set(rows.map(r=>r.x.toFixed(3)+','+r.z.toFixed(3))).size,rows.length);
  const plantTriangles=rows.reduce((n,r)=>n+r.triangles,0),schoolTriangles=summary(built).triangles;
  assert.ok(schoolTriangles<=[15870,15870,36145,36145][built.k.tier]);return {rows,triangles:plantTriangles,schoolTriangles,installedTotal:schoolTriangles+plantTriangles}; // INTEG2 final, same measured campus cap as geometryGateV4.
}

// NQFENCE1 item 5: retain the 53-triangle T1 headroom; boundary delta is exactly +549.
// Shared campus/global exact totals are deliberately left for the integrator.

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
