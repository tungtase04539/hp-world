import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountFisher, mount, createFishingPresentation } from '../../js/jobs4/service/fishing.js';
import { mountServiceJob, serviceMiniGames } from '../../js/jobs4/service/index.js';
import { fisherPlugin, isFishingTask, fishingProgress } from '../../js/shared/v2/jobs/service/fishing.js';
import { rollCatches } from '../../js/shared/v2/jobs/service/fish_catch.js';
import { SERVICE_DESIGN, RIVER_FISH } from '../../js/shared/v2/jobs/service/design.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { scanJsLiterals } from '../../tools/check_i18n_js.mjs';
import { fishingDOM, emit } from './fixtures/nx240/dom.mjs';

const contexts = JSON.parse(fs.readFileSync(new URL('./fixtures/g6e_contexts.json', import.meta.url)));
const proseRows = JSON.parse(fs.readFileSync(new URL('../../content/v2/so/ca.json', import.meta.url))).entries;
const prose = { get: id => proseRows.find(row => 'so.ca.' + row.id === id) };
const source = () => fs.readFileSync(new URL('../../js/jobs4/service/fishing.js', import.meta.url), 'utf8');
const selector = action => `[data-service-action="${action}"]`;
const control = (h, action) => h.root.querySelector(selector(action));
const word = (h, name) => h.root.querySelector('.g6-fish-' + name)?.textContent;
function taskFor(rank = 'tho', ctx = {}) {
  return fisherPlugin.makeTask('nx240:' + rank, rank, {
    position: contexts.spots.tam_bac,
    now: Math.round(V2_CLOCK_EPOCH_MS + (['tho_ca', 'chu'].includes(rank) ? 23 : 10) / 24 * GAME_DAY_S * 1000),
    weather: contexts.weather, ...ctx,
  });
}
function open(t, { lang = 'en', task = taskFor(), viaService = false, receipt, settings, suppliedProse = prose, documentLang = 'vi' } = {}) {
  assert.equal(isFishingTask(task), true, 'fixture must be a real admitted fishing task');
  const h = fishingDOM(), log = [], cancels = [];
  h.doc.documentElement.lang = documentLang;
  let now = 0, finishes = 0;
  const options = { root: h.root, task, kit: h.kit, lang, input: { target: h.input },
    scene: h.scene, camera: h.camera, prose: suppliedProse, settings,
    assets: { acquire: id => ({ dispose: () => h.clean.push(id) }) },
    sfx: { play() {}, stopAll: () => h.clean.push('sfx') }, clock: { now: () => now },
    runner: { record: event => log.push(structuredClone(event)), finish: () => { finishes++; return receipt; }, cancel: value => cancels.push(value) },
  };
  const m = viaService ? mountServiceJob({ ...options, enabled: true, jobId: task.jobId }) : mountFisher(options);
  t.after(() => m.dispose());
  return Object.assign(h, { task, m, options, log, cancels,
    at(value) { assert.ok(value >= now, 'monotonic fixture clock'); now = value; m.update(); },
    finishes: () => finishes,
  });
}
function drive(h, action, toggle = false) {
  h.at(action.atMs);
  if (action.type === 'key' || action.type === 'keyDown' || action.type === 'keyUp') {
    emit(h.input, action.type === 'keyUp' ? 'keyup' : 'keydown', { code: action.code });
    if (action.type === 'key') emit(h.input, 'keyup', { code: action.code });
  } else if (action.type === 'tap') emit(h.root.querySelector(action.selector), 'click', { detail: 0 });
  else {
    const node = h.root.querySelector(action.selector);
    if (toggle) { emit(node, 'pointerdown', { pointerId: 4 }); emit(node, 'pointerup', { pointerId: 4 }); }
    else emit(node, action.type === 'pointerDown' ? 'pointerdown' : 'pointerup', { pointerId: 4 });
  }
}
function run(h, input = 'keyboard', toggle = false) {
  for (const action of h.m.qaPlan({ input })) drive(h, action, toggle);
}
function through(h, predicate) {
  for (const action of h.m.qaPlan()) { drive(h, action); if (predicate(action)) return action; }
  assert.fail('fixture plan has no requested action');
}
function assertControl(h, action, expected) {
  const node = control(h, action);
  assert.equal(node.textContent, expected);
  assert.equal(node.getAttribute('aria-label'), expected);
}

