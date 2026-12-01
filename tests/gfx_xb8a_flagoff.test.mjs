import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { decodeHorizonTile, clearHorizonTileCache } from '../js/horizon_worker.js';
import { packed, hashInput } from './fixtures/gfx_xb8a/synthetic.mjs';

const hash = b => createHash('sha256').update(new Uint8Array(b)).digest('hex');

test('flag off keeps the base worker bytes and does not load the look module', async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; clearHorizonTileCache(); });
  globalThis.fetch = async () => new Response(packed());
  const tile = await decodeHorizonTile({ ...hashInput });
  const base = JSON.parse(await fs.readFile(new URL('./fixtures/gfx_xb8a/base.json', import.meta.url)));
  assert.equal(hash(tile.b), base.decoded);
  const city = await fs.readFile(new URL('../js/horizon_city.js', import.meta.url), 'utf8');
  assert.match(city, /if\(raw==='1'\|\|raw\?\.split\('\,'\)\.includes\('lod'\)\)/);
  assert.equal((city.match(/import\('\.\/gfx\/lod\/horizon_look\.js'\)/g) || []).length, 1);
});

test('legacy worker request shape has no mode field while gfx2 adds only the explicit mode', async () => {
  const worker = await fs.readFile(new URL('../js/horizon_worker.js', import.meta.url), 'utf8');
  assert.match(worker, /if\(m\.mode==='gfx2'\)/);
  assert.match(worker, /m\.mode==='gfx2'\?`gfx2:\$\{m\.key\}`:m\.key/);
});
