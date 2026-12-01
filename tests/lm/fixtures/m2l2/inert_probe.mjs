import { register } from 'node:module';
import assert from 'node:assert/strict';

register('./inert_loader.mjs', import.meta.url);
globalThis.__m2l2Count = { canvas: 0, material: 0, geometry: 0, kit: 0 };
globalThis.document = { createElement() { globalThis.__m2l2Count.canvas++; return {}; } };
const before = new Set(Reflect.ownKeys(globalThis));
await import('../../../../js/lm/ds_baodai.js');
const globals = Reflect.ownKeys(globalThis).filter(key => !before.has(key)).map(String);
const result = { ...globalThis.__m2l2Count, globals };
assert.deepEqual(result, { canvas: 0, material: 0, geometry: 0, kit: 0, globals: [] });
console.log(JSON.stringify(result));
