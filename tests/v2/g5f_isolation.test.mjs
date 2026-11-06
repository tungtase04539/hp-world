import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Regression: an importable shared transit kit must exist without boot/scene/registration side effects.
const transit = await import('../../js/v2/vehicle_kit_transit.js');
const root = fileURLToPath(new URL('../../', import.meta.url));

test('G5f boundary: every Provides export is callable, builds explicitly, and lazy import performs no DOM or fetch I/O', async () => {
  assert.deepEqual(Object.keys(transit).sort(), ['buildBusGeometry', 'buildFerryGeometry', 'loadBowEyeTexture']);
  let io = 0; const doc = globalThis.document, fetch = globalThis.fetch;
  globalThis.document = new Proxy({}, { get() { io++; throw Error('unexpected import DOM'); } });
  globalThis.fetch = () => { io++; throw Error('unexpected import fetch'); };
  try {
    const fresh = await import('../../js/v2/vehicle_kit_transit.js?g5f-import-probe');
    const a = fresh.buildBusGeometry({ profile: 'T0' }), b = fresh.buildFerryGeometry({ profile: 'T0' });
    a.dispose(); b.dispose(); assert.equal(io, 0);
  } finally { globalThis.document = doc; globalThis.fetch = fetch; }
});

test('G5f flag off: production boot has no transit import; no copied G15 builder or second eye master is shipped', () => {
  const main = readFileSync(path.join(root, 'js/main.js'), 'utf8');
  assert.doesNotMatch(main, /vehicle_kit_transit|ferry_bow_eye|buildBusGeometry|buildFerryGeometry/);
  const source = readFileSync(path.join(root, 'js/v2/vehicle_kit_transit.js'), 'utf8');
  assert.doesNotMatch(source, /(?:from\s*|import\s*\()['"][^'"]*(?:g15|\/main\.js|\/transit\.js|\/vehicles\.js)/);
  assert.doesNotMatch(source, /registerVehicleTemplate|PointLight|ShaderMaterial|onBeforeCompile\s*=/);
  assert.match(source, /vehicle_kit_data\.js/); assert.match(source, /models_kit\.js/);
  const masters = [];
  for (const dir of ['assets/v2/d7', 'assets/v2/g15']) {
    const p = path.join(root, dir); if (existsSync(p)) for (const f of readdirSync(p)) if (/bow.eye/i.test(f)) masters.push(`${dir}/${f}`);
  }
  assert.deepEqual(masters, ['assets/v2/d7/ferry_bow_eye.svg']);
});
