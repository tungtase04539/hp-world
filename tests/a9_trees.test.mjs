import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
await import('./net/register.mjs');
const THREE = await import('three');
const { ROADS_DT } = await import('../js/mapdata.js');
const source = fs.readFileSync(new URL('../js/trees.js', import.meta.url), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
// Exercise the real module at every tier, with its real geometry and placement dependencies.
// Only device selection is substituted; canvas is the shared no-rasterisation Node fixture.
const modules = new Map();
async function load(tier, tag = '') {
  const key = tier + tag;
  if (!modules.has(key)) {
    const code = source.replace("import { TIER } from './device.js';", `const TIER = ${tier};`)
      .replace(/from '(\.\/[^']+)'/g, (_, p) => `from '${new URL(p, new URL('../js/', import.meta.url))}'`)
      + '\nexport { genKit, KIT_DEFS, buildAtlasCanvas, cellRect, CROWN };'
      + `\n//# sourceURL=a9-trees-${key}.js`;
    modules.set(key, await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')));
  }
  return modules.get(key);
}
const BASE_TRIS = [538,550,642,722,540,574,550,450,248,290,384,1642,264,140,136,1068,596,598,352,296,140];
const BASE_STREET_TOTAL = 3905718;
const BASE_SITE_HASH = '7a61c3a638092e06bf8064c923a20585ab4d9847e9fd5682b0ae696c74a0dfc1';
const BASE_RECORD_HASH = '5b4d3cab2ffcfcdf1de218a27b6f985321f77068f8bc0a5b1148ddfd55d26fc3';
// Count connected leaf components, not vertices/4: a palm frond has several quads but is one cluster.
function clusters(geo) {
  const kinds = geo.attributes.aKind.array, indices = geo.index.array;
  const parent = Int32Array.from(kinds, (_, i) => i), used = new Set();
  const root = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < indices.length; i += 3) {
    const [a,b,c] = indices.slice(i,i+3);
    if (![a,b,c].every(j => kinds[j] >= 2 && kinds[j] < 3)) continue;
    parent[root(b)] = root(a); parent[root(c)] = root(a); used.add(a); used.add(b); used.add(c);
  }
  return new Set([...used].map(root)).size;
}
const generated = new Map();
for (const tier of [0,1,2,3]) {
  const m = await load(tier);
  generated.set(tier, m.KIT_DEFS.map((d,i) => m.genKit(d,1000+i*17)));
  test(`TIER ${tier}: atlas POT, 24 cells fill the atlas without overlap or UV bleed`, () => {
    const canvas = m.buildAtlasCanvas(), dims = tier < 2 ? [1024,512] : [2048,1024];
    assert.deepEqual([canvas.width,canvas.height], dims);
    const boxes = Array.from({length:24}, (_,i) => m.cellRect(i));
    let area = 0;
    for (const [i,a] of boxes.entries()) {
      assert.ok(a.u0 >= 0 && a.u1 <= 1 && a.v0 >= 0 && a.v1 <= 1);
      const padded = m.cellRect(i,3);
      assert.ok(padded.u0 > a.u0 && padded.u1 < a.u1 && padded.v0 > a.v0 && padded.v1 < a.v1);
      area += (a.u1-a.u0)*(a.v1-a.v0);
      for (const b of boxes.slice(i+1)) assert.ok(a.u1 <= b.u0 || b.u1 <= a.u0 || a.v1 <= b.v0 || b.v1 <= a.v0);
    }
    assert.equal(area,1, 'no wasted row');
    assert.equal(boxes[13].u0-boxes[12].u0,1/8, 'wash/bark shader offset remains valid');
    assert.equal(boxes[13].v0,boxes[12].v0);
  });
}

