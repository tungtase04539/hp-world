// Deterministic hostile bots against real PGlite reducers/stores. No network,
// external account, GPU or production data is used. Run: node bots/quest3_probe.mjs
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content } from '../src/game/quest3_engine.js';
import { createJobs3 } from '../src/game/jobs3.js';
import { createQuest3World } from '../src/game/quest3_world.js';

export async function runQuest3Probe() {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const passed = [];
  try {
    await migrate(db);
    const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const store = createQuest3Store(db), content = await loadQuest3Content();
    const quest = content.main.quests[0]; quest.status = 'live'; quest.rewards = { money: 30000 };
    content.main.quests = [quest];
    let clock = Date.now(), req = 0;
    const context = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 0 }, pickups: { page: true } };
    const engine = createQuest3Engine({ db, store, content, config: { enabled: true, intentRate: 100 }, now: () => clock,
      resolveTarget: () => ({ x: 0, z: 0, reachable: true }) });
    const command = async (kind, targetId) => {
      clock += 1001;
      return engine.command(account, { kind, targetId, reqId: ++req, sessionRevision: (await engine.state(account, context)).revision }, context);
    };
    const event = (kind, target, extra = {}) => ({ eventId: `probe:${++req}`, accountId: account,
      serverAt: clock, kind, target, ...extra });
    await command('start', quest.id);
    await assert.rejects(engine.observe(account, event('enter_zone', { landmarkId: 'station' }, { teleport: true, dwellMs: 1000 }), context));
    passed.push('teleport');
    const snapshot = await engine.state(account, context);
    await assert.rejects(engine.command(account, { kind: 'claim', targetId: quest.id, reqId: ++req, sessionRevision: snapshot.revision, clientTime: clock + 86400000 }, context));
    assert.equal((await engine.state(account, context)).revision, snapshot.revision);
    passed.push('client_clock');
    await engine.observe(account, event('talk_npc', { npcId: 'man_ga' }), context);
    await engine.observe(account, event('collect', { landmarkId: 'station' }, { pickupId: 'page' }), context);
    await engine.observe(account, event('talk_npc', { npcId: 'man_ga' }), context);
    const done = await engine.state(account, context);
    const claim = { kind: 'claim', targetId: quest.id, reqId: ++req, sessionRevision: done.revision };
    const results = await Promise.allSettled([engine.command(account, claim, context), engine.command(account, claim, context)]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 2);
    assert.equal(Number((await db.one('SELECT count(*) AS n FROM wallet_ledger WHERE account_id=$1', [account])).n), 1);
    passed.push('double_claim');
    const restored = createQuest3Engine({ db, store, content, config: { enabled: true }, now: () => clock });
    assert.equal((await restored.state(account, context)).wallet.balance, 30000);
    await assert.rejects(restored.command(account, claim, context), /stale_revision/);
    assert.equal((await restored.state(account, context)).wallet.balance, 30000);
    passed.push('reconnect_replay');

    let afk = 300000;
    const jobs = createJobs3({ db, store, balance: content.balance, now: () => clock,
      config: { enabled: true, xe2BikeSeatReady: false, xe2CarSeatReady: false, dosonReady: false },
      authority: { planJob: () => ({ route: [{ x: 0, z: 0, reachable: true, public: true }], routeDistanceM: 0 }),
        verifyJob: () => ({ verified: true, afkMs: afk }) } });
    const offers = await jobs.offers(account, context);
    for (const id of ['xeom', 'taxi', 'fisher']) assert.equal(offers.find(j => j.jobId === id).available, false);
    passed.push('seats_and_region_disabled');
    const shipper = offers.find(j => j.jobId === 'shipper');
    await jobs.accept(account, shipper.offerId, ++req, context);
    clock += 120000;
    await assert.rejects(jobs.finish(account, shipper.offerId, ++req, context), /not_eligible/);
    assert.equal((await store.getState(account)).wallet.balance, 30000);
    passed.push('afk');

    const sessions = new Map(), point = { id: 'station', landmarkId: 'station', x: 0, z: 0, reachable: true, public: true };
    const world = createQuest3World({ content, points: [point], sessions: () => ({ byAccount: sessions }), now: () => clock });
    assert.equal(world.verifyJob(account, { job_id: 'shipper', accepted_at: new Date(clock - 120000), route: [point] }), null);
    passed.push('disconnected_work');
    return { ok: true, probes: passed, count: passed.length };
  } finally { await db.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(await runQuest3Probe())); }
  catch (e) { console.error('quest3_probe failed:', e.message); process.exitCode = 1; }
}