test('NX240 real river mount with lang=en exposes English read-water and cast controls', t => {
  const h = open(t);
  assert.equal(h.task.spot.kind, 'river');
  assert.deepEqual([control(h, 'read_water').textContent, control(h, 'cast').textContent],
    ['Read water · R', 'Cast rod · Space']);
});

test('NX240 selects only exact en, defaults to VI independently of document language', t => {
  for (const lang of [undefined, null, 'vi', 'en-US', 'EN', 'fr', '']) {
    const h = open(t, { lang: lang === undefined ? 'vi' : lang, documentLang: 'en' });
    if (lang === undefined) {
      h.m.dispose();
      const options = { ...h.options }; delete options.lang;
      const m = mountFisher(options); t.after(() => m.dispose());
    }
    assert.equal(control(h, 'read_water').textContent, 'Đọc nước · R');
    assert.equal(control(h, 'cast').textContent, 'Quăng cần · Space');
    assert.equal(word(h, 'hint'), 'Quan sát bọt và gợn nước');
    assert.equal(word(h, 'ring-word'), 'Bọt + gợn nước');
    assert.equal(control(h, 'camera').textContent, 'Góc nhìn · Tab');
  }
});

test('NX240 initial copy, controls, canvas and selected task name are accessible in English', t => {
  const h = open(t), job = SERVICE_DESIGN.rows.find(row => row.id === h.task.jobId);
  assertControl(h, 'read_water', 'Read water · R');
  assertControl(h, 'cast', 'Cast rod · Space');
  assertControl(h, 'retrieve', 'Retrieve catch · T');
  assertControl(h, 'complete', 'Finish shift · C');
  assertControl(h, 'camera', 'Camera view · Tab');
  assert.equal(h.root.querySelector('.g6-job-chip').textContent, job.name.en + ' · Worker');
  assert.equal(word(h, 'placeholder'), 'Fishing boat · ' + h.task.spot.water);
  assert.equal(word(h, 'hint'), 'Watch the bubbles and ripples');
  assert.equal(word(h, 'ring-word'), 'Bubbles + ripples');
  assert.equal(word(h, 'status'), h.task.spot.water + ' · Rod');
  assert.equal(h.root.querySelector('[data-service-slot="step"]').textContent, 'Round 1/4');
  assert.equal(h.created.find(node => node.tagName === 'CANVAS').getAttribute('aria-label'), 'Fisher, boat and net models');
  assert.equal(h.root.querySelector('.g6-fish-hint').getAttribute('role'), 'status');
  assert.equal(h.root.querySelector('.g6-fish-cards').getAttribute('aria-live'), 'polite');
  emit(control(h, 'camera'), 'click');
  assert.equal(control(h, 'camera').getAttribute('aria-pressed'), 'true');
  h.m.setSettings({ leftHanded: true, reducedMotion: true });
  assert.equal(h.root.querySelector('.g6-service-frame').dataset.leftHanded, 'true');
  assertControl(h, 'read_water', 'Read water · R');
});

