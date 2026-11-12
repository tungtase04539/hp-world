import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mountMechanic, mount} from '../../js/jobs4/service/mechanic.js';
import {serviceMiniGames} from '../../js/jobs4/service/index.js';
import {mechanicPlugin} from '../../js/shared/v2/jobs/service/mechanic.js';
import {SERVICE_DESIGN} from '../../js/shared/v2/jobs/service/design.js';
import {scanJsLiterals} from '../../tools/check_i18n_js.mjs';
import {loadTables, replayLog} from './harness.mjs';
import {host, emit, beforeTorque} from './fixtures/nx238/host.mjs';

const sourceURL = new URL('../../js/jobs4/service/mechanic.js', import.meta.url);
const tables = loadTables();
const parts = {
  bugi: 'Spark plug', loc_gio: 'Air filter', ac_quy: 'Battery', xich_nhong: 'Chain and sprocket',
  ma_phanh: 'Brake pads', sam_lop: 'Inner tube and tyre', bong_den: 'Light bulb', day_ga: 'Throttle cable',
  bo_che_hoa_khi: 'Carburettor', dau_may: 'Engine oil', day_curoa: 'Drive belt',
  ma_phanh_oto: 'Car brake pads', ac_quy_oto: 'Car battery', dai_cam: 'Timing belt',
};
const verbs = {diagnose: 'Diagnose', remove: 'Remove', patch: 'Patch tube', pump: 'Inflate',
  replace: 'Replace', assemble: 'Assemble', torque: 'Tighten', test_engine: 'Test engine'};

test('NX238 base-red: ordinary English mount exposes an English part picker and diagnose control', t => {
  const h = host({lang: 'en'}); t.after(h.clean);
  assert.equal(mechanicPlugin.score([], h.task).flags.includes('invalid_task'), false);
  assert.deepEqual([h.action('part').getAttribute('aria-label'), h.action('repair').textContent],
    ['Choose part', 'Diagnose · Enter']);
});

test('NX238 English initial controls, part names, instructions and symptom drawer', t => {
  const h = host({lang: 'en'}); t.after(h.clean);
  assert.deepEqual(h.action('part').options.map(option => [option.value, option.textContent]), Object.entries(parts));
  assert.equal(h.query('.g6-mech-picker').childNodes[0].textContent, 'Part');
  assert.equal(h.query('.g6-mech-work').getAttribute('aria-label'), 'Repair bench');
  assert.equal(h.query('.g6-mech-note').textContent, 'Playable with sound off');
  assert.equal(h.query('.g6-mech-hint').textContent, 'Wait for cue · observe symptoms');
  assert.equal(h.query('.g6-mech-order').textContent, 'Diagnose before disassembly · symptoms are always written');
  assert.equal(h.query('.g6-mech-ring-word').textContent, 'Choose the faulty part');
  assert.equal(h.query('.g6-mech-engine').textContent, 'Not tested');
  assert.equal(h.action('torque').textContent, 'Hold to tighten · T');
  assert.equal(h.action('engine').textContent, 'Start engine');
  assert.equal(h.action('symptoms').textContent, 'Symptoms');
  assert.equal(h.action('rotate').textContent, 'Rotate');
  assert.equal(h.query('.g6-mech-symptom-card').querySelector('strong').textContent, 'Symptoms to check');
  const symptoms = h.query('.g6-mech-symptoms').textContent;
  assert.ok(symptoms.length > 0);
  assert.equal(h.query('.g6-mech-symptom-list').textContent, symptoms.split(' · ').join(''));
  assert.doesNotMatch(symptoms, /Khói|Khó|Tiếng|Lốp|Đèn|Phanh/);
  const initial = h.query('.g6-mech-symptom-card').hidden;
  h.action('symptoms').click();
  assert.equal(h.query('.g6-mech-symptom-card').hidden, !initial);
  assert.equal(h.action('symptoms').getAttribute('aria-expanded'), String(initial));
  assert.equal(h.query('.g6-mech-symptom-card').getAttribute('aria-hidden'), String(!initial));
  emit(h.input, 'keydown', {code: 'KeyS'});
  assert.equal(h.query('.g6-mech-symptom-card').hidden, initial);
  assert.equal(h.query('.g6-mech-symptom-card').getAttribute('aria-hidden'), String(initial));
  h.action('rotate').click(); emit(h.input, 'keydown', {code: 'KeyR'});
  assert.equal(h.mounted.inspect().yaw, Math.PI / 4);
  assert.equal(h.poses.length, 2);
});

