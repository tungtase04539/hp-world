import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content } from '../src/game/quest3_engine.js';

test('claim finds durable completion outside the bounded snapshot and still pays once', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const store = createQuest3Store(db), content = await loadQuest3Content();
  const q = content.main.quests[0]; q.status = 'live'; q.rewards = { money: 1234 };
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await store.saveProgress(account, { questId: q.id, version: q.version, status: 'done', stepId: null,
    counters: {}, choices: { definition: q }, eventIds: [] });
  await db.query("UPDATE quest_progress SET updated_at=now()-interval '1 year' WHERE account_id=$1", [account]);
  await db.query(`INSERT INTO quest_progress (account_id,quest_id,cycle,quest_version,status,step_id,counters,choices,event_ids,revision)
    SELECT $1,'recent.'||n,'once',1,'claimed',NULL,'{}','{}','[]',1 FROM generate_series(1,100) n`, [account]);
  assert.equal((await store.getState(account)).progress.some(p => p.questId === q.id), false);
  const engine = createQuest3Engine({ db, store, content, config: { enabled: true }, resolveTarget: () => ({ x: 0, z: 0, reachable: true }) });
  t.after(() => engine.close());
  const ctx = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 0 }, sessionId: 'review' };
  const state = await engine.state(account, ctx);
  const gated = { ...ctx, questSupported: () => false };
  assert.equal((await engine.catalog(account, gated)).quests.length, 0, 'unsupported definitions are not offered');
  const fresh = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await assert.rejects(engine.command(fresh, { kind: 'start', targetId: q.id, reqId: 1, sessionRevision: 0 }, gated), { code: 'service_unavailable' });
  assert.equal((await store.getState(fresh)).progress.length, 0, 'missing adapters cannot create stuck progress');
  const intent = { kind: 'claim', targetId: q.id, reqId: 7, sessionRevision: state.revision };
  await engine.command(account, intent, ctx); await engine.command(account, intent, ctx);
  assert.equal((await store.getState(account)).wallet.balance, 1234);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [account])).n, 1);
});