test('NX240 real service dispatcher forwards en with the supplied kit and unchanged I1 caller', t => {
  assert.equal(mount, mountFisher);
  assert.equal(serviceMiniGames.ngu_dan_song, mountFisher);
  const h = open(t, { viaService: true });
  assertControl(h, 'read_water', 'Read water · R');
  assertControl(h, 'cast', 'Cast rod · Space');
  const caller = fs.readFileSync(new URL('../../js/v2/integration/jobs.js', import.meta.url), 'utf8');
  assert.match(caller, /lang=doc\?\.documentElement\?\.lang==='en'\?'en':'vi'/);
  assert.match(caller, /const common=\{enabled:true,root,task,kit,tables,lang/);
  assert.match(caller, /if\(group==='service'\)ui=mountServiceJob\(\{\.\.\.serviceMount,\.\.\.common,/);
  run(h);
  assert.equal(h.finishes(), 1);
  assert.equal(word(h, 'hint'), 'Shift submitted · awaiting results');
});

for (const rank of ['hoc_viec', 'tho', 'tho_ca', 'chu']) {
  test(`NX240 ${rank} rank/role variants retain identical VI/EN input, catches, quality and controller contracts`, t => {
    const rankName = { hoc_viec: 'Apprentice', tho: 'Worker', tho_ca: 'Master', chu: 'Owner' }[rank];
    const rosters = ['tho_ca', 'chu'].includes(rank)
      ? [2, 3, 4].flatMap(pullers => Array.from({ length: pullers }, (_v, lane) => ({ pullers, role: 'keo_luoi_' + (lane + 1) })))
      : [{}];
    for (const ctx of rosters) for (const input of ['keyboard', 'touch']) {
      const task = taskFor(rank, ctx), before = JSON.stringify(task);
      const en = open(t, { task }), vi = open(t, { task, lang: 'vi' });
      assert.equal(en.root.querySelector('.g6-job-chip').textContent, 'River fisher · ' + rankName);
      assert.deepEqual(Object.keys(en.m), ['update', 'dispose', 'setSettings', 'inspect', 'qaPlan']);
      assert.deepEqual(Object.keys(en.m.inspect()), ['disposed', 'completed', 'recorded', 'holding', 'state', 'graphics', 'catchCards']);
      assert.deepEqual(en.m.qaPlan({ input }), vi.m.qaPlan({ input }));
      const selected = en.m.qaPlan({ input }).map(action => action.selector);
      assert.ok(selected.every(value => [selector('cast'), selector('read_water'), selector('retrieve'), selector('complete')].includes(value)));
      run(en, input); run(vi, input);
      assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log), rank + '/' + JSON.stringify(ctx) + '/' + input);
      const a = scoreLog({ validation: task.validation }, fisherPlugin, en.log, task);
      const b = scoreLog({ validation: task.validation }, fisherPlugin, vi.log, task);
      assert.deepEqual(a, b); assert.equal(a.valid, true); assert.equal(a.quality, 1.25);
      const catches = rollCatches({ task, quality: a.quality });
      assert.deepEqual(catches, rollCatches({ task, quality: b.quality }));
      assert.equal(en.root.querySelectorAll('.g6-fish-card').length, catches.length);
      assert.equal(en.finishes(), 1); assert.equal(word(en, 'hint'), 'Shift submitted · awaiting results');
      assert.equal(word(en, 'ring-word'), 'Shift complete');
      assert.equal(JSON.stringify(task), before, 'shared frozen task remains byte-identical');
      en.m.dispose(); vi.m.dispose();
    }
  });
}

test('NX240 rod cues update before/inside/after bite and waiting retrieval stays translated', t => {
  const h = open(t), r = h.task.rounds[0];
  through(h, action => action.code === 'KeyR');
  assertControl(h, 'cast', 'Cast rod · Space');
  drive(h, h.m.qaPlan().find(action => action.code === 'Space'));
  h.at(r.bite.scheduledMs - 1);
  assertControl(h, 'cast', 'Hook · Enter');
  assert.equal(word(h, 'ring-word'), 'Wait for the float');
  h.at(r.bite.targetAtMs);
  assert.equal(word(h, 'ring-word'), 'Float moving · hook at the mark');
  emit(h.input, 'keydown', { code: 'Enter' });
  h.at(r.retrieve.targetAtMs - 1250);
  assert.equal(word(h, 'hint'), 'Wait to retrieve · 2 s');
  assert.equal(control(h, 'retrieve').disabled, true);
  h.at(r.retrieve.targetAtMs);
  assert.equal(control(h, 'retrieve').disabled, false);
  assert.equal(word(h, 'hint'), 'Retrieve catch · T');
  const expired = open(t);
  through(expired, action => action.code === 'Space');
  expired.at(expired.task.rounds[0].bite.deadlineMs + 1);
  assert.equal(word(expired, 'ring-word'), 'Retrieve catch');
  assert.equal(word(expired, 'hint').startsWith('Wait to retrieve · '), true);
});

test('NX240 net power and spread timing retain the stored bands before/inside/after them', t => {
  const h = open(t), task = h.task;
  const r = task.rounds[1];
  through(h, action => action.code === 'KeyR' && action.atMs === r.read.targetAtMs);
  assertControl(h, 'cast', 'Hold net · Space');
  assert.equal(word(h, 'status'), task.spot.water + ' · Cast net');
  const pressed = h.m.qaPlan().find(action => action.type === 'keyDown');
  drive(h, pressed);
  assertControl(h, 'cast', 'Release net · Space');
  assert.equal(control(h, 'cast').getAttribute('aria-pressed'), 'true');
  const perfect = task.tolerances.power.perfect.predicates[0], good = task.tolerances.power.good.predicates[0];
  const spreadPerfect = task.tolerances.spread.perfect.predicates[0].value;
  const spreadGood = task.tolerances.spread.good.predicates[0].value;
  const pullPerfect = task.tolerances.pull.perfect.predicates[0].value;
  const pullGood = task.tolerances.pull.good.predicates[0].value;
  assert.equal(word(h, 'tolerances'), `Power ${Math.round(perfect.min * 100)}–${Math.round(perfect.max * 100)}% · Good ${Math.round(good.min * 100)}–${Math.round(good.max * 100)}% · Spread ±${spreadPerfect}/${spreadGood} ms · Pull ±${pullPerfect}/${pullGood} ms`);
  for (const ratio of [good.min - .01, perfect.min, perfect.min + .01, perfect.max, good.max + .01]) {
    h.at(pressed.atMs + Math.round(task.net.chargeMs * ratio));
    assert.equal(word(h, 'ring-word'), `Power ${Math.round(ratio * 100)}%`);
    assert.equal(h.m.inspect().holding, true);
  }
  emit(h.input, 'keyup', { code: 'Space' });
  assertControl(h, 'cast', 'Spread net · Enter');
  assert.equal(control(h, 'cast').getAttribute('aria-pressed'), 'false');
  const releasedAt = h.log.at(-1).atMs, target = releasedAt + task.net.flightMs;
  for (const error of [-spreadGood - 1, -spreadGood, -spreadPerfect, 0, spreadPerfect, spreadGood, spreadGood + 1]) {
    h.at(target + error);
    assert.equal(word(h, 'ring-word'), `Net apex ${error} ms`);
  }
  h.at(target + task.cueLeadMs + task.net.sinkMs + 1);
  assert.equal(word(h, 'hint').startsWith('Wait to retrieve · '), true);
  assert.equal(h.task.rounds[1].id, r.id);
});

test('NX240 night lanes, human/NPC roles and pull timing cues stay in English', t => {
  const task = taskFor('tho_ca', { pullers: 4, role: 'keo_luoi_3', groupRoles: [
    { id: 'keo_luoi_1', npc: false }, { id: 'keo_luoi_2', npc: true },
    { id: 'keo_luoi_3', npc: false }, { id: 'keo_luoi_4', npc: true },
  ] });
  const h = open(t, { task });
  assert.deepEqual(h.root.querySelectorAll('.g6-fish-lane').map(node => node.textContent),
    ['1 · Teammate', '2 · NPC', '3 · You', '4 · NPC']);
  assert.equal(word(h, 'status'), 'You pull lane 3 · 2 NPC helpers');
  assertControl(h, 'cast', 'Pull lane 3 · Space');
  assertControl(h, 'retrieve', 'Retrieve net · T');
  assert.equal(h.root.querySelector('[data-service-slot="step"]').textContent, 'Lane 3/4');
  const plan = h.m.qaPlan(); drive(h, plan[0]);
  assert.equal(word(h, 'ring-word'), 'Night net rhythm');
  const beat = task.pulls.find(row => row.role === task.role);
  const tolerance = task.tolerances.pull.perfect.predicates[0].value;
  for (const offset of [-tolerance - 1, 0, tolerance + 1]) {
    h.at(beat.targetAtMs + offset);
    assert.equal(word(h, 'hint'), 'Follow your rhythm');
    assert.equal(control(h, 'cast').disabled, false);
    assert.equal(h.root.querySelectorAll('.g6-fish-lane')[2].getAttribute('data-active'), 'true');
  }
  for (const action of plan.slice(1)) if (action.atMs > beat.targetAtMs + tolerance + 1) drive(h, action);
  assert.equal(h.m.inspect().completed, true);
  assert.equal(word(h, 'hint'), 'Shift submitted · awaiting results');
});

test('NX240 power and timing boundary inputs serialize and score identically in both languages', t => {
  const task = taskFor(), r = task.rounds[1], power = task.tolerances.power;
  const predicate = grade => power[grade].predicates[0];
  const cases = [
    [predicate('good').min - .01, 'miss'], [predicate('good').min, 'good'],
    [predicate('perfect').min, 'perfect'], [predicate('perfect').max, 'perfect'],
    [predicate('good').max, 'good'], [predicate('good').max + .01, 'miss'],
  ].map(([ratio, grade]) => ({ task, beatId: r.id + ':power', grade, adjust(plan) {
    const release = plan.find(action => action.type === 'keyUp');
    release.atMs = r.hold.targetAtMs + Math.round(task.net.chargeMs * ratio);
    plan.find(action => action.atMs === r.spread.targetAtMs).atMs = release.atMs + task.net.flightMs;
  } }));
  for (const kind of ['spread', 'hook', 'pull']) {
    const timedTask = kind === 'pull' ? taskFor('tho_ca', { pullers: 3, role: 'keo_luoi_2' }) : task;
    const tolerance = timedTask.tolerances[kind === 'spread' ? 'spread' : 'pull'];
    const perfect = tolerance.perfect.predicates[0].value, good = tolerance.good.predicates[0].value;
    const target = kind === 'spread' ? r.spread : kind === 'hook' ? task.rounds[0].bite : timedTask.pulls.find(beat => beat.role === timedTask.role);
    const beatId = kind === 'spread' ? r.id + ':spread' : kind === 'hook' ? task.rounds[0].id + ':rod' : target.id;
    for (const [offset, grade] of [[-good - 1, 'miss'], [-good, 'good'], [-perfect, 'perfect'], [0, 'perfect'], [perfect, 'perfect'], [good, 'good'], [good + 1, 'miss']]) {
      cases.push({ task: timedTask, beatId, grade, adjust(plan) { plan.find(action => action.atMs === target.targetAtMs).atMs += offset; } });
    }
  }
  for (const fixture of cases) {
    const en = open(t, { task: fixture.task }), vi = open(t, { task: fixture.task, lang: 'vi' });
    for (const h of [en, vi]) {
      const plan = h.m.qaPlan().map(action => ({ ...action })); fixture.adjust(plan);
      for (const action of plan) drive(h, action);
      assert.equal(h.m.inspect().completed, true);
    }
    assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log), fixture.beatId + '/' + fixture.grade);
    const result = fishingProgress(en.log, fixture.task);
    assert.equal(result.valid, true);
    assert.equal(result.beats.find(beat => beat.id === fixture.beatId).grade, fixture.grade);
    assert.deepEqual(result, fishingProgress(vi.log, fixture.task));
    const score = scoreLog({ validation: fixture.task.validation }, fisherPlugin, en.log, fixture.task);
    assert.deepEqual(score, scoreLog({ validation: fixture.task.validation }, fisherPlugin, vi.log, fixture.task));
    assert.deepEqual(rollCatches({ task: fixture.task, quality: score.quality }),
      rollCatches({ task: fixture.task, quality: result.quality }));
    en.m.dispose(); vi.m.dispose();
  }
});

