// NX142: real hook/contexts/builders; Node's world.js import is deliberately a stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const SELF = fileURLToPath(import.meta.url);
const KEYS = ['ubnd', 'rap78', 'thcsnq', 'thcstp', 'bvviettiep'];
const OLD = ['baotang','dennghe','dentamky','dinhhk','lechan','quanhoa','thptnq','trienlam','nhatho','buudien','ga','chuahang','nhnn','nhahat','svd_lachtray'];
const TITLES = ['Ủy ban nhân dân thành phố Hải Phòng', 'Rạp Tháng Tám', 'Trường THCS Ngô Quyền', 'Trường THCS Trần Phú', 'Bệnh viện Hữu nghị Việt Tiệp'];
const option = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const hash = data => createHash('sha256').update(data).digest('hex');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

function child(args, tier = 3) {
  const r = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', SELF, ...args], {
    cwd: ROOT, env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 60000, maxBuffer: 8 << 20,
  });
  assert.equal(r.status, 0, r.stdout + '\n' + r.stderr);
  return r.stdout;
}

// A CPU transport fixture exercises createLandmarkWorker's actual request/reply
// path, plans, hydration and publication with real producer buffers. --gpu below
// separately requires the unmodified browser module worker and real textures.
function transportWorker(failInit) {
  return class {
    static closed = 0;
    plans = new Map();
    postMessage(message) {
      queueMicrotask(async () => {
        try {
          let result;
          if (message.type === 'init') {
            if (failInit) throw Error('NX142 transport init rejection');
            result = { signature: 'nx142-cpu-transport', fonts: 1, bitmapTextures: false };
          } else {
            const T = await import('three');
            const { makeCtx } = await import('../../js/lm/index.js');
            const { groundHeightNoDeck } = await import('../../js/terrain.js');
            const { initKit } = await import('../../js/lm/kit.js');
            if (message.type === 'plan') {
              const d = message.data, world = { lmMasses: [], facadeMats: [], roadNet: null };
              initKit(world);
              const { k, pend } = makeCtx(d.name, d.target, { world, LAND_H: d.LAND_H, groundHeightNoDeck }, null);
              const mod = (await import('../../js/lm/' + d.name + '.js')).default;
              const info = await mod.build(k);
              const plan = { solids: pend.solids, colliders: pend.colliders, plants: pend.plants, frame: k.F, info };
              this.plans.set(d.name, { plan, pend }); result = { plan };
            } else {
              const { plan, pend } = this.plans.get(message.name), buffers = [];
              for (const B of pend.builders) for (const b of B.bufs.values()) if (b.i.length) {
                const p = new Float32Array(b.p), g = new T.BufferGeometry();
                g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeBoundingSphere();
                buffers.push({ p, n: new Float32Array(b.n), c: new Float32Array(b.c), u: new Float32Array(b.u),
                  i: new Uint32Array(b.i), mk: b.mk, bk: b.bk, frame: B.f, nearR: B.nearR, material: 0,
                  sphere: [...g.boundingSphere.center.toArray(), g.boundingSphere.radius] });
                g.dispose();
              }
              result = { name: message.name, plan, buffers, tris: buffers.reduce((n,b) => n + b.i.length / 3, 0),
                materials: [{ id: 0, key: 'nx142-fixture', json: new T.MeshLambertMaterial().toJSON(), textures: {} }],
                cache: { hits: 0, misses: 1, errors: 0 } };
            }
          }
          this.onmessage({ data: { id: message.id, result } });
        } catch (e) { this.onmessage({ data: { id: message.id, error: String(e) } }); }
      });
    }
    terminate() { this.constructor.closed++; }
  };
}

