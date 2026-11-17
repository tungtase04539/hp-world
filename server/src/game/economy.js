import { randomInt } from 'node:crypto';
import { CATALOG, CLOTHES, TIERS, THEMES, SPIN_PRICE, ECONOMY_VERSION, DEMO_TITLE, itemById, drawPrize, vnDay } from '../../../js/shared/economy.js';
import { v2bus } from './v2/bus.js';
const fail = (code, status = 400) => { throw Object.assign(new Error(code), { status }); };
export function createEconomy({ db, now = Date.now, random = () => randomInt(10000), demoStart = 0, demoEnd = 0 }) {
  async function lock(q, account) {
    if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account])) fail('not_eligible', 403);
  }
  async function title(q, account) {
    if (now() >= demoStart && now() < demoEnd) await q.query('INSERT INTO economy_titles(account_id,title_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [account, DEMO_TITLE]);
  }
  async function wallet(q, account, key, source, amount) {
    const last = await q.one('SELECT balance,balance_version FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [account]);
    const balance = Number(last?.balance ?? 0) + amount;
    if (!Number.isSafeInteger(balance) || balance < 0 || balance > 2000000000) fail('insufficient_funds', 409);
    if (amount) {
      await q.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,$3,$4,$5,$6)', [account, key, source, amount, balance, Number(last?.balance_version ?? 0) + 1]);
      await q.query(`INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount) VALUES((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,'none',$1,$2,1,$3)
        ON CONFLICT(day,job_id,flow,source) DO UPDATE SET transactions=economy_daily.transactions+1,total_amount=economy_daily.total_amount+EXCLUDED.total_amount`, [amount < 0 ? 'expense' : 'income', source, Math.abs(amount)]);
    }
    return balance;
  }
  async function state(account) {
    return db.tx(async q => {
      await lock(q, account); await title(q, account);
      const balance = await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [account]);
      const character = await q.one('SELECT rp_outfit FROM characters WHERE account_id=$1', [account]);
      const items = (await q.query('SELECT item_id FROM economy_items WHERE account_id=$1', [account])).rows.map(r => r.item_id);
      const vehicles = (await q.query('SELECT vehicle_id,owned,rent_until,tier FROM economy_vehicles WHERE account_id=$1', [account])).rows;
      const wheels = (await q.query('SELECT theme,misses FROM economy_wheels WHERE account_id=$1', [account])).rows;
      const free = !await q.one('SELECT 1 FROM economy_daily_free WHERE account_id=$1 AND day=$2', [account, vnDay(now())]);
      const titles = (await q.query('SELECT title_id FROM economy_titles WHERE account_id=$1', [account])).rows.map(r => r.title_id);
      const history = (await q.query('SELECT id,theme,item_id,guaranteed,duplicate,refund,free,misses_after,created_at FROM economy_spins WHERE account_id=$1 ORDER BY id DESC LIMIT 100', [account])).rows;
      return { balance: Number(balance?.balance ?? 0), equipped: Number(character?.rp_outfit ?? 0), items, vehicles, wheels, free, titles, history, catalog: CATALOG, tiers: TIERS, themes: THEMES, spinPrice: SPIN_PRICE, version: ECONOMY_VERSION };
    });
  }
  function validate(b) {
    if (!b || Array.isArray(b) || Object.keys(b).sort().join(',') !== 'action,item,requestId' || typeof b.requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(b.requestId) || typeof b.item !== 'string' || b.item.length > 80 || !['buy','rent','upgrade','spin','equip'].includes(b.action)) fail('bad_request');
  }
  async function transact(account, b) {
    validate(b);
    let v2Fact; const committed = await db.tx(async q => {
      await lock(q, account);
      const intent = { action: b.action, item: b.item };
      const old = await q.one('SELECT intent,result FROM economy_receipts WHERE account_id=$1 AND request_id=$2', [account, b.requestId]);
      if (old) {
        if (old.intent.action !== intent.action || old.intent.item !== intent.item) fail('idempotency_conflict', 409);
        return old.result;
      }
      await title(q, account);
      const key = `econ:${account}:${b.requestId}`, item = itemById(b.item);
      let result = { action: b.action, item: b.item, version: ECONOMY_VERSION };
      let amount = 0;
      if (b.action === 'spin') {
        if (!THEMES.some(t => t.id === b.item)) fail('bad_theme');
        const used = await q.one('SELECT 1 FROM economy_daily_free WHERE account_id=$1 AND day=$2', [account, vnDay(now())]);
        const free = !used;
        const wheel = await q.one('SELECT misses FROM economy_wheels WHERE account_id=$1 AND theme=$2', [account, b.item]);
        const misses = Number(wheel?.misses ?? 0), roll = random();
        const prize = drawPrize(b.item, misses, roll);
        const added = await q.query('INSERT INTO economy_items(account_id,item_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [account, prize.id]);
        const duplicate = added.rowCount === 0, refund = duplicate ? prize.duplicate : 0;
        amount = -(free ? 0 : SPIN_PRICE);
        // Debit before refund: a player cannot finance a paid spin using its own result.
        await wallet(q, account, key + ':debit', 'wheel_cost', amount);
        if (refund) await wallet(q, account, key + ':refund', 'wheel_duplicate', refund);
        const after = prize.rarity === 'rare' ? 0 : misses + 1;
        await q.query('INSERT INTO economy_wheels(account_id,theme,misses) VALUES($1,$2,$3) ON CONFLICT(account_id,theme) DO UPDATE SET misses=EXCLUDED.misses', [account, b.item, after]);
        if (free) await q.query('INSERT INTO economy_daily_free(account_id,day) VALUES($1,$2)', [account, vnDay(now())]);
        await q.query(`INSERT INTO economy_spins(account_id,request_id,theme,item_id,roll,guaranteed,duplicate,refund,free,misses_after,catalog_version)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [account,b.requestId,b.item,prize.id,roll,misses === 49,duplicate,refund,free,after,ECONOMY_VERSION]);
        result = { ...result, prize: prize.id, duplicate, refund, free, misses: after, guaranteed: misses === 49 };
      } else if (b.action === 'equip') {
        if (b.item !== 'none' && (!item || item.kind !== 'outfit' || !await q.one('SELECT 1 FROM economy_items WHERE account_id=$1 AND item_id=$2', [account, b.item]))) fail('not_owned', 403);
        const look = item?.look ?? 0;
        const updated = await q.query('UPDATE characters SET rp_outfit=$2,rp_revision=rp_revision+1 WHERE account_id=$1', [account, look]);
        if (!updated.rowCount) fail('character_unavailable', 409);
        result.look = look;
      } else if (b.action === 'buy' && ['outfit','furniture'].includes(item?.kind)) {
        if (await q.one('SELECT 1 FROM economy_items WHERE account_id=$1 AND item_id=$2', [account,b.item])) fail('already_owned',409);
        amount = -item.price;
        await q.query('INSERT INTO economy_items(account_id,item_id) VALUES($1,$2)', [account,b.item]);
      } else if (item?.kind === 'vehicle') {
        const v = await q.one('SELECT owned,rent_until,tier FROM economy_vehicles WHERE account_id=$1 AND vehicle_id=$2', [account,b.item]);
        if (b.action === 'buy') {
          if (v?.owned) fail('already_owned',409);
          amount = -item.price;
          await q.query('INSERT INTO economy_vehicles(account_id,vehicle_id,owned) VALUES($1,$2,true) ON CONFLICT(account_id,vehicle_id) DO UPDATE SET owned=true,rent_until=NULL', [account,b.item]);
        } else if (b.action === 'rent') {
          if (v?.owned || new Date(v?.rent_until ?? 0).getTime() > now()) fail('already_available',409);
          amount = -item.rent;
          const until = new Date(now() + 86400000);
          await q.query('INSERT INTO economy_vehicles(account_id,vehicle_id,rent_until) VALUES($1,$2,$3) ON CONFLICT(account_id,vehicle_id) DO UPDATE SET rent_until=EXCLUDED.rent_until', [account,b.item,until]);
          result.rentUntil = until.toISOString();
        } else if (b.action === 'upgrade') {
          if (!v?.owned) fail('not_owned',403);
          const next = Number(v.tier) + 1;
          if (!TIERS[next]) fail('max_tier',409);
          amount = -TIERS[next].price;
          await q.query('UPDATE economy_vehicles SET tier=$3 WHERE account_id=$1 AND vehicle_id=$2', [account,b.item,next]);
          result.tier = next;
        } else fail('bad_request');
      } else fail('bad_item');
      if (b.action !== 'spin') await wallet(q, account, key, `economy_${b.action}`, amount);
      const balance = await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [account]);
      result.balance = Number(balance?.balance ?? 0);
      await q.query('INSERT INTO economy_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [account,b.requestId,intent,result]);
      if (b.action === 'buy') v2Fact = { accountId: account, itemId: b.item, amount: -amount, requestId: b.requestId };
      return result;
    });
    if (v2Fact) v2bus.emit('v2.legacy.economy.purchase', v2Fact);
    return committed;
  }
  async function vehicle(account, id) {
    if (!itemById(id) || itemById(id).kind !== 'vehicle') fail('bad_item');
    return db.tx(async q => {
      await lock(q,account);
      const v = await q.one('SELECT owned,rent_until,tier FROM economy_vehicles WHERE account_id=$1 AND vehicle_id=$2', [account,id]);
      if (!v || !v.owned && new Date(v.rent_until ?? 0).getTime() <= now()) fail('not_owned',403);
      return { id, tier: v.owned ? Number(v.tier) : 0, owned: v.owned, rentUntil: v.rent_until };
    });
  }
  return { state, transact, vehicle,
    // Server-only adapter. Caller owns the account lock and durable receipt in this transaction.
    debitTx(q,account,key,source,amount){
      if(!Number.isSafeInteger(amount)||amount<=0||amount>1500000)fail('bad_amount');
      return wallet(q,account,key,source,-amount);
    },
    creditTx(q,account,key,source,amount){
      if(!Number.isSafeInteger(amount)||amount<=0||amount>1500000)fail('bad_amount');
      return wallet(q,account,key,source,amount);
    },
    grantDemoTitle: account => now() >= demoStart && now() < demoEnd ? db.tx(async q => { await lock(q,account); await title(q,account); }) : Promise.resolve() };
}
