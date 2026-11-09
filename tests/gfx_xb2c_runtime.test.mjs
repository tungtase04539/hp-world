import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import { kitsOn, kitsSkip, kitsState, prepareKits, kitFadeStep, kitLodTarget } from '../js/gfx/kits/runtime.js';
import { KIT_DITHER_GLSL, kitDitherKeep } from '../js/gfx/kits/render_consts.js';
register('./fixtures/gfx_xb2c/fault_loader.mjs', import.meta.url);

const repoFetch = async url => {
  try { return new Response(fs.readFileSync(fileURLToPath(url)), { status: 200 }); }
  catch { return new Response('', { status: 404 }); }
};

test('kitsOn follows the case-sensitive X0d grammar', () => {
  assert.equal(kitsOn(''), false);
  assert.equal(kitsOn('?gfx2=0'), false);
  assert.equal(kitsOn('?gfx2=KITS'), false);
  assert.equal(kitsOn('?gfx2=1'), true);
  assert.equal(kitsOn('?gfx2=kits'), true);
  assert.equal(kitsOn('?gfx2=kits,diet'), true);
  assert.equal(kitsOn('?gfx2=unknown'), false);
});

test('runtime import is inert and an off preparation skips nothing', async () => {
  const before = kitsState();
  assert.equal(before.on, false);
  assert.equal(before.profile, null);
  const ok = await prepareKits({ search: '?gfx2=0', D: { nB: 0 } });
  assert.equal(ok, false);
  assert.equal(kitsSkip({ index: 0 }), false);
  assert.equal(kitsState().on, false);
});

test('fade index zero is a permanent keep value', () => {
  assert.match(KIT_DITHER_GLSL, /if\s*\(b==0\)return true/);
  for (let level = 0; level <= 3; level += 1 / 17)
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
      assert.equal(kitDitherKeep(0, level, x, y, 0), true);
});

test('LOD hysteresis and the 500 ms adjacent-level fade have no gap', () => {
  assert.equal(kitLodTarget(89, 2, [90, 450], 'T3'), 1);
  assert.equal(kitLodTarget(97, 0, [90, 450], 'T3'), 0);
  assert.equal(kitLodTarget(180, 1, [90, 450], 'T3'), 1);
  assert.equal(kitLodTarget(400, 2, [90, 450], 'T3'), 1);
  assert.equal(kitLodTarget(200, 1, [null, 180], 'T0'), 2);
  for (let ms = 0; ms <= 500; ms += 25) {
    const level = kitFadeStep(2, 1, ms);
    assert.ok(level >= 1 && level <= 2);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const kept = [1, 2].filter(k => kitDitherKeep(k, level, x, y, 4+k));
      assert.equal(kept.length, 1, `hole at ${ms}ms/${x},${y}`);
    }
  }
  assert.equal(kitFadeStep(2, 1, 501), 1);
});

test('a failed runtime data fetch turns the session off and skips nothing', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?xb2c-fetch-failure');
  const ok = await mod.prepareKits({ search: '?gfx2=kits', D: { nB: 0, dead: new Uint8Array() }, fetch: async () => ({ ok: false, status: 503 }) });
  assert.equal(ok, false);
  assert.equal(mod.kitsState().on, false);
  assert.equal(mod.kitsSkip(0), false);
});

test('an ON session remains ON and excludes a phase-1 dead building', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?xb2c-sticky-on');
  const dead = new Uint8Array(44056); dead[0] = 1;
  assert.equal(await mod.prepareKits({ search: '?gfx2=kits', D: { nB: 44056, dead }, fetch: repoFetch, headless: true }), true);
  assert.equal(mod.kitsState().on, true);
  assert.equal(mod.kitsSkip(0), false);
  for (let i = 1; i < 2000; i++) assert.equal(mod.kitsSkip(i), false, 'uncompiled kit must retain legacy');
  assert.ok(mod.kitsState().selected > 0);
  assert.equal(await mod.prepareKits({ search: '?gfx2=0', D: { nB: 0, dead: new Uint8Array() }, fetch: repoFetch, headless: true }), true);
  assert.equal(mod.kitsState().on, true);
});

