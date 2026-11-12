import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {register} from '../src/api/rep.js';
import {createRouter} from '../src/http/router.js';
import {createClubCups} from '../src/game/club_cups.js';
import {cupWeek} from '../../js/shared/v2/cups/rules.js';
import {WEEKLY_CUPS} from '../../js/shared/v2/rep.js';
import {setup, MONDAY} from '../../tests/v2/fixtures/g17b_server.mjs';

// Reuse the migrated PGlite/actor/task fixture used by club_cups.test.js and
// the real router/app contract used by rep_boards.test.js. Only auth is a fixture.
async function repRoute(t, f) {
  const services = new Map([
    ['auth', {verifyAccess:async id => ({sub:id})}],
    ['quest3Authority', {context:async () => ({canPlay:true, dailyLimitReached:false})}],
  ]);
  const router = createRouter(), stops = [];
  const app = {db:f.db, config:{v2:{enabled:true}}, http:router,
    has:key => services.has(key), get:key => services.get(key),
    provide:(key, value) => services.set(key, value), onStop:fn => stops.push(fn),
    timers:{every:() => () => {}}, log:{warn() {}}};
  t.after(() => { for (const stop of stops) stop(); });
  await register(app, {now:f.now, bus:f.bus});
  async function board(jobId, accountId) {
    let response;
    await router.handle({method:'GET', path:'/v1/rep/board',
      query:new URLSearchParams({board:'job_skill', job:jobId, scope:'all'}).toString(),
      headers:{authorization:'Bearer ' + accountId}},
    {sent:false, send(status, headers, body) { this.sent = true; response = {status, body:JSON.parse(body)}; }});
    assert.equal(response.status, 200);
    return response.body;
  }
  return {rep:services.get('rep'), board};
}

test('NXZCAPF stored daily-cap flags count through rep route, snapshot and club cups', {timeout:120000}, async t => {
  // This real rotation week runs the port crane job in the job cup.
  const f = await setup(t, {factory:createClubCups, at:MONDAY + 7 * 86400000});
  const clubId = await f.club();
  const jobId = cupWeek(WEEKLY_CUPS, f.now()).current.jobId;
  assert.equal(jobId, 'lai_cau');
  const route = await repRoute(t, f);
  async function receipts(flags) {
    const at = f.now(), accountId = await f.actor({clubId});
    const entry = await f.cups.register(accountId, {kind:'job', reqId:randomUUID()});
    // Nineteen ordinary shifts leave the account just below the real board gate.
    for (let i = 0; i < 19; i++) await f.task(accountId, jobId, at + i * 2000, at + i * 2000 + 1000);
    const id = await f.task(accountId, jobId, at + 40000, at + 41000, {quality:1.2, flags});
    f.set(at + 60000);
    await route.rep.refresh();
    await f.cups.tick();
    return {accountId, entry, id};
  }
  const baseline = await receipts([]);
  const clean = await route.board(jobId, baseline.accountId);
  const expected = {meanQuality:1.01, shiftCount:20, sampleCount:20};
  assert.deepEqual(clean.me.detail, expected);
  assert.equal(clean.me.value, 1.01);
  assert.equal(Number((await f.db.one('SELECT score FROM v2_cup_entry WHERE id=$1', [baseline.entry.entryId])).score), 1.2);

  for (const flags of [['daily_cap_crossed'], ['daily_soft_cap'], ['daily_cap_clamped'],
    ['daily_cap_crossed', 'daily_soft_cap'], ['afk'], ['daily_soft_cap', 'afk']]) {
    await t.test(`persisted ${JSON.stringify(flags)}`, async () => {
      // Each cup entry starts fresh: production intentionally retains its best score.
      const {accountId, entry, id} = await receipts(flags);
      assert.deepEqual((await f.db.one('SELECT flags FROM v2_jobs4_task WHERE id=$1', [id])).flags, flags);
      const board = await route.board(jobId, accountId);
      const stored = await f.db.one("SELECT detail FROM v2_rep_rank WHERE board='job_skill' AND scope_key=$1 AND subject=$2",
        ['job:' + jobId, accountId]);
      const score = Number((await f.db.one('SELECT score FROM v2_cup_entry WHERE id=$1', [entry.entryId])).score);
      if (flags.includes('afk')) {
        assert.deepEqual(board.me, {unranked:true, need:20, have:19});
        assert.equal(stored, null);
        assert.equal(score, 1, 'the abnormal best shift stays excluded from cups');
      } else {
        assert.deepEqual(board.me.detail, expected);
        assert.equal(board.me.value, clean.me.value);
        assert.deepEqual(board.rows.find(row => row.subject === accountId).detail, expected);
        assert.deepEqual(stored.detail, expected);
        assert.equal(score, 1.2);
      }
    });
  }
});
