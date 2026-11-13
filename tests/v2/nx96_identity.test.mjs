import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createNpcSolo } from '../../js/v2/solo/npc.js';
import { fromInterim } from '../../js/shared/v2/npc80/convert.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';

// Production I1 dynamically loads geometry. Use the repository's existing Node
// environment exactly as the I1 tests do; no renderer or browser is involved.
await import('../net/register.mjs');
const { createI1Solo } = await import('../../js/v2/integration/solo.js');
const { createI1Content } = await import('../../js/v2/integration/ports.js');
const { createV2Registry } = await import('../../js/v2/registry.js');
const YEN = 'npc.n21_chi_yen', TEA = 'obj.tambac-tea', DAY = GAME_DAY_S * 1000;
const read = async file => JSON.parse(await fs.readFile(new URL('../../' + file, import.meta.url)));
const readResponse = async url => new Response(await fs.readFile(new URL(url)));

test('NX96 actual I1 solo handoff uses hudIdentity points earned by real NPC talk and default content fetch', async t => {
  const content = await createI1Content({ fetch: readResponse }).preflight();
  const index = await read('content/v2/npc_index.json'), row = index.rows.find(r => r.id === YEN);
  const record = fromInterim(await read(row.interimFile), row);
  assert.equal(record.id, YEN);
  const anchors = await read('content/v2/npc80/anchors.json'), paths = await read('content/v2/npc80/paths.json');
  let at = Math.floor(EPOCH + 10 * DAY / 24), identity = 'nx96_resident';
  const game = { pState: { pos: { x: 0, z: 0 } }, net: { online: false, hudIdentity: () => ({ playerId: identity }) } };
  const registry = createV2Registry(); registry.init({ v2: { buildFlag: true } });
  const solo = await createI1Solo({ game, registry, tables: content.tables, storage: null, now: () => at, eventTarget: new EventTarget() });
  t.after(() => solo.dispose());
  const npc = accountId => createNpcSolo({ store: solo.store, records: [record], anchors, paths, accountId,
    now: () => at, position: () => game.pState.pos });
  const resident = npc('nx96_resident'), visitor = npc('nx96_visitor');
  for (const [account, talks] of [[resident, 30], [visitor, 29]]) {
    for (let day = 0; day < talks; day++) {
      at = Math.floor(EPOCH + (day + 10 / 24) * DAY);
      const position = account.npcState(YEN); game.pState.pos = { x: position.x, z: position.z };
      const result = account.talk({ requestId: randomUUID(), npcId: YEN });
      assert.equal(result.ok, true); assert.equal(result.gained, 2);
    }
  }
  assert.equal(resident.state().state.npcs[YEN].points, 60);
  assert.equal(visitor.state().state.npcs[YEN].points, 58);
  assert.equal(solo.store.get('npc80:solo'), undefined);
  const previousFetch = globalThis.fetch, reads = [];
  globalThis.fetch = async (url, options) => {
    reads.push(new URL(url).pathname.split('/content/')[1]);
    assert.ok(options.signal);
    return readResponse(url);
  };
  t.after(() => globalThis.fetch = previousFetch);
  const interaction = content.tables.transit_geo.objects.find(o => o.id === TEA).interaction;
  game.pState.pos = { x: interaction.x, z: interaction.z };
  const before = solo.wallet.balance();
  const buy = reqId => solo.adapters.world.buy('tea', { objectId: TEA, reqId });
  const first = await buy('i1_resident_60');
  assert.equal(first.ok, true); assert.equal(first.vendorId, YEN); assert.equal(first.chargedPrice, 2850);
  assert.equal(before - solo.wallet.balance(), 2850);
  identity = 'nx96_visitor';
  const second = await buy('i1_visitor_58');
  assert.equal(second.chargedPrice, 3000);
  assert.equal(resident.state().state.npcs[YEN].points, 60);
  assert.equal(visitor.state().state.npcs[YEN].points, 58);
  identity = undefined;
  const fallback = await buy('i1_default_solo');
  assert.equal(fallback.chargedPrice, 3000);
  assert.deepEqual(reads.sort(), ['v2/npc_vendors.json', 'v2/npc_index.json', 'v2/npc80/anchors.json', 'v2/npc80/paths.json',
    'v2/npc/n12_chi_hong.json', 'v2/npc/n21_chi_yen.json', 'v2/npc/n23_co_thoa.json', 'v2/npc/n48_co_oanh.json'].sort());
  const receipt = solo.store.get('v2.world.receipts')[`w15:tea:${TEA}:i1_resident_60`];
  assert.equal(receipt.vendorId, YEN); assert.equal(receipt.chargedPrice, 2850); assert.equal(receipt.at, at);
  assert.equal(receipt.itemId, 'tea'); assert.equal(receipt.version, 'npc-vendor/1');
  assert.deepEqual(await buy('i1_resident_60'), { ...first, replay: true });
  assert.equal(solo.wallet.history().filter(r => r.key.startsWith('w15:')).length, 3);
  console.log('NX96 I1 identity proof', JSON.stringify({ resident: 60, visitor: 58, charged: [first.chargedPrice, second.chargedPrice, fallback.chargedPrice], contentReads: reads.length }));
});

test('NX96 I1 disabled gate constructs no consumer and performs no default content fetch', async t => {
  const old = globalThis.fetch; let loads = 0;
  globalThis.fetch = () => { loads++; throw Error('flag_off_fetch'); };
  t.after(() => globalThis.fetch = old);
  const registry = createV2Registry(); registry.init({ v2: { search: '?v2=0', buildFlag: false } });
  const result = await createI1Solo({ registry, game: { net: { online: false } }, storage: null });
  assert.equal(result.enabled, false); assert.equal(loads, 0); assert.equal(registry.solo('world'), null);
});