async function hookProbe() {
  await import('../net/register.mjs');
  const mode = option('mode', 'fallback'), flag = option('flag', 'only:' + KEYS.join(','));
  location.search = '?qa=1&lmproc=' + flag;
  const listeners = new Map();
  globalThis.addEventListener = (name, fn) => listeners.set(name, fn);
  globalThis.removeEventListener = name => listeners.delete(name);
  if (mode !== 'fallback') {
    globalThis.OffscreenCanvas = class { constructor(w,h) { const c=document.createElement('canvas');c.width=w;c.height=h;return c; } };
    globalThis.Worker = transportWorker(mode === 'reject');
  }
  const T = await import('three');
  const { buildProcLandmarks, TARGETS, obbOf } = await import('../../js/lm/index.js');
  const { LM_SIZE, LM_FACE } = await import('../../js/mapdata.js');
  const { LM_POLY } = await import('../../js/landmark_polys.js');
  const { groundHeightNoDeck } = await import('../../js/terrain.js');
  const scene = new T.Scene(), colliders = [], lmSolids = [], plants = [];
  const world = { lmMasses: [], facadeMats: [], farHideList: [], roadNet: null, updaters: [] };
  const deps = { world, LAND_H: 2, groundHeightNoDeck, colliders, lmSolids,
    addCollider: (x,z,r) => { colliders.push({x,z,r}); }, lmSolid: (ring,key) => { lmSolids.push({ring,key}); },
    veg: { plant: (...a) => plants.push(a) } };
  const recipes = Object.fromEntries(await Promise.all(KEYS.map(async k => [k, (await import('../../js/lm/' + k + '.js')).default.suppress])));
  const kept = [], procSolids = [], removed = {}, oldCircles = {}, oldMasses = {};
  const mesh = name => { const o = new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial()); o.name = name; return o; };
  for (const key of KEYS) {
    const o = mesh('lmp_' + key + '_kept'); scene.add(o); kept.push(o);
    const ring = [[0,0],[1,0],[0,1]];
    const mass = { key, ring, proc: true }; world.lmMasses.push(mass); lmSolids.push(mass);
    if (TARGETS[key]) {
      assert.equal(TARGETS[key].site, undefined, 'registration must not reclaim citygen land');
      assert.equal(TARGETS[key].title, TITLES[KEYS.indexOf(key)]);
      // Producer recipes must supply BOTH shallow overrides in full.
      TARGETS[key].legacy = { masses: 'all', groups: () => true, circles: [[123456,654321,99]] };
    }
  }
  const neighbor = mesh('neighbor'), car = mesh('parked_car'), tree = mesh('tree'), flagObject = mesh('school_flag'), pole = mesh('school_pole');
  scene.add(neighbor, car, tree, flagObject, pole); kept.push(neighbor, car, tree, flagObject, pole);
  colliders.push({ x: 123456, z: 654321, r: 99 }, { x: 75, z: 76, r: .3 });

  function addLegacy(key) {
    const s = recipes[key], roots = [];
    for (const name of s.names || []) roots.push(mesh(name));
    // Duplicate exact names and a named descendant exercise the removal ledger.
    if (s.names?.length) {
      roots.push(mesh(s.names[0]));
      const parent = new T.Group(); parent.name = s.names[0]; parent.add(mesh(s.names[0])); roots.push(parent);
    }
    if (key === 'ubnd') {
      const [x,z] = s.circles()[0];
      const o = new T.Mesh(new T.CylinderGeometry(6.5,6.8,.7,28)); o.position.set(x,2.35,z); roots.push(o);
    }
    if (key === 'rap78') {
      const g = new T.Group(), o = obbOf(LM_POLY[key]), [d,w] = LM_SIZE[key], z = d/2-1.2;
      const rows = [[[w-2,10,d-2.4],[0,5,-1.2]],[[w,12.5,2.4],[0,6.25,z]],[[7.2,2.6,2.6],[0,13.6,z]],[[4.6,1.6,2.7],[0,15.5,z]],[[w-4,.55,3.6],[0,4.1,z+2.4]]];
      rows.forEach(([size,p],i) => { const m = new T.Mesh(new T.BoxGeometry(...size), i === 1 ? Array.from({length:6},()=>new T.MeshLambertMaterial()) : new T.MeshLambertMaterial()); m.position.set(...p); g.add(m); });
      g.position.set(o.cx,2,o.cz); g.rotation.y = Math.atan2(...LM_FACE[key]); roots.push(g);
    }
    if (key === 'thcsnq' || key === 'thcstp') {
      const g = new T.Group(), circles = s.circles(), x = (circles[0][0]+circles[1][0])/2, z = (circles[0][1]+circles[1][1])/2;
      const sizes = [[.9,3.6,.9],[.9,3.6,.9],[7.8,1.2,1],[14,1.4,.4],[14,1.4,.4]], positions = [[-4.4,1.8,0],[4.4,1.8,0],[0,3.9,0],[-11.5,.7,0],[11.5,.7,0]];
      sizes.forEach((v,i) => { const o = new T.Mesh(new T.BoxGeometry(...v)); o.position.set(...positions[i]); g.add(o); });
      g.position.set(x,2,z); g.rotation.y = Math.atan2(...LM_FACE[key]); roots.push(g);
    }
    assert.ok(roots.length);
    for (const o of roots) { scene.add(o); if (!o.name) assert.equal(s.groups(o), true, key + ' unnamed legacy fixture'); }
    const seen = new Set(); let tris = 0, meshes = 0;
    for (const o of roots) o.traverse(m => { if (m.isMesh && !seen.has(m)) { seen.add(m); meshes++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count)/3; } });
    removed[key] = { roots, geometry: { tris, meshes } };
    const ring = [[1,1],[2,1],[1,2]], mass = { key, ring }; world.lmMasses.push(mass); lmSolids.push(mass); oldMasses[key] = mass;
    const sharedProc = { key, ring, proc: true };world.lmMasses.push(sharedProc);lmSolids.push(sharedProc);procSolids.push(sharedProc);
    oldCircles[key] = (typeof s.circles === 'function' ? s.circles() : s.circles).map(([x,z,r]) => ({x,z,r}));
    colliders.push(...oldCircles[key]);
  }
  for (const key of ['thcsnq','thcstp','bvviettiep']) addLegacy(key);
  const before = Object.getOwnPropertyDescriptor(world, 'freezeStatic');
  const state = await buildProcLandmarks(scene, deps);
  if (flag === 'off' || flag === 'only:unknown') {
    assert.deepEqual(Object.keys(state.planned), []);
    assert.deepEqual(plants, [], 'disabled opt-in queues no trees');
    assert.deepEqual(Object.getOwnPropertyDescriptor(world, 'freezeStatic'), before);
    assert.equal(state.finalized, undefined); return;
  }
  assert.deepEqual(Object.keys(state.planned).sort(), KEYS.slice().sort(), 'real hook plans all five registered producers');
  assert.equal(state.fallback, mode !== 'worker');
  assert.equal(Object.keys(state.built).length, 2, 'initial geometry only');
  assert.equal(state.pending, 3, 'deferred geometry remains behind boot readiness');
  for (const key of ['thcsnq','thcstp','bvviettiep']) {
    assert.ok(removed[key].roots.every(o => !o.parent));
    assert.ok(!world.lmMasses.includes(oldMasses[key]));
    assert.ok(oldCircles[key].every(c => c.x === 1e7));
  }
  for (const key of ['ubnd','rap78']) addLegacy(key);
  const descriptor = Object.getOwnPropertyDescriptor(world, 'freezeStatic');
  assert.equal(typeof descriptor?.set, 'function', 'temporary accessor waits for the later world assignment');
  const receiver = {}, args = [false, { sentinel: 'fixture' }], value = {}, error = new Error('NX142 original freeze failure'); let calls = 0;
  const original = function(...got) {
    calls++; assert.equal(this, receiver); assert.equal(got.length,args.length);args.forEach((v,i)=>assert.equal(got[i],v));
    assert.equal(world.freezeStatic, original, 'property restored before original invocation');
    for (const key of ['ubnd','rap78']) assert.ok(removed[key].roots.every(o => !o.parent), 'late cleanup precedes freeze');
    if (option('throws', '') === 'yes') throw error;
    return value;
  };
  world.freezeStatic = original;
  const wrapped = world.freezeStatic;
  if (option('throws', '') === 'yes') assert.throws(() => wrapped.apply(receiver,args), e => e === error);
  else assert.equal(wrapped.apply(receiver,args), value);
  assert.equal(calls, 1);
  assert.equal(world.freezeStatic, original);
  assert.equal(Object.getOwnPropertyDescriptor(world,'freezeStatic').writable, true);
  const survivor = mesh('lm_ubnd'); scene.add(survivor);
  if (option('throws', '') === 'yes') assert.throws(() => world.freezeStatic.apply(receiver,args), e => e === error);
  else assert.equal(world.freezeStatic.apply(receiver,args), value);
  assert.equal(survivor.parent, scene, 'later calls do not suppress again'); scene.remove(survivor);
  assert.equal(calls, 2);
  if (option('throws', '') === 'yes') assert.throws(() => wrapped.apply(receiver,args), e => e === error);
  else assert.equal(wrapped.apply(receiver,args), value);
  assert.equal(calls, 3, 'retained wrapper references also suppress only once');
  assert.deepEqual(Object.keys(state.finalized).sort(), ['rap78','ubnd']);
  listeners.get('hp3d:boot-ready')(); state.releaseIdle();
  await state.done;
  assert.equal(state.complete,true); assert.equal(state.error,undefined); assert.equal(state.pending,0);
  for (const key of KEYS) {
    const b = state.built[key]; assert.ok(b.tris > 0);
    assert.deepEqual(Object.keys(b.removed).sort(), ['colliders','masses','objects','solids']);
    assert.equal(Object.getOwnPropertyDescriptor(b.removed,'geometry').enumerable, false);
    assert.deepEqual(b.removedGeometry, removed[key].geometry, 'each removed mesh counted once before detach');
    assert.equal(b.removed.masses,1); assert.equal(b.removed.solids,1);
    assert.equal(b.removed.colliders,oldCircles[key].length);
    assert.ok(removed[key].roots.every(o => !o.parent));
    assert.ok(oldCircles[key].every(c => c.x === 1e7));
    assert.ok(world.lmMasses.some(m => m.key === key && m.proc), 'proc masses kept');
    assert.ok(lmSolids.some(m => m.key === key && m.proc), 'proc solids kept');
    if (['ubnd','rap78'].includes(key)) assert.deepEqual(state.finalized[key].removedGeometry, removed[key].geometry);
    assert.ok(scene.children.some(o => o.name.startsWith('lmp_' + key + '_') && !kept.includes(o)));
  }
  const fountain = recipes.ubnd.circles()[0];
  assert.ok(colliders.some(c => c.proc && Math.hypot(c.x-fountain[0],c.z-fountain[1])<.01 && c.r===fountain[2]), 'new fountain collider survives late suppression');
  assert.ok(kept.every(o => o.parent === scene), 'neighbors, flags, poles, cars, trees and proc meshes survive');
  assert.ok(procSolids.every(q=>lmSolids.includes(q)&&world.lmMasses.includes(q)), 'proc solids and masses survive even when sharing a legacy ring');
  assert.equal(colliders[0].x,123456, 'module circles override the legacy recipe');
  assert.equal(world.updaters.length,0);
  assert.equal(plants.length,1, 'THCSNQ2 retires its new flame tree; Tran Phu retains one');
  for (const key of ['thcsnq','thcstp']) {
    const plan = state.planned[key], trees = state.built[key].trees;
    const count = key === 'thcsnq' ? 0 : 1;
    assert.equal(plan.plants.length,count,key+' actual installed queue');
    assert.equal(trees.count,count,key+' published count');
    assert.deepEqual(trees.positions,plan.plants.map(([,x,z])=>[x,z]),key+' published positions');
    assert.deepEqual(trees.triangles,{3:count*1056,1:count*562},key+' published ledger');
    assert.deepEqual(plan.info.trees,trees,key+' plan/build metadata agree');
  }
  if (mode !== 'fallback') assert.equal(Worker.closed,1);
  console.log('NX142_HOOK ' + JSON.stringify({tier:+process.env.HP_TIER,mode,initial:state.initial,order:state.order,plants,removed:Object.fromEntries(KEYS.map(k=>[k,state.built[k].removedGeometry]))}));
}

