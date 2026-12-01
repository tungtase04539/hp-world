import assert from 'node:assert/strict';
import {CORE_TABLES, FLEET_TABLES, tableNames} from './scopes.mjs';

export async function rejectConstraint(db, {sql, params = [], read, label, code = '23514'}) {
  try {await db.query(sql, params);}
  catch (error) {
    assert.equal(error.code, code, `${label}: must reject for the owned constraint, not invalid SQL`);
    return {label, rejected: true, code: error.code, constraint: error.constraint, message: error.message};
  }
  const witness = {label, rejected: false, actual: read ? await read() : null};
  const error = new assert.AssertionError({message: `${label}: invalid value was accepted; actual=${JSON.stringify(witness.actual)}`, actual: witness.actual, expected: `SQLSTATE ${code}`});
  error.witness = witness;
  throw error;
}

export async function assertSecurity(db, schema, names) {
  const rows = (await db.query(`SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname=$1 AND c.relname=ANY($2::text[]) ORDER BY c.relname`, [schema, names])).rows;
  assert.deepEqual(rows.map(row => row.relname), [...names].sort());
  for (const row of rows) {
    assert.equal(row.relrowsecurity, true, `${row.relname}: RLS`);
    assert.equal(row.relforcerowsecurity, schema === 'game', `${row.relname}: FORCE RLS`);
  }
  const policies = (await db.query(`SELECT tablename,policyname,roles,cmd,qual,with_check FROM pg_policies
    WHERE schemaname=$1 AND tablename=ANY($2::text[]) ORDER BY tablename,policyname`, [schema, names])).rows;
  if (schema === 'game') {
    assert.deepEqual(policies.map(row => row.tablename), [...names].sort());
    for (const policy of policies) {
      assert.equal(policy.policyname, 'server_only');
      assert.deepEqual(policy.roles, ['hp_game']);
      assert.equal(policy.cmd, 'ALL');
      assert.equal(policy.qual, 'true');
      assert.equal(policy.with_check, 'true');
    }
  } else assert.deepEqual(policies, []);
  return {rows, policies};
}

