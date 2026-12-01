import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountMusician, mount } from '../../js/jobs4/service/musician.js';
import { mountServiceJob, serviceMiniGames } from '../../js/jobs4/service/index.js';
import { createServiceFrame } from '../../js/jobs4/service/frame.js';
import { musicianPlugin } from '../../js/shared/v2/jobs/service/musician.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { scanJsLiterals } from '../../tools/check_i18n_js.mjs';
import { loadTables } from './harness.mjs';
import { host, tree } from './fixtures/nx241/host.mjs';

const file = 'js/jobs4/service/musician.js';
const source = () => fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const text = (h, selector) => h.root.querySelector(selector).textContent;
const accessibleName = node => node.getAttribute('aria-label') || node.textContent;

test('NX241 real task: lang=en translates the complete control', t => {
  const h = host({ lang: 'en' }); t.after(h.controller.dispose);
  assert.equal(h.task.kind, 'service_task');
  assert.equal(h.action('complete').textContent, 'Put away instrument · Enter');
  assert.equal(accessibleName(h.action('complete')), 'Put away instrument · Enter');
});

test('NX241 real task: lang=en translates lane-0 action and lane label', t => {
  const h = host({ lang: 'en' }); t.after(h.controller.dispose);
  assert.equal(h.action('lane-0').textContent, 'Tap left · F');
  assert.equal(text(h, '.g6-lane-label'), 'Left · F');
  assert.equal(h.action('lane-1').textContent, 'Tap right · J');
  assert.deepEqual(h.root.querySelectorAll('.g6-lane-label').map(n => n.textContent), ['Left · F', 'Right · J']);
  assert.equal(accessibleName(h.action('lane-0')), 'Tap left · F');
  assert.equal(accessibleName(h.action('lane-1')), 'Tap right · J');
});

test('NX241 real task: lang=en translates the lane-0 label independently', t => {
  const h = host({ lang: 'en' }); t.after(h.controller.dispose);
  assert.equal(text(h, '.g6-lane-label'), 'Left · F');
});

test('NX241 only exact en selects English; missing and other lang values preserve VI', t => {
  for (const lang of [undefined, null, '', 'vi', 'fr', 'en-US', 'EN']) {
    const h = host({ lang }); t.after(h.controller.dispose);
    assert.equal(h.action('complete').textContent, 'Cất đàn · Enter');
    assert.equal(h.action('lane-0').textContent, 'Gõ trái · F');
    assert.equal(text(h, '.g6-lane-label'), 'Trái · F');
    assert.equal(text(h, '.g6-provisional'), 'Sân nhạc đường phố');
    assert.equal(text(h, '.g6-tolerances'), 'Chuẩn ±150 ms · Khá ±300 ms');
    assert.equal(text(h, '.g6-instruction'), 'Nhịp kế sau 2 s');
    assert.equal(text(h, '[data-service-slot="step"]'), 'Nhịp 0/32');
  }
});

