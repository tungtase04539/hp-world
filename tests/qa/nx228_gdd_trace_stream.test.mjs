import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import v8 from 'node:v8';
import vm from 'node:vm';
import * as gdd from '../../tools/qa/gdd_trace.mjs';

const NPC = 'js/shared/v2/npc.js';
const REL = 'js/shared/v2/npc80/rel.js';
const CHAPTER = 'content/v2/story/ch01.json';
const treeOf = sources => ({files: Object.fromEntries(Object.entries(sources).map(([file, source]) =>
  [file, {source, blob: `blob-${file}`, bytes: Buffer.byteLength(source)}]))});
const ref = (file, line) => ({file, blob: `blob-${file}`, line});
const smallTree = () => treeOf({
  [NPC]: 'export const relUnlocks = n => ({x: n > 1, y: n > 2});\n',
  [REL]: 'import {relUnlocks} from "../npc.js";\nexport const W = n => ({open: relUnlocks(n).x});\n',
  'js/a.js': 'import {W} from "./shared/v2/npc80/rel.js";\nexport const go = n => W(n).open ? "harbor" : "closed";\nexport const make = () => ({venues: [], weather: "clear"});\nexport const dock = `harbor`;\nexport const secondary = () => ({venues: []});\nexport const words = `harbor`;\n',
  'server/src/game/jobs4/work.js': 'export const read = ctx => ctx.venues.length + ctx.weather.length + ctx.missing;\n',
  [CHAPTER]: '{\n "unlocks": {"systems": ["harbor", "future", "harbor", "dock"]}\n}\n',
});
const unstable = 'import {relUnlocks as W} from "./shared/v2/npc.js"; var a = W().x; var a = W().y;';