test('NX240 normal and tap holds preserve hobby ownership, cancellation, disposal and settings', t => {
  for (const tapToHold of [false, true]) {
    const en = open(t, { settings: { tapToHold } }), vi = open(t, { lang: 'vi', settings: { tapToHold } });
    run(en, 'touch', tapToHold); run(vi, 'touch', tapToHold);
    assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log));
    assert.equal(en.finishes(), 1);
    en.m.dispose(); en.m.dispose();
    const previous = JSON.stringify(en.log);
    emit(en.input, 'keydown', { code: 'Space' }); en.m.update(); en.m.setSettings({ leftHanded: true });
    assert.equal(JSON.stringify(en.log), previous); assert.equal(en.m.inspect().disposed, true);
    assert.equal(en.root.children.length, 0);
    assert.ok(['scene', 'camera', 'sfx'].every(kind => en.clean.includes(kind)));
  }
  const h = open(t); h.m.dispose();
  for (const hobbyActive of [true, () => true]) assert.throws(() => mountFisher({ ...h.options, hobbyActive }), /hobby_active/);
  assert.equal(h.root.children.length, 0);
  const held = open(t); through(held, action => action.type === 'keyDown');
  const before = JSON.stringify(held.log); emit(held.input, 'blur');
  assert.equal(JSON.stringify(held.log), before); assert.equal(held.cancels.length, 1);
  assert.equal(held.m.inspect().disposed, true);
  const timed = open(t); timed.at(timed.task.maxDurationMs + 1);
  assert.equal(timed.m.inspect().disposed, true); assert.equal(timed.root.children.length, 0);
});

