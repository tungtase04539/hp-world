import test from 'node:test';
import assert from 'node:assert/strict';
import {migrate} from '../../server/src/db/migrate.js';
import {loadTables} from './harness.mjs';
import {assertHistory, createScopeFixture, REQUIRED, tableNames, unrelatedMigration} from './fixtures/nx07/scopes.mjs';
import {assertCoreOwned} from './fixtures/nx07/proofs.mjs';

const origins = loadTables().economy.origins;
for (const schema of ['public', 'game']) {
  test(`migration 220: ${schema}, owned schema proof and production catch-up`, async t => {
    const fixture = await createScopeFixture({schema, version: 220});
    t.after(() => fixture.close());
    const ownedDir = await fixture.ownedDir(220);
    for (const stage of ['owned', 'catch-up']) {
      await t.test(`${stage}: defaults, origins, integer CHECKs, legacy isolation, cascade and RLS`, async () => {
        await fixture.withDb(220, async db => {
          const oldNames = stage === 'owned' ? await tableNames(db, schema) : undefined;
          const dir = stage === 'owned' ? ownedDir : fixture.fullDir;
          const first = await migrate(db, {dir});
          if (stage === 'owned') assert.deepEqual(first.applied, [REQUIRED[220]]);
          await assertHistory(db, 220, first.applied);
          assert.deepEqual((await migrate(db, {dir})).applied, []);
          await assertCoreOwned(db, {schema, origins, oldNames, exactAdded: stage === 'owned'});
          if (schema === 'game' && stage === 'catch-up') {
            const extra = unrelatedMigration(fixture.entries);
            const forwardDir = await fixture.writeMigrations('forward-game', [...fixture.entries, extra]);
            assert.ok((await migrate(db, {dir: forwardDir})).applied.includes(extra.name));
            assert.deepEqual((await migrate(db, {dir: forwardDir})).applied, []);
            assert.equal((await db.one("SELECT tablename FROM pg_indexes WHERE schemaname='game' AND indexname='nx07_accounts_locale_idx'")).tablename, 'accounts');
            await assertHistory(db, 220);
            await assertCoreOwned(db, {schema, origins, oldNames});
          }
        });
      });
    }
  });
}