for (const lang of [undefined, 'vi', 'en-US', 'EN', 'fr', null]) {
  test('NX238 only exact en opts in; other/missing language retains Vietnamese: ' + String(lang), t => {
    const h = host({lang, docLang: 'en'}); t.after(h.clean);
    assert.equal(h.action('part').getAttribute('aria-label'), 'Chọn bộ phận');
    assert.equal(h.action('repair').textContent, 'Chẩn đoán · Enter');
    assert.equal(h.action('torque').textContent, 'Giữ để siết · T');
    assert.equal(h.query('.g6-mech-engine').textContent, 'Chưa chạy thử');
    assert.equal(h.query('.g6-mech-symptoms').textContent, h.task.symptoms.join(' · '));
  });
}

test('NX238 diagnosis must precede disassembly, including retry cues', t => {
  const h = host({lang: 'en'}); t.after(h.clean);
  assert.equal(h.action('repair').disabled, true);
  h.action('repair').click(); assert.equal(h.log.length, 0);
  const step = h.task.steps[0];
  h.at(step.targetAtMs);
  h.action('part').value = h.task.parts.find(id => id !== step.partId);
  h.action('repair').click();
  assert.equal(h.log[0].kind, 'diagnose');
  assert.equal(mechanicPlugin.score(h.log, h.task).state.stepIndex, 0);
  assert.equal(h.action('repair').textContent, 'Diagnose · Enter');
  assert.equal(h.query('.g6-mech-hint').textContent, 'Wait for cue · observe symptoms');
  h.at(h.now + h.task.retryDelayMs + h.task.validation.minReactionMs + 80);
  assert.equal(h.query('.g6-mech-hint').textContent, 'Diagnose · choose the faulty part');
  h.action('part').value = step.partId; h.action('repair').click();
  assert.equal(mechanicPlugin.score(h.log, h.task).state.stepIndex, 1);
  assert.equal(h.action('repair').textContent, 'Remove · Enter');
  assert.equal(h.query('.g6-mech-order').textContent,
    h.task.steps.slice(1).map(s => verbs[s.action] + ' ' + parts[s.partId]).join(' → '));
  assert.deepEqual(h.log.map(event => event.kind), ['diagnose', 'diagnose']);
});

for (const [rank, work, rankName] of [['hoc_viec', 'patch_pump', 'Apprentice'], ['tho', 'engine', 'Technician'],
  ['tho_ca', 'car_truck', 'Senior technician'], ['chu', 'car_truck', 'Owner']]) {
  for (const mode of ['keyboard', 'touch']) {
    test(`NX238 ${rank}/${work}/${mode}: all step updates and identical VI/EN plans, logs, scores and sounds`, t => {
      const vi = host({lang: 'vi', rank}), en = host({lang: 'en', rank});
      t.after(vi.clean); t.after(en.clean);
      const before = JSON.stringify({task: en.task, design: SERVICE_DESIGN});
      assert.equal(en.task.work, work);
      assert.equal(en.kitCalls.find(call => call.kind === 'MiniGameFrame').props.title, 'Mechanic · ' + rankName);
      assert.notEqual('Mechanic', rankName);
      assert.equal(en.kitCalls.find(call => call.kind === 'glyph').options.label, 'Mechanic · ' + rankName);
      assert.equal(Object.isFrozen(en.mounted), true);
      assert.deepEqual(Object.keys(en.mounted).sort(), ['dispose', 'inspect', 'qaPlan', 'setSettings', 'update']);
      const plan = en.mounted.qaPlan({input: mode});
      assert.ok(Array.isArray(plan)); assert.deepEqual(plan, vi.mounted.qaPlan({input: mode}));
      for (const item of plan) {
        const stepIndex = mechanicPlugin.score(en.log, en.task).state.stepIndex;
        en.drive(item); vi.drive(item);
        assert.equal(en.query('[data-service-slot="step"]').textContent,
          'Step ' + Math.min(mechanicPlugin.score(en.log, en.task).state.stepIndex + 1, en.task.steps.length) + '/' + en.task.steps.length);
        if (item.type === 'select') {
          const step = en.task.steps[stepIndex];
          assert.equal(en.action('repair').textContent, verbs[step.action] + ' · Enter');
          assert.equal(en.query('.g6-mech-hint').textContent, verbs[step.action] + ' · ' +
            (step.action === 'diagnose' ? 'choose the faulty part' : parts[step.partId]));
        }
      }
      assert.equal(en.finished, 1); assert.equal(vi.finished, 1);
      assert.equal(en.mounted.inspect().completed, true);
      assert.equal(en.query('.g6-mech-engine').textContent, 'Smooth');
      assert.equal(en.query('.g6-mech-ring-word').textContent, 'Smooth');
      assert.equal(en.query('.g6-mech-hint').textContent, 'Shift complete · engine Smooth');
      assert.equal(en.action('repair').textContent, 'Done · Enter');
      assert.equal(en.action('repair').hidden, true); assert.equal(en.action('engine').disabled, true);
      const length = en.log.length;
      emit(en.input, 'keydown', {code: 'Space'}); assert.equal(en.log.length, length);
      assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log));
      assert.deepEqual(mechanicPlugin.score(en.log, en.task), mechanicPlugin.score(vi.log, vi.task));
      assert.deepEqual(replayLog(tables, mechanicPlugin, en.task, en.log), replayLog(tables, mechanicPlugin, vi.task, vi.log));
      assert.equal(replayLog(tables, mechanicPlugin, en.task, en.log).quality, 1.25);
      assert.equal(replayLog(tables, mechanicPlugin, en.task, en.log).valid, true);
      assert.equal(JSON.stringify(en.sounds), JSON.stringify(vi.sounds));
      assert.equal(JSON.stringify({task: en.task, design: SERVICE_DESIGN}), before);
    });
  }
}

