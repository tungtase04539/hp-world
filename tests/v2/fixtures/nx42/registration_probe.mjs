// Isolated I/O fault injection. No production source/data file is modified.
import assert from 'node:assert/strict';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import promises from 'node:fs/promises';
import { createServices } from '../../../../server/src/app.js';
import { loadQuest3Content } from '../../../../server/src/game/quest3_engine.js';
import { register as registerClock } from '../../../../server/src/game/worldclock.js';
import { createV2Bus } from '../../../../server/src/game/v2/bus.js';

const mode = process.argv[2];
if (mode === 'missing-shared-index') {
  const readFile = promises.readFile;
  promises.readFile = async (file, ...args) => {
    if (String(file).endsWith('/npc_index.json')) throw Error('nx42_shared_index_unavailable');
    return readFile(file, ...args);
  };
  syncBuiltinESMExports();
}
globalThis.nx42Reads = [];
const fsWrapper = 'data:text/javascript,' + encodeURIComponent(`
  import { readFile as realRead } from 'node:fs/promises';
  export async function readFile(file, ...args) {
    const path = String(file); globalThis.nx42Reads.push(path);
    const mode = process.argv[2];
    if (mode === 'off') throw Error('disabled_loader_IO');
    const failing = { 'missing-index': 'npc_index.json', 'missing-profile': '/npc/n80_khoa.json', 'missing-anchors': '/npc80/anchors.json', 'missing-paths': '/npc80/paths.json' }[mode];
    if (failing && path.endsWith(failing)) throw Error('nx42_injected_missing_source');
    const value = await realRead(file, ...args);
    if (path.endsWith('/npc/n80_khoa.json')) {
      if (mode === 'invalid-profile') return '{}';
      if (mode === 'sleep-only') { const p = JSON.parse(value); for (const b of p.schedule) b.activity = 'sleep'; return JSON.stringify(p); }
    }
    return value;
  }
`);
registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'node:fs/promises' && context.parentURL?.includes('/server/src/game/quest3_world.js')) return { url: fsWrapper, shortCircuit: true };
  return next(specifier, context);
} });
const { register } = await import('../../../../server/src/game/quest3_world.js');
const content = await loadQuest3Content(), legacy = content.npcs.npcs.slice(), stops = [];
const app = { ...createServices(), db: {}, config: { v2: { enabled: mode !== 'off' }, dayEpoch: 0, dayLength: 7175 }, nowMs: () => 1793555539062.5,
  http: { get() {}, post() {} }, timers: { after: () => () => {}, every: () => () => {} }, onStop: f => stops.push(f) };
app.provide('quest3Content', content); registerClock(app); app.provide('v2bus', createV2Bus());
await register(app); await register(app);
legacy.forEach((row, i) => assert.equal(content.npcs.npcs[i], row));
const point = app.get('quest3World').resolveTarget({ npcId: 'npc.n80_khoa' });
if (mode === 'once') {
  assert.ok(point);
  assert.equal(globalThis.nx42Reads.length, 83);
  assert.equal(new Set(globalThis.nx42Reads).size, 83);
} else {
  assert.equal(point, null);
  assert.ok(!content.npcs.npcs.some(r => r.id === 'npc.n80_khoa'));
  if (mode === 'off') assert.deepEqual(globalThis.nx42Reads, []);
}
for (const stop of stops.reverse()) await stop();
console.log(JSON.stringify({ ok: true, mode, reads: globalThis.nx42Reads.length }));