test('NX240 catch titles use current prose locale, weights/rare flags format without changing records', t => {
  const task = taskFor(), common = RIVER_FISH.find(row => !row.rare), rare = RIVER_FISH.find(row => row.rare);
  const catches = [common, rare].map((row, idx) => ({ idx, speciesId: row.id, soId: row.soId, weightG: idx ? 2345 : 1234, rare: row.rare }));
  const receipt = { valid: true, quality: 1.25, catches }, before = JSON.stringify(receipt);
  for (const lang of ['vi', 'en']) {
    const h = open(t, { task, receipt, lang }); run(h);
    const cards = h.root.querySelectorAll('.g6-fish-card');
    assert.equal(word(h, 'card-note'), lang === 'en' ? 'Catch confirmed' : 'Mẻ cá đã xác nhận');
    assert.deepEqual(cards.map(card => card.querySelector('strong').textContent), catches.map(c => prose.get(c.soId).title[lang]));
    assert.deepEqual(cards.map(card => card.querySelector('span').textContent), lang === 'en'
      ? ['1,234 g · Common', '2,345 g · Rare'] : ['1.234 g · Thường', '2.345 g · Hiếm']);
    assert.deepEqual(cards.map(card => card.getAttribute('data-rare')), ['false', 'true']);
    assert.deepEqual(cards.map(card => card.querySelector('img').alt), catches.map(c => prose.get(c.soId).title[lang]));
  }
  assert.equal(JSON.stringify(receipt), before);
});