test('NX238 every ordinary fault card remains playable with translated part and work instructions', t => {
  const ranks = {hoc_viec: ['sam_lop'], tho: ['bugi', 'bo_che_hoa_khi', 'xich_nhong', 'ma_phanh'],
    tho_ca: ['ac_quy_oto', 'ma_phanh_oto', 'day_curoa']};
  for (const [rank, faults] of Object.entries(ranks)) {
    const tasks = new Map();
    for (let seed = 0; seed < 64 && tasks.size < faults.length; seed++) {
      const task = mechanicPlugin.makeTask('nx238:cards:' + seed, rank);
      tasks.set(task.fault.partId, task);
    }
    assert.deepEqual([...tasks.keys()].sort(), [...faults].sort());
    for (const task of tasks.values()) {
      const en = host({lang: 'en', task}), vi = host({lang: 'vi', task}); t.after(en.clean); t.after(vi.clean);
      for (const item of en.mounted.qaPlan()) {
        en.drive(item); vi.drive(item);
        if (item.type === 'select') {
          assert.equal(en.action('part').options.find(option => option.value === item.value).textContent, parts[item.value]);
        }
      }
      assert.equal(en.finished, 1, rank + '/' + task.fault.partId);
      assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log));
      assert.equal(replayLog(tables, mechanicPlugin, task, en.log).quality, 1.25);
      en.clean(); vi.clean();
    }
  }
});

test('NX238 torque words and angle ARIA use the existing inclusive numeric band', t => {
  const h = host({lang: 'en'}); t.after(h.clean);
  const {press} = beforeTorque(h); h.drive(press);
  const step = h.task.steps.find(s => s.action === 'torque'), half = h.task.torque.arcWidthDeg / 2;
  assert.equal(h.action('torque').textContent, 'Release to stop · T');
  for (const [angle, word] of [[step.arcCenterDeg - half - 1, 'Loose'], [step.arcCenterDeg - half, 'Good torque'],
    [step.arcCenterDeg, 'Good torque'], [step.arcCenterDeg + half, 'Good torque'], [step.arcCenterDeg + half + 1, 'Over-tight ×']]) {
    h.at(press.atMs + angle / h.task.torque.rotationDeg * h.task.torque.rotationMs);
    assert.equal(h.query('.g6-mech-ring-word').textContent, word);
    assert.equal(h.query('.g6-mech-torque').getAttribute('aria-label'),
      `Pointer ${Math.round(angle)} degrees · Good torque ${step.arcCenterDeg - half} to ${step.arcCenterDeg + half} degrees`);
  }
  assert.equal(h.query('.g6-mech-torque').style['--arc-start'], String(step.arcCenterDeg - half) + 'deg');
  assert.equal(h.query('.g6-mech-torque').style['--arc-end'], String(step.arcCenterDeg + half) + 'deg');
});

