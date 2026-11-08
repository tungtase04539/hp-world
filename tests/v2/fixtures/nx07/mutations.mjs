import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {migrate} from '../../../../server/src/db/migrate.js';
import {assertHistory, CORE_TABLES, createScopeFixture, REQUIRED, tableNames, unrelatedMigration} from './scopes.mjs';
import {assertCoreOwned, assertFleetOwned, seedFleetLegacy} from './proofs.mjs';
import {record} from './children.mjs';

const sha256 = sql => createHash('sha256').update(sql).digest('hex');
function replaceOnce(sql, before, after) {
  const at = sql.indexOf(before);
  assert.ok(at >= 0 && sql.indexOf(before, at + before.length) < 0, `one mutation site required: ${before}`);
  return sql.slice(0, at) + after + sql.slice(at + before.length);
}

async function catalog(db, version) {
  const names = version === 220 ? CORE_TABLES : ['v2_fleet', 'v2_fleet_vehicles'];
  return (await db.query(`SELECT c.relname,k.conname,pg_get_constraintdef(k.oid) AS definition
    FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname=$1 AND c.relname=ANY($2::text[]) AND k.contype='c' ORDER BY c.relname,k.conname`, [db.schema, names])).rows;
}

export async function runMutations({origins, tables, diagnostic = () => {}}) {
  const schema = 'public';
  const fixture = await createScopeFixture({schema, version: 220});
  const results = [];
  const save = async result => {
    results.push(result);
    await record('mutations', results);
    diagnostic(`NX07 ${result.name}: ${result.outcome}`);
  };
  try {
    const extra = unrelatedMigration(fixture.entries);
    const forwardDir = await fixture.writeMigrations('forward', [...fixture.entries, extra]);
    for (const version of [220, 240]) {
      await fixture.withDb(version, async db => {
        const seeded = version === 240 ? await seedFleetLegacy(db, tables) : null;
        const first = await migrate(db, {dir: forwardDir});
        await assertHistory(db, version, first.applied);
        assert.ok(first.applied.includes(extra.name));
        assert.deepEqual((await migrate(db, {dir: forwardDir})).applied, []);
        const index = await db.one(`SELECT schemaname,tablename,indexname,indexdef FROM pg_indexes
          WHERE schemaname=$1 AND indexname='nx07_accounts_locale_idx'`, [schema]);
        assert.equal(index?.tablename, 'accounts', 'unrelated forward DDL must actually exist');
        assert.match(index.indexdef, /\(locale\)/);
        const proof = version === 220
          ? await assertCoreOwned(db, {schema, origins})
          : await assertFleetOwned(db, {schema, tables, seeded});
        await save({name: `forward-${version}`, outcome: 'PASS', schema, version, extra, applied: first.applied, index, proof});
      });
    }

    for (const version of [220, 240]) {
      const entries = fixture.entries.filter(m => m.version !== version);
      const dir = await fixture.writeMigrations(`omit-${version}`, entries);
      await fixture.withDb(version, async db => {
        const seeded = version === 240 ? await seedFleetLegacy(db, tables) : null;
        const first = await migrate(db, {dir});
        const history = await db.one('SELECT name FROM schema_migrations WHERE version=$1', [version]);
        const witness = version === 220
          ? {history, ownedPresent: await tableNames(db, schema, CORE_TABLES)}
          : {history, runningColumns: (await db.query(`SELECT table_name,column_name FROM information_schema.columns
              WHERE table_schema=$1 AND ((table_name='v2_fleet_vehicles' AND column_name IN ('wear_carry','used_at'))
                OR (table_name='v2_fleet' AND column_name='free_repair_day')) ORDER BY table_name,column_name`, [schema])).rows,
            seededVehicles: seeded.expected.length};
        assert.equal(history, null);
        assert.deepEqual(version === 220 ? witness.ownedPresent : witness.runningColumns, []);
        let detected;
        try {await assertHistory(db, version, first.applied);} catch (error) {detected = error;}
        assert.equal(detected?.code, 'ERR_ASSERTION');
        assert.match(detected.message, /required migration missing from applied/);
        await save({name: `omit-${version}`, outcome: 'DETECTED', schema, version, applied: first.applied, witness, failure: detected.message});
      });
    }

    const cases = [
      {name: 'weak-220-played-check', version: 220, before: 'CHECK (played_s >= 0)', after: 'CHECK (played_s >= -1)', label: '220 played_s negative'},
      {name: 'weak-240-wear-check', version: 240, before: 'wear_carry < 1', after: 'wear_carry < 2', label: '240 wear_carry 1'},
      {name: 'backfill-240-used-empty', version: 240, before: 'WHERE fuel = 0 AND odometer_m = 0;', after: 'WHERE fuel = 0;', label: '240 selective fuel backfill'},
      {name: 'backfill-240-existing-fuel', version: 240, before: 'WHERE fuel = 0 AND odometer_m = 0;', after: 'WHERE odometer_m = 0;', label: '240 selective fuel backfill'},
      {name: 'backfill-240-car-tank', version: 240, before: "WHEN 'car' THEN 300", after: "WHEN 'car' THEN 299", label: '240 selective fuel backfill'},
    ];
    for (const variant of cases) {
      const original = fixture.entries.find(m => m.version === variant.version);
      assert.equal(original.name, REQUIRED[variant.version]);
      const sql = replaceOnce(original.sql, variant.before, variant.after);
      // The fresh clone already contains every production predecessor, but no
      // owner receipt. Apply the one mutated pending SQL through the real runner.
      const entries = [{...original, sql}];
      const dir = await fixture.writeMigrations(variant.name, entries);
      await fixture.withDb(variant.version, async db => {
        const oldNames = await tableNames(db, schema);
        const seeded = variant.version === 240 ? await seedFleetLegacy(db, tables) : null;
        const first = await migrate(db, {dir});
        await assertHistory(db, variant.version, first.applied);
        let detected;
        try {
          if (variant.version === 220) await assertCoreOwned(db, {schema, origins, oldNames, exactAdded: true});
          else await assertFleetOwned(db, {schema, tables, seeded});
        } catch (error) {detected = error;}
        assert.equal(detected?.code, 'ERR_ASSERTION', `${variant.name}: needs a real failed invariant`);
        assert.equal(detected.witness?.label, variant.label, `${variant.name}: syntax/bootstrap errors do not detect this mutation`);
        if (variant.version === 220) assert.deepEqual(detected.witness.actual, {played_s: -1});
        if (variant.name === 'weak-240-wear-check') assert.equal(Number(detected.witness.actual.wear_carry), 1);
        await save({name: variant.name, outcome: 'DETECTED', schema, version: variant.version,
          originalSha256: sha256(original.sql), variantSha256: sha256(sql), applied: first.applied,
          witness: detected.witness, constraints: await catalog(db, variant.version), failure: detected.message});
      });
    }
    return results;
  } finally {await fixture.close();}
}