async function flagsProbe() {
  await import('../net/register.mjs');
  location.search = '?qa=1&cvh2=' + option('cvh2','0') + '&lmproc=' + option('flag','');
  const r = await import('../../js/lm/registry.js');
  const cvh = new URLSearchParams(location.search).get('cvh2') === '1' ? ['viettiep','cvhkhu'] : [];
  // HOANBIENF §2.2 adds a default module; the five NX142 opt-ins stay gated.
  assert.deepEqual(Object.keys(r.LM_MODULES).filter(k=>r.LM_MODULES[k]), ['hoanbien',...OLD,...KEYS,'nhaken',...cvh,'gear_kiosk']);
  assert.deepEqual(r.LM_OPT_IN, KEYS, 'unapproved golden-frustum changes remain opt-in');
  assert.equal(Object.isFrozen(r.LM_OPT_IN),true);
  const flag = option('flag',''), active = r.lmActiveList();
  if (flag === 'off') assert.deepEqual(active,[]);
  else if (flag.startsWith('only:')) assert.deepEqual(active.map(([k])=>k), KEYS);
  else {
    assert.deepEqual(active.map(([k])=>k).sort(), OLD.concat('nhaken','hoanbien',...cvh,'gear_kiosk').sort());
    for (const key of KEYS) assert.ok(!active.some(([k])=>k===key),flag+': never opt in through a dummy');
    if (flag === 'dummy') assert.equal(active.find(([k])=>k==='trienlam')[1],'_dummy.js');
  }
}

