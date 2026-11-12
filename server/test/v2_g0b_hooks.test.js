import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startServer, FEATURES } from '../src/main.js';
import { testConfig } from './helpers/client.mjs';
import { nullLogger } from '../src/log.js';
import { Writer, encodeHello, encodeReady, encodeAction, encodeEvent, decodeS2C } from '../../js/shared/codec.js';
import { ACTION, CAPS, EVENT, S2C } from '../../js/shared/protocol.js';
import { v2bus } from '../src/game/v2/bus.js';
import { BUS_EVENTS } from '../../js/shared/v2/bus_events.js';
import { toV2Push } from '../../js/shared/v2/push_wire.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { ledger } from '../src/game/quest3_store.js';
import { register as registerV2 } from '../src/game/v2/registry.js';
import { createLife } from '../src/game/life.js';
import { createLife2 } from '../src/game/life2.js';
import { createQuan } from '../src/game/quan.js';
import { createInteriors } from '../src/game/interiors.js';
import { createJobs3 } from '../src/game/jobs3.js';
import { createEconomy } from '../src/game/economy.js';
import { LIFE_POINTS, DRINKS } from '../../js/shared/life.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { interiorPlaces } from '../../js/shared/interior.js';
import { CATALOG } from '../../js/shared/economy.js';

async function enableV2(enabled) {
  const stops = [];
  await registerV2({ config: { v2: { enabled } }, provide() {}, onStop: f => stops.push(f) }, { send() {} });
  return () => { for (const f of stops) f(); };
}

async function funded(db, balance = 100_000_000) {
  const id = (await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,$3,1)", [id, 'seed:' + id, balance]);
  return id;
}

function walletCall(db, id, key, kind, amount, flow = 'expense', reference = null) {
  return db.tx(async q => {
    await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [id]);
    return ledger(q, id, key, kind, amount, 'none', flow, reference);
  });
}

test('G0b ledger keeps legacy amount edges, SQL wallet bounds and disabled large-kind behaviour', async t => {
  const db = await createDb({ driver: 'pglite' });
  let tableReads = 0; const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) => { if(String(file).endsWith('/content/v2/economy.json'))tableReads++;return read(file, ...args); });
  try {
    await migrate(db);
    const id = await funded(db);
    let serial = 0;
    for (const enabled of [false, true]) {
      const stop = await enableV2(enabled);
      try {
        for (const amount of [-1_500_000, 1_500_000]) assert.equal((await walletCall(db, id, `edge:${++serial}`, 'job_wage', amount)).already, false);
        for (const amount of [-1_500_001, 1_500_001, 0, 1.5, NaN]) await assert.rejects(walletCall(db, id, `edge:${++serial}`, 'job_wage', amount), /bad_amount/);
        if (!enabled) {
          for (const kind of ['house_buy', 'front_buy', 'shop_upgrade', 'fleet_buy', 'front_refund']) await assert.rejects(walletCall(db, id, `edge:${++serial}`, kind, kind === 'front_refund' ? 12_000_000 : -12_000_000), /bad_amount/);
          assert.equal(tableReads, 0, 'disabled/legacy ledger never reads the v2 table');
        }
        else for (const kind of ['house_buy', 'front_buy', 'shop_upgrade', 'fleet_buy']) {
          assert.equal((await walletCall(db, id, `edge:${++serial}`, kind, -12_000_000)).already, false);
          await assert.rejects(walletCall(db, id, `edge:${++serial}`, kind, -50_000_001), /bad_amount/);
          await assert.rejects(walletCall(db, id, `edge:${++serial}`, kind, 1_500_001), /bad_amount/);
        }
        const empty = await funded(db, 0), full = await funded(db, 2_000_000_000);
        await assert.rejects(walletCall(db, empty, `empty:${++serial}`, 'job_wage', -1), /insufficient_funds/);
        await assert.rejects(walletCall(db, full, `full:${++serial}`, 'job_wage', 1), /insufficient_funds/);
        assert.equal((await walletCall(db, full, `full:${++serial}`, 'job_wage', -1)).balance, 1_999_999_999);
        assert.equal((await walletCall(db, full, `full:${++serial}`, 'job_wage', 1)).balance, 2_000_000_000);
        if(enabled){
          const limitAccount=await funded(db,50_000_000);
          assert.equal((await walletCall(db,limitAccount,`limit:${++serial}`,'house_buy',-50_000_000)).balance,0);
          await assert.rejects(walletCall(db,limitAccount,`limit:${++serial}`,'fleet_buy',-12_000_000),/insufficient_funds/);
        }
      } finally { stop(); }
    }
    assert.equal(tableReads, 1, 'load lazily once for the first enabled v2 kind');
  } finally { await db.close(); }
});

