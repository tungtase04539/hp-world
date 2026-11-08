import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {createDressingState, finishDressingPlan} from '../js/gfx/street/context.js';
import {reservePlacement} from '../js/gfx/street/layout.js';
import {STREET_KIT, STREET_RULES, STREET_SIGN_SYSTEM} from '../js/gfx/street/street_data.js';
import {rng} from '../js/gfx/street/seed.js';
import {createMaterialLibrary, poolPlan} from '../js/gfx/materials/library.js';
import {createTokens} from '../js/gfx/materials/tokens.js';
import {CompressedTexture, Matrix4, Vector3, Group} from 'three';
import {predictFormat, levelBytes} from '../js/gfx/tex_formats.js';
import {buildItemGeometry} from '../js/gfx/street/parts.js';
import {prepareStreetInput} from '../js/gfx/street/input.js';
import {listWarm} from '../js/gfx/warmup.js';

const root = new URL('../', import.meta.url);
const required = [['clutter.js', 'clutterPass'], ['decals.js', 'decalsPass'], ['decal_render.js', 'buildStreetDecals']];
const available = required.every(([file]) => fs.existsSync(new URL('js/gfx/street/' + file, root)));
let clutterPass, decalsPass, finishStreetDecalPlan, buildStreetDecals;
if (available) {
  ({clutterPass} = await import('../js/gfx/street/clutter.js'));
  ({decalsPass, finishStreetDecalPlan} = await import('../js/gfx/street/decals.js'));
  ({buildStreetDecals} = await import('../js/gfx/street/decal_render.js'));
}
const need = () => assert.ok(available, 'Missing XB5b5 pass7, pass8 or decal-only factory on dispatch base');
const sha = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const freeze = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };

// Synthetic prior-pass state uses the shipped generic placement ABI, never a sibling producer.
function input({hour = 12, lunar = null, count = 24, cells = 4, surface = () => 2, blocked = null, use = 'moto', shop = 'sua_xe', family = 'tube_house_g1', overlays = []} = {}) {
  const sides = [], frontages = [], bays = [];
  for (let cell = 0; cell < cells; cell++) {
    const x = cell * 300, side = `71:${cell}:1`;
    sides.push({id: side, ri: 71, si: cell, side: 1, c: 't', ax: x, az: 0, ux: 1, uz: 0, nx: 0, nz: 1, L: 294, n: 98, off: 0,
      xs: {curb: 3, fac: 12, sw: 9, hw: 3, park: 3.5}, walkWidth: 1, ok: Array(98).fill(blocked === 'water' ? 0 : 1), mk: Array(98).fill(0)});
    for (let k = 0; k < count; k++) {
      const id = `bay:${cell}:${String(k).padStart(3, '0')}`, bx = x + 6 + k * 11;
      const F = {id: id + '/front', side, gate: null}; frontages.push(F);
      bays.push({id, frontageId: F.id, buildingId: id + '/building', side, streetSlot: Math.floor((bx-x)/3), cell: `${cell}:0`, along: bx-x, width: 10,
        pose: {x: bx, y: surface(bx,12), z: 12, yaw: Math.PI}, normal: [0,0,-1], family, groundUse: use, shopType: shop,
        overlays, eligible: blocked !== 'water', isGate: family === 'pagoda' || family === 'warehouse', archImpost: 4});
    }
  }
  return freeze({schema: 'hp.street.input/1', sides, frontages, bays, doors: [], hour, lunar, date: null, weather: null, events: null,
    groundY: surface, inBuilding: () => blocked === 'building', onCarriage: () => blocked === 'road', nearPano: () => blocked === 'pano',
    openReal: () => blocked === 'water', featured: () => blocked === 'landmark', clearDisc: () => true, obstHit: () => false, buildingAt: () => -1,
    nearDoors: () => blocked === 'door' ? [{isShop: false, x: 0, z: 12, normal: [0,0,-1], width: 4000, depth: 12}] : [],
    nearSides: (x) => sides.filter(s => x >= s.ax && x <= s.ax+s.L), completeness: {complete: true}});
}
function state(options = {}, cells = null) {
  const s = createDressingState(input(options));
  const allBays = s.bays;
  if (cells) s.bays = cells.flatMap(cell => allBays.filter(b => b.cell === cell));
  for (const b of s.bays) {
    const x = b.pose.x;
    reservePlacement(s, {id: b.id+'/row', pass: 6, kind: 'bikeRow', side: b.side, cell: b.cell, bayId: b.id, groupId: b.id+'/parking',
      pose: {x, y: s.input.groundY(x,8), z: 8, yaw: 0}, count: 8, body: {min: [-4,0,-.9], max: [4,1.2,.9]}});
    s.items.push({id: b.id+'/pole', pass: 1, kind: 'pole', item: 'pole_round_85', side: b.side, cell: b.cell, x, y: s.input.groundY(x,3.4), z: 3.4, yaw: 0});
  }
  return s;
}
function run(options = {}, cells = null) { need(); const s = state(options, cells); clutterPass.run(s); decalsPass.run(s); return s; }
function boundaryState(cells=null, produce=true) {
  need();const original=input({count:1,cells:1,use:'grocery',shop:'tap_hoa'}),S={...original.sides[0],L:600,n:200,ok:Array(200).fill(1),mk:Array(200).fill(0)};
  const bays=[280,299.8,300.2,320].map((x,k)=>({...original.bays[0],id:'boundary:'+k,frontageId:'boundary:'+k+'/front',pose:{x,y:2,z:12,yaw:Math.PI},width:3,along:x,streetSlot:Math.floor(x/3),cell:Math.floor(x/300)+':0'}));
  const I=freeze({...original,sides:[S],bays,frontages:bays.map(b=>({id:b.frontageId,side:S.id,gate:null})),nearSides:()=>[S]});
  const s=createDressingState(I);if(cells)s.bays=cells.flatMap(c=>s.input.bays.filter(b=>b.cell===c));
  if(produce){clutterPass.run(s);decalsPass.run(s);}return s;
}
function finite(value) { if (typeof value === 'number') assert.ok(Number.isFinite(value)); else if (value && typeof value === 'object') { assert.ok(!(value instanceof Map)); for (const x of Object.values(value)) finite(x); } }

