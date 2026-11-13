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
