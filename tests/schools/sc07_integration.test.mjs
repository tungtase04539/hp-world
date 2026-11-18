await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const { SCHOOLS, SCHOOL_ANCHORS } = await import('../../js/schools/data.js');
const { rbData } = await import('../../js/rbdata.js');
const { LM_POLY, LM_CENTROID } = await import('../../js/landmark_polys.js');
const { scanJsLiterals } = await import('../../tools/check_i18n_js.mjs');
const { brandHits } = await import('../../tools/ci_brand_grep.mjs');
const flagURL = new URL('../../js/schools/flag.js', import.meta.url);
const keysBefore = Reflect.ownKeys(globalThis);
const flag = await import(flagURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === flagURL.href) {
    return { SCHOOLS_DEFAULT: false, schoolsEnabled: () => false, schoolClaimPolys: () => [] };
  }
  throw error;
});
const keysAfter = Reflect.ownKeys(globalThis);
const core = SCHOOLS.filter(s => s.zone === 'core' && (s.synth === 0 || s.synth === 1));
const pairs = flat => Array.from({ length: flat.length / 2 }, (_, i) => flat.slice(i * 2, i * 2 + 2));
function inside(x, z, P) {
  let hit = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}
function centroid(D, b) {
  const s = D.vStart[b], n = D.vStart[b + 1] - s;
  let A = 0, cx = 0, cz = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, xa = D.x[s + i], za = D.z[s + i];
    const xb = D.x[s + j], zb = D.z[s + j], c = xa * zb - xb * za;
    A += c; cx += (xa + xb) * c; cz += (za + zb) * c;
  }
  return Math.abs(A) < 1e-6 ? [D.x[s], D.z[s]] : [cx / (3 * A), cz / (3 * A)];
}
const { beforeThcsnq1World } = await import('../thcsnq1_oracles.mjs');
const worldSource = beforeThcsnq1World(read('js/world.js')); // THCSNQ1 exact hook provenance
const blocks = [...worldSource.matchAll(/^[ \t]*\/\/ SCHOOLS2011:begin (flag|claim|init|legacy)\n([\s\S]*?)^[ \t]*\/\/ SCHOOLS2011:end\n/gm)];
const block = kind => blocks.filter(m => m[1] === kind).map(m => m[2]).join('\n');

test('SC07 flag on: no RB centre survives inside a core school poly', async t => {
  const { claimPoly, claimAt, claimsAll } = await import('../../js/claims.js?sc07=fresh');
  assert.equal(claimsAll().length, 0, 'fresh registry');
  for (const [P, name] of flag.schoolClaimPolys()) claimPoly(P, 'landmark', name);
  const D = rbData(), polygons = core.map(s => pairs(s.poly));
  let count = 0, survivors = 0;
  for (let b = 0; b < D.nB; b++) {
    const [cx, cz] = centroid(D, b);
    if (!polygons.some(P => inside(cx, cz, P))) continue;
    count++;
    if (!claimAt(cx, cz)) survivors++;
  }
  t.diagnostic(JSON.stringify({ inside: count, survivors, claims: claimsAll().length }));
  assert.ok(count > 0, 'SC07 vacuous');
  assert.equal(survivors, 0, 'SC07 ' + survivors + ' RB centres survive inside core school polys');
});

test('SC07 world.js has no SCHOOLS2011 claim block', () => {
  const hook = blocks.find(m => m[1] === 'claim');
  assert.ok(hook, 'SC07 world.js has no SCHOOLS2011 claim block');
  const sites = worldSource.indexOf("{ const ps = lmProcSites(); for (const [n, P] of ps) claimPoly(P, 'landmark', 'lmproc_' + n);");
  assert.ok(hook.index > sites && hook.index < worldSource.indexOf('_fab = buildRealFabric('));
  assert.match(hook[2], /if \(SCHOOLS_ON\) for \(const \[P, n\] of schoolClaimPolys\(\)\) claimPoly\(P, 'landmark', n\);/);
  const calls = [];
  const run = new Function('SCHOOLS_ON', 'schoolClaimPolys', 'claimPoly', hook[2]);
  run(false, () => { throw Error('off enumerated schools'); }, () => { throw Error('off claim'); });
  run(true, flag.schoolClaimPolys, (...args) => calls.push(args));
  assert.deepEqual(calls, flag.schoolClaimPolys().map(([P, n]) => [P, 'landmark', n]));
});