function renderPlan(count=3) {
  const s = run({count,cells:1});
  return finishStreetDecalPlan(s,'T3');
}
// Self-made in-memory pixel fixtures are explicitly synthetic; they certify the factory ABI,
// not any published XD3 image. Production catalog/manifest are tested separately below.
async function materialHarness({profile='T3',split=false,delay=false,foreignFirst=false,cpuBacked=false}={}) {
  const source = JSON.parse(fs.readFileSync(new URL('content/gfx/materials.json',root)));
  const rows = STREET_KIT.material_classes.decal.tex.map((id,i)=>({...source.decals.find(r=>r.kind==='rgba'),
    id,uid:'fixture/'+id,kind:'rgba',renderClass:'decal',alphaMeaning:'coverage',use:'ground.test',srcW:16,srcH:split&&i%2?8:16,lite:16,hero:false}));
  const foreign={...rows[0],id:'unrelated-row',uid:'fixture/unrelated-row',use:'facade',srcW:128,srcH:64,lite:64};
  const catalog = {...source,materials:[source.materials.find(r=>r.id==='wall_plaster_white_a')],decals:foreignFirst?[foreign,...rows]:rows};
  const texManifest = {rows:rows.map(r=>({uid:r.uid,maps:{albedo:{full:r.uid+'/full',lite:r.uid+'/lite'}}})),files:rows.flatMap(r=>['full','lite'].map(t=>({path:r.uid+'/'+t})))};
  const canvas = new EventTarget(), copies = [], loads = [], renderer = {domElement:canvas,initTexture(){},copyTextureToTexture(...args){copies.push(args);},capabilities:{getMaxAnisotropy:()=>1}};
  if(cpuBacked)renderer.isWebGLRenderer=true; // Existing XB3 guarded CPU array-upload path.
  let resume; const delayed = new Promise(resolve=>{resume=resolve;});
  const textures = {ready:Promise.resolve(),info:()=>({caps:{}}),async load(manifestRow) {
    if (delay) await delayed;
    loads.push(manifestRow.uid); const r=rows.find(r=>r.uid===manifestRow.uid),p=poolPlan(r,profile,catalog),target=predictFormat('albedoA',{});
    const mips=Array.from({length:p.levels},(_,i)=>{const w=Math.max(1,p.w>>i),h=Math.max(1,p.h>>i);return {width:w,height:h,data:new Uint8Array(levelBytes(w,h,target)).fill(96)};});
    return new CompressedTexture(mips,p.w,p.h,target.format);
  }};
  const capacities=foreignFirst?Object.fromEntries([...catalog.materials,...rows].map(r=>[poolPlan(r,profile,catalog).key,16]).concat([[poolPlan(foreign,profile,catalog).key,0]])):16;
  const library = createMaterialLibrary({renderer,profile,catalog,texManifest,textures,capacities}); await library.ready;
  let acquired=0,released=0;const acquire=library.acquire,release=library.release;
  library.acquire=async ids=>{const lease=await acquire(ids);acquired++;return lease;};library.release=lease=>{released++;return release(lease);};
  const warm = new Set(), registerWarm = options=>{assert.ok(options.object.isInstancedMesh);assert.ok(!options.factory);assert.ok(!warm.has(options.id));warm.add(options.id);return ()=>warm.delete(options.id);};
  return {library,tokens:createTokens(catalog),renderer,texManifest,hostMaterialRow:catalog.materials[0].uid,registerWarm,canvas,warm,loads,copies,resume,
    balance:()=>acquired-released,dispose:()=>library.dispose()};
}