test('NX241 dynamic cue, gap, early, ready and completed names follow the mount language', t => {
  for (const lang of ['vi', 'en']) {
    const h = host({ lang }); t.after(h.controller.dispose);
    const en = lang === 'en', first = h.task.stimuli[0], last = h.task.stimuli.at(-1);
    assert.equal(text(h, '.g6-provisional'), en ? 'Street music stage' : 'Sân nhạc đường phố');
    assert.equal(text(h, '.g6-tolerances'), en ? 'Perfect ±150 ms · Good ±300 ms' : 'Chuẩn ±150 ms · Khá ±300 ms');
    assert.equal(text(h, '.g6-instruction'), en ? 'Next beat in 2 s' : 'Nhịp kế sau 2 s');
    assert.equal(h.action('complete').disabled, true);
    h.key('Enter'); assert.deepEqual(h.log, []);
    for (const beat of [first, last]) {
      h.at(beat.scheduledMs);
      const side = beat.lane ? (en ? 'right · J' : 'phải · J') : (en ? 'left · F' : 'trái · F');
      assert.equal(text(h, '.g6-instruction'), en ? `Prepare ${side} · tap at the center line` : `Chuẩn bị ${side} · gõ ở vạch giữa`);
      assert.equal(h.root.querySelector(`[data-lane="${beat.lane}"]`).getAttribute('data-active'), 'true');
      h.at(beat.targetAtMs); h.tap(beat.lane);
    }
    assert.equal(text(h, '[data-service-slot="step"]'), en ? 'Beat 2/32' : 'Nhịp 2/32');
    assert.equal(text(h, '.g6-instruction'), en ? 'Prepare to put away your instrument' : 'Chuẩn bị cất đàn');
    h.at(h.task.completion.scheduledMs);
    assert.equal(h.action('complete').textContent, en ? 'Almost time to finish · Enter' : 'Sắp cất đàn · Enter');
    assert.equal(accessibleName(h.action('complete')), h.action('complete').textContent);
    assert.equal(h.action('complete').getAttribute('data-cued'), 'true');
    assert.equal(h.action('complete').disabled, true);
    h.key('Enter'); assert.equal(h.finishes, 0);
    h.at(h.task.durationMs);
    assert.equal(text(h, '.g6-instruction'), en ? 'Put away your instrument to finish the shift' : 'Cất đàn để kết thúc ca');
    assert.equal(h.action('complete').disabled, false);
    h.action('complete').click();
    assert.equal(text(h, '.g6-instruction'), en ? 'Shift complete · waiting for results' : 'Xong ca · chờ kết quả');
    assert.equal(h.action('complete').textContent, en ? 'Put away instrument · Enter' : 'Cất đàn · Enter');
    for (const name of ['complete', 'lane-0', 'lane-1']) assert.equal(h.action(name).disabled, true);
    assert.equal(h.controller.inspect().completed, true);
    assert.equal(h.finishes, 1);
    h.key('Enter'); h.key('KeyF'); assert.equal(h.finishes, 1); assert.equal(h.log.length, 3);
  }
});

test('NX241 display numbers use VI/EN locales without changing task quantities or units', t => {
  const task = structuredClone(musicianPlugin.makeTask('nx241:numbers', 'tho'));
  task.tolerances.perfect.predicates[0].value = 1234.5;
  task.tolerances.good.predicates[0].value = 2345.75;
  const before = JSON.stringify(task);
  for (const [lang, expected] of [['vi', 'Chuẩn ±1.234,5 ms · Khá ±2.345,75 ms'], ['en', 'Perfect ±1,234.5 ms · Good ±2,345.75 ms']]) {
    const h = host({ task, lang }); t.after(h.controller.dispose);
    assert.equal(text(h, '.g6-tolerances'), expected);
    assert.equal(JSON.stringify(task), before);
  }
});

test('NX241 an unfamiliar lane has a numbered label without an invented side or key', t => {
  const original = musicianPlugin.makeTask('nx241:unknown-lane', 'hoc_viec');
  const task = { ...original, lanes: 3, stimuli: original.stimuli.map((b, i) => i ? b : { ...b, lane: 2 }) };
  const before = JSON.stringify(task);
  for (const lang of ['vi', 'en']) {
    const h = host({ lang, task }); t.after(h.controller.dispose);
    assert.equal(h.root.querySelectorAll('.g6-lane-label')[2].textContent, lang === 'en' ? 'Lane 3' : 'Làn 3');
    assert.equal(h.action('lane-2').textContent, lang === 'en' ? 'Tap lane 3' : 'Gõ làn 3');
    h.at(task.stimuli[0].scheduledMs);
    assert.equal(text(h, '.g6-instruction'), lang === 'en' ? 'Prepare lane 3 · tap at the center line' : 'Chuẩn bị làn 3 · gõ ở vạch giữa');
    assert.equal(JSON.stringify(task), before);
  }
});