for (const [error, internal, word, sound] of [[0, 'Êm', 'Smooth', 'sfx-engine-start-good'],
  [10, 'Rung', 'Vibrating', 'sfx-engine-start-bad'], [25, 'Lạch cạch', 'Rattling', 'sfx-engine-start-bad']]) {
  test('NX238 engine view state preserves the internal sound branch: ' + word, t => {
    const vi = host({lang: 'vi'}), en = host({lang: 'en'}); t.after(vi.clean); t.after(en.clean);
    for (const h of [vi, en]) {
      const {plan, index, press} = beforeTorque(h); h.drive(press);
      const release = {...plan[index + 1], atMs: press.atMs +
        (h.task.steps.find(s => s.action === 'torque').arcCenterDeg + error) / h.task.torque.rotationDeg * h.task.torque.rotationMs};
      h.drive(release);
      for (const item of plan.slice(index + 2)) h.drive(item);
      assert.equal(h.finished, 1);
      assert.equal(mechanicPlugin.score(h.log, h.task).state.engine, internal);
      assert.deepEqual(h.sounds.filter(cue => cue.id.startsWith('sfx-engine-start-')), [{id: sound, meta: {atMs: h.task.durationMs}}]);
      h.at(h.now + 2501);
    }
    assert.equal(en.query('.g6-mech-engine').textContent, word);
    assert.equal(en.query('.g6-mech-ring-word').textContent, word);
    assert.equal(en.query('.g6-mech-hint').textContent, 'Shift complete · engine ' + word);
    assert.equal(en.query('.g6-mech-hint').hidden, false);
    assert.equal(vi.query('.g6-mech-engine').textContent, internal);
    assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log));
    assert.equal(JSON.stringify(en.sounds), JSON.stringify(vi.sounds));
    assert.deepEqual(replayLog(tables, mechanicPlugin, en.task, en.log), replayLog(tables, mechanicPlugin, vi.task, vi.log));
  });
}

test('NX238 localised numbers affect only copy, preserving tolerances, CSS angles and payloads', t => {
  const design = structuredClone(SERVICE_DESIGN);
  design.rows.find(row => row.id === 'sua_xe').beats.find(beat => beat.id === 'torque').tolerances.perfect.predicates[0].value = 5.5;
  design.parameters.torque.arcWidthDeg = 30.5;
  const task = mechanicPlugin.makeTask('nx238:fractions', 'tho', {design});
  const before = JSON.stringify(task);
  const vi = host({lang: 'vi', task}), en = host({lang: 'en', task}); t.after(vi.clean); t.after(en.clean);
  assert.equal(en.query('.g6-mech-tolerances').textContent, 'Perfect ±5.5° · arc 30.5°');
  assert.equal(vi.query('.g6-mech-tolerances').textContent, 'Chuẩn ±5,5° · cung 30,5°');
  const arc = task.steps.find(s => s.action === 'torque');
  assert.equal(en.query('.g6-mech-torque').getAttribute('aria-label'),
    `Pointer 0 degrees · Good torque ${arc.arcCenterDeg - 15.25} to ${arc.arcCenterDeg + 15.25} degrees`);
  assert.equal(vi.query('.g6-mech-torque').getAttribute('aria-label'),
    `Kim 0 độ · Đủ lực ${String(arc.arcCenterDeg - 15.25).replace('.', ',')} đến ${String(arc.arcCenterDeg + 15.25).replace('.', ',')} độ`);
  for (const item of en.mounted.qaPlan()) { en.drive(item); vi.drive(item); }
  assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log));
  assert.equal(en.query('.g6-mech-torque').style['--arc-start'], vi.query('.g6-mech-torque').style['--arc-start']);
  assert.equal(JSON.stringify(task), before);
});

test('NX238 all finite symptom labels translate, unknown data remains a labelled original', t => {
  const task = structuredClone(mechanicPlugin.makeTask('nx238:symptoms', 'tho'));
  task.symptoms = [...SERVICE_DESIGN.mechanicFaults.symptomLabels, 'Kiểm tra tại Cầu Rào: 2 mm'];
  task.parts.push('part_unmapped');
  const before = JSON.stringify(task), h = host({lang: 'en', task}); t.after(h.clean);
  const expected = ['Blue smoke', 'Black smoke', 'Hard to start', 'Rattling noise', 'Underinflated tyre',
    'Light does not turn on', 'Squeaking brakes', 'Untranslated symptom: Kiểm tra tại Cầu Rào: 2 mm'];
  assert.equal(h.query('.g6-mech-symptoms').textContent, expected.join(' · '));
  assert.deepEqual(h.query('.g6-mech-symptom-list').children.map(node => node.textContent), expected);
  assert.equal(h.action('part').options.at(-1).textContent, 'Unknown part: part_unmapped');
  assert.equal(h.action('part').options.at(-1).value, 'part_unmapped');
  assert.equal(JSON.stringify(task), before);
});

