import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content } from '../src/game/quest3_engine.js';
import { genericQuest } from './fixtures/quest3_generic.js';
const ctx = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 2 }, sessionId: 'one', pickups: { page1: true, page2: true } };
const resolveTarget = () => ({ x: 0, z: 0, reachable: true });

test('versioned quest session cache, durable batch ACK and failure paths', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  await migrate(db);
  const original = createQuest3Store(db), content = await loadQuest3Content();
  const q = genericQuest(); content.main.quests[0]=q; q.status = 'live'; q.steps[1].count = 2; q.rewards = { money: 30000 };
  // This fixture exercises generic observed-event batching, not story dialogue.
  // The story command boundary has separate production-world regression tests.
  delete q.dialogueId;
  q.steps = q.steps.filter(s => !s.id.startsWith('d4_'));
  let failWrite = false, eventNo = 0, reads = 0;
  const measuredDb = { ...db, tx: fn => { reads++; return db.tx(fn); } };
  const store = { ...original, getState: async (...args) => { reads++; return original.getState(...args); },
    updateProgress: (...args) => failWrite ? Promise.reject(new Error('injected_write_failure')) : original.updateProgress(...args) };
  const options = { db: measuredDb, store, content, config: { enabled: true, intentRate: 100 }, resolveTarget };
  const engines = [];
  const engine = () => { const e = createQuest3Engine(options); engines.push(e); return e; };
  const event = (id, kind, extra = {}) => ({ accountId: id, kind, target: kind === 'collect' ? { landmarkId: 'station' } : { npcId: 'man_ga' }, eventId: `cache:${++eventNo}`, serverAt: Date.now(), ...extra });
  async function setup() {
    const e = engine(), id = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await e.state(id, ctx);
    await e.command(id, { reqId: 1, kind: 'start', targetId: q.id, sessionRevision: 0 }, ctx);
    await e.observe(id, event(id, 'talk_npc'), ctx);
    return { e, id };
  }
  try {
    await t.test('counter ACK waits for durable commit, same-session hit avoids full snapshot, replay survives new engine', async () => {
      const { e, id } = await setup();
      let ack = false;
      const first = event(id, 'collect', { pickupId: 'page1' });
      const work = e.observe(id, first, ctx).then(s => { ack = true; return s; });
      await new Promise(r => setTimeout(r, 30));
      assert.equal(ack, false);
      assert.deepEqual((await original.getState(id)).progress[0].counters, { opening: 1 });
      await e.flush(id); const saved = await work;
      assert.equal(saved.progress[0].counters.search, 1);
      assert.equal((await original.getState(id)).progress[0].counters.search, 1);
      const restarted = engine();
      const replayed = await restarted.observe(id, first, { ...ctx, sessionId: 'two' });
      assert.equal(replayed.progress[0].counters.search, 1);
      const before = reads;
      await restarted.observe(id, event(id, 'talk_npc'), { ...ctx, sessionId: 'two' });
      assert.equal(reads, before);
      await restarted.close();
    });
    await t.test('automatic250ms batch flush and reconnect preserve counters; duplicate claims pay once', async () => {
      const { e, id } = await setup();
      const first = event(id, 'collect', { pickupId: 'page1' });
      const s = await e.observe(id, first, ctx);
      assert.equal(s.progress[0].counters.search, 1);
      const two = { ...ctx, sessionId: 'two' };
      const next = await e.observe(id, event(id, 'collect', { pickupId: 'page2' }), two);
      assert.equal(next.progress[0].stepId, 'closing');
      const done = await e.observe(id, event(id, 'talk_npc'), two);
      const claim = { reqId: 2, kind: 'claim', targetId: q.id, sessionRevision: done.revision };
      const results = await Promise.all([e.command(id, claim, two), e.command(id, claim, two)]);
      assert.equal(results[0].wallet.balance, 30000); assert.equal(results[1].wallet.balance, 30000);
      await engine().observe(id, first, two);
      assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [id])).n, 1);
    });
    await t.test('explicit disconnect flush failure rejects waiting ACK without hanging', async () => {
      const { e, id } = await setup();
      const work = e.observe(id, event(id, 'collect', { pickupId: 'page1' }), ctx);
      const rejected = assert.rejects(work, /injected_write_failure/);
      await new Promise(r => setTimeout(r, 30)); failWrite = true;
      await assert.rejects(e.flush(id), /injected_write_failure/);
      await rejected;
      failWrite = false;
      await e.flush(id);
      assert.equal((await original.getState(id)).progress[0].counters.search, 1);
    });
    await t.test('external revision conflict fails closed and never overwrites another worker', async () => {
      const { e, id } = await setup();
      const work = e.observe(id, event(id, 'collect', { pickupId: 'page1' }), ctx);
      const rejected = assert.rejects(work, /stale_revision/);
      await new Promise(r => setTimeout(r, 30));
      const p = (await original.getState(id)).progress[0];
      await original.saveProgress(id, p, { cycle: p.cycle, expectedRevision: Number(p.revision) });
      await assert.rejects(e.flush(id), /stale_revision/); await rejected;
      assert.equal((await original.getState(id)).progress[0].counters.search, undefined);
      const recovered = await e.observe(id, event(id, 'collect', { pickupId: 'page1' }), { ...ctx, sessionId: 'after-conflict' });
      assert.equal(recovered.progress[0].counters.search, 1);
    });
    await t.test('job contract and entitlement mutations advance shared generation and invalidate stale writers', async () => {
      const { e, id } = await setup();
      const before = await db.one('SELECT quest_cache_version FROM accounts WHERE id=$1', [id]);
      await original.offerContract(id, { offerId: 'cache.offer', jobId: 'shipper', route: [], expiresAt: new Date(Date.now() + 10000) });
      const after = await db.one('SELECT quest_cache_version FROM accounts WHERE id=$1', [id]);
      assert.equal(Number(after.quest_cache_version), Number(before.quest_cache_version) + 1);
      // A changed event cannot use old eligibility even during the250ms read-cache TTL.
      await assert.rejects(e.observe(id, event(id, 'collect', { pickupId: 'page1' }), ctx), /stale_revision/);
      const state = await e.state(id, ctx);
      assert.equal(state.contracts[0].offer_id, 'cache.offer');
      const p = state.progress[0];
      const { STARTER_ITEMS } = await import('../../js/shared/quest3.js');
      await db.query('INSERT INTO account_entitlements(account_id,item_id,quantity) VALUES($1,$2,1)', [id, STARTER_ITEMS[0]]);
      const generation = (await db.one('SELECT quest_cache_version FROM accounts WHERE id=$1', [id])).quest_cache_version;
      await assert.rejects(original.updateProgress(id, p, { cycle: p.cycle, expectedRevision: Number(p.revision), expectedGeneration: Number(generation) - 1 }), /stale_revision/);
    });
    await t.test('cross-cycle event replay is rejected by the same atomic update without credit', async () => {
      const { e, id } = await setup();
      const p = (await original.getState(id)).progress[0];
      await original.saveProgress(id, { ...p, eventIds: ['cross:reused'], status: 'done' }, { cycle: 'older-cycle' });
      await e.state(id, ctx);
      const work = e.observe(id, event(id, 'collect', { pickupId: 'page1', eventId: 'cross:reused' }), ctx);
      const result = await work;
      assert.equal(result.progress.find(p => p.cycle === 'once').counters.search, undefined);
      assert.equal((await original.getState(id)).progress.find(p => p.cycle === 'once').counters.search, undefined);
    });
    await t.test('mixed replay and fresh partial counters cannot acknowledge discarded progress', async () => {
      for (const reverse of [false, true]) {
        const { e, id } = await setup();
        const p = (await original.getState(id)).progress[0];
        await original.saveProgress(id, { ...p, eventIds: ['mixed:replay'], status: 'done' }, { cycle: 'older-cycle' });
        await e.state(id, ctx);
        const replay = event(id, 'collect', { pickupId: 'page2', eventId: 'mixed:replay' });
        const fresh = event(id, 'collect', { pickupId: 'page1' });
        const pair = reverse ? [replay, fresh] : [fresh, replay];
        const results = await Promise.all(pair.map(ev => e.observe(id, ev, ctx)));
        assert.equal(results[reverse ? 1 : 0].progress.find(p => p.cycle === 'once').counters.search, 1);
        const durable = (await original.getState(id)).progress.find(p => p.cycle === 'once');
        assert.equal(durable.counters.search, 1);
        assert.ok(durable.eventIds.includes(fresh.eventId));
        assert.ok(!durable.eventIds.includes('mixed:replay'));
      }
    });
    await t.test('cache invalidates on tombstone and changed content', async () => {
      const { e, id } = await setup();
      const changed = structuredClone(content); changed.tutorial.steps[0].text.vi += ' test'; e.reload(changed);
      const s = await e.observe(id, event(id, 'talk_npc'), ctx);
      assert.equal(s.progress[0].stepId, 'search');
      await db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
      await assert.rejects(e.observe(id, event(id, 'collect', { pickupId: 'page1' }), ctx), e => e.code === 'not_eligible' || e.message === 'stale_revision');
    });
  } finally {
    failWrite = false;
    for (const e of engines) await e.close().catch(() => {});
    await db.close();
  }
});