// Evidence-only browser observer. It neither patches scene.add/prototypes nor
// changes a builder. All original references are retained before suppression.
function browserObserver(keys) {
  window.__nx142 = { roots: {}, circles: {}, masses: {}, solids: {}, logs: [], keep: [] };
  let recipes, deps, scene;
  const inventory = roots => {
    let tris=0,meshes=0,draws=0; const seen=new Set(),rows=[];
    for(const root of roots)root.traverse(o=>{
      if(!o.isMesh||seen.has(o))return;seen.add(o);
      const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      const d=Array.isArray(o.material)?o.geometry.groups.filter(g=>g.count>0&&o.material[g.materialIndex]).length:1;
      tris+=n;meshes++;draws+=d;
      rows.push({root:root.name,name:o.name,type:o.geometry.type,tris:n,draws:d,position:o.position.toArray()});
    });return{tris,meshes,draws,rows};
  };
  const select=key=>scene.children.filter(o=>!o.name.startsWith('lmp_')&&
    (recipes[key].names?.includes(o.name)||recipes[key].groups?.(o)));
  const remember=key=>{
    const s=recipes[key],circ=typeof s.circles==='function'?s.circles():s.circles||[];
    window.__nx142.roots[key]=select(key);
    window.__nx142.circles[key]=deps.colliders.filter(c=>!c.proc&&circ.some(([x,z,r])=>Math.abs(c.x-x)<.05&&Math.abs(c.z-z)<.05&&Math.abs(c.r-r)<.01));
    window.__nx142.masses[key]=deps.world.lmMasses.filter(m=>m.key===key&&!m.proc);
    window.__nx142.solids[key]=deps.lmSolids.filter(m=>m.key===key&&!m.proc);
  };
  window.__nx142Plan=async(s,d)=>{
    scene=s;deps=d;
    recipes=Object.fromEntries(await Promise.all(keys.map(async k=>[k,(await import('/js/lm/'+k+'.js')).default.suppress])));
    for(const k of ['thcsnq','thcstp','bvviettiep'])remember(k);
    const removed=new Set(Object.values(window.__nx142.roots).flat());
    const {LM_POLY}=await import('/js/landmark_polys.js');
    const inBox=(o,key)=>{
      const P=LM_POLY[key],x=o.position.x,z=o.position.z;
      return(x||z)&&x>=Math.min(...P.map(p=>p[0]))-5&&x<=Math.max(...P.map(p=>p[0]))+5&&z>=Math.min(...P.map(p=>p[1]))-5&&z<=Math.max(...P.map(p=>p[1]))+5;
    };
    window.__nx142.keep=scene.children.filter(o=>!removed.has(o)&&!o.name.startsWith('lmp_')&&['thcsnq','thcstp','bvviettiep'].some(k=>inBox(o,k)));
    window.__nx142.cars=deps.world.bvvtLotCars;
  };
  window.__nx142Pre=async(s,w)=>{
    scene=s;
    for(const k of ['ubnd','rap78'])remember(k);
    w.lmProc?.releaseIdle?.();await w.lmProc?.done;
    const {LM_POLY}=await import('/js/landmark_polys.js');
    const treeRows=Object.fromEntries(keys.map(key=>{
      const P=LM_POLY[key],xs=P.map(p=>p[0]),zs=P.map(p=>p[1]);
      return[key,(w.trees?.recs||[]).filter(r=>r.x>=Math.min(...xs)-10&&r.x<=Math.max(...xs)+10&&r.z>=Math.min(...zs)-10&&r.z<=Math.max(...zs)+10).map(r=>({x:r.x,z:r.z,sp:r.sp,kit:r.kit,tris:w.trees.kits[r.kit]?.tris}))];
    }));
    const byKey=Object.fromEntries(keys.map(k=>[k,{
      legacy:inventory(window.__nx142.roots[k]),new:inventory(scene.children.filter(o=>o.name.startsWith('lmp_'+k+'_'))),
      legacyObjects:window.__nx142.roots[k].filter(o=>o.parent===scene).length,
      legacyCircles:window.__nx142.circles[k].filter(c=>c.x!==1e7).length,
      legacyMasses:window.__nx142.masses[k].filter(m=>w.lmMasses.includes(m)).length,
      legacySolids:window.__nx142.solids[k].filter(m=>deps.lmSolids.includes(m)).length,
    }]));
    window.__nx142.pre={byKey,treeRows,world:inventory(scene.children),cars:w.bvvtLotCars?.length,
      sameCars:w.bvvtLotCars===window.__nx142.cars,keep:window.__nx142.keep.map(o=>({name:o.name,type:o.type,dyn:!!o.userData.dyn,present:o.parent===scene})),
      state:JSON.parse(JSON.stringify(w.lmProc)),plans:Object.fromEntries(keys.map(k=>[k,performance.getEntriesByName('lm:plan:'+k).length]))};
  };
  window.__nx142Post=(s,w)=>{
    window.__nx142.post={byKey:Object.fromEntries(keys.map(k=>[k,{
      // Parentless roots after freeze can also have been merged. The production
      // non-enumerable removal ledger independently proves actual suppression.
      legacyObjects:window.__nx142.roots[k].filter(o=>o.parent===s).length,
      legacyCircles:window.__nx142.circles[k].filter(c=>c.x!==1e7).length,
      legacyMasses:window.__nx142.masses[k].filter(m=>w.lmMasses.includes(m)).length,
      legacySolids:window.__nx142.solids[k].filter(m=>deps.lmSolids.includes(m)).length,
    }])),state:JSON.parse(JSON.stringify(w.lmProc))};
  };
}