test('NX240 missing English prose uses the Vietnamese name and a missing prose port still identifies a known catch', t => {
  const species = RIVER_FISH[0], catches = [{ idx: 0, speciesId: species.id, soId: species.soId, rare: species.rare, weightG: 1234 }];
  const { vi, en } = prose.get(species.soId).title;
  for (const [suppliedProse, expected] of [[{ get: () => ({ title: { vi, en: '' } }) }, vi], [null, en]]) {
    const h = open(t, { suppliedProse, receipt: { valid: true, quality: 1.25, catches } }); run(h);
    assert.equal(h.root.querySelector('.g6-fish-card strong').textContent, expected);
    assert.equal(h.root.querySelector('.g6-fish-card img').alt, expected);
  }
});

test('NX240 partial, invalid, zero-catch and asynchronous completion text stays translated', async t => {
  const partial = open(t); through(partial, action => action.code === 'KeyT');
  assert.equal(word(partial, 'card-note'), 'Catch retrieved · finish the shift to verify fish');
  assert.equal(partial.root.querySelector('.g6-fish-card'), null);
  for (const receipt of [{ valid: false, quality: 0 }, { valid: true, quality: 0 }]) {
    const h = open(t, { receipt }); run(h);
    assert.equal(word(h, 'card-note'), 'Shift not verified · no fish yet');
    assert.equal(h.root.querySelector('.g6-fish-card'), null);
  }
  const empty = open(t, { receipt: { valid: true, quality: 1.25, catches: [] } }); run(empty);
  assert.equal(word(empty, 'card-note'), 'Catch confirmed');
  assert.equal(empty.root.querySelector('.g6-fish-card'), null);
  let resolve;
  const promise = new Promise(done => { resolve = done; }), h = open(t, { receipt: promise }); run(h);
  assert.equal(word(h, 'card-note'), 'Estimated catch · confirmed after shift verification');
  resolve({ valid: false, quality: 0 }); await promise; await Promise.resolve();
  assert.equal(word(h, 'card-note'), 'Shift not verified · no fish yet');
  let confirm;
  const confirmation = new Promise(done => { confirm = done; }), confirmed = open(t, { receipt: confirmation }); run(confirmed);
  const catches = rollCatches({ task: confirmed.task, quality: 1.25 });
  assert.equal(word(confirmed, 'card-note'), 'Estimated catch · confirmed after shift verification');
  confirm({ valid: true, quality: 1.25, catches }); await confirmation; await Promise.resolve();
  assert.equal(word(confirmed, 'card-note'), 'Catch confirmed');
  let lateResolve;
  const late = new Promise(done => { lateResolve = done; }), disposed = open(t, { receipt: late }); run(disposed);
  disposed.m.dispose(); lateResolve({ valid: true, quality: 1.25, catches: [] }); await late; await Promise.resolve();
  assert.equal(disposed.root.children.length, 0);
});