test('SC07 flag OFF/ON tables preserve invalid, throwing and first-duplicate semantics', () => {
  assert.equal(typeof flag.SCHOOLS_DEFAULT,'boolean');
  const invalid={toString(){throw Error('invalid search');}},symbol=Symbol('x');
  const OFF=[['',false],['?',false],['?other=1',false],['?schools2011=1',true],['schools2011=1',true],['?other=0&schools2011=1&x=2',true],['?schools2011=0',false],['?schools2011=true',false],['?schools2011=01',false],['?schools2011=',false],['?schools2011=%31',true],['?schools2011=0&schools2011=1',false],['?schools2011=1&schools2011=0',true],['?Schools2011=1',false],[null,false],[undefined,false],[symbol,false],[invalid,false]];
  const ON=[['',true],['?',true],['?other=1',true],['?schools2011=1',true],['schools2011=1',true],['?other=0&schools2011=1&x=2',true],['?schools2011=0',false],['?schools2011=true',true],['?schools2011=01',true],['?schools2011=',true],['?schools2011=%31',true],['?schools2011=0&schools2011=1',false],['?schools2011=1&schools2011=0',true],['?Schools2011=1',true],[null,true],[undefined,true],[symbol,true],[invalid,true]];
  for(const [search,expected]of flag.SCHOOLS_DEFAULT?ON:OFF)assert.equal(flag.schoolsEnabled(search),expected,'search case '+typeof search);
  assert.deepEqual(keysAfter,keysBefore,'flag import has no global side effects');
});

test('SC07 claims are ordered independent deeply frozen copies with strict rings', () => {
  const rows = flag.schoolClaimPolys();
  assert.deepEqual(rows, core.map(s => [pairs(s.poly), 'school_' + s.id]));
  assert.ok(Object.isFrozen(rows));
  for (const [i, row] of rows.entries()) {
    assert.ok(Object.isFrozen(row)); assert.ok(Object.isFrozen(row[0]));
    assert.ok(row[0].every(Object.isFrozen)); assert.notEqual(row[0], core[i].poly);
  }
  const school = { id: 'fixture', zone: 'core', synth: 0, poly: [0, 0, 4, 0, 4, 4, 0, 4] };
  const copy = flag.schoolClaimPolys([school]); school.poly[0] = 20;
  assert.equal(copy[0][0][0][0], 0);
  for (const poly of [null, [], Array(6), [0, 0, 1], [0, 0, 1, 1, 2, 2], [0, 0, 4, 0, NaN, 4],
    [0, 0, 4, 0, Infinity, 4], [0, 0, '4', 0, 4, 4], [0, 0, 4, 0, 4, 0],
    [0, 0, Number.MAX_VALUE, 0, Number.MAX_VALUE, Number.MAX_VALUE],
    [0, 0, 4, 4, 0, 4, 4, 0], [0, 0, 4, 0, 0, 4, 4, 4, 2, -1]]) {
    assert.throws(() => flag.schoolClaimPolys([{ ...school, poly }]), e => e instanceof TypeError && e.message.includes('fixture'));
  }
  assert.deepEqual(flag.schoolClaimPolys([
    { ...school, zone: 'cityx', poly: null }, { ...school, synth: 2, poly: null },
    { ...school, synth: '0', poly: null },
  ]), []);
});

