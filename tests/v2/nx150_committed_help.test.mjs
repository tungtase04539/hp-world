import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldBootstrap } from '../../js/v2/world.js';
import { session, settle, occurrenceAt, driveMechanic } from './fixtures/nx150/fixtures.mjs';

// This test intentionally imports the new reader only after the behavioral
// assertion, so its base failure is a missing live action, not a missing module.
test('NX150 cached A: real world help input commits through the default registry shared store', { timeout: 30000 }, async t => {
  const f = await session({ singleton: true }); t.after(() => f.dispose());
  const { store, accountId, current } = f.registry.solo('npc');
  assert.equal(store, f.registry.solo('wallet').store); assert.equal(accountId, 'A'); assert.equal(current(), true);
  const before = store.get('v2.wallet'), relationship = store.get('npc80:A'), xp = store.get('v2.jobs4');
  const world = await createWorldBootstrap({ ...f.bootOptions, streetHelp: { ...f.uiOptions, registry: undefined } })(f.game); t.after(() => world.dispose());
  f.h.frame();
  const help = f.h.interactions().find(item => item.kind.includes('street-help'));
  assert.ok(help, 'NX150 requires the live help action at the scheduled NPC before any new module import');
  assert.equal(f.fetches.length, 0, 'jobs/ranks/policy stay lazy until the first help action');
  await help.run();
  const envelope = store.get('v2.street_help:A'), occurrence = occurrenceAt(f.now()), helpId = envelope.occurrences[occurrence.id];
  const pending = envelope.tasks[helpId];
  assert.ok(pending.task); assert.equal(envelope.helps[helpId], undefined);
  const root = f.doc.body.querySelector('[data-street-help]'); assert.ok(root);
  driveMechanic({ task: pending.task, root, at: ms => f.setTime(pending.startedAt + ms) });
  const { listSoloStreetHelpSuccesses, readSoloStreetHelpSuccess } = await import('../../js/v2/solo/street_help.js');
  await settle(() => listSoloStreetHelpSuccesses(store, 'A').length === 1);
  const row = readSoloStreetHelpSuccess(store, 'A', helpId);
  assert.equal(row.status, 'succeeded'); assert.equal(row.leadNpcId, 'npc.n18_chu_tam'); assert.equal(row.accountId, 'A');
  assert.equal(store, f.integrated.store); assert.equal(f.registry.solo('npc').store, store);
  assert.deepEqual(listSoloStreetHelpSuccesses(store, 'A'), [row]); assert.equal(f.refreshes, 1);
  assert.deepEqual(store.get('v2.wallet'), before); assert.deepEqual(store.get('npc80:A'), relationship); assert.deepEqual(store.get('v2.jobs4'), xp);
  assert.ok(f.fetches.some(path => path.endsWith('/jobs.json'))); assert.ok(f.fetches.some(path => path.endsWith('/ranks.json')));
  assert.equal(f.messages.some(text => /\+8/.test(text)), false);
  assert.equal([...f.storage.values.keys()].filter(key => key.includes('street_help')).length, 0, 'no second storage document');
  world.dispose(); assert.equal(f.h.frames.size, 0); assert.equal(f.h.providers.size, 0); assert.equal(f.modals.size, 0);
});