test('NX238 left-handed tap-to-hold updates leaf hold/release copy and keeps the existing actions', t => {
  const h = host({lang: 'en'}); t.after(h.clean);
  const {press} = beforeTorque(h, 'touch');
  h.mounted.setSettings({leftHanded: true, tapToHold: true, reducedMotion: true}); h.mounted.update();
  assert.equal(h.query('[data-service-job="sua_xe"]').getAttribute('data-left-handed'), 'true');
  assert.equal(h.action('torque').textContent, 'Tap to tighten · T');
  h.drive(press); emit(h.action('torque'), 'pointerup', {pointerId: 1});
  assert.equal(h.mounted.inspect().holding, true);
  assert.equal(h.action('torque').textContent, 'Tap to release · T');
  const arc = h.task.steps.find(s => s.action === 'torque');
  h.at(press.atMs + arc.arcCenterDeg / h.task.torque.rotationDeg * h.task.torque.rotationMs);
  emit(h.action('torque'), 'pointerdown', {pointerId: 1}); emit(h.action('torque'), 'pointerup', {pointerId: 1});
  assert.equal(h.mounted.inspect().holding, false);
  assert.deepEqual(h.log.slice(-2).map(event => event.kind), ['press', 'release']);
  assert.equal(mechanicPlugin.score(h.log, h.task).beats.find(beat => beat.id === 'torque').grade, 'perfect');
});

for (const ending of ['button-blur', 'window-blur', 'keyboard-blur', 'visibility', 'pointercancel', 'lostpointercapture', 'escape', 'cancel', 'dispose']) {
  test('NX238 English hold teardown cleans listeners, capture and resources: ' + ending, t => {
    const h = host({lang: 'en'}); t.after(h.clean);
    const {press} = beforeTorque(h, 'touch'); h.drive(press); h.at(press.atMs + 100);
    const hold = h.action('torque');
    if (ending === 'button-blur') emit(hold, 'blur');
    else if (ending === 'window-blur') emit(h.doc.defaultView, 'blur');
    else if (ending === 'keyboard-blur') emit(h.input, 'blur');
    else if (ending === 'visibility') { h.doc.hidden = true; emit(h.doc, 'visibilitychange'); }
    else if (ending === 'pointercancel' || ending === 'lostpointercapture') emit(hold, ending, {pointerId: 1});
    else if (ending === 'escape') emit(h.input, 'keydown', {code: 'Escape'});
    else if (ending === 'cancel') h.action('cancel').click();
    else h.mounted.dispose();
    assert.equal(h.mounted.inspect().holding, false);
    assert.equal(h.captures.size, 0);
    if (['escape', 'cancel', 'dispose'].includes(ending)) {
      assert.equal(h.mounted.inspect().disposed, true);
      assert.equal(h.cancels.length, ending === 'dispose' ? 0 : 1);
    } else {
      assert.equal(h.log.at(-1).kind, 'release');
      assert.equal(h.query('.g6-mech-hint').textContent, 'Wait for cue · observe symptoms');
    }
    h.mounted.dispose();
    const length = h.log.length;
    emit(h.input, 'keydown', {code: 'KeyT'}); emit(hold, 'pointerdown', {pointerId: 2}); h.mounted.update();
    assert.equal(h.log.length, length); assert.equal(h.listeners(), 0);
  });
}

test('NX238 existing service caller forwards English to the registered mount with supplied kit and ports', t => {
  assert.equal(mount, mountMechanic); assert.equal(serviceMiniGames.sua_xe, mountMechanic);
  const h = host({lang: 'en', docLang: 'en', viaCaller: true}); t.after(h.clean);
  assert.equal(h.action('part').getAttribute('aria-label'), 'Choose part');
  assert.equal(h.action('repair').textContent, 'Diagnose · Enter');
  assert.ok(h.kitCalls.some(call => call.kind === 'MiniGameFrame'));
  for (const item of h.mounted.qaPlan()) h.drive(item);
  assert.equal(h.finished, 1); assert.equal(replayLog(tables, mechanicPlugin, h.task, h.log).valid, true);
  const i1 = fs.readFileSync(new URL('../../js/v2/integration/jobs.js', import.meta.url), 'utf8');
  assert.match(i1, /lang=doc\?\.documentElement\?\.lang==='en'\?'en':'vi'/);
  assert.match(i1, /const common=\{enabled:true,root,task,kit,tables,lang/);
  assert.match(i1, /if\(group==='service'\)ui=mountServiceJob\(\{\.\.\.serviceMount,\.\.\.common,/);
});

test('NX238 Provides aliases and complete scanner-recognised paired local copy', () => {
  assert.equal(mount, mountMechanic);
  const source = fs.readFileSync(sourceURL, 'utf8');
  assert.match(source, /export function mountMechanic\(/);
  assert.match(source, /export \{ mountMechanic as mount \}/);
  assert.deepEqual(scanJsLiterals(source, {file: 'js/jobs4/service/mechanic.js'}), []);
});
