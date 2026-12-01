import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {compareRngTraces, rngRecorderInit} from '../tools/qa/gfx/xb10_rng_audit.mjs';

const trace = ordinals => ({random: {'js/painter.js:12:5': {count: ordinals.length, firstOrdinal: ordinals[0],
  ordinalHash: ordinals.reduce((h, n) => {for (let s = 0; s < 32; s += 8) h = Math.imul(h ^ (n >>> s & 255), 16777619) >>> 0; return h;}, 2166136261), ordinals}}, dates: {}, views: []});
test('GBFXc compareRngTraces: equal traces', () => {
  assert.deepEqual(compareRngTraces(trace([1, 4, 8]), trace([1, 4, 8])), {divergent: [], viewsDiff: []});
});
test('GBFXc compareRngTraces: count divergence locates missing ordinal', () => {
  assert.deepEqual(compareRngTraces(trace([1, 4, 8]), trace([1, 4])).divergent,
    [{key: 'js/painter.js:12:5', countA: 3, countB: 2, firstDiffOrdinal: 8}]);
});
test('GBFXc compareRngTraces: equal counts can change interleaving', () => {
  const a = trace([1, 4, 8]), b = trace([1, 5, 8]);
  a.views.push({id: 'view', startOrdinal: 4, rgbaSha256: 'a'}); b.views.push({id: 'view', startOrdinal: 5, rgbaSha256: 'b'});
  assert.equal(compareRngTraces(a, b).divergent[0].firstDiffOrdinal, 4);
  assert.deepEqual(compareRngTraces(a, b).viewsDiff[0].changed, ['startOrdinal', 'rgbaSha256']);
});
test('GBFXc recorder preserves seeded values and records no-arg Date without freezing it', () => {
  const math = Object.create(Math); let calls = 0; math.random = () => ++calls / 10;
  const context = vm.createContext({Math: math, URL, Date});
  vm.runInContext('(' + rngRecorderInit + ')()', context);
  const values = vm.runInContext('function paint(){return [Math.random(), Math.random()]} paint()', context,
    {filename: 'http://localhost:18270/js/painter.js?boot=1'});
  assert.deepEqual(Array.from(values), [.1, .2]);
  vm.runInContext('new Date();new Date(0)', context, {filename: 'http://localhost:18271/js/clock.js?q=2'});
  const snapshot = JSON.parse(vm.runInContext('JSON.stringify(__xb10RngAudit.snapshot())', context));
  assert.equal(snapshot.ordinal, 2); assert.equal(snapshot.dateOrdinal, 1);
  assert.deepEqual(Object.values(snapshot.random).flatMap(r => r.ordinals), [1, 2]);
  assert.ok(Object.keys(snapshot.random).every(k => /^js\/painter\.js:1:\d+$/.test(k)));
  assert.match(Object.keys(snapshot.dates)[0], /^js\/clock\.js:1:/);
});

// Extract the production painters, including their original canvas commands.
// GBFXC_WORLD_SOURCE changes only that input; the candidate sampler stays available
// when replaying the dispatch source, so RED means changed drawing, not import failure.
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const worldSource = fs.readFileSync(process.env.GBFXC_WORLD_SOURCE || new URL('../js/world.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = worldSource.indexOf(start), b = worldSource.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'production painter anchors: ' + start);
  return worldSource.slice(a, b);
}
function callback(anchor, last = false) {
  const at = last ? worldSource.lastIndexOf(anchor) : worldSource.indexOf(anchor);
  assert.ok(at >= 0, 'production callback anchor: ' + anchor);
  const rest = worldSource.slice(at + anchor.length), close = /\n[ \t]*\}\);/.exec(rest);
  assert.ok(close, 'production callback closing anchor: ' + anchor);
  return rest.slice(0, close.index + close[0].lastIndexOf('}') + 1).trim();
}
const helpers = section('function speckle(', '// ---------- VỈA HÈ') +
  section('function jitter(', 'function sidewalkMaterial(');