test('every TIER 1 species/variant retains at least 60% of TIER 3 leaf clusters', () => {
  const low = generated.get(1), high = generated.get(3);
  for (let i=0;i<high.length;i++) {
    const a=clusters(low[i].geo), b=clusters(high[i].geo);
    assert.ok(a >= b*.6, `kit ${i} (${low[i].def.form}): ${a}/${b}`);
    assert.equal(low[i].tris,low[i].geo.index.count/3);
    for (const attr of Object.values(low[i].geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
  assert.deepEqual(generated.get(0).map(k=>k.tris),low.map(k=>k.tris));
});

test('J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract', async () => {
  const m = await load(1,'street'), sites=[];
  // Same fixture as tests/j5_fidelity.test.mjs, independent of its unavailable facade_fp.json.
  m.plantStreetTrees({ROADS_DT,R:1600,landH:2,groundHeightNoDeck:()=>2,isWater:()=>false,
    colliders:[],addCollider:(x,z,r)=>sites.push({x,z,r})});
  assert.equal(sites.length,7474); assert.equal(hash(JSON.stringify(sites)),BASE_SITE_HASH);
  for (const [pano,x,z,n] of [['320',-37.8,1064.8,2],['062',-265.5,-521,15],['183',-504.8,-463.4,6],
    ['217',-61.9,-879.6,3],['218',-60.4,-809.1,13],['220',-57.8,-686.6,23],['322',-53.1,986.1,21],
    ['547',-595.6,-216.2,15],['549',-594.5,-267,15]]) {
    assert.equal(sites.filter(p=>Math.hypot(p.x-x,p.z-z)<40).length,n,`pano_${pano}`);
  }
  const scene = new THREE.Scene(), sys = m.buildTrees(scene,{ROADS_DT,R:1600,groundHeight:()=>2,facade:false});
  assert.equal(sys.recs.length,7440);
  assert.equal(hash(JSON.stringify(sys.recs.map(({x,z,sp,kit})=>[x,z,sp,kit]))),BASE_RECORD_HASH);
  const before=sys.recs.reduce((n,r)=>n+BASE_TRIS[r.kit],0), after=sys.recs.reduce((n,r)=>n+sys.kits[r.kit].tris,0);
  assert.equal(before,BASE_STREET_TOTAL);
  assert.ok(after <= before*1.05, `${before} -> ${after}`);
  for (const r of sys.recs) {
    assert.ok(r.full >= m.CROWN[r.sp][0]);
    assert.equal(m.trunkNear(r.x,r.z,.05),true,'final trunk grid contains every retained root');
  }
});

test('trunkNear keeps strict radius semantics, negative coordinates and grid boundaries', async () => {
  const m=await load(2,'trunks'), points=[[-4.01,-8.01],[-.01,.01],[3.99,8.01],[12,-12]];
  for (const [x,z] of points) m.plant('sau',x,z,{exact:1,median:1});
  for (const [x,z,r] of [[-4.01,-8.01,.01],[-4.11,-8.01,.1],[-4,-8,.05],[0,0,.02],[4.1,8,.2],[8,0,1],[12,-12,0],[-8,0,3]]) {
    assert.equal(m.trunkNear(x,z,r),points.some(([a,b])=>(a-x)**2+(b-z)**2<r*r),`${x},${z},${r}`);
  }
});

test('atlas CPU source is released after upload and regenerated on context restore; actual MSAA selects alpha', async () => {
  const m=await load(3,'lifecycle'),scene=new THREE.Scene();let previous=0;scene.onBeforeRender=()=>previous++;
  m.plant('sau',0,0,{exact:1,median:1,full:1});
  const sys=m.buildTrees(scene,{facade:false,groundHeight:()=>0,R:500});
  const mesh=scene.children.find(o=>o.isInstancedMesh&&o.material.map&&!o.material.map.isRenderTargetTexture),tex=mesh.material.map;
  const original=tex.image;assert.deepEqual([original.width,original.height],[2048,1024]);
  tex.onUpdate();assert.equal(tex.image,null);assert.deepEqual([original.width,original.height],[1,1]);assert.equal(sys.stats().mem.canvasMB,0);
  const events={},cam=new THREE.PerspectiveCamera(60,1,.1,1000);cam.position.set(0,8,20);cam.lookAt(0,8,0);
  let target=null,antialias=false;
  const renderer={capabilities:{isWebGL2:true},domElement:{addEventListener:(name,fn)=>events[name]=fn},
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getContext:()=>({getContextAttributes:()=>({antialias})}),
    getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,getClearColor:c=>c.set(0),getClearAlpha:()=>1,setClearColor(){},clear(){},render(){},autoClear:true};
  const frame=()=>scene.onBeforeRender(renderer,scene,cam,target);
  frame();assert.equal(mesh.material.alphaToCoverage,false);
  antialias=true;frame();assert.equal(mesh.material.alphaToCoverage,true);
  target={samples:0};frame();assert.equal(mesh.material.alphaToCoverage,false,'MSAA canvas does not make a single-sample target MSAA');
  target={samples:4};frame();assert.equal(mesh.material.alphaToCoverage,true);
  events.webglcontextrestored();assert.ok(tex.image);assert.deepEqual([tex.image.width,tex.image.height],[2048,1024]);
  tex.onUpdate();assert.equal(tex.image,null);assert.equal(previous,4,'previous render hook is preserved');
});