test('G0b resolved enabled implies v2bus.size()>0 and v2 ledger limits only until stop', async () => {
  const db = await createDb({ driver: 'pglite' });
  const previous = process.env.V2_ENABLED;
  try {
    await migrate(db);
    assert.equal(v2bus.size(), 0);
    for (const [env, enabled] of [['1', false], ['0', true], ['1', false]]) {
      process.env.V2_ENABLED = env;
      const id = await funded(db), stop = await enableV2(enabled);
      try {
        // Pin the current lifecycle dependency, including config overriding env.
        assert.equal(v2bus.size() > 0, enabled, 'enabled registration installs push listeners');
        if (enabled) {
          assert.equal((await walletCall(db, id, 'lifecycle:large:' + id, 'house_buy', -50_000_000)).balance, 50_000_000);
          await assert.rejects(walletCall(db, id, 'lifecycle:over:' + id, 'house_buy', -50_000_001), /bad_amount/);
        } else {
          await assert.rejects(walletCall(db, id, 'lifecycle:large:' + id, 'house_buy', -1_500_001), /bad_amount/);
          assert.equal((await walletCall(db, id, 'lifecycle:edge:' + id, 'house_buy', -1_500_000)).already, false);
        }
      } finally { stop(); }
      assert.equal(v2bus.size(), 0, 'stop removes the listeners used by the ledger gate');
      await assert.rejects(walletCall(db, id, 'lifecycle:stopped:' + id, 'house_buy', -1_500_001), /bad_amount/);
    }
  } finally {
    if (previous === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = previous;
    await db.close();
  }
});

test('G0b front_refund validates durable canonical same-account lot purchase, once, with strict replay and pending cap retry', async () => {
  const db = await createDb({ driver: 'pglite' }), stop = await enableV2(true);
  try {
    await migrate(db);
    const id = await funded(db), other = await funded(db);
    const purchaseKey = 'purchase:lot.k1.a:42', key = 'refund:' + purchaseKey;
    const reference = { lotId: 'lot.k1.a', purchaseKey };
    assert.equal((await walletCall(db, id, purchaseKey, 'front_buy', -30_000_000)).balance, 70_000_000);
    const refund = (account = id, amount = 30_000_000, ref = reference, refundKey = key, flow = 'refund') => walletCall(db, account, refundKey, 'front_refund', amount, flow, ref);
    await assert.rejects(refund(id, 50_000_001), /bad_amount/);
    await assert.rejects(refund(id, 30_000_001), /refund_mismatch/);
    await assert.rejects(refund(other), /refund_mismatch/);
    await assert.rejects(refund(id, 30_000_000, { ...reference, lotId: 'lot.k2.a' }), /refund_mismatch/);
    await assert.rejects(refund(id, 30_000_000, { ...reference, extra: 1 }), /refund_mismatch/);
    await assert.rejects(refund(id, 30_000_000, reference, key, 'income'), /refund_mismatch/);
    await assert.rejects(refund(id, 30_000_000, null), /refund_mismatch/);
    assert.equal((await refund()).balance, 100_000_000);
    assert.equal((await refund()).already, true);
    await assert.rejects(refund(id, 30_000_000, reference, key + ':another'), /refund_mismatch/);
    await assert.rejects(refund(id, 29_999_999), /refund_mismatch|idempotency_conflict/);
    for (const serial of ['0', '01', '-1', '9007199254740992', '1.0']) {
      const pk = 'purchase:lot.k1.a:' + serial;
      await assert.rejects(refund(id, 30_000_000, { lotId: reference.lotId, purchaseKey: pk }, 'refund:' + pk), /refund_mismatch/);
    }
    const missing = { lotId: 'lot.k1.b', purchaseKey: 'purchase:lot.k1.b:1' };
    await assert.rejects(refund(id, 100, missing, 'refund:' + missing.purchaseKey), /refund_mismatch/);
    const small = { lotId: 'lot.k1.c', purchaseKey: 'purchase:lot.k1.c:1' };
    await walletCall(db, id, small.purchaseKey, 'front_buy', -100);
    assert.equal((await refund(id, 100, small, 'refund:' + small.purchaseKey)).already, false);
    await assert.rejects(refund(id, 100, small, 'refund:' + small.purchaseKey + ':x'), /refund_mismatch/);
    // Same amount under the canonical refund key, but a different persisted source, is a conflict.
    const colliding = { lotId: 'lot.k1.d', purchaseKey: 'purchase:lot.k1.d:1' };
    await walletCall(db, id, colliding.purchaseKey, 'front_buy', -100);
    await walletCall(db, id, 'refund:' + colliding.purchaseKey, 'job_wage', 100);
    await assert.rejects(refund(id, 100, colliding, 'refund:' + colliding.purchaseKey), /idempotency_conflict/);
    const wrong = { lotId: 'lot.k1.e', purchaseKey: 'purchase:lot.k1.e:1' };
    await walletCall(db, id, wrong.purchaseKey, 'house_buy', -100);
    await assert.rejects(refund(id, 100, wrong, 'refund:' + wrong.purchaseKey), /refund_mismatch/);
    // Hitting the wallet cap consumes no entitlement; the same reference can settle later.
    const nearCap = await funded(db, 2_000_000_000), capRef = { lotId: 'lot.k1.f', purchaseKey: 'purchase:lot.k1.f:1' };
    await walletCall(db, nearCap, capRef.purchaseKey, 'front_buy', -100);
    await walletCall(db, nearCap, 'cap:fill', 'job_wage', 100);
    await assert.rejects(refund(nearCap, 100, capRef, 'refund:' + capRef.purchaseKey), /insufficient_funds/);
    await walletCall(db, nearCap, 'cap:spend', 'job_wage', -100);
    assert.equal((await refund(nearCap, 100, capRef, 'refund:' + capRef.purchaseKey)).balance, 2_000_000_000);
  } finally { stop(); await db.close(); }
});

async function boot(enabled, omit = false) {
  const config = { ...testConfig({ TRANSPORT: 'ws' }), ...(enabled === undefined ? {} : { v2: { enabled } }) };
  const observed = { subscriptions: {}, timers: [] };
  const inspect = { register(app) {
    const on = app.bus.on;
    app.bus.on = (name, fn) => { observed.subscriptions[name] = (observed.subscriptions[name] || 0) + 1; return on(name, fn); };
    for (const method of ['every', 'after', 'loop']) {
      const original = app.timers[method];
      app.timers[method] = (...args) => { observed.timers.push([method, ...args.filter(v => typeof v !== 'function')]); return original(...args); };
    }
  } };
  const app = await startServer({ config, log: nullLogger, ports: { game: 0, admin: 0 },
    features: [['g0b-inspect', inspect], ...FEATURES.filter(([name]) => !omit || name !== 'game/v2')] });
  return { app, observed, snapshot: () => ({ ...observed, routes: app.http.routes, adminRoutes: app.admin.routes, timerCount: app.timers.count }) };
}

async function connect(app, caps = CAPS.SOCIAL1) {
  const id = (await app.db.one("INSERT INTO accounts(kind,age_band) VALUES('guest','18+') RETURNING id")).id;
  await app.db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1000,$2)", [id, 'G0b' + id.slice(0, 8)]);
  const gateway = app.get('gateway').handlers, bytes = [], w = new Writer(256);
  const conn = { id: id, ip: '127.0.0.1', origin: '', path: '/play', openedAt: Date.now(), data: null,
    send(b) { bytes.push(Uint8Array.from(b)); return 1; }, cork(fn) { fn(); }, bufferedAmount() { return 0; },
    close(code) { gateway.close(conn, code); }, terminate() { this.close(1006); } };
  gateway.open(conn);
  await gateway.message(conn, encodeHello(w, { ticket: app.get('tickets').issue(id).ticket, tier: 1 }), true);
  for (let i = 0; i < 300 && !bytes.some(b => b[0] === S2C.WELCOME); i++) await new Promise(r => setTimeout(r, 10));
  assert.ok(bytes.some(b => b[0] === S2C.WELCOME));
  const resumeToken = decodeS2C(bytes.find(b => b[0] === S2C.WELCOME)).resumeToken.slice();
  gateway.message(conn, encodeReady(w), true);
  gateway.message(conn, encodeAction(w, 1, ACTION.CAPS, 0, caps), true);
  const session = app.get('sessions').get(id);
  assert.equal(session.state, 'active');
  bytes.length = 0;
  return { id, conn, bytes, session, resumeToken, events: () => bytes.filter(b => b[0] === S2C.EVENT).map(bytes=>decodeS2C(bytes)) };
}