async function gpuAcceptance() {
  const functional=process.argv.includes('--box-functional'),base='final-source/default-opt-outs';
  const out=path.resolve(option('out',path.join(ROOT,'out/nx142-gpu')));
  fs.mkdirSync(out,{recursive:true});
  const save=(name,data)=>fs.writeFileSync(path.join(out,name),typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');
  const paths=['js/main.js','js/world.js','js/horizon.js','js/lm/index.js','js/lm/registry.js','content/gfx/lm_materials.json','js/lm/idle_build.js',...KEYS.map(k=>'js/lm/'+k+'.js'),'tools/diag.mjs','tools/tour.mjs','tools/waterbfs.mjs','tools/qa/launch.mjs','tools/qa/gfx/golden_scenes.json','tests/lm/nx142_wave3_register.test.mjs'];
  const originals=Object.fromEntries(paths.map(p=>[p,read(p)]));
  save('source-hashes.json',{base,files:Object.fromEntries(paths.map(p=>[p,hash(originals[p])]))});
  const {createServer}=await import('node:http');
  const assetSha=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(read('js/assets.js'))[1];
  const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.svg':'image/svg+xml','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.ogg':'audio/ogg'};
  const server=createServer((req,res)=>{
    try {
      const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html',file=path.resolve(ROOT,rel);
      assert.ok(file.startsWith(ROOT+path.sep));
      if(fs.existsSync(file)&&fs.statSync(file).isFile()) {
        res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-cache'});fs.createReadStream(file).pipe(res);return;
      }
      res.writeHead(404).end();
    }catch{res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const port=server.address().port;
  const {smokeInit,finalize}=await import('../../phaseD/gpusmoke.mjs');
  const release=()=>{}; // This lane runs only in the isolated Linux box.
  assert.equal(process.platform,'linux','NYAfFU acceptance uses the box, never a host GPU');
  const {PW_URL}=await import('../../tools/qa/pw.mjs'),{chromium}=await import(PW_URL);
  let browser;const contexts=[],records=[],checks=[],shots=[];
  const check=(ok,label,detail=null)=>{checks.push({ok:!!ok,label,detail});console.log('NX142_GPU_CHECK '+JSON.stringify(checks.at(-1)));};
  try {
    fs.writeFileSync(path.join(out,'one-browser-lifetime.lock'),new Date().toISOString(),{flag:'wx'});
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||chromium.executablePath(),headless:true,timeout:60000,
      args:['--no-sandbox','--disable-dev-shm-usage',...(functional?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-angle=gl','--enable-gpu','--ignore-gpu-blocklist']),
        '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    save('browser.json',{version:browser.version(),platform:process.platform,arch:process.arch,assetSha,base,launchedAt:new Date().toISOString()});
    const probeContext=await browser.newContext({serviceWorkers:'block'}),probePage=await probeContext.newPage();
    const renderer=await probePage.evaluate(()=>{
      const gl=document.createElement('canvas').getContext('webgl2');if(!gl)return null;
      const ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    });
    const preflight=finalize([{id:'box-preflight',renderer,startedMs:null,errors:[]}]);
    if(!renderer)Object.assign(preflight,{verdict:'error',reason:'no WebGL2 hardware renderer'});
    save('gpusmoke-preflight.json',{renderer,...preflight,functionalOnly:functional});await probeContext.close();
    if(!functional)assert.ok(renderer&&preflight.verdict==='pass','native GPU unavailable: '+(preflight.reason||'no WebGL2 hardware renderer'));
    const mainNeedle='world.freezeStatic(!WEAK_GPU);';
    const planNeedle='  await buildProcLandmarks(scene, { world, LAND_H, groundHeightNoDeck, colliders, addCollider, lmSolid, lmSolids: _lmSolids, lmOBB, lmOffStreet, veg });';
    async function open(tier,kind,existing=null) {
      const candidate=kind!=='base',optin=kind==='optin';
      const phone=tier===1;
      const ctx=existing||await browser.newContext({viewport:phone?{width:390,height:540}:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block',isMobile:phone,hasTouch:phone});
      if(!existing) {
        contexts.push(ctx);
        await ctx.addInitScript({content:'('+smokeInit.toString()+')(window,{limit:16});'});
        await ctx.addInitScript(()=>{localStorage.setItem('hp3d.coach.enabled','off');});
        await ctx.addInitScript(({seed,keys})=>{let n=seed;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}, {seed:314159,keys:KEYS});
        await ctx.addInitScript(browserObserver,KEYS);
        await ctx.route('**/js/main.js',async route=>{
          let source=candidate?read('js/main.js'):originals['js/main.js'];
          assert.equal(source.split(mainNeedle).length,2,'current pre-freeze needle is unique');
          source=source.replace(mainNeedle,'await window.__nx142Pre(scene, world);\n'+mainNeedle+'\nwindow.__nx142Post(scene, world);');
          save(kind+'-main-route.js',source);await route.fulfill({body:source,contentType:'application/javascript'});
        });
        await ctx.route('**/js/world.js',async route=>{
          let source=candidate?read('js/world.js'):originals['js/world.js'];
          assert.equal(source.split(planNeedle).length,2,'capture the actual hook dependencies without a scene patch');
          source=source.replace(planNeedle,'  await window.__nx142Plan(scene, { world, colliders, lmSolids: _lmSolids });\n'+planNeedle);
          save(kind+'-world-route.js',source);await route.fulfill({body:source,contentType:'application/javascript'});
        });
        if(!candidate)for(const p of ['js/lm/registry.js','js/lm/index.js','content/gfx/lm_materials.json'])await ctx.route('**/'+p,route=>route.fulfill({body:originals[p],contentType:p.endsWith('.json')?'application/json':'application/javascript'}));
      }
      const pg=existing?.pages()[0]||await ctx.newPage(),errors=[],resources=[],consoleLog=[];
      const observers={pageerror:e=>errors.push('pageerror: '+e.message),
        console:m=>{consoleLog.push({type:m.type(),text:m.text().slice(0,2000)});if(m.type()==='error')errors.push('console: '+m.text().slice(0,500));},
        response:r=>{if(r.status()>=400)resources.push({status:r.status(),path:new URL(r.url()).pathname});},
        requestfailed:r=>resources.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText})};
      for(const [event,observer]of Object.entries(observers))pg.on(event,observer);
      const quality=tier===3?'full':'lite',flag=optin?'only:'+OLD.concat(KEYS,'nhaken').join(','):'all',tag=kind+'-T'+tier+(existing?'-warm':'-cold');
      const start=Date.now();
      const url=`http://127.0.0.1:${port}/index.html?qa=1&qaTier=${tier}&server=off&quality=${quality}&aq=0&assetsrc=local&time=10:00&timefreeze=1&weather=clear&month=6&lmproc=${flag}`;
      await pg.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
      try { await pg.waitForFunction(()=>window.__hp?.teleport&&window.__nx142?.post,null,{timeout:300000}); }
      catch(e){save(tag+'-boot-failure.json',{error:String(e),errors,resources,consoleLog,probe:await pg.evaluate(()=>({pre:window.__nx142?.pre,post:window.__nx142?.post})).catch(()=>null)});throw e;}
      if(phone) {
        const portrait=pg.getByRole('button',{name:'Vẫn chơi màn hình dọc',exact:true});
        if(await portrait.isVisible())await portrait.click();
        check(await pg.locator('#rotateHint').evaluate(e=>e.classList.contains('hidden')),tag+' portrait prompt dismissed');
      }
      await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();});
      await pg.waitForFunction(()=>{const b=document.querySelector('#startBtn');return b&&!b.disabled&&!b.classList.contains('loading');},null,{timeout:300000});
      await pg.evaluate(()=>{(document.querySelector('#mpSolo')||document.querySelector('#startBtn'))?.click();window.__hp.pinQuality(true);});
      await pg.waitForFunction(()=>document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
      await pg.waitForTimeout(1500);
      const data=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,pre:__nx142.pre,post:__nx142.post,state:JSON.parse(JSON.stringify(__hp.world.lmProc)),date:__hp.world.trees.getDate()}));
      const smoke=await pg.evaluate(()=>({renderer:__hp.gpu,startedMs:__gpusmoke.started||null,errors:__gpusmoke.events.map(e=>({...e,sig:e.kind+'|'+e.msg})),programs:__gpusmoke.programs,maxLocs:__gpusmoke.maxLocs}));
      const gpuSmoke=finalize([{id:tag,...smoke}]);
      const record={tag,kind,tier,url,functionalOnly:functional,readyMs:Date.now()-start,...data,gpuSmoke,smoke,errors,resources};records.push(record);save(tag+'.json',record);save(tag+'-console.json',consoleLog);
      check(data.tier===tier,tag+' pinned tier',data.tier);
      if(!functional)check(gpuSmoke.verdict==='pass',tag+' gpusmoke native renderer/shaders',gpuSmoke);
      check(data.state.fallback===false,tag+' real module worker without fallback');
      check(data.state.complete===true&&data.state.pending===0&&!data.state.error,tag+' lmProc.done complete');
      check(data.state.cache.errors===0,tag+' cache errors',data.state.cache);
      if(optin) {
        check(Object.keys(data.state.built).length===OLD.length+KEYS.length+1,tag+' all registrations including nhaken published');
        for(const key of KEYS) {
          const b=data.state.built[key],post=data.post.byKey[key];
          check(!!b&&b.tris>0,tag+' published '+key);
          check(post.legacyObjects===0&&post.legacyMasses===0&&post.legacySolids===0&&post.legacyCircles===0,tag+' no replaced legacy '+key,post);
          check(data.pre.plans[key]===1,tag+' one plan '+key,data.pre.plans[key]);
          check(data.pre.byKey[key].new.meshes===b?.meshes,tag+' pre-freeze mesh inventory '+key);
        }
        check(Object.keys(data.state.finalized||{}).sort().join(',')==='rap78,ubnd',tag+' only two late finalizers');
        check(data.pre.sameCars&&data.pre.cars===40,tag+' all hospital cars retained',data.pre.cars);
        check(data.pre.keep.every(x=>x.present),tag+' original school/hospital flags, poles and neighbors retained',data.pre.keep);
        if(existing)check(Object.values(data.state.built).every(b=>b.cacheHit),tag+' all 19 warm cache hits',data.state.cache);
      }else if(candidate)check(KEYS.every(k=>!Object.hasOwn(data.state.built,k))&&!data.state.finalized,tag+' default excludes every opt-in');
      const game={br:browser,ctx,pg,errors,tier,gpu:data.gpu,hpReadyMs:record.readyMs,startReadyMs:record.readyMs,record,
        cleanUI:async()=>{await pg.evaluate(()=>{__hp.resident?.coach?.setEnabled(false);document.querySelector('[data-coach="resident.later"]')?.click();document.querySelector('.lean-coach-close')?.click();for(const d of document.querySelectorAll('dialog[open]'))d.close();for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar']){const e=document.getElementById(id);if(e)e.style.display='none';}});},
        detach:()=>{for(const [event,observer]of Object.entries(observers))pg.off(event,observer);},close:async()=>{}};
      return game;
    }
    const adapterPath=path.join(out,'shared-launch.mjs');
    save('shared-launch.mjs',`export const openGame=async()=>globalThis.__nx142Shared;\nexport function args(a=process.argv.slice(2)){return{get:(k,d)=>{let i=a.indexOf('--'+k);return i<0?d:a[i+1]},has:k=>a.includes('--'+k)}}\nexport const defaultOut=()=>${JSON.stringify(out)};\nexport const mapdata=()=>import(${JSON.stringify(pathToFileURL(path.join(ROOT,'js/mapdata.js')).href)});\n`);
    const loaderPath=path.join(out,'shared-loader.mjs');
    save('shared-loader.mjs',`export async function resolve(s,c,n){const r=await n(s,c);return r.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify(pathToFileURL(adapterPath).href)},shortCircuit:true}:r;}\n`);
    const {register}=await import('node:module');register(pathToFileURL(loaderPath),import.meta.url);
    async function tool(g,name) {
      globalThis.__nx142Shared=g;
      const argv=process.argv,exit=process.exit,log=console.log,error=console.error,lines=[],sentinel=new Error('NX142_TOOL_EXIT');let status=0;
      process.argv=[process.execPath,path.join(ROOT,'tools',name+'.mjs'),'--out',path.join(out,'tour-'+g.record.tag),'--wait','250','--settle','500','--quality',g.tier===3?'full':'lite'];
      console.log=(...a)=>{lines.push(a.join(' '));log(...a);};console.error=(...a)=>{lines.push(a.join(' '));error(...a);};
      process.exit=code=>{status=code;throw sentinel;};
      try{await import(pathToFileURL(path.join(ROOT,'tools',name+'.mjs')).href+'?nx142='+g.record.tag);}
      catch(e){if(e!==sentinel){status=1;lines.push(String(e.stack||e));}}
      finally{process.argv=argv;process.exit=exit;console.log=log;console.error=error;save(name+'-'+g.record.tag+'.log',lines.join('\n')+'\n');save(name+'-'+g.record.tag+'-status.json',{status,sourceHash:hash(read('tools/'+name+'.mjs')),sharedBrowser:true});}
      return status;
    }
    async function shot(g,key,view,hour) {
      const camera=await g.pg.evaluate(async({key,view,hour})=>{
        const hp=__hp,T=hp.THREE,{LM,LM_FACE}=await import('/js/mapdata.js'),{LM_POLY,LM_CENTROID}=await import('/js/landmark_polys.js');
        const b=hp.world.lmProc.built[key],P=LM_POLY[key],center=LM_CENTROID[key]||LM[key],face=LM_FACE[key]||[0,1];
        let target=b?.gate||b?.layout?.main?.center||center,normal=face;
        if(key==='rap78') {
          const F=hp.world.lmProc.planned[key].frame;
          normal=[Math.sin(F.th),Math.cos(F.th)];
          target=[F.ox+normal[0]*b.depth/2,F.oz+normal[1]*b.depth/2];
        }
        if(key==='bvviettiep'&&b?.gateLayout?.[0]){const g=b.gateLayout[0];target=[g.x,g.z];normal=[g.nx,g.nz];}
        const radius=Math.max(...P.map(p=>Math.hypot(p[0]-center[0],p[1]-center[1]))),closeDistance=key==='ubnd'?45:key==='rap78'?25:8;
        const distance=view==='far'?450:view==='high'?radius*1.5:closeDistance;
        const y=hp.gh(target[0],target[1]),look=[target[0],y+(view==='far'?10:5),target[1]],eye=[target[0]+normal[0]*distance,y+(view==='high'?95:view==='far'?50:key==='ubnd'?12:4),target[1]+normal[1]*distance];
        // The close camera uses the actual gate. Other views clear neighboring
        // roofs along the sightline, so a nearby townhouse cannot hide the site.
        let roofClearance=null;
        if(view!=='close') {
          hp.scene.updateMatrixWorld(true);
          const blockers=[];
          for(const mass of hp.world.lmMasses||[])if(mass.key!==key&&mass.ring?.length) {
            const box=new T.Box3();for(const [x,z]of mass.ring)box.expandByPoint(new T.Vector3(x,hp.gh(x,z)+(mass.h||0),z));blockers.push(box);
          }
          for(const mesh of hp.scene.children)if(mesh.isMesh&&mesh.geometry&&!mesh.name.startsWith('lmp_'+key+'_')) {
            // freezeStatic releases CPU vertex arrays after upload. Its saved
            // bounds remain usable; do not read the released attribute array.
            if(!mesh.geometry.boundingBox&&mesh.geometry.attributes.position?.array)mesh.geometry.computeBoundingBox();
            let box=mesh.geometry.boundingBox?.clone();
            if(!box&&mesh.geometry.boundingSphere)box=mesh.geometry.boundingSphere.getBoundingBox(new T.Box3());
            if(!box)continue;
            box.applyMatrix4(mesh.matrixWorld);
            if(box.max.x-box.min.x<140&&box.max.z-box.min.z<140&&box.max.y-box.min.y>3)blockers.push(box);
          }
          let required=eye[1];
          for(let i=1;i<=20;i++) {
            const t=i/20,x=look[0]+(eye[0]-look[0])*t,z=look[2]+(eye[2]-look[2])*t;
            if(Math.hypot(x-look[0],z-look[2])<30)continue;
            for(const box of blockers)if(x>=box.min.x-2&&x<=box.max.x+2&&z>=box.min.z-2&&z<=box.max.z+2)required=Math.max(required,look[1]+(box.max.y+5-look[1])/t);
          }
          eye[1]=required;roofClearance={eyeHeight:required,samples:20,margin:5};
        }
        hp.setTime(hour/24);hp.weather.force('clear',true);hp.pinQuality(true);hp.camOcclusion(false);
        const c=new T.PerspectiveCamera(view==='far'?50:55,hp.camera.aspect,.1,16000);c.position.fromArray(eye);c.lookAt(...look);c.updateMatrixWorld(true);
        const horizonWrites={near:0,far:0};
        // Horizon attempts to expand the lens every frame. Keep the requested
        // acceptance lens fixed and record those writes without touching source.
        for(const [key,value]of [['near',.1],['far',16000]])Object.defineProperty(c,key,{get:()=>value,set:()=>horizonWrites[key]++});
        hp._nx142LensWrites=horizonWrites;
        hp.teleport(eye[0],eye[2],0,.05,.1);hp.camera.copy(c);hp.camera.updateMatrixWorld(true);hp._aerialCam=c;hp.player.group.visible=false;
        hp.dayNight.update(0,hp.pState.pos,c);hp.renderer.shadowMap.needsUpdate=true;
        return{eye,target:look,roofClearance,targetKind:view==='close'&&key!=='ubnd'?'real gate':'above roofs',near:c.near,far:c.far,fov:c.fov,aspect:c.aspect,matrix:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),tier:hp.tier,gpu:hp.gpu};
      },{key,view,hour});
      await g.pg.waitForTimeout(700);
      await g.cleanUI();
      await g.pg.waitForFunction(()=>!document.querySelector('#coach-overlay:popover-open')&&!document.querySelector('#resident-coach:not([hidden])'),null,{timeout:3000});
      const current=await g.pg.evaluate(()=>({matrix:__hp._aerialCam.matrixWorld.toArray(),projection:__hp._aerialCam.projectionMatrix.toArray(),near:__hp._aerialCam.near,far:__hp._aerialCam.far,
        horizonWrites:__hp._nx142LensWrites,coachEnabled:__hp.resident?.coach?.enabled,coachSaved:localStorage.getItem('hp3d.coach.enabled'),
        overlay:!!document.querySelector('#resident-coach:not([hidden])'),nearMeshes:__hp.scene.children.filter(o=>o.name.startsWith('lmp_')&&o.userData.farHide).map(o=>({name:o.name,visible:o.visible,farHide:o.userData.farHide}))}));
      check(camera.matrix.every((v,i)=>Math.abs(v-current.matrix[i])<=1e-6)&&camera.projection.every((v,i)=>Math.abs(v-current.projection[i])<=1e-6)&&camera.near===current.near&&camera.far===current.far,g.record.tag+' camera pin '+key+'/'+view+'/'+hour);
      check(current.near===.1&&current.far===16000&&!current.overlay&&current.coachSaved==='off'&&current.coachEnabled!==true,g.record.tag+' pinned horizon and disabled coach');
      const file=g.record.tag+'-'+key+'-'+view+'-'+hour+'.png';await g.pg.screenshot({path:path.join(out,file)});
      shots.push({file,sha256:hash(fs.readFileSync(path.join(out,file))),camera,current});save('shots.json',shots);
    }
    // A small software run verifies the harness only. It cannot produce a
    // native verdict or stand in for the complete acceptance matrix below.
    if(functional&&process.argv.includes('--quick')) {
      const cold=await open(1,'optin');await cold.cleanUI();
      for(const [key,view,hour]of [['thcsnq','close',10],['rap78','close',21],['bvviettiep','far',10]])await shot(cold,key,view,hour);
      save(cold.record.tag+'.json',cold.record);cold.detach();
      const warm=await open(1,'optin',cold.ctx);await warm.cleanUI();await shot(warm,'thcstp','close',21);
      save(warm.record.tag+'.json',warm.record);await warm.ctx.close();
      assert.ok(checks.every(c=>c.ok),'functional harness checks failed');
      return;
    }
    const baseRecords={};
    for(const tier of [3,1]) {
      const g=await open(tier,'base');baseRecords[tier]=g.record;
      const legacy=Object.fromEntries(KEYS.map(k=>[k,g.record.pre.byKey[k].legacy]));
      check(legacy.ubnd.tris===5500&&legacy.ubnd.meshes===53,'base T'+tier+' UBND independent producer pin',legacy.ubnd);
      check(legacy.rap78.tris===60&&legacy.rap78.meshes===5,'base T'+tier+' cinema independent producer pin',legacy.rap78);
      check(['thcsnq','thcstp'].every(k=>legacy[k].tris===188&&legacy[k].meshes===7),'base T'+tier+' school independent producer pins',legacy);
      await tool(g,'diag');await g.cleanUI();
      save(g.record.tag+'.json',g.record);await g.ctx.close();
    }
    for(const tier of [3,1]) {
      const g=await open(tier,'default');
      for(const key of KEYS)check(g.record.pre.byKey[key].legacy.tris===baseRecords[tier].pre.byKey[key].legacy.tris,'default T'+tier+' no removal credit '+key);
      await tool(g,'diag');save(g.record.tag+'.json',g.record);await g.ctx.close();
    }
    for(const tier of [3,1]) {
      const cold=await open(tier,'optin');await cold.cleanUI();
      for(const key of KEYS)for(const [view,hour]of [['close',10],['close',21],['high',10],['far',10]])await shot(cold,key,view,hour);
      let newTris=0,removedTris=0,flames=0;
      for(const key of KEYS) {
        const legacy=baseRecords[tier].pre.byKey[key].legacy,b=cold.record.state.built[key];
        check(b.removedGeometry?.tris===legacy.tris&&b.removedGeometry?.meshes===legacy.meshes,'T'+tier+' authoritative removed ledger '+key,{removed:b.removedGeometry,legacy});
        check(b.tris<=legacy.tris&&b.meshes<=legacy.meshes,'T'+tier+' module no larger than own removed legacy '+key,{tris:b.tris,meshes:b.meshes,legacy});
        newTris+=b.tris;removedTris+=legacy.tris;
        const oldTrees=baseRecords[tier].pre.treeRows[key],newTrees=cold.record.pre.treeRows[key];
        const missing=oldTrees.filter(a=>!newTrees.some(b=>a.sp===b.sp&&Math.hypot(a.x-b.x,a.z-b.z)<.01));
        check(!missing.length,'T'+tier+' kept legacy trees '+key,missing);
        for(const [x,z]of b.trees?.positions||[]) {
          const tree=newTrees.find(r=>Math.hypot(r.x-x,r.z-z)<.15);
          check(!!tree&&tree.tris===(tier===3?1056:562),'T'+tier+' actual flame geometry '+key,tree);flames+=tree?.tris||0;
        }
      }
      const delta=newTris+flames-removedTris;
      check(flames<=(tier===3?2112:1124),'T'+tier+' SPECCHK aggregate flame ledger',{flames,limit:tier===3?2112:1124});
      check(delta<=0,'T'+tier+' all-opt-in world delta includes flame trees',{newTris,removedTris,flames,delta});
      await tool(cold,'diag');await tool(cold,'tour');
      save(cold.record.tag+'.json',cold.record);
      cold.detach();
      const warm=await open(tier,'optin',cold.ctx);await warm.cleanUI();
      for(const key of KEYS)for(const [view,hour]of [['close',10],['close',21],['far',10]])await shot(warm,key,view,hour);
      save(warm.record.tag+'.json',warm.record);await warm.ctx.close();
    }
    // Resource/console failures remain attached to each source/tier. Compare
    // candidate-only failures explicitly; never discard inherited failures.
    for(const r of records.filter(r=>r.kind!=='base')) {
      const old=baseRecords[r.tier],baseErrors=new Set(old.errors),baseResources=new Set(old.resources.map(x=>JSON.stringify(x)));
      check(r.errors.every(e=>baseErrors.has(e)),r.tag+' no new console/page errors',r.errors.filter(e=>!baseErrors.has(e)));
      check(r.resources.every(e=>baseResources.has(JSON.stringify(e))),r.tag+' no new resource failures',r.resources.filter(e=>!baseResources.has(JSON.stringify(e))));
    }
  }catch(e){checks.push({ok:false,label:'GPU acceptance exception',detail:String(e.stack||e)});throw e;}
  finally {
    save('checks.json',checks);save('records.json',records);save('shots.json',shots);
    for(const ctx of contexts)await ctx.close().catch(()=>{});
    try{await browser?.close();}finally{release();await new Promise(r=>server.close(r));}
    save('verdict.json',{ok:!functional&&checks.length>0&&checks.every(c=>c.ok),functionalOnly:functional,passed:checks.filter(c=>c.ok).length,failed:checks.filter(c=>!c.ok),browserLifetimes:browser?1:0,closedAt:new Date().toISOString()});
  }
  assert.ok(checks.every(c=>c.ok),'GPU acceptance failures: '+checks.filter(c=>!c.ok).map(c=>c.label).join('; '));
}

if (process.argv.includes('--hook-probe')) await hookProbe();
else if (process.argv.includes('--flags-probe')) await flagsProbe();
else if (process.argv.includes('--gpu')||process.argv.includes('--box-functional')) await gpuAcceptance();
else {
  for (const tier of [3,1]) for (const mode of ['fallback','worker','reject']) {
    test(`NX142 T${tier}: real initial/deferred hook, early/late suppression, ${mode}`,()=>child(['--hook-probe','--mode',mode],tier));
  }
  test('NX142: original freeze throw propagates after restoration and cleanup runs once',()=>child(['--hook-probe','--throws','yes']));
  for (const flag of ['off','only:unknown']) test(`NX142: ${flag} installs no finalizer`,()=>child(['--hook-probe','--flag',flag]));
  for (const flag of ['', 'all', 'off', 'dummy', 'only:'+KEYS.join(',')+',unknown', ...KEYS.flatMap(k=>['dummy:'+k,'dummy2:'+k])]) {
    test('NX142 registry activation '+(flag||'default'),()=>child(['--flags-probe','--flag',flag]));
  }
}