if (!isMainThread) {
  const s = workerData.mode === 'boundary' ? boundaryState(workerData.cells) : run(workerData.options, workerData.cells);
  parentPort.postMessage({items: s.items.filter(x => x.pass === 7), decals: s.decals, clutterDiagnostics:s.clutterDiagnostics, decalDiagnostics:s.decalDiagnostics,
    rejections:s.rejections, rejectionCounts:s.rejectionCounts});
} else {
  test('XB5b5 Provides are imported callables and both passes execute on the shipped ABI', async () => {
    need();
    for (const [file, name] of required) assert.ok((await import(new URL('js/gfx/street/'+file, root)))[name]);
    assert.equal(clutterPass.id, 7); assert.equal(clutterPass.name, 'clutter'); assert.equal(typeof clutterPass.run, 'function');
    assert.equal(decalsPass.id, 8); assert.equal(decalsPass.name, 'decals'); assert.equal(typeof decalsPass.run, 'function');
    assert.equal(typeof buildStreetDecals, 'function');
    const s = run(); assert.ok(s.items.some(x => x.pass === 7)); assert.ok(s.decals.length); finite(finishStreetDecalPlan(s, 'T3'));
  });

  test('source-conditioned repair spill, all shop types and ownership references never invent kit geometry', () => {
    need(); const kit = new Set(STREET_KIT.items.map(x => x.id));
    const s = run(); assert.ok(s.items.some(x => x.item === 'tyre_stack')); assert.ok(s.items.some(x => x.item === 'compressor'));
    for (const row of s.items.filter(x => x.pass === 7)) assert.ok(kit.has(row.item), row.item);
    for (const [use, U] of Object.entries(STREET_RULES.ground_uses)) for (const shop of U.shop_types) {
      const q = run({use, shop, count: 1, cells: 1});
      assert.ok(q.items.filter(x => x.pass === 7).every(x => x.item !== 'bikes_display'));
      assert.ok(q.items.filter(x => x.pass === 7).every(x => !['sign_cube','bollard','cart_glass','stall_table_umb'].includes(x.item)));
    }
    assert.equal(Object.keys(STREET_SIGN_SYSTEM.shop_types).length, 52);
  });

  test('closed, gated, water, door, road, building and pano clear zones have no new placements', () => {
    need();
    for (const blocked of ['water','door','road','building','pano','landmark']) {
      const s = run({blocked, cells: 1});
      assert.equal(s.items.filter(x => x.pass === 7).length, 0, blocked); assert.equal(s.decals.length, 0, blocked);
    }
    for (const options of [{hour: 3, use: 'retail', shop: 'cua_hang'}, {use: 'gated', shop: null}, {use: 'vacant', shop: null}]) {
      const s = createDressingState(input(options)); clutterPass.run(s); decalsPass.run(s);
      assert.equal(s.items.length, 0); assert.equal(s.decals.length, 0);
    }
  });

  test('trash and confirmed lunar dusk obey exact open/close boundaries and reject missing calendars', () => {
    need();
    for (const hour of [17.999,18,20.999,21]) {
      const s = run({hour}); assert.equal(s.items.some(x => x.item === 'trash_bags'), hour >= 18 && hour < 21);
    }
    for (const lunar of [null, {}, {day: 1}, {day: 2, confirmed: true}, {day: 1, confirmed: true}, {day: 15, confirmed: true}]) {
      for (const hour of [16.999,17,19.999,20]) {
        const s = run({hour, lunar, use: 'residential', shop: null, family: 'pagoda'});
        assert.equal(s.items.some(x => x.item === 'burn_bin'), !!lunar?.confirmed && [1,15].includes(lunar.day) && hour >= 17 && hour < 20);
      }
    }
  });

  test('pole .7 source RNG is reproducible; oil is linked to actual admitted row bounds', () => {
    need(); const s = run();
    for (const p of s.items.filter(x => x.kind === 'pole')) {
      const found = s.decals.some(d => d.parentId === p.id && d.materialRow === 'xd3_d_pole_base');
      assert.equal(found, rng(p.side, p.id+'/pole-base', 8)() < .7);
    }
    const rows = new Map(s.bikeRows.map(r => [r.id,r]));
    for (const d of s.decals.filter(d => d.source === 'bike-row')) {
      const p = rows.get(d.parentId); assert.ok(p);
      for (const [x,,z] of d.surface.footprint) { assert.ok(x >= p.pose.x-4 && x <= p.pose.x+4); assert.ok(z >= p.pose.z-.9 && z <= p.pose.z+.9); }
    }
    assert.ok(s.decals.some(x => x.source === 'bike-row'));
  });

  test('ground decals follow rendered surface and reject steps and steep slopes', () => {
    need(); const s = run({surface: (x,z) => 2+x*.01+z*.02});
    for (const d of s.decals) {
      for (const [x,y,z] of d.surface.footprint) assert.ok(Math.abs(y-s.input.groundY(x,z)) < 1e-8);
      assert.ok(d.surface.normal[1] > .99); assert.ok(d.surface.normal[1] < 1);
    }
    const steep = run({surface: x => 2+x*.6}); assert.equal(steep.decals.length, 0);
    const step = run({surface: x => 2+(x%1 < .5 ? 0 : .2)}); assert.equal(step.decals.length, 0);
  });

  test('final profile caps join retained parents without changing canonical IDs, seq or caller input', () => {
    need(); const s = run(), before = sha(s.input), snapshots = profiles.map(p => finishStreetDecalPlan(s,p));
    for (let i = 0; i < snapshots.length; i++) {
      const p = snapshots[i], parents = new Set([...p.items,...p.bikeRows,...p.seats,...p.bikes,...p.input.bays].map(x => x.id));
      assert.ok(p.decals.every(x => parents.has(x.parentId))); finite(p);
      for (const cell of new Set(p.decals.map(x => x.cell))) assert.ok(p.decals.filter(x => x.cell === cell).length <= STREET_RULES.caps.instances[p.profile].decals);
      if (i) { const above = new Map(snapshots[i-1].decals.map(x => [x.id,x])); for (const d of p.decals) assert.deepEqual(d, above.get(d.id)); }
    }
    assert.equal(snapshots.at(-1).decals.length, 0); assert.equal(snapshots.at(-1).items.filter(x => x.pass === 7).length, 0); assert.equal(sha(s.input), before);
    assert.equal(finishDressingPlan(s, 'T3').items.filter(x => x.kind === 'pole').length, snapshots[0].items.filter(x => x.kind === 'pole').length);
  });

  test('canonical cells shuffled and sharded across 1, 2, 4 worker_threads have identical plan hashes', async () => {
    need(); const options = {count: 5, cells: 4}, cells = ['3:0','1:0','0:0','2:0'];
    const main = finishStreetDecalPlan(run(options), 'T3');
    assert.equal(sha(main), sha(finishStreetDecalPlan(run(options,cells), 'T3')));
    for (const workers of [1,2,4]) {
      const shards = Array.from({length: workers}, () => []); cells.forEach((c,i) => shards[i%workers].push(c));
      const results = await Promise.all(shards.map(c => new Promise((resolve,reject) => {
        const w = new Worker(new URL(import.meta.url), {workerData: {options, cells: c}});
        w.once('message', resolve); w.once('error', reject); w.once('exit', code => { if (code) reject(Error('worker '+code)); });
      })));
      const merged = state(options); merged.items.push(...results.flatMap(r => r.items)); merged.decals.push(...results.flatMap(r => r.decals));
      merged.clutterDiagnostics = results.flatMap(r=>r.clutterDiagnostics).sort((a,b)=>a.id < b.id ? -1 : a.id > b.id ? 1 : a.source < b.source ? -1 : a.source > b.source ? 1 : 0);
      merged.decalDiagnostics = results.flatMap(r=>r.decalDiagnostics).sort((a,b)=>a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      merged.rejections = results.flatMap(r=>r.rejections).sort((a,b)=>a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      merged.rejectionCounts = {}; for(const r of merged.rejections) merged.rejectionCounts[r.reason]=(merged.rejectionCounts[r.reason]||0)+1;
      assert.equal(sha(finishStreetDecalPlan(merged, 'T3')), sha(main), 'workers='+workers);
    }
    console.log('XB5B5_HASH '+JSON.stringify({kind:'four-cells',workers:[0,1,2,4],sha256:sha(main),items:main.items.length,decals:main.decals.length}));
  });

  test('all fourteen clutter members have authored owners; residential/family/overlay extras reach their intended sources', () => {
    need();const seen=new Set(), cases=[
      {use:'grocery',shop:'tap_hoa'}, {use:'retail',shop:'hoa_tuoi'}, {use:'moto',shop:'sua_xe'},
      {use:'residential',shop:null}, {use:'residential',shop:null,family:'warehouse',overlays:['PORT']},
      {use:'market',shop:'sap_cho',family:'market_hall',hour:8}, {use:'residential',shop:null,family:'pagoda',hour:18,lunar:{day:1,confirmed:true}}
    ];
    for (const options of cases) {
      const s=run(options); for(const r of s.items) if(r.pass===7)seen.add(r.item);
    }
    const s=state({use:'office',shop:'ngan_hang',count:3,cells:1});
    // Kerb-owned members stay where pass4 admitted them; pass7 must not duplicate them.
    for(const [i,item] of ['bin_240','bin_pedal','bollard'].entries()) s.items.push({id:'kerb:'+item,pass:4,kind:'clutter',item,bayId:s.bays[i].id,side:s.bays[i].side,cell:'0:0',pose:{x:6+i*11,y:2,z:4,yaw:0}});
    const before=structuredClone(s.items);clutterPass.run(s);
    for(const item of ['bin_240','bin_pedal','bollard']) { assert.equal(s.items.filter(r=>r.item===item).length,1);seen.add(item); }
    for(const r of before) assert.deepEqual(s.items.find(x=>x.id===r.id),r);
    assert.deepEqual([...seen].filter(id=>STREET_KIT.items.find(x=>x.id===id)?.cat==='clutter').sort(),STREET_KIT.items.filter(x=>x.cat==='clutter').map(x=>x.id).sort());
    console.log('XB5B5_COVERAGE '+JSON.stringify({clutter:[...seen].filter(id=>STREET_KIT.items.find(x=>x.id===id)?.cat==='clutter').sort(),priorPass4:['bin_240','bin_pedal','bollard']}));
    const residential=state({use:'residential',shop:null});for(const b of residential.bays) residential.items.push({id:b.id+'/bin',pass:4,kind:'clutter',item:'bin_240',bayId:b.id,side:b.side,cell:b.cell,pose:{...b.pose}});
    clutterPass.run(residential);assert.equal(residential.items.filter(r=>r.pass===7&&r.item==='bin_120').length,0);
  });

  test('food, tea, actual seats and morning market probabilities come from source tables', () => {
    need();
    for (const [use,shop] of [['food','pho'],['tea','tra'],['cafe','ca_phe']]) {
      const s=createDressingState(input({use,shop}));decalsPass.run(s);
      const maps={...STREET_RULES.ground_uses[use].decals};
      for (const B of s.bays) for (const [materialRow,p] of Object.entries(maps)) {
        assert.equal(s.decals.some(d=>d.parentId===B.id&&d.materialRow===materialRow),rng(B.side,B.id+'/'+materialRow,8)()<p,B.id+'/'+materialRow);
      }
      assert.ok(s.decals.length);
    }
    for (const hour of [4.999,5,10.999,11]) {
      const s=createDressingState(input({hour,use:'market',shop:'sap_cho',family:'market_hall'}));decalsPass.run(s);
      assert.equal(s.decals.some(d=>d.materialRow==='xd3_d_market_litter'),hour>=5&&hour<11);
      for (const d of s.decals) assert.equal(d.sourceProbability,STREET_RULES.overlays.MARKET.decals[d.materialRow]);
    }
    const s=createDressingState(input({use:'tea',shop:'tra'}));
    for (const B of s.bays) reservePlacement(s,{id:B.id+'/table',pass:5,kind:'table',collection:'seats',side:B.side,cell:B.cell,bayId:B.id,groupId:B.id+'/tea',pose:{x:B.pose.x,y:2,z:10,yaw:0},body:{min:[-.4,0,-.3],max:[.4,.5,.3]}});
    const prior=sha(s.seats);decalsPass.run(s);assert.equal(sha(s.seats),prior);
    assert.ok(s.decals.some(d=>d.parentCollection==='seats'));assert.ok(s.decals.every(d=>d.parentCollection==='seats'));
  });

  test('atomic caps remove real parents and never retain orphan oil; zero buckets and nested IDs cover every profile', () => {
    need();const s=run({count:24,cells:1});
    // Use authored count as instance cost of one atomic admitted parking row, no thousands of fake meshes.
    s.bikeRows=s.bikeRows.map(r=>({...r,count:225}));
    const prior=sha({items:s.items,rows:s.bikeRows,decals:s.decals});let above;
    for(const profile of profiles) {
      const p=finishStreetDecalPlan(s,profile), ids=new Set(p.bikeRows.map(r=>r.id));
      assert.ok(p.bikeRows.reduce((n,r)=>n+r.count,0)<=STREET_RULES.caps.instances[profile].bikes_mid);
      assert.ok(p.decals.filter(d=>d.source==='bike-row').every(d=>ids.has(d.parentId)));
      if(profile==='T1') assert.ok(p.stats.decalParents.removed>0);
      if(above) for(const row of p.decals) assert.deepEqual(row,above.decals.find(r=>r.id===row.id)); above=p;
    }
    assert.equal(prior,sha({items:s.items,rows:s.bikeRows,decals:s.decals}));
    // All zero buckets and clutter/decal caps, with one atomic pair at the cutoff.
    const q=createDressingState(input({count:1,cells:1}));
    for(let i=0;i<820;i++) q.items.push({id:'clutter/'+String(i).padStart(4,'0'),pass:7,kind:'clutter',bucket:'clutter',item:'carton_stack',cell:'0:0',groupId:'pair/'+Math.floor(i/2),pose:{x:30,y:2,z:10,yaw:0}});
    for(let i=0;i<610;i++) q.decals.push({id:'d/'+String(i).padStart(4,'0'),pass:8,kind:'decal',bucket:'decals',cell:'0:0',parentId:q.input.bays[0].id,parentCollection:'bays',pose:{x:30,y:2,z:10,yaw:0}});
    for(const profile of profiles) {const p=finishStreetDecalPlan(q,profile);assert.equal(p.items.length,STREET_RULES.caps.instances[profile].clutter);assert.equal(p.decals.length,STREET_RULES.caps.instances[profile].decals);const groups=new Map();for(const r of p.items)groups.set(r.groupId,(groups.get(r.groupId)||0)+1);assert.ok([...groups.values()].every(n=>n===2));}
  });

  test('published-row factory uses actual XB3 batches, finite surface matrices, one pool draw and no shadow; dispose releases only ownership', async () => {
    need();const h=await materialHarness(),p=renderPlan(),f=buildStreetDecals(p,h);
    try {
      assert.ok(f.ready instanceof Promise);await f.ready;
      assert.equal(f.meshes.length,1);assert.equal(f.frameStats().rendered,p.decals.length);assert.equal(f.frameStats().calls,1);assert.equal(f.frameStats().poolSplits,0);
      assert.ok(h.copies.length>0,'ready drains uploads before publishing');
      const mesh=f.meshes[0],M=new Matrix4();assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);
      for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,M);assert.ok(M.elements.every(Number.isFinite));const n=new Vector3(0,0,1).transformDirection(M);assert.ok(n.y>.98);}
      assert.equal(f.frameStats().shadowTriangles,0);assert.equal(f.frameStats().submittedTriangles,p.decals.length*2);assert.ok(f.frameStats().ownedBufferBytes>0);
      console.log('XB5B5_COST '+JSON.stringify({fixture:'synthetic-pixels-actual-XB3',...f.frameStats()}));
      f.update({position:{x:10000,z:10000}});assert.equal(f.frameStats().calls,0);f.update({position:{x:15,z:10}});assert.equal(f.frameStats().calls,1);
      let geometryDisposed=0,instanceDisposed=0,materialDisposed=0;mesh.geometry.addEventListener('dispose',()=>geometryDisposed++);mesh.addEventListener('dispose',()=>instanceDisposed++);mesh.material.addEventListener('dispose',()=>materialDisposed++);
      f.dispose();f.dispose();assert.equal(geometryDisposed,1);assert.equal(instanceDisposed,1);assert.equal(materialDisposed,0);assert.equal(h.balance(),0);assert.equal(h.warm.size,0);assert.equal(f.frameStats().ownedBufferBytes,0);assert.equal(f.meshes.length,0);
      const lease=await h.library.acquire([h.hostMaterialRow]);h.library.release(lease);
    } finally {f.dispose();h.dispose();}
  });

  test('unknown or unpublished art is reported; dispatch XD3 art stays unavailable and T1/T0 never allocate ground decals', async () => {
    need();const p=renderPlan(),catalog=JSON.parse(fs.readFileSync(new URL('content/gfx/materials.json',root))),texManifest=JSON.parse(fs.readFileSync(new URL('content/gfx/textures.json',root)));
    assert.equal(catalog.decals.filter(r=>STREET_KIT.material_classes.decal.tex.includes(r.id)).length,0);
    let allocations=0;const f=buildStreetDecals(p,{library:{ready:Promise.resolve(),acquire(){allocations++;},release(){}},tokens:createTokens(catalog),renderer:{},texManifest});await f.ready;
    assert.equal(f.frameStats().missingArt,p.decals.length);assert.ok(f.frameStats().diagnostics.every(d=>d.reason==='unknown-art-row'));assert.equal(allocations,0);f.dispose();
    const h=await materialHarness();try {
      const noArt=buildStreetDecals(p,{...h,texManifest:{rows:[],files:[]}});await noArt.ready;assert.equal(noArt.frameStats().missingArt,p.decals.length);assert.equal(noArt.frameStats().rendered,0);noArt.dispose();
    } finally {h.dispose();}
    for(const profile of ['T1','T0']) {
      const h=await materialHarness({profile}),plan={...p,profile},f=buildStreetDecals(plan,h);
      try {await f.ready;assert.equal(f.frameStats().policyDisabled,p.decals.length);assert.equal(f.frameStats().rendered,0);assert.equal(h.loads.length,0);assert.equal(h.balance(),0);} finally {f.dispose();h.dispose();}
    }
    assert.throws(()=>buildStreetDecals(p,{}),/Inject/);
  });

  test('pool splits require explicit budget; failure and disposed async work do not leak or publish stale meshes', async () => {
    need();const h=await materialHarness({split:true}),p=finishStreetDecalPlan(run({count:3,cells:1,use:'food',shop:'pho'}),'T3');
    try {
      const f=buildStreetDecals(p,h);await assert.rejects(f.ready,/pool splits/);assert.ok(f.frameStats().poolSplits>0);assert.equal(h.balance(),0);f.dispose();
      assert.throws(()=>buildStreetDecals(p,{...h,maxPoolsPerCell:2}),/remaining street budget/);
      const approved=buildStreetDecals(p,{...h,maxPoolsPerCell:2,allocation:{otherStreetCalls:0,otherStreetTriangles:0}});await approved.ready;assert.equal(approved.frameStats().calls,2);assert.equal(approved.frameStats().poolSplits,1);approved.dispose();assert.equal(h.balance(),0);
      const overBudget=buildStreetDecals(p,{...h,maxPoolsPerCell:2,allocation:{otherStreetCalls:56,otherStreetTriangles:0}});await assert.rejects(overBudget.ready,/budget exceeded/);overBudget.dispose();assert.equal(h.balance(),0);
    } finally {h.dispose();}
    const delayed=await materialHarness({delay:true}),f=buildStreetDecals(renderPlan(),delayed);await new Promise(r=>setTimeout(r,10));f.dispose();delayed.resume();await f.ready;
    assert.equal(f.meshes.length,0);assert.equal(delayed.balance(),0);assert.equal(delayed.warm.size,0);delayed.dispose();
  });

  test('context loss releases owned batches and restoration republishes identical matrices without owning shared materials', async () => {
    need();const h=await materialHarness({cpuBacked:true}),f=buildStreetDecals(renderPlan(),h);
    try {
      await f.ready; const before=Array.from(f.meshes[0].instanceMatrix.array),oldMesh=f.meshes[0],scene=new Group();scene.add(oldMesh);
      const event=new Event('webglcontextlost',{cancelable:true});h.canvas.dispatchEvent(event);assert.ok(event.defaultPrevented);
      assert.equal(f.meshes.length,0);assert.equal(h.balance(),0);assert.equal(h.warm.size,0);assert.equal(f.frameStats().contextLost,true);
      h.canvas.dispatchEvent(new Event('webglcontextrestored'));await f.ready;
      assert.notEqual(f.meshes[0],oldMesh);assert.deepEqual(Array.from(f.meshes[0].instanceMatrix.array),before);assert.equal(h.balance(),f.meshes.length);
      assert.equal(f.meshes[0].parent,scene);assert.equal(scene.children.length,1);
      const restoredMesh=f.meshes[0];h.canvas.dispatchEvent(new Event('webglcontextrestored'));await f.ready;
      assert.equal(f.meshes.length,1);assert.equal(f.meshes[0],restoredMesh);assert.equal(h.balance(),1);
      f.dispose();h.canvas.dispatchEvent(new Event('webglcontextrestored'));assert.equal(f.meshes.length,0);assert.equal(h.balance(),0);
    } finally {f.dispose();h.dispose();}
  });

  test('actual rendered kit vertices fit reserved clutter volumes, including rotated parts and bin taper', () => {
    need();const cases=[{use:'grocery',shop:'tap_hoa'},{use:'residential',shop:null},{use:'moto',shop:'sua_xe'},{use:'retail',shop:'hoa_tuoi'},{use:'food',shop:'pho'},{use:'market',shop:'sap_cho',family:'market_hall',hour:8}];
    const checked=new Set();
    for(const options of cases) for(const r of run(options).items.filter(r=>r.pass===7)) if(!checked.has(r.item)) {
      const g=buildItemGeometry(r.item,0);try {const p=g.getAttribute('position');for(let k=0;k<p.count;k++)for(let axis=0;axis<3;axis++){const v=p.array[k*3+axis];assert.ok(v>=r.body.min[axis]-1e-6&&v<=r.body.max[axis]+1e-6,r.item+' axis '+axis);}} finally {g.dispose();}checked.add(r.item);
    }
    assert.ok(checked.has('bin_120'));assert.ok(checked.has('compressor'));assert.ok(checked.has('goods_shelf'));
  });

  test('normalized surfaceY wins over terrain; pavement, shop-door and thin step samples fail closed', () => {
    need();const raw={sides:[{ri:1,si:0,side:1,c:'t',ax:0,az:0,ux:1,uz:0,nx:0,nz:1,L:60,off:0,n:20,ok:Array(20).fill(1),xs:{curb:3,fac:12,sw:9}}],
      facades:[{id:'normalized-wall',side:'1:0:1',A:[1,12],B:[59,12],normal:[0,0,-1],family:'tube_house_g1',floors:2,groundUse:'food',bays:[{id:'real-bay',x:15,z:12,width:5,groundUse:'food',shopType:'pho'},{id:'real-bay-2',x:25,z:12,width:5,groundUse:'food',shopType:'pho'},{id:'real-bay-3',x:35,z:12,width:5,groundUse:'food',shopType:'pho'}]}],
      hour:8,panoSpots:[],inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,openReal:()=>false,featured:()=>false,groundHeightNoDeck:()=>-3,isWater:()=>false};
    const normalized=prepareStreetInput(raw,{surfaceY:(x,z)=>7+x*.01+z*.02,footprints:{D:{nB:0,nV:0,vStart:new Uint32Array([0]),dead:new Uint8Array(),edge:new Uint8Array()},grid:{at:()=>-1,near:()=>{}}}});
    const s=createDressingState(normalized);assert.ok(s.bays.length);decalsPass.run(s);assert.ok(s.decals.length);
    for(const d of s.decals)for(const [x,y,z]of d.surface.footprint)assert.ok(Math.abs(y-(7+x*.01+z*.02))<1e-8);
    for(const mode of ['edge','shop-door','thin-step']) {
      const i=input({use:'food',shop:'pho',count:3,cells:1}),changed={...i,
        ...(mode==='edge'?{sides:i.sides.map(S=>({...S,xs:{...S.xs,fac:11}}))}:{}),
        ...(mode==='shop-door'?{nearDoors:()=>[{isShop:true,x:0,z:12,normal:[0,0,-1],width:1000,depth:12}]}:{}),
        ...(mode==='thin-step'?{groundY:(x,z)=>z>11.35?2.02:2}:{}),
      },q=createDressingState(changed);clutterPass.run(q);decalsPass.run(q);assert.equal(q.decals.length,0,mode);
    }
  });

  test('standalone tea uses admitted tea-kit/table state; repair oil uses source .8 inside its retained row', () => {
    need();const s=createDressingState(input({count:1,cells:1}));
    for(let i=0;i<30;i++) {
      const id='tea:'+i,x=6+i*8,groupId=id+'/set';
      s.seats.push({id,pass:5,kind:'table',item:'table_low_blue',groupId,side:'71:0:1',cell:'0:0',pose:{x,y:2,z:10,yaw:0},body:{min:[-.4,0,-.3],max:[.4,.5,.3]}});
      s.seats.push({id:id+'/kit',pass:5,kind:'quan',item:'tea_kit',groupId,supportId:id,supportTop:2.5,side:'71:0:1',cell:'0:0',pose:{x,y:2.5,z:10,yaw:0},body:{min:[-.1,0,-.1],max:[.1,.2,.1]}});
    }
    decalsPass.run(s);assert.ok(s.decals.length);assert.ok(s.decals.every(d=>d.parentCollection==='seats'&&!d.parentId.endsWith('/kit')));
    const repair=run({count:12,cells:1});
    for(const row of repair.bikeRows) assert.equal(repair.decals.some(d=>d.parentId===row.id&&d.source==='shop:moto'),rng(row.side,row.id+'/shop-oil',8)()<.8);
  });

  test('boundary cells keep whole transformed clutter footprints and shard identically with one shared street side', async () => {
    need();const main=finishStreetDecalPlan(boundaryState(),'T3'),cells=['1:0','0:0'];assert.ok(main.items.length);
    for(const r of main.items){const g=buildItemGeometry(r.item,0),M=new Matrix4().makeRotationY(r.pose.yaw).setPosition(r.pose.x,r.pose.y,r.pose.z);try{for(let k=0;k<g.attributes.position.count;k++){const v=new Vector3().fromBufferAttribute(g.attributes.position,k).applyMatrix4(M);assert.equal(Math.floor(v.x/300)+':'+Math.floor(v.z/300),r.cell);}}finally{g.dispose();}}
    for(const count of [1,2,4]) {
      const chunks=Array.from({length:count},()=>[]);cells.forEach((c,i)=>chunks[i%count].push(c));
      const fragments=await Promise.all(chunks.map(c=>new Promise((resolve,reject)=>{const w=new Worker(new URL(import.meta.url),{workerData:{mode:'boundary',cells:c}});w.once('message',resolve);w.once('error',reject);w.once('exit',code=>{if(code)reject(Error('worker '+code));});})));
      const s=boundaryState(null,false);s.items=fragments.flatMap(r=>r.items);s.decals=fragments.flatMap(r=>r.decals);
      s.clutterDiagnostics=fragments.flatMap(r=>r.clutterDiagnostics).sort((a,b)=>a.id.localeCompare(b.id)||a.source.localeCompare(b.source));s.decalDiagnostics=fragments.flatMap(r=>r.decalDiagnostics);
      s.rejections=fragments.flatMap(r=>r.rejections).sort((a,b)=>a.id.localeCompare(b.id));s.rejectionCounts={};for(const r of s.rejections)s.rejectionCounts[r.reason]=(s.rejectionCounts[r.reason]||0)+1;
      assert.equal(sha(finishStreetDecalPlan(s,'T3')),sha(main),'boundary workers='+count);
    }
    console.log('XB5B5_HASH '+JSON.stringify({kind:'boundary-cells',workers:[0,1,2,4],sha256:sha(main),items:main.items.length,decals:main.decals.length}));
  });

  test('published pool selection never allocates an unrelated first catalogue row; default warm registry is released', async () => {
    need();const h=await materialHarness({foreignFirst:true}),before=listWarm().length,f=buildStreetDecals(renderPlan(),{...h,registerWarm:undefined});
    try {await f.ready;assert.equal(f.frameStats().rendered,renderPlan().decals.length);assert.ok(listWarm().length>before);assert.ok(!h.loads.includes('fixture/unrelated-row'));f.dispose();assert.equal(listWarm().length,before);assert.equal(h.balance(),0);}finally{f.dispose();h.dispose();}
  });

  test('immutable XD3 source pins and parsed exports; producers do not import sibling owners or use random globals', () => {
    need();const expected={street_kit:'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d',street_rules:'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7',sign_system:'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'};
    for(const [name,pin] of Object.entries(expected)){const bytes=fs.readFileSync(new URL('content/gfx/'+name+'.json',root));assert.equal(createHash('sha256').update(bytes).digest('hex'),pin);const data=JSON.parse(bytes);delete data.source;assert.deepEqual(data,{street_kit:STREET_KIT,street_rules:STREET_RULES,sign_system:STREET_SIGN_SYSTEM}[name]);}
    for(const file of ['clutter.js','decals.js']) {const code=fs.readFileSync(new URL('js/gfx/street/'+file,root),'utf8');assert.doesNotMatch(code,/Math\.random|Date\.now|from ['"]\.\/(?:facade|kerb|seating|parked|poles|clutter|decals)\.js/);assert.doesNotMatch(code,/\.seq\s*=|\.seq\+\+/);}
  });

  test('direct prior-pass rows block clutter without mutation or reroll, including transformed supports', () => {
    need();const s=createDressingState(input({count:8,cells:1}));
    for(const B of s.bays)s.seats.push({id:B.id+'/existing',pass:5,kind:'table',side:B.side,cell:B.cell,bayId:B.id,groupId:B.id+'/existing',pose:{x:B.pose.x,y:2,z:11,yaw:Math.PI/2},scale:[1,1,1],body:{min:[-1,0,-5],max:[1,1,5]}});
    const prior=sha(s.seats);clutterPass.run(s);assert.equal(s.items.length,0);assert.ok(s.clutterDiagnostics.some(d=>d.reason==='prior-pass-occupancy'));assert.equal(sha(s.seats),prior);
  });

  test('GPU-only shared pools fail restore honestly unless the material owner supplies completion', async () => {
    need();const h=await materialHarness(),p=renderPlan();
    try {
      const f=buildStreetDecals(p,h);await f.ready;h.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));h.canvas.dispatchEvent(new Event('webglcontextrestored'));
      await assert.rejects(f.ready,/owner restoration/);assert.equal(f.meshes.length,0);assert.equal(h.balance(),0);f.dispose();
      let restored=0;const owned=buildStreetDecals(p,{...h,async restoreMaterials(context){assert.equal(context.library,h.library);restored++;}});await owned.ready;
      h.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));h.canvas.dispatchEvent(new Event('webglcontextrestored'));await owned.ready;assert.equal(restored,1);assert.ok(owned.meshes.length);owned.dispose();assert.equal(h.balance(),0);
    } finally {h.dispose();}
  });

  test('rotated/scaled admitted row bounds keep each oil patch and preserve one patch per four metres', () => {
    need();
    for(const yaw of [Math.PI/2,Math.PI/4,-Math.PI/3]) {
      const I=input({count:1,cells:1,use:'residential',shop:null}),S={...I.sides[0],xs:{curb:3,fac:40,sw:37}},q=createDressingState({...I,sides:[S],nearSides:()=>[S]});
      q.bikeRows.push({id:'rotated-row',pass:6,kind:'bikeRow',side:S.id,cell:'0:0',bayId:I.bays[0].id,groupId:'row-group',pose:{x:40,y:2,z:20,yaw},scale:[2,1,1],body:{min:[-4,0,-.9],max:[4,1.2,.9]}});
      decalsPass.run(q);assert.equal(q.decals.filter(d=>d.source==='bike-row').length,4);
      for(const d of q.decals)for(const [x,,z]of d.surface.footprint){const u=((x-40)*Math.cos(yaw)-(z-20)*Math.sin(yaw))/2,v=(x-40)*Math.sin(yaw)+(z-20)*Math.cos(yaw);assert.ok(u>=-4-1e-8&&u<=4+1e-8&&v>=-.9-1e-8&&v<=.9+1e-8);}
    }
  });

  test('factory drops orphan/invalid descriptors and waits for per-batch readiness without publishing partial meshes', async () => {
    need();const h=await materialHarness(),p=renderPlan(),orphan={...p.decals[0],id:'orphan',parentId:'removed-row'},invalid={...p.decals[0],id:'invalid',surface:{...p.decals[0].surface,normal:[NaN,1,0]}};
    try {
      const f=buildStreetDecals({...p,decals:[orphan,invalid,...p.decals]},h);await f.ready;assert.equal(f.frameStats().orphaned,1);assert.equal(f.frameStats().invalid,1);assert.equal(f.frameStats().rendered,p.decals.length);f.dispose();
      const acquire=h.library.acquire;let calls=0,resume;const wait=new Promise(r=>{resume=r;});
      h.library.acquire=async ids=>{const lease=await acquire(ids);if(++calls===2)await wait;return lease;};
      const g=buildStreetDecals(p,h);await new Promise(r=>setTimeout(r,10));assert.equal(g.meshes.length,0);g.dispose();resume();await g.ready;assert.equal(g.meshes.length,0);assert.equal(h.balance(),0);assert.equal(h.warm.size,0);
    } finally {h.dispose();}
  });

  test('context loss during per-batch readiness still requires restoration of shared GPU-only pools', async () => {
    need();const h=await materialHarness(),acquire=h.library.acquire;let calls=0,resume,entered;
    const waiting=new Promise(r=>{resume=r;}),started=new Promise(r=>{entered=r;});
    h.library.acquire=async ids=>{const lease=await acquire(ids);if(++calls===2){entered();await waiting;}return lease;};
    const f=buildStreetDecals(renderPlan(),h),oldReady=f.ready;
    try {
      await started;assert.equal(f.meshes.length,0);
      h.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));h.canvas.dispatchEvent(new Event('webglcontextrestored'));
      await assert.rejects(f.ready,/owner restoration/);assert.equal(f.meshes.length,0);
      resume();await oldReady;assert.equal(h.balance(),0);assert.equal(h.warm.size,0);
    } finally {resume();await oldReady;f.dispose();h.dispose();}
  });

  test('missing clock omits scheduled spill and clutter respects H/W lanes and canonical residential gaps', () => {
    need();
    const noClock=createDressingState(input({hour:null,use:'food',shop:'pho'}));clutterPass.run(noClock);decalsPass.run(noClock);
    assert.equal(noClock.items.length,0);assert.equal(noClock.decals.length,0);assert.equal(noClock.choices[noClock.bays[0].id].scheduled,false);
    const lunar=createDressingState(input({hour:null,use:'residential',shop:null,family:'pagoda',lunar:{day:1,confirmed:true}}));clutterPass.run(lunar);
    assert.ok(lunar.items.every(r=>!['trash_bags','burn_bin'].includes(r.item)));
    for(const [c,walkWidth] of [['h',1.6],['w',1],['r',.8],['p',1.5],['s',1.2],['t',1]]) {
      const I=input({use:'grocery',shop:'tap_hoa',cells:1}),S={...I.sides[0],c,walkWidth},s=createDressingState({...I,sides:[S],nearSides:()=>[S]});
      clutterPass.run(s);
      if(['h','w'].includes(c)){assert.equal(s.items.length,0);assert.ok(s.rejections.some(r=>r.reason==='alley-walk-lane'));continue;}
      assert.ok(s.items.length,c+' has eligible spill');
      for(const r of s.items) {
        const box=r.body,cs=Math.cos(r.pose.yaw),sn=Math.sin(r.pose.yaw),points=[];
        for(const x of [box.min[0],box.max[0]])for(const z of [box.min[2],box.max[2]])points.push([r.pose.x+cs*x+sn*z,r.pose.z-sn*x+cs*z]);
        if(c==='r')for(let x=Math.min(...points.map(p=>p[0]));x<=Math.max(...points.map(p=>p[0]));x+=.05)assert.ok(((x%10)+10)%10>=.8-1e-8,'residential gap '+r.id);
        else assert.ok(points.every(p=>p[1]>S.xs.curb+.7+walkWidth),'walk lane '+r.id);
      }
    }
  });
}