const painters = [
  {name: 'speckle alpha and position', code: section('function speckle(', '// ---------- VỈA HÈ'), call: 'speckle(g,256,256,17,.08,localRandom(314159))', rects: 17},
  {name: 'jitter tile brightness', code: section('function jitter(', 'function sidewalkMaterial('), call: 'tileGrid(g,256,256,4,[182,178,168],12,"rgba(0,0,0,.16)",localRandom(314159))', rects: 16},
  ...['caro_do_xam', 'terracotta', 'con_sau', 'gach_xam'].map((type, i) => ({name: 'sidewalk ' + type,
    code: helpers + 'const _swMatCache = {};\n' + section('function sidewalkMaterial(', '// ===== FACADE'),
    call: 'sidewalkMaterial(' + JSON.stringify(type) + ')', rects: [292, 316, 383, 356][i]})),
  {name: 'fcSpeckle facade dirt', code: section('function fcSpeckle(', '/* bản sao makeTex'), call: 'fcSpeckle(g,4,8,256,256,23,.05,localRandom(314159))', rects: 23},
  {name: 'opera square stone', code: 'const paint = ' + callback('const sqTex = makeTex(512, 512,'), call: 'paint(g,512,512)', rects: 2841},
  {name: 'French warehouse weathering', code: 'const paint = ' + callback('const khoTex = makeTex(512, 256,'), call: 'paint(g,512,256)', rects: 426},
  {name: 'eroded warehouse wall', code: 'const paint = ' + callback('const eroded = makeTex(256, 256,'), call: 'paint(g,256,256)', rects: 35},
  {name: 'Binh ferry gravel pad', code: 'const paint = ' + callback('dirtTex = makeTex(256, 256,', true), call: 'paint(g,256,256)', rects: 701},
  {name: 's1Speck facade weathering', code: section('const s1Speck =', '// Biển chữ'), call: 's1Speck(g,384,384,19,.10,localRandom(314159))', rects: 19},
];
function commandHash(painter, prefix, localRandom, sharedInput = false) {
  let seed = 314159; const math = Object.create(Math);
  math.random = () => {seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296;};
  for (let i = 0; i < prefix; i++) math.random();
  const commands = [], gradient = {addColorStop(...a) {commands.push(['addColorStop', ...a]);}};
  const g = new Proxy({}, {set(o, key, value) {o[key] = value; commands.push(['set', key, value]); return true;},
    get(o, key) {return key in o ? o[key] : (...args) => {commands.push([key, ...args]); return key === 'createLinearGradient' ? gradient : undefined;};}});
  const context = {Math: math, localRandom: sharedInput ? () => math.random : localRandom, g, THREE: {RepeatWrapping: 1000, MeshLambertMaterial: class {constructor(o) {Object.assign(this, o);}}},
    makeTex(w, h, draw) {draw(g, w, h); return {};}};
  vm.runInNewContext(painter.code + '\n' + painter.call, context);
  assert.equal(commands.filter(c => c[0] === 'fillRect').length, painter.rects, painter.name + ' rectangle count');
  return createHash('sha256').update(JSON.stringify(commands)).digest('hex');
}
// Load from the candidate without routing world.js through the net stub loader.
const rngFile = new URL('../js/rng_local.js', import.meta.url);
function sampler() {
  const source = fs.readFileSync(rngFile, 'utf8');
  return vm.runInNewContext(source.replace('export function localRandom', 'function localRandom') + '\nlocalRandom', {Math});
}
for (const painter of painters) test('GBFXc painter ' + painter.name + ' ignores five parent-RNG prefixes', () => {
  const random = sampler(), hashes = [0, 1, 31, 4500, 24513].map(prefix => commandHash(painter, prefix, random));
  console.log(JSON.stringify({painter: painter.name, prefixes: [0, 1, 31, 4500, 24513], hashes, commandReference: commandHash(painter, 0, random, true)}));
  assert.equal(new Set(hashes).size, 1, painter.name + ' must ignore unrelated boot RNG draws');
});
test('GBFXc fixed painter sources contain no shared Math.random', () => {
  for (const painter of painters) assert.doesNotMatch(painter.code, /Math\.random/, painter.name);
});
test('GBFXc localRandom is the uint32 dirt LCG and returns [0,1)', () => {
  const localRandom = sampler(), a = localRandom(314159), b = localRandom(314159), c = localRandom(314160);
  let state = 314159, differs = false;
  for (let i = 0; i < 10000; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const value = a(); assert.equal(value, state / 4294967296); assert.equal(value, b());
    assert.ok(value >= 0 && value < 1); differs ||= value !== c();
  }
  assert.ok(differs); assert.equal(localRandom(-1)(), localRandom(0xffffffff)());
  assert.equal(localRandom(0x100000001)(), localRandom(1)());
});
test('GBFXc painter colours, counts, alpha, sizes and loops match base for the same draw values', () => {
  const references = JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_gbfxc/command_hashes.json', import.meta.url), 'utf8'));
  assert.equal(painters.length, Object.keys(references).length);
  for (const painter of painters) assert.equal(commandHash(painter, 0, sampler(), true), references[painter.name], painter.name);
});
test('GBFXc every shared speckle caller supplies an owned sampler', () => {
  for (const line of worldSource.split('\n')) {
    if (!/\b(?:speckle|fcSpeckle|s1Speck)\(/.test(line) || /^function /.test(line)) continue;
    assert.match(line, /, (?:rnd|localRandom\(0x[\da-f]+\))\)/, line.trim());
  }
});
test('GBFXc Date divergence and a missing view remain explicit', () => {
  const a = {random: {}, dates: trace([1, 3]).random, views: [{id: 'a', settled: true}]};
  const b = {random: {}, dates: trace([1]).random, views: []};
  const compared = compareRngTraces(a, b);
  assert.deepEqual(compared.divergent, [{key: 'DATE js/painter.js:12:5', countA: 2, countB: 1, firstDiffOrdinal: 3}]);
  assert.equal(compared.viewsDiff[0].b, null);
});
test('GBFXc comparison checks exact ordinal sequences even if summary hashes collide', () => {
  const a = trace([1, 4, 8]), b = trace([1, 5, 8]);
  b.random['js/painter.js:12:5'].ordinalHash = a.random['js/painter.js:12:5'].ordinalHash;
  assert.equal(compareRngTraces(a, b).divergent[0].firstDiffOrdinal, 4);
});
