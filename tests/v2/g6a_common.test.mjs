import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seededRandom } from './harness.mjs';
import { serviceRandom, gradeBeat, beatQuality, checkStimulus } from '../../js/shared/v2/jobs/service/common.js';
import { makeBeatMap, gradeTap } from '../../js/shared/v2/jobs/service/rhythm.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';

const timing = SERVICE_DESIGN.rows.find(j => j.id === 'nghe_si').beats[0].tolerances;
test('G6a uint32 LCG exactly matches G0 and opaque UTF-8 seeds stay distinct and replayable', () => {
  for (const seed of [0, 1, 17, 0x7fffffff, 0xffffffff]) {
    const a = serviceRandom(seed), b = seededRandom(seed);
    for (let i = 0; i < 100; i++) assert.equal(a(), b());
  }
  const text = serviceRandom('hello'), expected = seededRandom(0x4f9f2cab);
  assert.equal(text(), expected());
  const seeds = ['e0592271-2301-4b88-8891-a3b22e055743', 'e0592271-2301-4b88-8891-a3b22e055744', 'Hải Phòng'];
  const sequences = seeds.map(s => { const r = serviceRandom(s); return Array.from({ length: 10 }, r); });
  assert.notDeepEqual(sequences[0], sequences[1]);
  for (let i = 0; i < seeds.length; i++) assert.deepEqual(Array.from({ length: 10 }, serviceRandom(seeds[i])), sequences[i]);
  for (const seed of [NaN, Infinity, -1, 1.2, 2 ** 32, '', {}, null]) assert.throws(() => serviceRandom(seed));
});

test('G6a beat grades and weights use task data, preserve misses and refuse unauthored ok', () => {
  assert.equal(gradeTap(150, timing), 'perfect');
  assert.equal(gradeTap(-150, timing), 'perfect');
  assert.equal(gradeTap(150.001, timing), 'good');
  assert.equal(gradeTap(300, timing), 'good');
  assert.equal(gradeTap(300.001, timing), 'miss');
  const changed = structuredClone(timing); changed.perfect.predicates[0].value = 30;
  assert.equal(gradeTap(100, changed), 'good');
  assert.equal(gradeTap(100, timing), 'perfect');
  assert.equal(gradeTap(NaN, timing), 'miss');
  const value = beatQuality([{ grade: 'perfect', weight: 1 }, { grade: 'miss', weight: 3 }]);
  assert.equal(value, (1.25 + .8 * 3) / 4);
  assert.equal(beatQuality([]), .8);
  assert.equal(beatQuality([{ grade: 'invented', weight: 1 }]).ok, false);
  assert.equal(beatQuality([{ grade: 'ok', weight: 1 }]).ok, false);
  assert.equal(beatQuality([{ grade: 'ok', weight: 1, authoredOk: true }]), .9);
  assert.equal(beatQuality([{ grade: 'good', weight: -1 }]).ok, false);
  const story = SERVICE_DESIGN.rows.find(j => j.id === 'huong_dan').beats.find(b => b.id === 'story').tolerances;
  assert.equal(gradeBeat({ taggedStop: true, sameZone: true }, story), 'perfect');
  assert.equal(gradeBeat({ taggedStop: false, sameZone: true }, story), 'good');
  assert.equal(gradeBeat({ taggedStop: false, sameZone: false }, story), 'miss');
});

test('G6a stimuli use advance cue and reject forged reactions, nonfinite and negative origin', () => {
  assert.deepEqual(checkStimulus({ atMs: 1250, reactionMs: 1250 }, { scheduledMs: 0 }, 50), { ok: true });
  assert.equal(checkStimulus({ atMs: 1250, reactionMs: 120 }, { scheduledMs: 0 }, 50).code, 'stimulus_mismatch');
  assert.equal(checkStimulus({ atMs: 1250, reactionMs: 1200 }, { scheduledMs: 0 }, 50).ok, true);
  assert.equal(checkStimulus({ atMs: 1250, reactionMs: 1199 }, { scheduledMs: 0 }, 50).ok, false);
  for (const [event, stimulus, tolerance] of [
    [{ atMs: NaN, reactionMs: 200 }, { scheduledMs: 0 }, 50],
    [{ atMs: 100, reactionMs: 200 }, { scheduledMs: 101 }, 50],
    [{ atMs: 100, reactionMs: 200 }, { scheduledMs: -1 }, 50],
    [{ atMs: 100, reactionMs: 200 }, { scheduledMs: 0 }, -1],
  ]) assert.equal(checkStimulus(event, stimulus, tolerance).ok, false);
});

test('G6a rhythm schedule is deterministic, bounded, varied and visibly anticipatory', () => {
  const options = { count: 32, startAtMs: 2000, endAtMs: 239000, cueLeadMs: 1200, lanes: 2 };
  const a = makeBeatMap('session-a', options), b = makeBeatMap('session-b', options);
  assert.deepEqual(a, makeBeatMap('session-a', options)); assert.notDeepEqual(a, b);
  assert.equal(a.length, 32); assert.ok(Object.isFrozen(a));
  for (const [i, beat] of a.entries()) {
    assert.ok(Object.isFrozen(beat));
    assert.equal(beat.targetAtMs - beat.scheduledMs, options.cueLeadMs);
    assert.ok(beat.targetAtMs >= options.startAtMs && beat.targetAtMs <= options.endAtMs);
    assert.ok(beat.lane >= 0 && beat.lane < options.lanes);
    if (i) assert.ok(beat.scheduledMs > a[i - 1].targetAtMs + timing.good.predicates[0].value);
  }
  assert.throws(() => makeBeatMap(1, { ...options, count: 1 }));
  assert.throws(() => makeBeatMap(1, { ...options, endAtMs: 2001 }));
});

test('G6a shared rules are pure, frozen and do not duplicate owner economy constants', () => {
  const dir = new URL('../../js/shared/v2/jobs/service/', import.meta.url);
  for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const text = fs.readFileSync(new URL(name, dir), 'utf8');
    assert.equal(/\bdocument\b|\bwindow\b|\bfetch\b|localStorage|node:|Date\.now|Math\.random/.test(text), false, name);
    if (name !== 'design.js') assert.equal(/\b(?:195000|255000|320000|380000|1500000|3500000|12000|350000)\b|(?<![\d.])0\.35(?!\d)/.test(text), false, name);
  }
  for (const fn of [serviceRandom, gradeBeat, beatQuality, checkStimulus, makeBeatMap, gradeTap]) assert.ok(Object.isFrozen(fn));
});
