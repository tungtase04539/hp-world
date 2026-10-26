import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createProductionGroupAdapters } from '../src/game/talent/group/production.js';

const dbConfig = process.env.TEST_DB_URL
  ? { driver: 'pg', url: process.env.TEST_DB_URL, poolMax: 1 }
  : { driver: 'pglite', pgliteDir: 'memory' };

async function account(db, ingredients = 10, food = 4) {
  const id = (await db.one("INSERT INTO accounts(status,age_band) VALUES('active','18+') RETURNING id")).id;
  await db.query("INSERT INTO player_quan(account_id,name,zone,x,z,dish_id,ingredients) VALUES($1,'G5 bag','z',0,0,'banh_da_cua',$2)", [id, ingredients]);
  await db.query("INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,'banh_da_cua',$2)", [id, food]);
  return id;
}

async function balances(db, id) {
  return {
    ingredients: Number((await db.one('SELECT ingredients FROM player_quan WHERE account_id=$1', [id])).ingredients),
    food: Number((await db.one("SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id='banh_da_cua'", [id])).quantity),
  };
}

test('G5-INV: real Quan inventory reservation is transactional, ordered and idempotent', async t => {
  const db = await createDb(dbConfig);
  t.after(() => db.close());
  await migrate(db);
  const adapter = createProductionGroupAdapters({ now: () => 1_700_000_000_000 });
  const id = await account(db);
  const before = await balances(db, id);

  await assert.rejects(db.tx(async q => {
    await adapter.inventory.reserve(q, id, 'rollback', [
      { itemId: 'banh_da_cua', qty: 1 }, { itemId: 'ingredient_1', qty: 2 },
    ]);
    throw new Error('abort reservation');
  }), /abort reservation/);
  assert.deepEqual(await balances(db, id), before);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM game.talent_group_inventory_reservations WHERE account_id=$1', [id])).n, 0);

  const reserved = await db.tx(q => adapter.inventory.reserve(q, id, 'retry', [
    { itemId: 'banh_da_cua', qty: 1 }, { itemId: 'ingredient_1', qty: 1 }, { itemId: 'ingredient_1', qty: 1 },
  ]));
  assert.deepEqual(reserved, { reservationId: 'group:retry' });
  assert.deepEqual(await balances(db, id), { ingredients: 8, food: 3 });
  // A second tab retries the same logical request with a different item order.
  assert.deepEqual(await db.tx(q => adapter.inventory.reserve(q, id, 'retry', [
    { itemId: 'ingredient_1', qty: 2 }, { itemId: 'banh_da_cua', qty: 1 },
  ])), reserved);
  assert.deepEqual(await balances(db, id), { ingredients: 8, food: 3 });
  await assert.rejects(db.tx(q => adapter.inventory.reserve(q, id, 'retry', [{ itemId: 'ingredient_1', qty: 1 }])), /reservation_mismatch/);
  await assert.rejects(db.tx(q => adapter.inventory.reserve(q, id, 'bad', [{ itemId: 'ingredient_1', qty: -1 }])), /bad_payload/);

  assert.deepEqual(await db.tx(q => adapter.inventory.consume(q, id, reserved.reservationId)), { reservationId: 'group:retry', consumed: true });
  assert.deepEqual(await db.tx(q => adapter.inventory.consume(q, id, reserved.reservationId)), { reservationId: 'group:retry', consumed: true });
  assert.deepEqual(await db.tx(q => adapter.inventory.release(q, id, reserved.reservationId)), { reservationId: 'group:retry', released: false });
  assert.deepEqual(await balances(db, id), { ingredients: 8, food: 3 });

  const returned = await db.tx(q => adapter.inventory.reserve(q, id, 'cancel', [
    { itemId: 'ingredient_1', qty: 2 }, { itemId: 'banh_da_cua', qty: 1 },
  ]));
  assert.deepEqual(await db.tx(q => adapter.inventory.release(q, id, returned.reservationId)), { reservationId: 'group:cancel', released: true });
  assert.deepEqual(await db.tx(q => adapter.inventory.release(q, id, returned.reservationId)), { reservationId: 'group:cancel', released: true });
  assert.deepEqual(await balances(db, id), { ingredients: 8, food: 3 });
});

test('G5-INV: concurrent tabs/processes cannot double reserve or cross-account collide', async t => {
  const primary = await createDb(dbConfig);
  const peers = process.env.TEST_DB_URL ? [await createDb(dbConfig), await createDb(dbConfig)] : [primary, primary];
  t.after(async () => {
    for (const db of new Set([primary, ...peers])) await db.close();
  });
  await migrate(primary);
  const adapter = createProductionGroupAdapters();
  const id = await account(primary, 1, 0);

  const sameKey = await Promise.allSettled(peers.map(db => db.tx(q => adapter.inventory.reserve(q, id, 'same', [{ itemId: 'ingredient_1', qty: 1 }]))));
  assert.equal(sameKey.filter(result => result.status === 'fulfilled').length, 2);
  assert.equal((await primary.one('SELECT ingredients FROM player_quan WHERE account_id=$1', [id])).ingredients, 0);
  assert.equal((await primary.one("SELECT count(*)::int AS n FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id='group:same'", [id])).n, 1);

  const other = await account(primary, 1, 0);
  // The same reservation id is independent per account (migration 201's composite key).
  assert.deepEqual(await primary.tx(q => adapter.inventory.reserve(q, other, 'same', [{ itemId: 'ingredient_1', qty: 1 }])), { reservationId: 'group:same' });
  assert.equal((await primary.one('SELECT ingredients FROM player_quan WHERE account_id=$1', [other])).ingredients, 0);

  const race = await Promise.allSettled(['one', 'two'].map(key => primary.tx(q => adapter.inventory.reserve(q, id, key, [{ itemId: 'ingredient_1', qty: 1 }]))));
  assert.equal(race.filter(result => result.status === 'fulfilled').length, 0);
  assert.equal((await primary.one('SELECT count(*)::int AS n FROM game.talent_group_inventory_reservations WHERE account_id=$1', [id])).n, 1);
});