test('NX228: stats export and all Provides signatures are present', () => {
  // This must be the first assertion, before constructing the memory fixture.
  assert.equal(gdd.GDD_TRACE_STATS_VERSION, 'gdd-trace-stats/1');
  const source = fs.readFileSync(new URL('../../tools/qa/gdd_trace.mjs', import.meta.url), 'utf8');
  for (const pattern of [
    /export const GDD_TRACE_STATS_VERSION\s*=\s*['"]gdd-trace-stats\/1['"]/,
    /export function genericChecks\(tree,\s*\{?/,
    /onRelease/,
  ]) assert.match(source, pattern);
});

test('NX228: streaming preserves every row, reference order and input bytes', () => {
  assert.equal(gdd.GDD_TRACE_STATS_VERSION, 'gdd-trace-stats/1');
  const tree = smallTree(), before = JSON.stringify(tree);
  const expected = [
    {id: 'ctx.missing', kind: 'ctx_writer', key: 'missing', status: 'MISSING_PRODUCER',
      reads: [ref('server/src/game/jobs4/work.js', 1)], matches: [], reason: 'No non-test writer; read-through keys do not count'},
    {id: 'ctx.venues', kind: 'ctx_writer', key: 'venues', status: 'OK',
      reads: [ref('server/src/game/jobs4/work.js', 1)], matches: [ref('js/a.js', 3)], reason: 'Object key/shorthand or property assignment found'},
    {id: 'ctx.weather', kind: 'ctx_writer', key: 'weather', status: 'OK',
      reads: [ref('server/src/game/jobs4/work.js', 1)], matches: [ref('js/a.js', 3)], reason: 'Object key/shorthand or property assignment found'},
    {id: 'relUnlocks.x', kind: 'relationship_consumer', key: 'x', status: 'OK',
      reads: [ref(NPC, 1)], matches: [ref('js/a.js', 2)], reason: 'Behaviour consumer found'},
    {id: 'relUnlocks.y', kind: 'relationship_consumer', key: 'y', status: 'MISSING_PRODUCER',
      reads: [ref(NPC, 1)], matches: [], reason: 'No behaviour consumer outside npc.js/rel.js'},
    {id: 'unlocks.systems.dock', kind: 'story_system', key: 'dock', status: 'OK',
      reads: [ref(CHAPTER, 2)], matches: [ref('js/a.js', 4)], reason: 'Source mention found'},
    {id: 'unlocks.systems.future', kind: 'story_system', key: 'future', status: 'MISSING_PRODUCER',
      reads: [ref(CHAPTER, 2)], matches: [], reason: 'No source mention outside story content'},
    {id: 'unlocks.systems.harbor', kind: 'story_system', key: 'harbor', status: 'OK',
      reads: [ref(CHAPTER, 2)], matches: [ref('js/a.js', 2)], reason: 'Source mention found'},
  ];
  assert.deepEqual(gdd.genericChecks(tree), expected);
  const events = [], live = new Set();
  const actual = gdd.genericChecks(tree, {
    onParse(file) { assert.ok(!live.has(file)); live.add(file); events.push(['parse', file]); return 'ignored'; },
    onRelease(file) { assert.ok(live.delete(file)); events.push(['release', file]); return 'ignored'; },
  });
  assert.deepEqual(actual, expected);
  assert.equal(live.size, 0);
  assert.equal(events.length, 8);
  assert.equal(JSON.stringify(tree), before);
  assert.deepEqual(gdd.genericChecks({files: Object.fromEntries(Object.entries(tree.files).reverse())}), expected);
  for (const canonical of [NPC, REL]) {
    const partial = structuredClone(tree);
    delete partial.files[canonical];
    const parsed = [], released = [];
    gdd.genericChecks(partial, {onParse: file => parsed.push(file), onRelease: file => released.push(file)});
    assert.deepEqual([...parsed].sort(), Object.keys(partial.files).filter(file => file !== CHAPTER).sort());
    assert.deepEqual([...released].sort(), [...parsed].sort());
  }
});

test('NX228: sorted parse failures precede aliases and chapter failures, including canonical pre-parses', () => {
  assert.equal(gdd.GDD_TRACE_STATS_VERSION, 'gdd-trace-stats/1');
  const oversized = JSON.stringify({unlocks: {systems: ['a'.repeat(65536)]}});
  const cases = [
    [{ 'js/a.js': unstable, 'server/src/z.js': 'const broken = ;' }, 'Cannot parse source server/src/z.js: Unexpected token (1:15)'],
    [{[NPC]: 'const broken = ;', 'js/aa.js': 'const early = ;'}, 'Cannot parse source js/aa.js: Unexpected token (1:14)'],
    [{[REL]: 'const broken = ;', 'js/aa.js': 'const early = ;'}, 'Cannot parse source js/aa.js: Unexpected token (1:14)'],
    [{'js/a.js': unstable, [CHAPTER]: '{'}, 'Unstable relationship aliases: js/a.js'],
    [{'js/z.js': unstable, 'js/aa.js': unstable, [CHAPTER]: '{'}, 'Unstable relationship aliases: js/aa.js'],
    [{[CHAPTER]: '{'}, `Invalid chapter JSON: ${CHAPTER}`],
    [{[CHAPTER]: '{"unlocks":{"systems":[0]}}'}, `Invalid unlocks.systems id in ${CHAPTER}`],
    [{[CHAPTER]: '{', 'server/src/z.js': 'const broken = ;'}, 'Cannot parse source server/src/z.js: Unexpected token (1:15)'],
    [{[NPC]: 'const broken = ;', 'server/src/z.js': 'const late = ;'}, `Cannot parse source ${NPC}: Unexpected token (1:15)`],
    [{[CHAPTER]: oversized, 'server/src/z.js': 'const broken = ;'}, 'Cannot parse source server/src/z.js: Unexpected token (1:15)'],
    [{[CHAPTER]: oversized, 'js/z.js': unstable}, 'Unstable relationship aliases: js/z.js'],
    [{[CHAPTER]: oversized, 'content/v2/story/ch99.json': '{'}, 'Invalid chapter JSON: content/v2/story/ch99.json'],
  ];
  for (const [overrides, message] of cases) {
    const tree = smallTree();
    Object.assign(tree.files, treeOf(overrides).files);
    const live = new Set(), parsed = [], released = [];
    assert.throws(() => gdd.genericChecks(tree, {
      onParse(file) { assert.ok(!live.has(file)); live.add(file); parsed.push(file); assert.ok(live.size <= 3); },
      onRelease(file) { assert.ok(live.delete(file)); released.push(file); },
    }), error => { assert.equal(error.message, message); return true; });
    assert.equal(live.size, 0, message);
    assert.deepEqual([...released].sort(), [...parsed].sort(), message);
    assert.equal(new Set(parsed).size, parsed.length, message);
  }
});

test('NX228: thirty-two large sources retain at most three ASTs and bounded heap', t => {
  assert.equal(gdd.GDD_TRACE_STATS_VERSION, 'gdd-trace-stats/1');
  v8.setFlagsFromString('--expose-gc');
  const gc = vm.runInNewContext('gc');
  const heap = () => { gc(); return v8.getHeapStatistics().used_heap_size; };
  const embedded = process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];
  const module = {exports: {}};
  new Function('exports', 'module', embedded)(module.exports, module);
  const parse = source => module.exports.parse(source, {ecmaVersion: 'latest', sourceType: 'module',
    allowHashBang: true, allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true});
  const count = 32, source = `export const data = [${'0,'.repeat(60000)}];\n`;
  assert.ok(Buffer.byteLength(source) < 128 * 1024);
  const tree = treeOf({[NPC]: smallTree().files[NPC].source, [REL]: smallTree().files[REL].source,
    [CHAPTER]: '{"unlocks":{"systems":["absent"]}}',
    ...Object.fromEntries(Array.from({length: count}, (_, i) => [`js/stream_${String(i).padStart(2, '0')}.js`, source])),
    'js/mapdata.js': 'invalid generated source', 'tests/ignored.test.mjs': 'invalid test source',
    'js/fixtures/ignored.js': 'invalid fixture source', 'server/src/generated/ignored.js': 'invalid generated source',
  });
  // Warm the parser before measuring the retained AST cost, excluding setup.
  parse('export const warm = 1;');
  const before = heap();
  let sample = parse(source);
  const singleFileAstBytes = heap() - before;
  assert.ok(sample.body.length > 0);
  assert.ok(singleFileAstBytes * count >= 120 * 1024 * 1024, `aggregate AST bytes: ${singleFileAstBytes * count}`);
  sample = null;
  const baseline = heap(), limit = baseline + 4 * singleFileAstBytes;
  assert.ok(singleFileAstBytes * count >= 2 * (limit - baseline), 'heap bound separates streaming from retaining all ASTs');
  const parsed = new Map(), released = new Map(), live = new Set();
  let maxLive = 0, maxHeap = baseline;
  const result = gdd.genericChecks(tree, {
    onParse(file) {
      parsed.set(file, (parsed.get(file) ?? 0) + 1);
      assert.ok(!live.has(file)); live.add(file);
      maxLive = Math.max(maxLive, live.size);
      assert.ok(live.size <= 3, `live ASTs: ${[...live].join(', ')}`);
      const used = heap(); maxHeap = Math.max(maxHeap, used);
      assert.ok(used <= limit, `${file}: heap ${used} exceeds ${limit} (baseline ${baseline}, AST ${singleFileAstBytes})`);
    },
    onRelease(file) {
      released.set(file, (released.get(file) ?? 0) + 1);
      assert.ok(live.delete(file), `release without parse: ${file}`);
    },
  });
  const files = [NPC, REL, ...Array.from({length: count}, (_, i) => `js/stream_${String(i).padStart(2, '0')}.js`)].sort();
  assert.deepEqual([...parsed.keys()].sort(), files);
  assert.deepEqual([...released.keys()].sort(), files);
  for (const file of files) { assert.equal(parsed.get(file), 1, file); assert.equal(released.get(file), 1, file); }
  assert.equal(live.size, 0);
  assert.equal(maxLive, 3);
  assert.equal(result.length, 3);
  const peakRssBytes = process.resourceUsage().maxRSS * 1024;
  assert.ok(peakRssBytes < 400 * 1024 * 1024, `peak RSS ${peakRssBytes}`);
  t.diagnostic(JSON.stringify({files: files.length, sourceBytes: Buffer.byteLength(source), singleFileAstBytes,
    combinedAstBytes: singleFileAstBytes * count, baseline, heapLimit: limit, maxHeap, maxLive, peakRssBytes}));
});
