import test from 'node:test';
import assert from 'node:assert/strict';
import {listMigrations} from '../src/db/migrate.js';

test('4v4 migration coexists with ACTGEAR1: unique versions and exactly one match4v4 SQL', () => {
  let migrations;
  assert.doesNotThrow(() => { migrations = listMigrations(); });
  assert.equal(new Set(migrations.map(m => m.version)).size, migrations.length);
  const match = migrations.filter(m => /_match4v4\.sql$/.test(m.name));
  assert.deepEqual(match.map(m => m.name), ['249_match4v4.sql']);
  assert.ok(migrations.some(m => m.name === '248_life2_rod_compensation.sql'));
});