test('hooks keep one once-evaluated gate and guard runtime calls',() => {
  for (const file of ['js/world.js', 'js/citygen.js']) {
    const source = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.ok(/const _KITS\s*=\s*kitsOn\(\)/.test(source), file);
    assert.equal((source.match(/from ['"]\.\/gfx\/kits\/runtime\.js['"]/g) || []).length, 1, file);
  }
  const world = fs.readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  assert.match(world, /if\s*\(_KITS\)\s*await\s+prepareKits\(/);
  assert.match(world, /if\s*\(_KITS\)\s*kitsAttach\(/);
  assert.match(world, /if\s*\(_KITS\)\s*kitsTick\(/);
});

test('plan and catalogue SHA mismatches leave the complete legacy fabric path',async()=>{
 const {default:plan}=await import('../js/gfx/kits/plan_core_data.js');
 const {default:cards}=await import('../js/gfx/kits/cards_data.js');
 for(const what of ['plan','cards']){
  const mod=await import('../js/gfx/kits/runtime.js?sha-'+what),bad=structuredClone(what==='plan'?plan:cards);bad.sources.rb='bad';if(what==='cards')bad.sources.kitFiles.rb='bad';
  const ok=await mod.prepareKits({search:'?gfx2=kits',D:{nB:plan.count,dead:new Uint8Array(plan.count)},fetch:repoFetch,headless:true,[what]:bad});
  assert.equal(ok,false);for(let b=0;b<plan.count;b++)assert.equal(mod.kitsSkip(b),false);assert.equal(mod.kitsState().on,false);
 }
});

// OFF is a session decision: a later URL change cannot suppress legacy geometry.
test('an OFF decision remains OFF for the session',async()=>{
 const mod=await import('../js/gfx/kits/runtime.js?sticky-off');
 assert.equal(await mod.prepareKits({search:'?gfx2=0'}),false);
 assert.equal(await mod.prepareKits({search:'?gfx2=kits',fetch:()=>{throw Error('must not fetch');}}),false);
 assert.equal(mod.kitsSkip(1),false);
});

test('drain and actual idle-slice faults resolve readiness without switching ON to OFF', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?drain-fault-test');
  const { createIdleScheduler } = await import('../js/lm/idle_build.js');
  for (const location of ['cache', 'slice']) {
    let resolved = false;
    const error = new Error('injected ' + location + ' failure');
    const scheduler = createIdleScheduler({ requestIdle: null });
    const state = {
      on: true, ready: false, initialized: true, working: false, profile: 'T3', signature: {},
      warmBarrier: Promise.resolve(),
      queue: [{ op: 'lod0', cell: '0,0', entries: [] }], requested: new Set(['lod0:0,0']),
      loaded: new Map(), records: new Map(), selected: new Set(), fades: new Set(), slice: [], ticks: [],
      cacheAPI: { kitCacheKey: () => 'test' },
      cache: { get: async () => { if (location === 'cache') throw error; return null; } },
      scheduler, workerAPI: { *buildKitSteps() { yield 'first step'; throw error; } },
      hourUniform: { value: 12 }, geoBytes: 0,
    };
    state.bootReady = new Promise(resolve => { state.resolveReady = v => { resolved = true; resolve(v); }; });
    mod.testSession(state);
    const ready = mod.kitsReady();
    await mod.testDrain();
    assert.equal(resolved, true, location + ' left readiness pending');
    const result = await ready;
    assert.equal(result.on, true);
    assert.equal(result.ready, false);
    assert.match(result.error, new RegExp('injected ' + location));
    assert.equal(state.on, true);
    assert.equal(state.working, false);
    assert.equal(state.requested.size, 0);
  }
});

test('D3-K seeded one-third shutters include pre-opening and midnight wrap', async () => {
  const { kitShopState } = await import('../js/gfx/kits/runtime.js');
  let partial = 0;
  for (let i = 0; i < 1000; i++) {
    const id = 'shop-' + i, plugin = { hours: [[8, 22]] };
    const lunch = kitShopState(id, 0, 12.5, plugin), jitter = lunch.jitter;
    const before = kitShopState(id, 0, 7.75 + jitter, plugin);
    assert.equal(before.open, false);
    assert.equal(before.preOpening, true);
    assert.equal(before.state === 'shutterHalf', lunch.state === 'shutterHalf');
    if (before.state === 'shutterHalf') partial++;
    assert.equal(kitShopState(id, 0, 7.49 + jitter, plugin).state, 'closed');
    assert.equal(kitShopState(id, 0, 8 + jitter, plugin).state, 'open');
    const midnight = kitShopState(id, 0, (23.75 + jitter + 24) % 24, { hours: [[0, 4]] });
    assert.equal(midnight.preOpening, true);
  }
  assert.ok(partial >= 50 && partial <= 110, `seeded 8% cohort: ${partial}/1000`);
});

test('far eviction releases geometry and leases and permits a later rebuild', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?drain-fault-test');
  const T = await import('three'), root = new T.Group(), group = new T.Group();
  root.add(group);
  let disposed = 0, released = 0;
  const entry = { index: 0, key: '0,0', rec: { cx: 5, cz: 5 }, available: new Set([0]),
    initial: true, level: 0, target: 0, desired: 0 };
  const item = { group, lod: 0, indices: [0], packet: { cell: '0,0' }, bytes: 42,
    adapters: [{ dispose() { disposed++; }, setVisible() {}, flush() {} }], owned: [], leases: ['lease'] };
  const state = { on: true, initialized: true, profile: 'T3', ctx: { BUILD_RADIUS: 1600 },
    radius: [90, 450], cells: new Map([['0,0', [entry]]]), loaded: new Map([['lod0:0,0', item]]),
    requested: new Set(['lod1:0,0']), queue: [{ op: 'lod1', cell: '0,0', entries: [entry] }],
    interest: new Set(['0,0']), fades: new Set(), records: new Map([[0, entry]]), center: [0, 0],
    root, geoBytes: 42, library: { release(value) { assert.equal(value, 'lease'); released++; } },
    fade: new T.DataTexture(new Uint8Array(2), 2, 1), fadeBytes: new Uint8Array(2),
  };
  mod.testSession(state);
  mod.testRescan(5000, 5000);
  assert.equal(disposed, 1); assert.equal(released, 1);
  assert.equal(root.children.length, 0); assert.equal(state.geoBytes, 0);
  assert.equal(state.loaded.size, 0); assert.equal(state.requested.size, 0);
  assert.equal(state.queue.length, 0); assert.equal(entry.initial, false);
  assert.equal(entry.available.size, 0); assert.equal(state.fadeBytes[1], 170);
  mod.testRescan(5, 5);
  assert.deepEqual(new Set(state.queue.map(job => job.op)), new Set(['lod0', 'lod1', 'lod2']));
});

test('viewer movement reprioritizes queued detail ahead of shells from the previous cell', async()=>{
 const mod=await import('../js/gfx/kits/runtime.js?drain-fault-test');
 const entry=(index,key,cx)=>({index,key,rec:{cx,cz:5},available:new Set(),initial:false,level:2,target:2,desired:2});
 const old=entry(0,'0,0',5),near=entry(1,'4,0',1205);
 const state={on:true,initialized:true,ready:true,profile:'T3',bootCell:'0,0',ctx:{BUILD_RADIUS:1600},radius:[90,450],
  cells:new Map([['0,0',[old]],['4,0',[near]]]),records:new Map([[0,old],[1,near]]),
  loaded:new Map(),requested:new Set(['lod2:0,0']),queue:[{op:'lod2',cell:'0,0',entries:[old],priority:1}],
  interest:new Set(['0,0']),fades:new Set(),center:[1205,5]};
 mod.testSession(state);mod.testRescan(1205,5);
 assert.equal(state.queue[0].cell,'4,0');assert.equal(state.queue[0].op,'lod0');
 assert.ok(state.queue.some(job=>job.cell==='0,0'&&job.op==='lod2'));
});

test('detail enqueued between rescans keeps viewer priority and the pre-Start barrier in every profile', async()=>{
 const mod=await import('../js/gfx/kits/runtime.js?drain-fault-test');
 const boot=[{index:0,rec:{cx:5,cz:5}}],viewer=[{index:1,rec:{cx:1205,cz:5}}];
 for(const profile of ['T0','T1','T2M','T2','T3'])for(const ready of [false,true]){
  const detail=profile==='T0'?'lod1':'lod0';
  const state={profile,ready,bootCell:'0,0',center:[1205,5],radius:[90,450],queue:[],requested:new Set(),loaded:new Map()};
  mod.testSession(state);
  mod.testEnqueue('lod2','4,0',viewer);
  mod.testEnqueue(detail,'4,0',viewer);
  mod.testEnqueue(detail,'0,0',boot);
  assert.equal(state.queue[0].cell,ready?'4,0':'0,0',profile+' ready='+ready);
  assert.equal(state.queue[0].op,detail);
  assert.equal(state.queue[0].priority,0);
  assert.equal(state.queue.find(j=>j.op==='lod2').priority,1,'shell base tier must stay unchanged');
 }
});

test('worker send failure and deadline terminate transport and clear all pending requests',async t=>{
 const mod=await import('../js/gfx/kits/runtime.js?drain-fault-test');
 const {KIT_RUNTIME}=await import('../js/gfx/kits/render_consts.js');
 t.mock.timers.enable({apis:['setTimeout']});
 for(const mode of ['send','deadline']){
  let terminated=0;
  const state={worker:{postMessage(){if(mode==='send')throw Error('DataCloneError');},terminate(){terminated++;}},workerSerial:0,workerWait:new Map()};
  mod.testSession(state);
  const pending=mod.testWorkerRequest({op:'cache:get',key:'a'});
  const rejected=assert.rejects(pending,mode==='send'?/DataCloneError/:/kit worker timeout/);
  if(mode==='deadline')t.mock.timers.tick(KIT_RUNTIME.workerTimeoutMs);
  await rejected;
  assert.equal(state.workerWait.size,0,mode);
  assert.equal(state.worker,null,mode);
  assert.equal(terminated,1,mode);
  t.mock.timers.tick(KIT_RUNTIME.workerTimeoutMs);
  assert.equal(state.workerStats.timeouts,mode==='deadline'?1:0,'no orphan deadline');
 }
});

test('corrupt cached packets are evicted and rebuilt before publication',async()=>{
 const mod=await import('../js/gfx/kits/runtime.js?drain-fault-test');
 const {buildKitRequest}=await import('../js/gfx/kits/worker.js');
 const rec={id:'b',index:0,seed:7,cx:2,cz:2,footprint:[[0,0],[4,0],[4,4],[0,4]],eave:4,floors:1,baysPerFace:[1,1,1,1],colours:{wall:'#999999',roof:'#555555'}};
 const good=buildKitRequest({op:'lod2',profile:'T1',cell:'0,0',buildings:[rec]});
 const badPosition=structuredClone(good);badPosition.chunks[0].positions[0]=NaN;
 const badIndex=structuredClone(good);badIndex.chunks[0].index[0]=65535;
 const badShape=structuredClone(good);badShape.chunks[0].normals=new Float32Array(1);
 for(const cached of [{}, {...good,cell:'1,0'}, {...good,entries:[]}, badPosition,badIndex,badShape,good]){
  let builds=0;const removed=[],stored=[];
  const state={profile:'T1',signature:{},hourUniform:{value:12},cacheAPI:{kitCacheKey:()=> 'key'},
   cache:{get:async()=>cached,remove:async key=>removed.push(key),put:async(key,packet)=>stored.push(packet)},
   workerAPI:{*buildKitSteps(){builds++;return good;}},scheduler:{async run(g){return g.next().value;}}};
  mod.testSession(state);
  assert.equal(await mod.testPrepareJob({op:'lod2',cell:'0,0',entries:[{index:0,rec}]}),good);
  assert.equal(builds,cached===good?0:1);
  assert.deepEqual(removed,cached===good?[]:['key']);
  assert.deepEqual(stored,cached===good?[]:[good]);
 }
});

test('unaltered builder packets remain usable from cache for all families, LODs and profiles',async()=>{
 const mod=await import('../js/gfx/kits/runtime.js?drain-fault-test');
 const {fixture,catalog,families}=await import('./fixtures/gfx_xb2a/inputs.mjs');
 const {buildKitRequest}=await import('../js/gfx/kits/worker.js');
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');
 const inputs=families.map(family=>fixture(family)),cards=await planCards({inputs,materials:catalog});
 for(const input of inputs)for(const profile of ['T0','T1','T2M','T2','T3'])for(const op of ['lod0','lod1','lod2']){
  const entry={index:input.rec.index,rec:input.rec,lay:{}};
  const packet=structuredClone(buildKitRequest({op,profile,cell:'0,0',buildings:[input],catalog,cards,hour:12}));
  mod.testSession({profile,signature:{},hourUniform:{value:12},shop:{slotFamily:()=>null},cacheAPI:{kitCacheKey:()=> 'key'},
   cache:{get:async()=>packet,remove:async()=>assert.fail('valid packet rejected: '+input.kitRaw.family+'/'+profile+'/'+op)}});
  assert.equal(await mod.testPrepareJob({op,cell:'0,0',entries:[entry]}),packet);
 }
});

test('context recovery reuploads retained geometry and fade before recording a rendered rebuild', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?drain-fault-test');
  const T = await import('three'), scene = new T.Scene(), root = new T.Group(), group = new T.Group();
  const geometry = new T.BoxGeometry(), texture = new T.DataTexture(new Uint8Array(4), 1, 1);
  const material = new T.MeshBasicMaterial(); material.userData.uniforms = { card: { value: texture } };
  const mesh = new T.InstancedMesh(geometry, material, 1);
  group.add(mesh); root.add(group); scene.add(root);
  const fade = new T.DataTexture(new Uint8Array(2), 2, 1), uploaded = [];
  const program = { name: 'restored', cacheKey: 'restored', program: {}, getAttributes: () => ({ position: { locationSize: 1 } }) };
  const canvas = new EventTarget(), renderer = { domElement: canvas, shadowMap: {},
    initTexture(value) { uploaded.push(value); }, getRenderTarget: () => null, setRenderTarget() {},
    compileAsync: async () => {}, properties: { get: () => ({ programs: new Map([['restored', program]]) }) },
    getContext: () => ({ LINK_STATUS: 35714, getProgramParameter: () => true, getProgramInfoLog: () => '' }) };
  const state = { on: true, THREE: T, programDiagnostics: new Map(), initialized: true, root, fade,
    queue: [], loaded: new Map([['lod0:0,0', { group }]]) };
  const previous = window.__hp;
  window.__hp = { scene, renderer, camera: new T.PerspectiveCamera() };
  try {
    mod.testSession(state); mod.testContextRecovery(renderer);
    const version = geometry.attributes.position.version, indexVersion = geometry.index.version;
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    assert.equal(state.contextLost, true);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    assert.equal(state.contextLost, false); assert.equal(state.contextRestores, 1);
    assert.equal(state.contextRestoredMs, null, 'an upload request is not a completed frame');
    assert.equal(geometry.attributes.position.version, version + 1);
    assert.equal(geometry.index.version, indexVersion + 1);
    assert.ok(mesh.instanceMatrix.version > 0);
    assert.deepEqual(new Set(uploaded), new Set([fade, texture]));
    await new Promise(resolve => setImmediate(resolve));
    scene.onAfterRender();
    assert.equal(group.parent, root, 'recompilation must preserve the scene graph');
    assert.ok(Number.isFinite(state.contextRestoredMs)); assert.equal(state.contextGeometry, 1);
    assert.equal(renderer.shadowMap.needsUpdate, true);
  } finally { window.__hp = previous; geometry.dispose(); material.dispose(); fade.dispose(); texture.dispose(); }
});

test('the one-line Start wrapper waits for readiness without a timer bypass', async () => {
  const vm = await import('node:vm');
  const source = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const line = source.split('\n').find(line => line.includes("import('./gfx/kits/runtime.js')"));
  assert.ok(line, 'Start barrier is missing');
  for (const mode of ['on', 'off', 'no-core', 'import-error']) {
    const calls = [];
    let release;
    const readiness = new Promise(resolve => { release = resolve; });
    const gfx = { core: mode !== 'no-core', flags: { has: () => mode !== 'off' },
      warm: async () => { calls.push('warm'); return 17; } };
    vm.runInNewContext(line.replace("import('./gfx/kits/runtime.js')", 'load()'), {
      _gfx: gfx,
      load() {
        calls.push('import');
        if (mode === 'import-error') return Promise.reject(Error('unavailable'));
        return Promise.resolve({ kitsReady: () => { calls.push('ready'); return readiness; } });
      },
      setTimeout() { assert.fail('Start must not bypass readiness on a timer'); },
    });
    let completed = false;
    const run = gfx.warm().then(value => { completed = true; return value; });
    if (mode === 'import-error') { await assert.rejects(run, /unavailable/); continue; }
    for (let i = 0; i < 32; i++) await Promise.resolve();
    assert.equal(calls[0], 'warm');
    if (mode === 'on') {
      assert.equal(completed, false); assert.deepEqual(calls, ['warm', 'import', 'ready']); release();
    } else assert.deepEqual(calls, ['warm']);
    assert.equal(await run, 17);
  }
});
