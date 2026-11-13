await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const {SCHOOLS, SCHOOL_ANCHORS} = await import('../../js/schools/data.js');
const {scanJsLiterals} = await import('../../tools/check_i18n_js.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const {brandHits} = await import('../../tools/ci_brand_grep.mjs');
const toolURL = new URL('../../tools/qa/schools_tour.mjs', import.meta.url);
const before = Reflect.ownKeys(globalThis);
const {tourStops, viewsFor} = await import(toolURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === toolURL.href)
    return {tourStops: () => [], viewsFor: () => []};
  throw error;
});
const after = Reflect.ownKeys(globalThis);
const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const core = SCHOOLS.filter(s => s.zone === 'core' && Math.hypot(s.gate.x, s.gate.z) <= 1500);
const stops = tourStops(SCHOOLS, SCHOOL_ANCHORS);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const area = s => s.synth === 2 ? 0 : Math.abs(s.poly.reduce((v, x, i, p) =>
  i % 2 ? v : v + x * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1], 0)) / 2;
function closest(gate, road) {
  let best;
  for (let i = 1; i < road.length; i++) {
    const [ax, az] = road[i - 1], [bx, bz] = road[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((gate.x - ax) * dx + (gate.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const p = {x: ax + t * dx, z: az + t * dz};
    if (!best || distance(gate, p) < distance(gate, best)) best = p;
  }
  return best;
}

test('SC08 tour stops cover every core level', () => {
  const levels = [...new Set(core.map(s => s.lv))].sort();
  const missing = levels.filter(lv => !stops.some(s => s.lv === lv));
  assert.deepEqual(missing, [], 'SC08 tour stops miss levels: ' + missing.join(','));
});

test('SC08 chooses the largest polygon per level and a dense cluster and anchor', () => {
  assert.equal(stops.length, new Set(core.map(s => s.lv)).size + 2);
  for (const lv of new Set(core.map(s => s.lv))) {
    const rows = stops.filter(s => s.lv === lv);
    assert.equal(rows.length, 1, lv);
    const chosen = core.find(s => s.id === rows[0].schoolId);
    assert.ok(chosen, lv);
    assert.equal(area(chosen), Math.max(...core.filter(s => s.lv === lv).map(area)), lv);
  }
  const cluster = stops.find(s => s.id === 'cluster');
  assert.ok(cluster, 'cluster stop');
  const count = core.filter(s => distance(s.gate, cluster.gate) <= 150 + 1e-6).length;
  assert.ok(count >= 2, 'cluster contains at least two core gates');
  assert.ok(count >= Math.max(...core.map(a => core.filter(b => distance(a.gate, b.gate) <= 150 + 1e-6).length)), 'maximal gate-centred density');
  const anchor = stops.find(s => s.id === 'thcsnq');
  assert.equal(anchor?.schoolId, 'thcsnq');
  assert.deepEqual(anchor.gate, (({x, z}) => ({x, z}))(SCHOOL_ANCHORS.find(a => a.id === 'thcsnq').gate));
});

test('SC08 cameras stand outside, face the gate and stay inside the play radius', () => {
  assert.ok(stops.length > 0);
  for (const stop of stops) {
    const school = SCHOOLS.find(s => s.id === stop.schoolId);
    for (const [kind, min, max] of [['near', 12, 30], ['far', 60, 120]]) {
      const camera = stop[kind], d = distance(camera, stop.gate);
      assert.ok(d >= min && d <= max, `${stop.id}/${kind} distance ${d}`);
      assert.ok(Math.hypot(camera.x, camera.z) <= 1588, `${stop.id}/${kind} play radius`);
      assert.equal(camera.height, 1.6);
      assert.ok(Number.isFinite(camera.pitch));
      const aim = Math.atan2(stop.gate.x - camera.x, stop.gate.z - camera.z);
      const angle = Math.atan2(Math.sin(camera.yaw - aim), Math.cos(camera.yaw - aim));
      assert.ok(Math.abs(angle) <= Math.PI / 18, `${stop.id}/${kind} yaw`);
      const q = school?.road?.length > 1 ? closest(stop.gate, school.road) : null;
      if (q && distance(q, stop.gate) > 1e-6) {
        const dot = ((camera.x - stop.gate.x) * (q.x - stop.gate.x) + (camera.z - stop.gate.z) * (q.z - stop.gate.z)) / d / distance(q, stop.gate);
        assert.ok(dot > .99999, `${stop.id}/${kind} road side`);
      }
    }
  }
});

test('SC08 selection is pure and stable under input order and area ties', () => {
  const copy = structuredClone([SCHOOLS, SCHOOL_ANCHORS]);
  assert.deepEqual(tourStops(SCHOOLS, SCHOOL_ANCHORS), stops);
  assert.deepEqual(tourStops([...SCHOOLS].reverse(), [...SCHOOL_ANCHORS].reverse()), stops);
  assert.deepEqual([SCHOOLS, SCHOOL_ANCHORS], copy);
  const fixture = (id, lv, x, poly = [], synth = 2) => ({id, lv, zone: 'core', synth, poly, gate: {x, z: 0, th: Math.PI / 2}, road: [[x + 2, -10], [x + 2, 10]]});
  const input = [fixture('b', 'mn', 0), fixture('a', 'mn', 40), fixture('c', 'th', 80, [75, -5, 85, -5, 85, 5, 75, 5], 0),
    {...fixture('excluded', 'voc', 2000), zone: 'core'}, {...fixture('city', 'lc', 100), zone: 'cityx'}];
  const actual = tourStops(input, []);
  assert.equal(actual.find(s => s.lv === 'mn')?.schoolId, 'a', 'lexical tie break');
  assert.deepEqual([...new Set(actual.map(s => s.lv).filter(s => s !== 'cluster'))].sort(), ['mn', 'th']);
  const triangle = [fixture('p', 'mn', 0), fixture('q', 'th', 240), fixture('r', 'thpt', 120)];
  triangle[2].gate.z = 120 * Math.sqrt(3);
  triangle[2].road = [[122, triangle[2].gate.z - 10], [122, triangle[2].gate.z + 10]];
  const circle = tourStops(triangle, []).find(s => s.id === 'cluster');
  assert.ok(circle && triangle.every(s => distance(s.gate, circle.gate) <= 150 + 1e-6), 'circle intersection covers all three even though no gate-centred circle can');
  assert.deepEqual(tourStops([], []), []);
});

test('SC08 committed perf views exactly match the deterministic golden views', () => {
  const views = viewsFor(stops);
  let saved;
  try { saved = JSON.parse(read('tools/qa/schools_views.json')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; saved = null; }
  assert.deepEqual(saved, views, 'schools_views.json must equal viewsFor(tourStops(...))');
  assert.ok(views.length >= 2 && views.length <= 4);
  assert.equal(new Set(views.map(v => v.id)).size, views.length);
  assert.ok(views.some(v => v.id === 'sc_cluster'));
  assert.ok(views.some(v => v.id === 'sc_thpt'));
  for (const view of views) {
    assert.match(view.id, /^sc_[a-z0-9_]+$/);
    assert.equal(view.kind, 'golden');
    assert.deepEqual(view.conditions, {hour: 10});
    for (const key of ['x', 'z', 'yaw', 'pitch', 'height']) assert.ok(Number.isFinite(view.camera[key]), key);
    assert.ok(stops.some(stop => JSON.stringify(stop.near) === JSON.stringify(view.camera)), 'view reuses a near camera');
  }
});

test('SC08 G4 school JavaScript contains no literal UI, image assets or brands', () => {
  const files = readdirSync(new URL('../../js/schools/', import.meta.url)).filter(f => f.endsWith('.js')).sort();
  assert.ok(files.length > 0);
  for (const name of files) {
    const file = 'js/schools/' + name, source = read(file);
    assert.deepEqual(scanJsLiterals(source, {file}), [], file);
    assert.doesNotMatch(source, /<text\b|<svg\b/i, file);
    assert.doesNotMatch(source, /\.(png|jpe?g|webp|svg|glb|gltf|ktx2)['"`]/i, file);
    assert.deepEqual(brandHits(source), [], file);
  }
});

test('SC08 G4 school content is bilingual, NFC, Latin and free of insignia/brands', () => {
  const files = readdirSync(new URL('../../content/schools/', import.meta.url)).filter(f => f.endsWith('.json')).sort();
  assert.ok(files.length >= 2);
  function inspect(value, file) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      assert.doesNotMatch(key, /logo|motto|slogan|emblem|crest|badge/i, file + '/' + key);
      inspect(child, file);
    }
    if (typeof value.vi === 'string' || typeof value.en === 'string') for (const lang of ['vi', 'en']) {
      const text = value[lang];
      assert.equal(typeof text, 'string', file + '/' + lang);
      assert.equal(text, text.normalize('NFC'), file);
      assert.doesNotMatch(text.normalize('NFC'), /[\u0300-\u036f]/u, file);
      for (const letter of text.match(/\p{L}/gu) || [])
        assert.match(letter, /^[a-z\u00c0-\u01b0\u1ea0-\u1ef9]$/iu, file + ': ' + letter);
      assert.deepEqual(brandHits(text), [], file + '/' + lang);
    }
  }
  for (const name of files) {
    const file = 'content/schools/' + name, value = JSON.parse(read(file));
    assert.deepEqual(scanContentPairs(value, {file}), [], file);
    inspect(value, file);
  }
  const decor = JSON.parse(read('content/schools/decor.json'));
  assert.match(decor.banner.vi, /20/);
  assert.match(decor.banner.vi, /11/);
});

test('SC08 importing the QA tool has no global side effects', () => {
  assert.deepEqual(after, before);
});

const tour = await import(toolURL.href);

test('SC08R a blocked view never passes', () => {
  const blocked = {clearView:false, hitOwner:'fixture_wall', coachVisible:false, lumaStddev:40,
    visibleSchoolObjects:5, tier:3, requestedTier:3, errors:[]};
  const v = typeof tour.shotVerdict === 'function' ? tour.shotVerdict(blocked) : {pass:true, why:'no shotVerdict'};
  assert.equal(v.pass, false, 'SC08R blocked view passed: ' + v.why);
  assert.equal(v.why, 'blocked:fixture_wall');
});

test('SC08R pose candidates are bounded, deterministic and canonical first', () => {
  for (const stop of stops) for (const kind of ['near', 'far']) {
    const before = structuredClone(stop), cands = tour.poseCandidates(stop, kind);
    assert.deepEqual(cands, tour.poseCandidates(stop, kind));
    assert.deepEqual(stop, before);
    assert.ok(cands.length > 0 && cands.length <= 48);
    for (const key of ['x','z','yaw','pitch','height']) assert.equal(cands[0][key], stop[kind][key]);
    assert.deepEqual(cands[0].delta, {dx:0,dz:0,dy:0,dist:0});
    for (const c of cands) {
      assert.ok(Math.hypot(c.x,c.z) <= 1588);
      const d = distance(c, stop.gate);
      assert.ok(d >= (kind === 'near' ? 10 : 50) - 1e-6 && d <= (kind === 'near' ? 30 : 120) + 1e-6, `${kind}: ${d}`);
      assert.ok([1.6,6,12].includes(c.height));
      assert.ok(Object.values(c.delta).every(Number.isFinite));
    }
  }
  const outside = {gate:{x:2000,z:0},near:{x:2018,z:0,height:1.6,yaw:-Math.PI/2,pitch:0},far:{x:2080,z:0,height:1.6,yaw:-Math.PI/2,pitch:0}};
  assert.deepEqual(tour.poseCandidates(outside,'near'), []);
});

test('SC08R pose selection takes the first clear view and retains failed probes', () => {
  const cands = [{x:1},{x:2},{x:3}], seen = [];
  const selected = tour.pickPose(cands, c => {seen.push(c.x); return {clear:c.x===2,hitOwner:'wall'+c.x};});
  assert.equal(selected.clearView, true);
  assert.deepEqual(selected.camera, cands[1]);
  assert.deepEqual(seen,[1,2]);
  assert.equal(selected.tries.length,2);
  const blocked = tour.pickPose(cands, c => ({clear:false,hitOwner:'wall'+c.x}));
  assert.equal(blocked.clearView,false);
  assert.deepEqual(blocked.camera,cands[0]);
  assert.equal(blocked.tries.length,3);
  assert.deepEqual(blocked.tries.map(t=>t.result.hitOwner),['wall1','wall2','wall3']);
  assert.equal(tour.pickPose([],()=>assert.fail('empty must not probe')).hitOwner,'radius');
  assert.equal(tour.pickPose([],()=>{}).clearView,false);
});

test('SC08R coach, decor, font, console and tier checks cannot be masked by luma', () => {
  const good = {clearView:true,coachVisible:false,lumaStddev:40,visibleSchoolObjects:5,
    tier:3,requestedTier:3,errors:[],decor:'on',decorInstances:3,vietnameseFontLoaded:true,contextLosses:0};
  assert.equal(tour.shotVerdict(good).pass,true);
  for (const change of [{coachVisible:true},{clearView:false,hitOwner:'wall'}, {lumaStddev:3},
    {tier:1},{errors:['fixture']},{failedResponses:[{status:404,path:'/fixture'}]},{decorInstances:0},{vietnameseFontLoaded:false},{contextLosses:1}])
    assert.equal(tour.shotVerdict({...good,...change}).pass,false,JSON.stringify(change));
});

test('SC08R sweep covers all core IDs and the four anchors exactly once', () => {
  const expected = [...SCHOOLS.filter(s=>s.zone==='core').map(s=>s.id),...SCHOOL_ANCHORS.map(s=>s.id)].sort();
  const actual = tour.sweepStops(SCHOOLS,SCHOOL_ANCHORS);
  assert.equal(expected.length,44);
  assert.deepEqual(actual.map(s=>s.schoolId).sort(),expected);
  assert.equal(new Set(actual.map(s=>s.schoolId)).size,44);
  assert.deepEqual(tour.sweepStops([...SCHOOLS].reverse(),[...SCHOOL_ANCHORS].reverse()),actual);
});

test('SC08R coach init disables storage and all three overlay selectors', () => {
  const source = read('tools/qa/schools_tour.mjs');
  assert.match(source,/localStorage\.setItem\('hp3d\.coach\.enabled',\s*'off'\)/);
  for (const selector of ['#coach-overlay','#resident-coach','[class*="lean-coach"]']) assert.ok(source.includes(selector),selector);
  assert.match(source,/display:none!important/);
  assert.match(source,/addInitScript\(coachInit\)/);
});

test('SC08R coach init works before DOM ready and with blocked storage', async () => {
  const {runInNewContext} = await import('node:vm');
  for (const blockedStorage of [false,true]) {
    const values=[],nodes=[],listeners=[];
    const doc={documentElement:null,head:null,
      getElementById:id=>nodes.find(n=>n.id===id),
      createElement:()=>({appendChild(n){this.css=n.text;}}),
      createTextNode:text=>({text}),addEventListener:(_type,fn)=>listeners.push(fn)};
    runInNewContext('('+tour.coachInit.toString()+')()', {document:doc,
      localStorage:{setItem(k,v){if(blockedStorage)throw Error('SecurityError');values.push([k,v]);}}});
    assert.equal(nodes.length,0);
    doc.documentElement={appendChild:n=>nodes.push(n)};
    for(const fn of listeners)fn();
    assert.equal(nodes.length,1);
    assert.equal(nodes[0].css,'#coach-overlay,#resident-coach,[class*="lean-coach"]{display:none!important}');
    assert.deepEqual(values,blockedStorage?[]:[['hp3d.coach.enabled','off']]);
    for(const fn of listeners)fn();
    assert.equal(nodes.length,1,'style installs once');
  }
});


test('SC08R capture rays retain citygen triangles without changing memory/perf modes', () => {
  for(const mode of ['all','shots'])assert.equal(tour.captureFlags(mode),'&fabfree=0');
  for(const mode of ['soak','budget'])assert.equal(tour.captureFlags(mode),'');
  const source=read('tools/qa/schools_tour.mjs');
  assert.match(source,/T\.Mesh\.prototype\.raycast\.call/);
  assert.match(source,/T\.InstancedMesh\.prototype\.raycast\.call/);
  assert.match(source,/QA ray geometry unavailable/);
  assert.ok(source.includes('${captureFlags(mode)}'),'capture flags reach the launch URL');
});

async function rayFixture(mesh) {
  const T=await import('three'),{runInNewContext}=await import('node:vm');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,16/9,.1,200);
  scene.add(mesh);camera.position.set(0,1.6,0);camera.lookAt(0,1.6,20);
  const h={scene,camera,world:{colliders:[],landmarkHit:()=>false},player:{group:new T.Group()}};
  const page={evaluate(fn,payload){
    // Replace only browser module resolution; execute the actual page probe and
    // real Three ray/geometry implementation in a CPU-only fixture.
    const source=fn.toString().replace("await import('/lib/three.module.js')",'__three')
      .replace("await import('/js/terrain.js')",'({groundHeight:()=>0})');
    return runInNewContext('('+source+')(__payload)',{__hp:h,__three:T,__payload:payload});
  }};
  const stop={gate:{x:0,z:20}},cameras=[{x:0,z:0,height:1.6}];
  return {T,h,page,stop,cameras,probe:()=>tour.probePoses(page,stop,cameras)};
}

test('SC08R actual rays reject visible geometry with picking disabled', async () => {
  const T=await import('three'),wall=new T.Mesh(new T.BoxGeometry(12,10,1),new T.MeshBasicMaterial());
  wall.name='fixture_wall';wall.position.set(0,5,8);wall.raycast=()=>{};
  const f=await rayFixture(wall),[blocked]=await f.probe();
  assert.equal(blocked.clear,false);assert.equal(blocked.hitOwner,'fixture_wall');
  wall.visible=false;assert.equal((await f.probe())[0].clear,true);
});

test('SC08R front-sided roofs invalidate interior cameras from below', async () => {
  const T=await import('three'),roof=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshBasicMaterial({side:T.FrontSide}));
  roof.name='fixture_roof';roof.rotation.x=-Math.PI/2;roof.position.y=8;
  const f=await rayFixture(roof),[blocked]=await f.probe();
  assert.equal(blocked.clear,false);assert.equal(blocked.cameraValid,false);assert.equal(blocked.hitOwner,'fixture_roof');
  assert.ok(Math.abs(blocked.hitDist-6.4)<1e-6);
});

test('SC08R interleaved visible instances participate in occlusion', async () => {
  const T=await import('three'),mesh=new T.InstancedMesh(new T.BoxGeometry(12,10,1),new T.MeshBasicMaterial(),1);
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(17),17);
  new T.Matrix4().makeTranslation(0,5,8).toArray(buffer.array);
  mesh.instanceMatrix=new T.InterleavedBufferAttribute(buffer,16,0);mesh.name='fixture_instance';mesh.raycast=()=>{};
  const f=await rayFixture(mesh),[blocked]=await f.probe();
  assert.equal(blocked.clear,false);assert.equal(blocked.hitOwner,'fixture_instance');assert.equal(blocked.instanceId,0);
});

test('SC08R released CPU geometry fails closed instead of a clear verdict', async () => {
  const T=await import('three'),wall=new T.Mesh(new T.BoxGeometry(12,10,1),new T.MeshBasicMaterial());
  wall.name='fixture_released';wall.geometry.attributes.position.array=null;
  const f=await rayFixture(wall);
  await assert.rejects(f.probe(),/QA ray geometry unavailable: fixture_released/);
});

test('SC08R corridor includes the exact -4 m endpoint after a fractional road edge', async () => {
  const T=await import('three'),mesh=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());
  mesh.name='fixture_far';mesh.position.x=10000;
  const f=await rayFixture(mesh);
  f.stop.roadPoint={x:0,z:23.017};f.stop.roadHalfWidth=0;
  f.h.world.colliders=[{x:0,z:15.6,r:.01}];
  const facts=await tour.probePoses(f.page,f.stop,f.cameras,{gate:{x:0,z:20,th:0,h:3.6},fence:[],blocks:[]},true);
  assert.ok(facts.corridor.hits.some(hit=>hit.d===-4&&hit.side===0&&hit.z===16),
    'fractional approach skipped the terminal player disc and missed its circle');
});