test('SC07 core schools do not duplicate existing school sites or decor anchors', t => {
  const area = P => Math.abs(P.reduce((sum, [x, z], i) => {
    const q = P[(i + 1) % P.length]; return sum + x * q[1] - q[0] * z;
  }, 0)) / 2;
  const overlaps = [];
  for (const s of core) {
    const P = pairs(s.poly), a = area(P);
    for (const key of ['thcsnq', 'thcstp', 'thptnq']) {
      const Q = LM_POLY[key], c = LM_CENTROID[key];
      assert.equal(inside(...c, P), false, s.id + ' contains ' + key);
      const x0 = Math.max(Math.min(...P.map(p => p[0])), Math.min(...Q.map(p => p[0])));
      const z0 = Math.max(Math.min(...P.map(p => p[1])), Math.min(...Q.map(p => p[1])));
      const x1 = Math.min(Math.max(...P.map(p => p[0])), Math.max(...Q.map(p => p[0])));
      const z1 = Math.min(Math.max(...P.map(p => p[1])), Math.max(...Q.map(p => p[1])));
      let overlap = 0;
      for (let x = Math.ceil(x0 * 2) / 2 + .25; x < x1; x += .5)
        for (let z = Math.ceil(z0 * 2) / 2 + .25; z < z1; z += .5)
          if (inside(x, z, P) && inside(x, z, Q)) overlap += .25;
      assert.ok(overlap <= 25 && overlap / a <= .01, s.id + ' overlaps ' + key + ': ' + overlap);
      if (overlap) overlaps.push({ id: s.id, key, area: overlap });
    }
    for (const p of [[-509.9, 591.6], [-571.4, 584.1]]) assert.equal(inside(...p, P), false, s.id + ' contains txSchool');
  }
  assert.equal(SCHOOL_ANCHORS.length, 4);
  const ids = SCHOOL_ANCHORS.map(s => s.id);
  assert.ok(ids.includes('thcsnq') && ids.includes('thcstp'));
  assert.ok(!ids.includes('thptnq')); assert.equal(new Set(ids).size, 4);
  t.diagnostic(JSON.stringify({ overlaps }));
});