export async function assertCoreOwned(db, {schema, origins, oldNames, exactAdded = false}) {
  const names = await tableNames(db, schema, exactAdded ? undefined : CORE_TABLES);
  assert.deepEqual(names.filter(name => CORE_TABLES.includes(name)), CORE_TABLES);
  if (exactAdded) assert.deepEqual(names.filter(name => !oldNames.includes(name)), CORE_TABLES, '220 adds exactly its two owned tables');
  if (exactAdded) {
    assert.deepEqual(names.filter(name => /^(economy|talent)_/.test(name)), oldNames.filter(name => /^(economy|talent)_/.test(name)), '220 leaves legacy economy/talent tables unchanged');
    const prefixed = await db.one(`SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1
      AND (tablename LIKE 'economy_v2%' OR tablename LIKE 'talent_v2%')`, [schema]);
    assert.equal(prefixed.n, 0);
  }
  // Later packages can deliberately use explicit game tables in public mode.
  // Only these two core tables belong to 220's search_path contract.
  const other = (await db.query(`SELECT tablename FROM pg_tables WHERE schemaname=$1
    AND tablename=ANY($2::text[]) ORDER BY tablename`, [schema === 'game' ? 'public' : 'game', CORE_TABLES])).rows;
  assert.deepEqual(other, [], 'no owned core tables leak into the other schema');

  const id = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query('INSERT INTO v2_account(account_id) VALUES($1)', [id]);
  await db.query("INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-05')", [id]);
  const account = await db.one('SELECT * FROM v2_account WHERE account_id=$1', [id]);
  assert.equal(account.origin, null); assert.equal(account.v2_started_at, null); assert.deepEqual(account.flags, {});
  const day = await db.one('SELECT * FROM v2_day WHERE account_id=$1', [id]);
  assert.equal(day.played_s, 0); assert.equal(day.open_shop, false); assert.equal(day.u18_boost_s, 0);
  assert.deepEqual((await db.query(`SELECT column_name,data_type FROM information_schema.columns WHERE table_schema=$1
    AND table_name='v2_day' AND column_name IN ('played_s','u18_boost_s') ORDER BY column_name`, [schema])).rows,
  [{column_name: 'played_s', data_type: 'integer'}, {column_name: 'u18_boost_s', data_type: 'integer'}]);
  for (const origin of origins) {
    await db.query('UPDATE v2_account SET origin=$2 WHERE account_id=$1', [id, origin.id]);
    assert.equal((await db.one('SELECT origin FROM v2_account WHERE account_id=$1', [id])).origin, origin.id);
  }
  const rejected = [];
  rejected.push(await rejectConstraint(db, {
    label: '220 unknown origin', sql: "UPDATE v2_account SET origin='other' WHERE account_id=$1", params: [id],
    read: () => db.one('SELECT origin FROM v2_account WHERE account_id=$1', [id]),
  }));
  rejected.push(await rejectConstraint(db, {
    label: '220 flags must be object', sql: "UPDATE v2_account SET flags='[]'::jsonb WHERE account_id=$1", params: [id],
    read: () => db.one('SELECT flags FROM v2_account WHERE account_id=$1', [id]),
  }));
  for (const column of ['played_s', 'u18_boost_s']) {
    rejected.push(await rejectConstraint(db, {
      label: `220 ${column} negative`, sql: `UPDATE v2_day SET ${column}=-1 WHERE account_id=$1`, params: [id],
      read: () => db.one(`SELECT ${column} FROM v2_day WHERE account_id=$1`, [id]),
    }));
    await db.query(`UPDATE v2_day SET ${column}=1 WHERE account_id=$1`, [id]);
  }
  rejected.push(await rejectConstraint(db, {
    label: '220 duplicate VN day', sql: "INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-05')", params: [id], code: '23505',
  }));
  await db.query("INSERT INTO v2_day(account_id,vn_day) VALUES($1,'2026-11-06')", [id]);
  const security = await assertSecurity(db, schema, CORE_TABLES);
  const fks = (await db.query(`SELECT c.relname,k.confdeltype FROM pg_constraint k
    JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE k.contype='f' AND n.nspname=$1 AND c.relname=ANY($2::text[]) AND k.confrelid='accounts'::regclass
    ORDER BY c.relname`, [schema, CORE_TABLES])).rows;
  assert.deepEqual(fks, CORE_TABLES.map(relname => ({relname, confdeltype: 'c'})));
  // Keep the baseline safety proof isolated to 220; later packages own their
  // own FKs. Catch-up above proves the two owned FKs and actual cascade below.
  if (exactAdded) assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_constraint WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')")).n, 0);
  if (schema === 'public') {
    await db.exec('CREATE ROLE nx07_public_owner; ALTER TABLE v2_account OWNER TO nx07_public_owner; ALTER TABLE v2_day OWNER TO nx07_public_owner;');
    try {
      await db.exec('SET ROLE nx07_public_owner;');
      assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_account')).n, 1);
      assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_day')).n, 2);
    } finally {await db.exec('RESET ROLE;');}
  }
  await db.query('DELETE FROM accounts WHERE id=$1', [id]);
  for (const name of CORE_TABLES) assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${name} WHERE account_id=$1`, [id])).n, 0);
  return {owned: CORE_TABLES, originIds: origins.map(row => row.id), rejected, security, fks, cascade: true, otherSchema: other};
}

export async function seedFleetLegacy(db, tables) {
  const account = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query('INSERT INTO v2_fleet(account_id) VALUES($1)', [account]);
  // Simulate partial DDL before 240 while retaining a nonzero-odometer witness.
  await db.exec('ALTER TABLE v2_fleet_vehicles ADD COLUMN odometer_m bigint NOT NULL DEFAULT 0 CHECK (odometer_m >= 0)');
  const expected = [];
  for (const kind of Object.keys(tables.running.tankKm)) {
    for (const [fuel, odometer_m] of [[0, 0], [17, 0], [0, 1]]) {
      const vehicle_id = `vehicle.${expected.length + 1}`;
      await db.query('INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind,fuel,odometer_m) VALUES($1,$2,$3,$4,$5)', [account, vehicle_id, kind, fuel, odometer_m]);
      expected.push({vehicle_id, kind, fuel: fuel === 0 && odometer_m === 0 ? tables.running.tankKm[kind] : fuel, odometer_m});
    }
  }
  return {account, expected};
}

export async function assertFleetOwned(db, {schema, tables, seeded}) {
  const rows = (await db.query(`SELECT vehicle_id,kind,fuel,odometer_m,wear_carry,used_at FROM v2_fleet_vehicles
    WHERE account_id=$1 ORDER BY length(vehicle_id),vehicle_id`, [seeded.account])).rows;
  const actual = rows.map(row => ({vehicle_id: row.vehicle_id, kind: row.kind, fuel: Number(row.fuel), odometer_m: row.odometer_m}));
  try {assert.deepEqual(actual, seeded.expected, '240 selective fuel backfill and tank constants for every kind');}
  catch (error) {error.witness = {label: '240 selective fuel backfill', actual, expected: seeded.expected}; throw error;}
  assert.ok(rows.every(row => Number(row.wear_carry) === 0 && row.used_at === null));
  assert.equal((await db.one('SELECT free_repair_day FROM v2_fleet WHERE account_id=$1', [seeded.account])).free_repair_day, null);
  const rejected = [];
  for (const value of ['1', '-0.1', "'NaN'", "'Infinity'"]) {
    rejected.push(await rejectConstraint(db, {
      label: `240 wear_carry ${value}`, sql: `UPDATE v2_fleet_vehicles SET wear_carry=${value} WHERE account_id=$1 AND vehicle_id='vehicle.1'`, params: [seeded.account],
      read: () => db.one("SELECT wear_carry FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id='vehicle.1'", [seeded.account]),
    }));
  }
  rejected.push(await rejectConstraint(db, {
    label: '240 negative odometer', sql: "UPDATE v2_fleet_vehicles SET odometer_m=-1 WHERE account_id=$1 AND vehicle_id='vehicle.1'", params: [seeded.account],
    read: () => db.one("SELECT odometer_m FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id='vehicle.1'", [seeded.account]),
  }));
  await db.query("UPDATE v2_fleet_vehicles SET fuel=999999 WHERE account_id=$1 AND vehicle_id='vehicle.1'", [seeded.account]);
  assert.equal(Number((await db.one("SELECT fuel FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id='vehicle.1'", [seeded.account])).fuel), 999999);
  const security = await assertSecurity(db, schema, FLEET_TABLES);
  return {actual, expected: seeded.expected, rejected, security, unboundedFuel: true};
}