test('hard-killed process preserves acknowledged partial counters and replay ids on disk', async () => {
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join, resolve, sep } = await import('node:path');
  const { spawn } = await import('node:child_process');
  const directory = await mkdtemp(join(tmpdir(), 'quest3-crash-'));
  const imports = ['../src/db/db.js', '../src/db/migrate.js', '../src/game/quest3_store.js', '../src/game/quest3_engine.js'].map(p => new URL(p, import.meta.url).href);
  const code = `
    import {createDb} from ${JSON.stringify(imports[0])};
    import {migrate} from ${JSON.stringify(imports[1])};
    import {createQuest3Store} from ${JSON.stringify(imports[2])};
    import {createQuest3Engine,loadQuest3Content} from ${JSON.stringify(imports[3])};
    const db=await createDb({driver:'pglite',pgliteDir:process.env.QUEST_CRASH_DIRECTORY});await migrate(db);
    const {genericQuest}=await import(${JSON.stringify(new URL('./fixtures/quest3_generic.js',import.meta.url).href)});
    const content=await loadQuest3Content(),q=genericQuest();content.main.quests[0]=q;q.status='live';q.steps[1].count=2;
    const ctx=${JSON.stringify(ctx)},store=createQuest3Store(db);
    const e=createQuest3Engine({db,store,content,config:{enabled:true},resolveTarget:()=>({x:0,z:0,reachable:true})});
    const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await e.state(id,ctx);await e.command(id,{reqId:1,kind:'start',targetId:q.id,sessionRevision:0},ctx);
    await e.observe(id,{accountId:id,kind:'talk_npc',target:{npcId:'man_ga'},eventId:'crash:talk',serverAt:Date.now()},ctx);
    const event={accountId:id,kind:'collect',target:{landmarkId:'station'},pickupId:'page1',eventId:'crash:collect',serverAt:Date.now()};
    await e.observe(id,event,ctx);console.log(JSON.stringify({id,event}));setInterval(()=>{},1000);
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, QUEST_CRASH_DIRECTORY: directory }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let db;
  try {
    const ack = await new Promise((yes, no) => {
      let output = '', errors = '';
      const timeout = setTimeout(() => no(new Error('crash child timeout: ' + errors)), 20000);
      child.stderr.on('data', b => { errors += b; });
      child.stdout.on('data', b => { output += b; const line = output.split('\n').find(line => line.startsWith('{')); if (line) { clearTimeout(timeout); yes(JSON.parse(line)); } });
      child.once('error', no);child.once('exit', () => { clearTimeout(timeout); no(new Error('child exited before ACK: ' + errors)); });
    });
    const exited = new Promise(r => child.once('exit', r)); child.kill('SIGKILL'); await exited;
    db = await createDb({ driver: 'pglite', pgliteDir: directory });
    const store = createQuest3Store(db), content = await loadQuest3Content();
    content.main.quests[0]=genericQuest();content.main.quests[0].steps[1].count = 2;
    const e = createQuest3Engine({ db, store, content, config: { enabled: true }, resolveTarget });
    assert.equal((await store.getState(ack.id)).progress[0].counters.search, 1);
    // Replay remains within the server freshness window even on a slow test host.
    const replay = await e.observe(ack.id, { ...ack.event, serverAt: Date.now() }, { ...ctx, sessionId: 'after-crash' });
    assert.equal(replay.progress[0].counters.search, 1);
    assert.equal(replay.progress[0].eventIds.filter(id => id === 'crash:collect').length, 1);
    await e.close();
  } finally {
    child.kill('SIGKILL'); if (db) await db.close();
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep));
    await rm(directory, { recursive: true, force: true });
  }
});