test('NX241 keyboard and touch sequences serialize identically in VI and EN, including misses and grade continuation', t => {
  const runs = [];
  for (const mode of ['keyboard', 'touch']) for (const lang of ['vi', 'en']) {
    const h = host({ lang }); t.after(h.controller.dispose);
    const before = JSON.stringify(h.task), grades = [];
    const art = tree(h.root.querySelector('svg'));
    for (const [i, beat] of h.task.stimuli.entries()) {
      h.at(beat.scheduledMs);
      h.at(beat.targetAtMs + [0, 225, 400, 0, 0][i % 5]);
      h.tap(i % 5 === 3 ? 1 - beat.lane : beat.lane, mode);
      grades.push(h.root.querySelector('.g6-feedback').getAttribute('data-grade'));
    }
    h.at(h.task.completion.scheduledMs); h.at(h.task.durationMs);
    if (mode === 'keyboard') h.key('Enter'); else h.action('complete').click();
    assert.deepEqual(grades, Array.from({ length: 32 }, (_, i) => ['perfect', 'good', 'miss', 'miss', 'perfect'][i % 5]));
    assert.equal(JSON.stringify(h.task), before);
    assert.equal(h.finishes, 1);
    const score = scoreLog(loadTables().jobs, musicianPlugin, h.log, h.task);
    assert.equal(score.valid, true, JSON.stringify(score));
    assert.equal(h.log.length, 33);
    runs.push({ log: JSON.stringify(h.log), grades, score, sounds: h.sounds, art,
      plan: h.controller.qaPlan({ input: mode }) });
  }
  for (const run of runs) {
    assert.equal(run.log, runs[0].log);
    assert.deepEqual(run.grades, runs[0].grades);
    assert.deepEqual(run.score, runs[0].score);
    assert.deepEqual(run.sounds, runs[0].sounds);
    assert.deepEqual(run.art, runs[0].art);
  }
  assert.deepEqual(runs[0].plan, runs[1].plan);
  assert.deepEqual(runs[2].plan, runs[3].plan);
});

test('NX241 mirroring, tap-to-hold settings and reduced motion preserve the existing tap controls', t => {
  for (const lang of ['vi', 'en']) {
    const h = host({ lang, settings: { leftHanded: true, tapToHold: true, reducedMotion: true } });
    t.after(h.controller.dispose);
    const element = h.root.querySelector('.g6-service-frame'), beat = h.task.stimuli[0];
    assert.equal(element.getAttribute('data-left-handed'), 'true');
    assert.equal(element.getAttribute('data-tap-to-hold'), 'true');
    assert.equal(element.getAttribute('data-motion'), 'reduced');
    h.at(beat.targetAtMs); h.tap(beat.lane, 'touch');
    assert.equal(h.log.length, 1);
    assert.equal(h.log[0].kind, 'tap');
    assert.equal(h.root.querySelector('.g6-musician-figure').getAttribute('data-pose'), 'rest');
    h.controller.setSettings({ leftHanded: false, tapToHold: false, reducedMotion: false });
    h.controller.update();
    assert.equal(element.getAttribute('data-left-handed'), 'false');
    assert.equal(element.getAttribute('data-tap-to-hold'), 'false');
    assert.equal(element.getAttribute('data-motion'), 'full');
    assert.equal(h.action('lane-0').textContent, lang === 'en' ? 'Tap left · F' : 'Gõ trái · F');
    assert.equal(h.root.querySelector('.g6-musician-figure').getAttribute('data-pose'), beat.lane ? 'right' : 'left');
    assert.equal(h.root.querySelector('.g6-musician-figure').getAttribute('aria-hidden'), 'true');
    for (const marker of h.root.querySelectorAll('.g6-rhythm-marker')) assert.equal(marker.getAttribute('aria-hidden'), 'true');
  }
});