test('NX240 river-only cards reject future/sea identities and keep the shared sea gate', t => {
  const h = open(t, { receipt: { valid: true, quality: 1.25,
    catches: [{ idx: 0, speciesId: 'sea_unavailable', soId: 'unknown', weightG: 1234, rare: false }] } });
  run(h); assert.equal(h.root.querySelector('.g6-fish-card'), null);
  const table = JSON.parse(fs.readFileSync(new URL('../../content/v2/fish_river.json', import.meta.url)));
  assert.equal(table.reservedSeaIcons.length, 6);
  for (const id of table.reservedSeaIcons) assert.equal(source().includes(id), false);
});

test('NX240 optional presentation language keeps the default VI and every geometry profile identical', t => {
  const h = open(t); h.m.dispose();
  const snapshots = [];
  for (const lang of [undefined, 'vi', 'en']) {
    const root = h.doc.createElement('section');
    const presentation = createFishingPresentation({ root, task: h.task, tier: 0, ...(lang === undefined ? {} : { lang }) });
    t.after(() => presentation.dispose()); presentation.update(0, { roundIndex: 0 }, [], {});
    const canvas = h.created.filter(node => node.tagName === 'CANVAS').at(-1);
    assert.equal(canvas.getAttribute('aria-label'), lang === 'en' ? 'Fisher, boat and net models' : 'Hình khối ngư dân, ghe và chài');
    snapshots.push(presentation.inspect()); presentation.dispose();
  }
  assert.deepEqual(snapshots[0], snapshots[1]); assert.deepEqual(snapshots[1], snapshots[2]);
  assert.match(source(), /FishKinematics/);
  assert.doesNotMatch(source(), /fish_state|fish_mesh|setInterval|requestAnimationFrame/);
});

test('NX240 local catalogue is complete and recognized by the published literal scanner', () => {
  assert.deepEqual(scanJsLiterals(source(), { file: 'js/jobs4/service/fishing.js' }), []);
});
