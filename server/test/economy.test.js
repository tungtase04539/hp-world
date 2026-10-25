import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createEconomy } from '../src/game/economy.js';
import { saveRoleplay } from '../src/game/persist.js';
import { drawPrize, THEMES, CLOTHES } from '../../js/shared/economy.js';
async function setup(t, money = 20000000) {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' }); t.after(() => db.close());
  await migrate(db);
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,'Demo',1234,'Demo#1234')", [account]);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$3,'fixture',$2,$2,1)", [account,money,account]);
  let clock = Date.UTC(2026,9,25,16,59), roll = 9999;
  const opts = {db, now: () => clock, random: () => roll, demoStart: clock-1, demoEnd: clock+86400000};
  const svc = createEconomy(opts);
  const req = (action,item,requestId = crypto.randomUUID()) => ({action,item,requestId});
  return {db,account,svc,req,opts, advance: n => clock += n, setRoll: n => roll=n};
}
test('buy/equip/restart and conflicting replay; ledger and item commit once', async t => {
  const {db,account,svc,req,opts} = await setup(t);
  const b = req('buy','n2_phuong_do');
  const other = createEconomy(opts);
  const results = await Promise.all(Array.from({length:8}, (_,i) => (i%2?other:svc).transact(account,b)));
  assert.ok(results.every(r => r.balance === 19400000));
  assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_items')).n,1);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger')).n,2);
  await assert.rejects(svc.transact(account,{...b,item:'n2_hai_dang'}),/idempotency_conflict/);
  await assert.rejects(svc.transact(account,req('equip','n2_hai_dang')),/not_owned/);
  await svc.transact(account,req('equip',b.item));
  assert.equal((await db.one('SELECT rp_outfit FROM characters WHERE account_id=$1',[account])).rp_outfit,32);
  const fresh = createEconomy(opts);
  assert.deepEqual((await fresh.state(account)).items,[b.item]);
  assert.deepEqual(await fresh.transact(account,b),results[0]);
  await svc.transact(account,req('equip','none'));
  await saveRoleplay(db,account,1,0,0); // An old queued wardrobe write must lose to committed equip revision.
  assert.equal((await db.one('SELECT rp_outfit FROM characters WHERE account_id=$1',[account])).rp_outfit,0);
});
test('competing distinct buys cannot overspend; failed receipt leaves no item', async t => {
  const {db,account,svc,req} = await setup(t,600000);
  const out = await Promise.allSettled(['n2_phuong_do','n2_long_van'].map(i => svc.transact(account,req('buy',i))));
  assert.equal(out.filter(x => x.status==='fulfilled').length,1);
  assert.equal((await svc.state(account)).balance,0);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_items')).n,1);
  await assert.rejects(svc.transact(account,{...req('buy','port_bike'),price:0}),/bad_request/);
});
test('one global free spin per VN day, duplicates refund, paid debit before refund, pity on 50, persisted audit', async t => {
  const {db,account,svc,req,advance} = await setup(t);
  const b = req('spin','phuong');
  assert.equal((await svc.transact(account,b)).free,true);
  await svc.transact(account,b);
  assert.equal((await svc.transact(account,req('spin','bien'))).free,false);
  advance(60000); // 00:00 in Vietnam
  assert.equal((await svc.transact(account,req('spin','phuong'))).free,true);
  for (let i=2;i<49;i++) await svc.transact(account,req('spin','phuong'));
  const last = await svc.transact(account,req('spin','phuong'));
  assert.equal(last.guaranteed,true); assert.equal(last.prize,'n2_hai_dang'); assert.equal(last.misses,0);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM economy_spins WHERE theme='phuong'")).n,50);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_daily_free')).n,2);
  assert.equal((await svc.state(account)).history.length,51);
});
test('rent expires, upgrade requires ownership and preserves cumulative milestones; permanent demo gift', async t => {
  const {account,svc,req,advance} = await setup(t);
  await assert.rejects(svc.transact(account,req('upgrade','port_bike')),/not_owned/);
  await svc.transact(account,req('rent','port_bike'));
  await assert.rejects(svc.transact(account,req('rent','port_bike')),/already_available/);
  advance(86400001); await svc.transact(account,req('rent','port_bike'));
  await svc.transact(account,req('buy','port_bike'));
  for(let i=1;i<=3;i++) assert.equal((await svc.transact(account,req('upgrade','port_bike'))).tier,i);
  await assert.rejects(svc.transact(account,req('upgrade','port_bike')),/max_tier/);
  assert.deepEqual((await svc.state(account)).titles,['demo_pioneer']);
});
test('published base odds exactly match exhaustive random domain; deterministic statistical audit excludes pity', () => {
  let seed=7241;
  for(const theme of THEMES) {
    let rare=0, max=0, misses=0, forced=0, natural=0;
    for(let roll=0;roll<10000;roll++) if(drawPrize(theme.id,0,roll).rarity==='rare') rare++;
    assert.equal(rare,200);
    for(let n=0;n<100000;n++) {
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const roll=Math.floor(seed/4294967296*10000);
      if(roll<200) natural++;
      const p=drawPrize(theme.id,misses,roll);
      if(misses===49) forced++;
      if(p.rarity==='rare') {max=Math.max(max,misses+1);misses=0;} else misses++;
    }
    assert.ok(natural>1800 && natural<2200,`${theme.id}: ${natural}`);
    assert.ok(forced>0 && max<=50);
    assert.equal(CLOTHES.filter(i=>i.theme===theme.id).reduce((s,i)=>s+i.weight,0),100);
  }
});
test('insolvent paid spin rolls back RNG result, pity, inventory, receipt and audit; rental expires on server', async t => {
  const {db,account,svc,req,advance}=await setup(t,1000);
  await svc.transact(account,req('spin','phuong'));
  await assert.rejects(svc.transact(account,req('spin','bien')),/insufficient_funds/);
  assert.equal((await svc.state(account)).history.length,1);
  assert.deepEqual((await svc.state(account)).items,['n2_phuong_do']);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM economy_receipts')).n,1);
  await db.query('UPDATE wallet_ledger SET balance=100000 WHERE account_id=$1',[account]); // fixture funding
  await svc.transact(account,req('rent','port_bike'));await svc.vehicle(account,'port_bike');
  advance(86400001);await assert.rejects(svc.vehicle(account,'port_bike'),/not_owned/);
  const newAccount=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await svc.grantDemoTitle(newAccount);assert.deepEqual((await svc.state(newAccount)).titles,[]);
});
test('shared migration runner creates economy in game search_path; no public economy tables',async t=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
  await db.exec('CREATE SCHEMA game; SET search_path TO game;');await migrate(db);await migrate(db);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='game' AND tablename LIKE 'economy_%'")).n,8);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'economy_%'")).n,0);
});