test('NX241 repeat, Space, cancel and disposal keep synchronous input and cleanup contracts', () => {
  for (const lang of ['vi', 'en']) for (const ending of ['cancel', 'dispose']) {
    const h = host({ lang }), beat = h.task.stimuli[0];
    try {
      h.key('Enter'); assert.deepEqual(h.log, []);
      h.at(beat.targetAtMs); h.key('KeyF', true); assert.deepEqual(h.log, []);
      h.key('Space'); assert.equal(h.log[0].payload.lane, beat.lane);
      assert.equal(h.controller.inspect().recorded, 1);
      assert.ok(h.listeners() > 0);
      if (ending === 'cancel') h.key('Escape'); else assert.deepEqual(h.controller.dispose(), { ok: true, errors: [] });
      assert.deepEqual(h.controller.dispose(), { ok: true, errors: [] });
      assert.equal(h.controller.inspect().disposed, true);
      assert.equal(h.root.children.length, 0);
      assert.equal(h.listeners(), 0);
      assert.deepEqual(h.lifecycle.filter(x => typeof x === 'string').sort(), ['camera', 'scene', 'sfx']);
      assert.deepEqual(h.lifecycle.filter(x => typeof x === 'object'), ending === 'cancel' ? [{ reason: 'user' }] : []);
      h.key('KeyJ'); h.key('Enter'); h.key('Escape'); h.controller.update();
      assert.equal(h.log.length, 1); assert.equal(h.finishes, 0);
    } finally { h.controller.dispose(); }
  }
});

test('NX241 real service caller forwards en with supplied kit/ports and keeps the registration and controller', t => {
  assert.equal(mount, mountMusician);
  assert.equal(serviceMiniGames.nghe_si, mountMusician);
  const h = host({ lang: 'en', mount: options => mountServiceJob({ ...options, enabled: true, jobId: options.task.jobId }) });
  t.after(h.controller.dispose);
  assert.equal(h.action('complete').textContent, 'Put away instrument · Enter');
  assert.equal(h.action('lane-0').textContent, 'Tap left · F');
  assert.deepEqual(Object.keys(h.controller).sort(), ['dispose', 'inspect', 'qaPlan', 'setSettings', 'update']);
  assert.ok(h.models.some(m => m.name === 'MiniGameFrame'));
  const integration = fs.readFileSync(new URL('../../js/v2/integration/jobs.js', import.meta.url), 'utf8');
  assert.match(integration, /lang=doc\?\.documentElement\?\.lang==='en'\?'en':'vi'/);
  assert.match(integration, /const common=\{enabled:true,root,task,kit,tables,lang/);
  assert.match(integration, /if\(group==='service'\)ui=mountServiceJob\(\{\.\.\.serviceMount,\.\.\.common,/);
});

test('NX241 frame-owned copy and feedback keep using the existing shared frame API', t => {
  const h = host({ lang: 'en' }); t.after(h.controller.dispose);
  const root = h.doc.createElement('div'); h.doc.body.append(root);
  const frame = createServiceFrame({ ...h.options, root }); t.after(frame.dispose);
  for (const action of ['cancel', 'left-handed', 'tap-to-hold']) {
    assert.equal(h.action(action).textContent, root.querySelector(`[data-service-action="${action}"]`).textContent);
  }
  assert.equal(text(h, '[data-service-slot="jobChip"]'), root.querySelector('[data-service-slot="jobChip"]').textContent);
  const beat = h.task.stimuli[0]; h.at(beat.targetAtMs); h.tap(beat.lane);
  frame.feedback('perfect');
  assert.equal(text(h, '.g6-feedback-word'), root.querySelector('.g6-feedback-word').textContent);
  assert.equal(h.root.querySelector('.g6-feedback').getAttribute('data-grade'), 'perfect');
});

test('NX241 local VI/EN catalogue is complete and recognized by the source scanner', () => {
  assert.deepEqual(scanJsLiterals(source(), { file }), []);
});