test('SC07 init follows proc landmarks, registers tables by reference and ticks once', async () => {
  const init = blocks.find(m => m[1] === 'init');
  assert.ok(init, 'SC07 world.js has no SCHOOLS2011 init block');
  const landmarks = worldSource.indexOf('  await buildProcLandmarks(scene,');
  assert.equal(worldSource.slice(landmarks, init.index).trim().split('\n').length, 1, 'immediately after proc landmarks');
  assert.match(init[2], /if \(SCHOOLS_ON\) try \{/);
  for (const path of ['./schools/index.js', './nq/shared/ceremony.js']) assert.ok(init[2].includes("import('" + path + "')"));
  assert.match(init[2], /world\.schools = h;/); assert.match(init[2], /flagOn: SCHOOLS_ON/);
  assert.equal((init[2].match(/updaters\.push\(/g) || []).length, 1);
  const names = {}, decorTable = {}, raw = {}, ceremonyTable = {}, scene = {}, viewer = { x: 12, z: 34 };
  const calls = [], ticks = [], warnings = [], h = { tick: (...args) => ticks.push(args) };
  const addCollider = () => {}, lmSolid = () => {}, groundHeightNoDeck = () => 2;
  const run = new (Object.getPrototypeOf(async function () {}).constructor)(
    'SCHOOLS_ON', 'world', 'updaters', 'moduleLoad', 'loadContentTable', 'fetch',
    'scene', 'TIER', 'SCHOOLS', 'SCHOOL_ANCHORS', 'location', 'signalViewer',
    'addCollider', 'lmSolid', 'groundHeightNoDeck', 'console',
    init[2].replaceAll('import(', 'moduleLoad(').replaceAll('import.meta.url', "'https://fixture.invalid/js/world.js'"));
  const world = {}, updaters = [];
  const moduleLoad = async path => {
    calls.push(path);
    return path === './schools/index.js' ? { initSchools: (w, deps) => {
      assert.equal(w, world); assert.equal(deps.names, names); assert.equal(deps.decorTable, decorTable);
      assert.equal(deps.ceremonyTable, ceremonyTable); assert.equal(deps.schools, SCHOOLS);
      assert.equal(deps.anchors, SCHOOL_ANCHORS); assert.equal(deps.viewer(), viewer);
      assert.equal(deps.addCollider, addCollider); assert.equal(deps.lmSolid, lmSolid);
      assert.equal(deps.groundHeightNoDeck, groundHeightNoDeck); assert.equal(deps.tier, 3);
      assert.equal(deps.flagOn, true); assert.equal(deps.scene, scene);
      assert.equal(deps.search, '?schools2011=1'); return h;
    } } : { parseCeremonyTable: value => { assert.equal(value, raw); return ceremonyTable; } };
  };
  let failFetch = false;
  const load = async path => { calls.push(path); return path.endsWith('/names.json') ? names : decorTable; };
  const fetchTable = async url => {
    calls.push(url.href); if (failFetch) throw Error('ceremony unavailable');
    return { ok: true, json: async () => raw };
  };
  const execute = on => run(on, world, updaters, moduleLoad, load, fetchTable, scene, 3,
    SCHOOLS, SCHOOL_ANCHORS, { search: '?schools2011=1' }, viewer,
    addCollider, lmSolid, groundHeightNoDeck, { warn: (...args) => warnings.push(args) });
  await execute(false); assert.deepEqual(calls, []); assert.equal(world.schools, undefined); assert.equal(updaters.length, 0);
  await execute(true); assert.equal(world.schools, h); assert.equal(updaters.length, 1);
  assert.deepEqual(calls, ['./schools/index.js', './nq/shared/ceremony.js',
    'content/schools/names.json', 'content/schools/decor.json', 'https://fixture.invalid/content/nq/ceremony.json']);
  updaters[0](.016, 42); assert.deepEqual(ticks, [[.016, 42]]); assert.deepEqual(warnings, []);
  delete world.schools; updaters.length = 0; failFetch = true;
  await execute(true); assert.equal(world.schools, undefined); assert.equal(updaters.length, 0);
  assert.equal(warnings.length, 1); assert.equal(warnings[0][0], '[schools2011]');
});

test('SC07 ships all school content once and uses literal registered table loads', () => {
  const manifest = JSON.parse(read('tools/pages_manifest.json'));
  const includes = manifest.include;
  assert.ok(Array.isArray(includes));
  const rows = includes.filter(r => r.glob.includes('content/schools'));
  assert.deepEqual(rows, [{ glob: 'content/schools/*.json', why: 'SCHOOLS2011 school names and 20/11 banner text for js/schools' }]);
  const at = includes.findIndex(r => r.glob === 'content/discover/spots.json');
  assert.equal(includes[at + 1], rows[0]);
  for (const file of readdirSync(new URL('../../content/schools/', import.meta.url))) assert.match(file, /^[^/]+\.json$/);
  for (const file of ['names', 'decor']) assert.equal((block('init').match(new RegExp("loadContentTable\\('content/schools/" + file + "\\.json'\\)", 'g')) || []).length, 1);
  assert.doesNotMatch(block('init'), /fetch\([^;]*content\/schools/s);
  assert.match(block('flag'), /import \{ loadContentTable \} from '\.\/shared\/ui_text\.js';/);
  const staticSchools = [...worldSource.matchAll(/^import[^;]+from ['"]([^'"]*schools[^'"]+)['"]/gm)].map(m => m[1]);
  assert.deepEqual(staticSchools, ['./schools/flag.js', './schools/data.js']);
});

test('SC07 flag-off source identity and zero new text or brand findings', () => {
  // SC07's outside-block identity was a historical diff gate. TRSIG/OPSQ own
  // later world changes; keep every school hook byte-pinned independently.
  assert.deepEqual(blocks.map(m => ({kind: m[1], sha256: createHash('sha256').update(m[0]).digest('hex')})),
    JSON.parse(read('tests/schools/fixtures/sc07_source_blocks.json')).blocks);
  assert.doesNotMatch(worldSource.replace(/^[ \t]*\/\/ SCHOOLS2011:begin (?:flag|claim|init|legacy)\n[\s\S]*?^[ \t]*\/\/ SCHOOLS2011:end\n/gm, ''),
    /\b(?:SCHOOLS_ON|SCHOOLS|SCHOOL_ANCHORS|schoolsEnabled|schoolClaimPolys|initSchools)\b|['"]\.\/schools\/|\bworld\.schools\b/);
  assert.deepEqual(blocks.map(m => m[1]), ['flag', 'flag', 'legacy', 'claim', 'init']);
  const flagSource = read('js/schools/flag.js');
  const imports = [...flagSource.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.deepEqual(imports, ['./data.js']);
  for (const [file, source] of [['js/world.js', blocks.map(m => m[2]).join('\n')], ['js/schools/flag.js', flagSource]]) {
    assert.deepEqual(scanJsLiterals(source, { file }), [], file);
    assert.deepEqual(brandHits(source), [], file);
  }
});
