import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer} from './helpers/client.mjs';
import {createSessions} from '../src/game/session.js';
import {createPlaytime} from '../src/game/playtime.js';
import {createMetrics} from '../src/metrics.js';
import {nullLogger} from '../src/log.js';
import {vnDayKey} from '../../js/shared/safety.js';

test('AUDIT: sub-second reconnects count toward the minor budget and durable play time', async t => {
  const {app} = await bootTestServer({HP_VOICE_ENABLED:'false'});
  t.after(() => app.stop());
  let time = Date.parse('2026-10-28T08:00:00Z');
  let playtime;
  const sessions = createSessions({db:app.db, log:nullLogger,
    metrics:createMetrics({processMetrics:false}), bus:{emit(){}}, now:() => time,
    deps:{get playtime() { return playtime; }},
  });
  playtime = createPlaytime({db:app.db, now:() => time, sessions,
    safety:{minorDailyS:4, reminderS:1800},
  });
  const {id} = await app.db.one("INSERT INTO accounts(kind,age_band) VALUES('guest','16-17') RETURNING id");
  await playtime.usedTodayS(id); // the same initial daily read as HELLO
  const s = sessions.create(id);
  s.ageBand = '16-17';
  const start = time;
  for (let i = 0; i < 8; i++) {
    time = start + i * 1000 + 10;
    s.conn = {send(){return 1;}};
    sessions.activate(s);
    time = start + i * 1000 + 990;
    sessions.toLimbo(s);
    // Both independent 1 Hz timers see the account disconnected. The account
    // nevertheless played 980 ms of each second, within the HELLO rate limit.
    time = start + (i + 1) * 1000;
    sessions.sweep();
    await playtime.tick();
  }
  await sessions.flush();
  const used = await playtime.usedTodayS(id);
  const daily = await app.db.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2::date', [id,vnDayKey(time)]);
  const lifetime = await app.db.one('SELECT play_seconds FROM accounts WHERE id=$1', [id]);
  assert.ok(used >= 7 && used <= 8, `7.84 s played; budget records ${used} s`);
  assert.equal((await playtime.blocked(id,'16-17')).blocked, true);
  assert.equal(daily?.seconds, 7, 'fractional intervals survive disconnect/flush');
  assert.equal(Number(lifetime.play_seconds), 7, 'the same seconds are persisted once');
  sessions.end(s);
  await sessions.flushing;
});

test('AUDIT: lifecycle accounting splits VN midnight, excludes limbo and settles budget checks once', async t => {
  const {app} = await bootTestServer({HP_VOICE_ENABLED:'false'});
  t.after(() => app.stop());
  const midnight = Date.parse('2026-10-28T17:00:00Z');
  let time = midnight - 1500, playtime;
  const sessions = createSessions({db:app.db, log:nullLogger,
    metrics:createMetrics({processMetrics:false}), bus:{emit(){}}, now:() => time,
    deps:{get playtime() { return playtime; }},
  });
  playtime = createPlaytime({db:app.db, now:() => time, sessions, safety:{minorDailyS:2}});
  const {id} = await app.db.one("INSERT INTO accounts(kind,age_band) VALUES('guest','18+') RETURNING id");
  await playtime.blocked(id,'18+'); // adults must also be initialized before READY
  const s = sessions.create(id);
  s.ageBand = '16-17';
  const attach = () => { s.conn = {send(){return 1;}}; sessions.activate(s); };
  attach();
  time = midnight - 500;
  sessions.sweep();
  await playtime.tick();
  assert.equal(await playtime.usedTodayS(id),1);
  time = midnight + 1500;
  sessions.sweep(); // opposite timer ordering from the existing midnight test
  await playtime.tick();
  sessions.toLimbo(s);
  await sessions.flushing;
  assert.equal(await playtime.usedTodayS(id),1,'only 1.5 seconds belong to the new budget day');
  time += 60000;
  await playtime.tick();
  assert.equal(await playtime.usedTodayS(id),1,'limbo is not playing time');
  attach();
  time += 250;
  sessions.activate(s); // repeated READY/activation must not reset the time base
  time += 300;
  assert.equal((await playtime.blocked(id,'16-17')).blocked,true,'budget checks settle the unsampled 0.55 s');
  assert.equal(await playtime.usedTodayS(id),2);
  assert.equal(await playtime.usedTodayS(id),2,'repeated reads do not bill the interval again');
  sessions.toLimbo(s);
  await sessions.flush();
  const rows = (await app.db.query('SELECT day::text,seconds FROM playtime_daily WHERE account_id=$1 ORDER BY day',[id])).rows;
  assert.deepEqual(rows,[{day:'2026-10-28',seconds:1},{day:'2026-10-29',seconds:2}], 'whole seconds conserve the 3.55 s total; midnight error stays below 1 s');
  sessions.end(s);
  await sessions.flushing;
});