test('G0b feature is last and disabled full FEATURES preserve routes/subscribers/timers/bytes (unset and 0)', async () => {
  assert.equal(FEATURES.at(-1)[0], 'game/v2');
  const previous = process.env.V2_ENABLED;
  try {
    for (const value of [undefined, '0']) {
      if (value === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = value;
      let baseline;
      for (const omit of [true, false]) {
        const run = await boot(undefined, omit);
        try {
          const snapshot = run.snapshot();
          if (omit) baseline = snapshot; else assert.deepEqual(snapshot, baseline);
          assert.equal(run.app.bus.listenerCount('v2push'), 0);
          const client = await connect(run.app, CAPS.SOCIAL1 | CAPS.V2);
          assert.equal(client.session.caps & CAPS.V2, 0);
          for (const [kind, row] of Object.entries(BUS_EVENTS)) if (kind.startsWith('v2.legacy.')) assert.equal(v2bus.emit(kind, { ...row.sample, accountId: client.id }), false);
          assert.deepEqual(client.events(), []);
        } finally { await run.app.stop('g0b-test'); }
      }
    }
  } finally { if (previous === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = previous; }
});

test('G0b enabled v2push targets one capable account or exact area; malformed frames are inert; attach resets caps', async () => {
  const run = await boot(true);
  try {
    assert.equal(run.app.bus.listenerCount('v2push'), 1);
    const a = await connect(run.app, CAPS.SOCIAL1 | CAPS.V2), b = await connect(run.app, CAPS.SOCIAL1 | CAPS.V2), old = await connect(run.app);
    assert.equal(a.session.caps & CAPS.V2, CAPS.V2);
    const message = toV2Push('v2.till.filled', { accountId: a.id, shopId: 'stall-1', amount: 12345 });
    run.app.bus.emit('v2push', message);
    assert.equal(a.events().length, 1); assert.equal(b.events().length, 0); assert.equal(old.events().length, 0);
    assert.deepEqual(a.events()[0], decodeS2C(Uint8Array.from((await import('../../js/shared/codec.js')).encodeEvent(new Writer(64), EVENT.V2_TILL_FILLED, [12345]))));
    assert.deepEqual(a.bytes.find(frame => frame[0] === S2C.EVENT), Uint8Array.from((await import('../../js/shared/codec.js')).encodeEvent(new Writer(64), EVENT.V2_TILL_FILLED, [12345])));
    a.session.area = 'K1'; b.session.area = 'K2'; old.session.area = 'K1';
    run.app.bus.emit('v2push', toV2Push('v2.lot.changed', { area: 'K1', lotId: 'lot.k1.a', occupied: true }));
    assert.equal(a.events().length, 2); assert.equal(b.events().length, 0); assert.equal(old.events().length, 0);
    const count = a.bytes.length;
    for (const bad of [null, {}, { ...message, type: 63 }, { ...message, type: 82 }, { ...message, type: 64.5 }, { ...message, args: Array(9).fill(0) }, { ...message, args: Array(1) }, { ...message, args: [NaN] }, { ...message, args: [2147483648] }, { ...message, args: '1' }, { ...message, target: { accountId: a.id, area: 'K1' } }, { ...message, target: Object.assign(Object.create({area:'K1'}),{unknown:1}) }, { ...message, caps: 0 }]) assert.doesNotThrow(() => run.app.bus.emit('v2push', bad));
    assert.equal(a.bytes.length, count);
    run.app.bus.emit('v2push', { ...message, target: { accountId: old.id } });
    assert.equal(old.events().length, 0);
    // The existing attach path clears every bit before the replacement client advertises.
    a.conn.close(1000);
    const resumedBytes=[],gateway=run.app.get('gateway').handlers,w=new Writer(128);
    const resumed={...a.conn,data:null,send(bytes){resumedBytes.push(Uint8Array.from(bytes));return 1;},close(code){gateway.close(resumed,code);},terminate(){this.close(1006);}};
    gateway.open(resumed);gateway.message(resumed,encodeHello(w,{resumeToken:a.resumeToken,tier:1}),true);
    for(let i=0;i<300&&a.session.conn!==resumed;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(a.session.conn,resumed);assert.equal(a.session.caps,0);
    const v2Frames=()=>resumedBytes.filter(bytes=>bytes[0]===S2C.EVENT).map(bytes=>decodeS2C(bytes)).filter(frame=>frame.type>=64&&frame.type<=81);
    run.app.bus.emit('v2push',message);assert.equal(v2Frames().length,0);
    gateway.message(resumed,encodeAction(w,2,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.V2),true);
    assert.equal(a.session.caps&CAPS.V2,CAPS.V2);
    run.app.bus.emit('v2push',message);assert.equal(v2Frames().length,1);
    assert.equal(v2bus.emit('v2.till.filled', { accountId: b.id, shopId: 'stall-1', amount: 7 }), true);
    assert.equal(b.events().at(-1).type, EVENT.V2_TILL_FILLED);
  } finally { await run.app.stop('g0b-test'); }
});

test('G0b area v2.lot.changed uses injected live session.area for K1-K8 and fails closed without membership', async () => {
  const run = await boot(true);
  try {
    const member = await connect(run.app, CAPS.SOCIAL1 | CAPS.V2);
    const elsewhere = await connect(run.app, CAPS.SOCIAL1 | CAPS.V2);
    const unassigned = await connect(run.app, CAPS.SOCIAL1 | CAPS.V2);
    const legacy = await connect(run.app);
    const clients = [member, elsewhere, unassigned, legacy];
    const clear = () => { for (const client of clients) client.bytes.length = 0; };
    const emitLot = (area, occupied) => assert.equal(v2bus.emit('v2.lot.changed', {
      area, lotId: 'lot.' + area.toLowerCase() + '.fixture', occupied,
    }), true);

    // No production authority assigns v2 membership yet. Never infer it from spawn/position.
    for (const client of clients) assert.equal(client.session.area, undefined);
    clear(); emitLot('K1', true);
    for (const client of clients) assert.deepEqual(client.events(), []);

    for (let n = 1; n <= 8; n++) {
      // Test-only authority fixture; this is not a gameplay membership implementation.
      member.session.area = 'K' + n;
      elsewhere.session.area = 'K' + (n % 8 + 1);
      legacy.session.area = member.session.area;
      const occupied = n % 2 === 1;
      clear(); emitLot(member.session.area, occupied);
      assert.deepEqual(member.events().map(frame => [frame.type, frame.args]), [[EVENT.V2_LOT_CHANGED, [n, Number(occupied)]]]);
      assert.deepEqual(member.bytes.filter(frame => frame[0] === S2C.EVENT), [
        Uint8Array.from(encodeEvent(new Writer(64), EVENT.V2_LOT_CHANGED, [n, Number(occupied)])),
      ]);
      for (const client of [elsewhere, unassigned, legacy]) assert.deepEqual(client.events(), []);
    }

    member.session.area = 'K1';
    clear(); emitLot('K8', true); // Changing membership immediately drops the previous area.
    for (const client of clients) assert.deepEqual(client.events(), []);
    for (const invalid of ['k8', ' K8', 'K9', '', undefined]) {
      member.session.area = invalid;
      clear(); emitLot('K8', false);
      for (const client of clients) assert.deepEqual(client.events(), []);
    }
    delete member.session.area;
    clear(); emitLot('K8', true);
    for (const client of clients) assert.deepEqual(client.events(), []);
  } finally { await run.app.stop('g0b-area-test'); }
});

test('G0b six legacy modules emit exactly once AFTER commit, never on replay/rollback/off; return values agree', async () => {
  const db = await createDb({ driver: 'pglite' });
  const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
  const clock = Date.now(), [id, seller] = ids, legacy = Object.keys(BUS_EVENTS).filter(kind => kind.startsWith('v2.legacy.'));
  let activeTx = 0, failNext = false, commits = 0;
  const observedDb = { ...db, async tx(work) {
    activeTx++;
    try {
      const result = await db.tx(async q => {
        const out = await work(q);
        if (failNext && out !== undefined) { failNext = false; if(q.beforeCommit)q.beforeCommit(() => { throw Error('g0b_forced_rollback'); }); else throw Error('g0b_forced_rollback'); }
        return out;
      });
      commits++; return result;
    } finally { activeTx--; }
  } };
  const offResults = [];
  try {
    await migrate(db);
    for (const enabled of [false, true]) {
      await db.query('DELETE FROM accounts WHERE id=ANY($1::uuid[])', [ids]);
      await db.query('DELETE FROM life_rooms');
      for (const account of ids) {
        await db.query("INSERT INTO accounts(id,kind,age_band) VALUES($1,'guest','18+')", [account]);
        await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1000000,1000000,1)", [account, 'seed:' + account]);
      }
      const stop = await enableV2(enabled), events = [], disposers = legacy.map(kind => v2bus.on(kind, payload => events.push({ kind, payload, activeTx, commits })));
      const pos = new Map(), position = account => pos.get(account);
      const life = createLife({ db: observedDb, position, now: () => clock, hour: () => 10 });
      const cafe = LIFE_POINTS.find(p => p.kind === 'cafe'); pos.set(id, { ...cafe, mode: 0, age: 0, at: clock });
      await life.command(id, { action: 'join', point: cafe.id, requestId: 'join0001' });
      const drink = { action: 'drink', point: cafe.id, item: DRINKS[0].id, requestId: 'drink001' };
      const life2 = createLife2({ db: observedDb, position, now: () => clock, hour: () => 21 });
      const stamp = { action: 'stamp', item: CHECKINS[0].id, requestId: 'stamp001' };
      const quan = createQuan({ db: observedDb, position, now: () => clock });
      pos.set(seller, { x: -1060, z: 210, at: clock });
      await quan.command(seller, { kind: 'open', name: 'Quán Nhà Mình', dishId: 'che', requestId: 'open0001' });
      await quan.command(seller, { kind: 'ingredients', quantity: 2, requestId: 'ingred01' });
      await quan.command(seller, { kind: 'cook', quantity: 2, requestId: 'cook0001' });
      const buy = { kind: 'buy', sellerId: seller, quantity: 1, requestId: 'quanbuy1' };
      const interiors = createInteriors({ db: observedDb, position, now: () => clock }), mall = interiorPlaces().find(p => p.kind === 'mall');
      const balance = { version: 1, salaries: { guide: { 1: 40000 } }, costs: { guide: 0 } };
      const jobs = createJobs3({ db: observedDb, config: { enabled: true }, balance, now: () => clock,
        authority: { planJob: async () => ({ route: [{ x: 0, z: 0, reachable: true, public: true }], routeDistanceM: 0 }), verifyJob: async () => ({ verified: true, afkMs: 0 }) } });
      const offer = (await jobs.offers(id, { canPlay: true })).find(row => row.jobId === 'guide');
      await db.query('UPDATE job_contracts SET offer_id=$2 WHERE offer_id=$1', [offer.offerId, 'g0b-guide']);
      await jobs.accept(id, 'g0b-guide', 1, { canPlay: true });
      await db.query('UPDATE job_contracts SET accepted_at=$2 WHERE offer_id=$1', ['g0b-guide', new Date(clock - 120000)]);
      const economy = createEconomy({ db: observedDb, now: () => clock }), item = CATALOG.find(row => row.kind === 'outfit');
      const scenarios = [
        ['v2.legacy.life.drink', () => pos.set(id, { ...cafe, mode: 0, age: 0, at: clock }), () => life.command(id, drink)],
        ['v2.legacy.life2.checkin', () => pos.set(id, { ...CHECKINS[0], mode: 0, age: 0, at: clock }), () => life2.command(id, stamp)],
        ['v2.legacy.quan.sale', () => pos.set(id, { x: -1060, z: 210, at: clock }), () => quan.command(id, buy)],
        ['v2.legacy.interiors.enter', () => pos.set(id, { ...mall, at: clock }), () => interiors.command(id, { action: 'join', location: mall.id })],
        ['v2.legacy.jobs3.shift_paid', () => {}, () => jobs.finish(id, 'g0b-guide', 2, { canPlay: true, accountCreatedAt: clock })],
        ['v2.legacy.economy.purchase', () => {}, () => economy.transact(id, { action: 'buy', item: item.id, requestId: 'econbuy1' })],
      ];
      try {
        assert.equal(events.length, 0);
        for (const [index, [kind, prepare, call]] of scenarios.entries()) {
          prepare(); failNext = true;
          const before = events.length;
          const walletBefore = await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id]);
          await assert.rejects(call(), /g0b_forced_rollback/, kind);
          assert.equal(events.length, before, 'rolled back ' + kind);
          assert.deepEqual(await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id]), walletBefore);
          const result = await call();
          assert.equal(events.length, before + Number(enabled), kind);
          if (enabled) {
            const event = events.at(-1); assert.equal(event.kind, kind); assert.equal(event.activeTx, 0, 'after commit ' + kind); assert.ok(event.commits > 0);
            assert.deepEqual(Object.keys(event.payload).sort(), Object.keys(BUS_EVENTS[kind].fields).sort());
            assert.deepEqual(result, offResults[index], 'on/off return value ' + kind);
          } else offResults.push(result);
          const replay = await call();
          if (kind === 'v2.legacy.jobs3.shift_paid') assert.equal(replay.replay, true); else assert.deepEqual(JSON.parse(JSON.stringify(replay)), JSON.parse(JSON.stringify(result)));
          assert.equal(events.length, before + Number(enabled), 'replay ' + kind);
        }
      } finally { for (const off of disposers) off(); stop(); }
    }
  } finally { await db.close(); }
});
