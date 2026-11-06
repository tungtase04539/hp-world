import test from 'node:test';
import assert from 'node:assert/strict';
import { definePlugin, scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables, runTask, replayLog } from './harness.mjs';
import { musicianPlugin } from '../../js/shared/v2/jobs/service/musician.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';

const tables = loadTables();
export function musicianEvents(task, errorMs = 0) {
  return [...task.stimuli.map(b => ({ atMs: b.targetAtMs + errorMs, reactionMs: b.targetAtMs + errorMs - b.scheduledMs, kind: 'tap', payload: { beatId: b.id, lane: b.lane } })),
    { atMs: task.completion.targetAtMs, reactionMs: task.completion.targetAtMs - task.completion.scheduledMs, kind: 'complete', payload: {} }];
}
const score = (events, task) => scoreLog(tables.jobs, musicianPlugin, events, task);
test('G6a reference plugin replays honest perfect, average and completed sloppy shifts through G0', () => {
  assert.deepEqual(definePlugin(musicianPlugin), musicianPlugin);
  for (const rank of ['hoc_viec', 'tho']) for (const seed of [1, 0xffffffff, '27a1c0a0-75cc-4000-a000-112233445566']) {
    const result = runTask(tables, musicianPlugin, { seed, rank, makeEvents: task => musicianEvents(task) });
    assert.deepEqual(replayLog(tables, musicianPlugin, result.task, result.events), result.score);
    assert.equal(result.score.valid, true, JSON.stringify(result.score)); assert.equal(result.score.quality, 1.25);
    const good = score(musicianEvents(result.task, 225), result.task);
    const sloppy = score(musicianEvents(result.task, 400), result.task);
    assert.equal(good.valid, true); assert.equal(good.quality, 1);
    assert.equal(sloppy.valid, true); assert.ok(Math.abs(sloppy.quality - .8) < 1e-12);
    assert.ok(Object.isFrozen(result.task) && Object.isFrozen(result.task.tolerances));
    assert.ok(musicianPlugin.minDurationS(result.task) >= tables.jobs.rows.find(j => j.id === 'nghe_si').shiftMinutes[0] * 60);
    assert.equal(musicianPlugin.minDurationS(result.task), result.task.durationMs / 1000);
    assert.ok(result.events.at(-1).atMs <= result.task.maxDurationMs);
    for (const e of result.events) assert.ok(Buffer.byteLength(JSON.stringify(e), 'utf8') <= 256);
    assert.ok(result.events.length <= result.task.logLimits.maxEvents);
    assert.ok(Buffer.byteLength(JSON.stringify(result.events)) <= result.task.logLimits.maxBytes);
  }
});

test('G6a text task seeds do not collapse and locked ranks have no Chủ task or venue', () => {
  const a = '27a1c0a0-75cc-4000-a000-112233445566', b = '27a1c0a0-75cc-4000-a000-112233445567';
  assert.notDeepEqual(musicianPlugin.makeTask(a, 'tho').stimuli, musicianPlugin.makeTask(b, 'tho').stimuli);
  assert.deepEqual(musicianPlugin.makeTask(a, 'tho'), musicianPlugin.makeTask(a, 'tho'));
  for (const rank of ['tho_ca', 'chu', 'invalid', undefined]) assert.equal(musicianPlugin.makeTask(1, rank).code, 'rank_locked');
  assert.equal(musicianPlugin.makeTask({}, 'tho').ok, false);
  assert.equal(new Set(musicianPlugin.roles).size, musicianPlugin.roles.length);
  assert.ok(musicianPlugin.roles.every(r => typeof r === 'string'));
});

test('G6a tampering, missing completion, replayed beats, mixed tasks and malformed envelopes fail closed', () => {
  const task = musicianPlugin.makeTask(71, 'tho'), base = musicianEvents(task);
  const bad = [base.slice(0, -1), [...base.slice(0, 2), base[1], ...base.slice(2)],
    base.map((e, i) => i ? e : { ...e, reactionMs: 121 }),
    base.map((e, i) => i ? e : { ...e, payload: { ...e.payload, lane: 9 } }),
    base.map((e, i) => i ? e : { ...e, kind: 'reward' }),
    base.map((e, i) => i ? e : { ...e, stimulusAtMs: 1 }),
    base.map((e, i) => i ? e : { ...e, payload: { ...e.payload, beatId: 'unknown' } }),
    base.map((e, i) => i ? e : { ...e, atMs: Infinity }),
    base.map((e, i) => i ? e : { ...e, reactionMs: 119 }),
    [...base, { ...base.at(-1), atMs: task.maxDurationMs + 1 }],
  ];
  for (const events of bad) assert.notEqual(score(events, task).valid, true);
  assert.equal(score(base, { kind: 'tour_photo', inner: task }).valid, false);
  const dropped = score([base[0], base.at(-1)], task);
  assert.equal(dropped.valid, true); assert.ok(dropped.quality < .9);
  assert.equal(score([base.at(-1)], task).valid, undefined);
});

test('G6a G0 detects fast-reaction/zero-jitter bots; scorer tolerances are copied from design into task', () => {
  const task = musicianPlugin.makeTask(101, 'hoc_viec'), events = musicianEvents(task);
  const bot = events.map((e, i) => ({ ...e, atMs: (i + 1) * 8000, reactionMs: 1 }));
  const result = score(bot, task);
  assert.equal(result.valid, false); assert.ok(result.flags.includes('reaction')); assert.ok(result.flags.includes('zero_jitter'));
  const design = structuredClone(SERVICE_DESIGN);
  const row = design.rows.find(j => j.id === 'nghe_si');
  row.beats[0].tolerances.perfect.predicates[0].value = 20;
  const changed = musicianPlugin.makeTask(101, 'hoc_viec', { design });
  assert.equal(changed.tolerances.perfect.predicates[0].value, 20);
  assert.equal(score(musicianEvents(changed, 100), changed).quality, 1);
  assert.equal(score(musicianEvents(task, 100), task).quality, 1.25);
  const alteredTask = structuredClone(task); alteredTask.tolerances.good.predicates[0].value = 600;
  assert.equal(score(musicianEvents(alteredTask, 400), alteredTask).quality, 1);
});

test('G6a wrong valid lane is an honest miss, malformed role/task ranges fail with finite score', () => {
  const task = musicianPlugin.makeTask(51, 'tho');
  const wrong = musicianEvents(task).map(e => e.kind === 'tap' ? { ...e, payload: { ...e.payload, lane: 1 - e.payload.lane } } : e);
  assert.equal(score(wrong, task).valid, true); assert.equal(score(wrong, task).quality, .8);
  for (const patch of [{ role: 'bogus' }, { lanes: 0 }, { logLimits: null }, { maxDurationMs: 100 }, { stimulusToleranceMs: -1 }, { rank: 'chu' }]) {
    const bad = { ...structuredClone(task), ...patch };
    const result = musicianPlugin.score(musicianEvents(task), bad);
    assert.equal(result.valid, false); assert.ok(Number.isFinite(result.quality));
  }
});
