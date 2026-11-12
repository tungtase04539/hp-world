import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getEventListeners } from 'node:events';
import { createServiceFrame } from '../../js/jobs4/service/frame.js';
import { mountMusician } from '../../js/jobs4/service/musician.js';
import { musicianPlugin } from '../../js/shared/v2/jobs/service/musician.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';
import { createV2Kit } from '../../js/ui/v2kit.js';
import { scanJsLiterals } from '../../tools/check_i18n_js.mjs';
import { loadTables } from './harness.mjs';
import { createHost, emit } from './fixtures/nx235/host.mjs';

const action = (h, name) => h.root.querySelector(`[data-service-action="${name}"]`);
const word = h => h.root.querySelector('.g6-feedback-word').textContent;
const english = {
  perfect: 'Perfect!', good: 'Good', ok: 'OK', miss: 'Miss', soft_fail: 'Small mistake',
  streak: 'Streak ×{n}', step_done: 'Done {step}', task_done: 'Shift complete!',
};
const fill = (text, values) => text.replace(/\{([a-z]+)\}/g, (_match, key) => values[key] ?? '');

test('NX235 real musician task uses the English cancel button', t => {
  const h = createHost({ lang: 'en' }), frame = createServiceFrame(h.options);
  t.after(() => frame.dispose());
  assert.equal(h.task.jobId, 'nghe_si');
  assert.equal(action(h, 'cancel').textContent, 'Leave shift · Esc');
});

test('NX235 real musician task uses the English left-handed switch', t => {
  const h = createHost({ lang: 'en' }), frame = createServiceFrame(h.options);
  t.after(() => frame.dispose());
  assert.equal(action(h, 'left-handed').textContent, 'Left-handed: off');
});

for (const lang of ['en', 'vi', undefined, 'fr', 'EN', null, '']) {
  test(`NX235 controls, title and both settings states for language ${String(lang)}`, t => {
    const h = createHost({ lang }), frame = createServiceFrame(h.options), en = lang === 'en';
    t.after(() => frame.dispose());
    assert.equal(h.root.querySelector('.g6-job-chip').textContent, en ? 'Street musician' : 'Nghệ sĩ đường phố');
    assert.equal(action(h, 'cancel').textContent, en ? 'Leave shift · Esc' : 'Bỏ ca · Esc');
    const left = action(h, 'left-handed'), hold = action(h, 'tap-to-hold');
    assert.equal(left.textContent, en ? 'Left-handed: off' : 'Tay trái: tắt');
    assert.equal(hold.textContent, en ? 'Tap to hold: off' : 'Chạm để giữ: tắt');
    const registrations = h.registrations.length;
    for (let i = 0; i < 3; i++) {
      emit(left, 'click'); emit(hold, 'click');
      assert.equal(left.textContent, en ? 'Left-handed: on' : 'Tay trái: bật');
      assert.equal(hold.textContent, en ? 'Tap to hold: on' : 'Chạm để giữ: bật');
      assert.equal(left.getAttribute('aria-pressed'), 'true');
      assert.equal(hold.getAttribute('aria-pressed'), 'true');
      assert.equal(frame.element.getAttribute('data-left-handed'), 'true');
      assert.equal(frame.element.getAttribute('data-tap-to-hold'), 'true');
      emit(left, 'click'); emit(hold, 'click');
      assert.equal(left.textContent, en ? 'Left-handed: off' : 'Tay trái: tắt');
      assert.equal(hold.textContent, en ? 'Tap to hold: off' : 'Chạm để giữ: tắt');
      assert.equal(left.getAttribute('aria-pressed'), 'false');
      assert.equal(hold.getAttribute('aria-pressed'), 'false');
    }
    frame.setSettings({ leftHanded: true, tapToHold: true, reducedMotion: true });
    assert.equal(frame.element.getAttribute('data-motion'), 'reduced');
    assert.equal(left.textContent, en ? 'Left-handed: on' : 'Tay trái: bật');
    assert.equal(hold.textContent, en ? 'Tap to hold: on' : 'Chạm để giữ: bật');
    assert.equal(h.registrations.length, registrations, 'repainting settings adds no listeners');
    for (const name of ['cancel', 'left-handed', 'tap-to-hold']) {
      assert.equal(h.root.querySelectorAll(`[data-service-action="${name}"]`).length, 1);
      assert.equal(getEventListeners(action(h, name), 'click').length, 1);
    }
    assert.equal(h.listenerCount(), 3);
  });
}

test('NX235 initial enabled settings render in English without changing the settings model', t => {
  const settings = Object.freeze({ leftHanded: true, tapToHold: true, reducedMotion: true });
  const h = createHost({ lang: 'en', settings }), frame = createServiceFrame(h.options);
  t.after(() => frame.dispose());
  assert.equal(action(h, 'left-handed').textContent, 'Left-handed: on');
  assert.equal(action(h, 'tap-to-hold').textContent, 'Tap to hold: on');
  assert.deepEqual(frame.settings, settings);
});

test('NX235 all six job titles use the design pair and explicit titles remain verbatim', () => {
  for (const row of SERVICE_DESIGN.rows) for (const lang of ['en', 'vi', undefined, 'invalid']) {
    const task = { ...musicianPlugin.makeTask('titles', 'hoc_viec'), jobId: row.id };
    for (const title of [undefined, 'Ca riêng · {step}']) {
      const h = createHost({ task, lang, title }), frame = createServiceFrame(h.options);
      try {
        const expected = title ?? row.name[lang === 'en' ? 'en' : 'vi'];
        assert.equal(h.root.querySelector('.g6-job-chip').textContent, expected);
        assert.equal(h.kitCalls.find(call => call.kind === 'MiniGameFrame').props.title, expected);
        assert.equal(h.kitCalls.find(call => call.kind === 'glyph').props.label, expected);
      } finally { frame.dispose(); }
    }
  }
  const h = createHost({ lang: 'en', task: { jobId: 'custom_job', durationMs: 1000 } });
  const frame = createServiceFrame(h.options);
  try { assert.equal(h.root.querySelector('.g6-job-chip').textContent, 'custom_job'); }
  finally { frame.dispose(); }
});

for (const lang of ['en', 'vi', undefined, 'invalid']) {
  test(`NX235 every D5 grade, placeholder, shape, token and audio event for ${String(lang)}`, t => {
    const h = createHost({ lang }), before = structuredClone(h.task), frame = createServiceFrame(h.options);
    t.after(() => frame.dispose());
    assert.deepEqual(Object.keys(h.task.frame.feedback).sort(), Object.keys(english).sort());
    const values = { n: 3, step: 'giơ cờ' };
    for (const [grade, model] of Object.entries(h.task.frame.feedback)) {
      h.at(1800); const audioBefore = h.trace.filter(([kind]) => kind === 'sfx.play').length;
      frame.feedback(grade, values);
      assert.equal(word(h), fill(lang === 'en' ? english[grade] : model.word, values), grade);
      const node = h.root.querySelector('.g6-feedback');
      assert.equal(node.getAttribute('data-grade'), grade);
      assert.equal(node.getAttribute('data-token'), model.token);
      assert.equal(node.style['--g6-feedback-color'], `var(--${model.token})`);
      assert.equal(h.root.querySelector('.g6-feedback-shape').getAttribute('data-shape'), model.shape);
      const audio = h.trace.filter(([kind]) => kind === 'sfx.play');
      assert.equal(audio.length, audioBefore + (model.sfx ? 1 : 0));
      if (model.sfx) assert.deepEqual(audio.at(-1), ['sfx.play', model.sfx, { grade, atMs: 1800 }]);
    }
    frame.feedback('step_done', { step: 'Chuẩn! {n}', n: 9 });
    assert.equal(word(h), lang === 'en' ? 'Done Chuẩn! {n}' : 'Xong Chuẩn! {n}');
    for (const n of [0, '07', undefined, Infinity, true]) {
      frame.feedback('streak', { n });
      assert.equal(word(h), `${lang === 'en' ? 'Streak' : 'Liền tay'} ×${typeof n === 'string' || Number.isFinite(n) ? n : ''}`);
    }
    frame.feedback('step_done'); assert.equal(word(h), lang === 'en' ? 'Done ' : 'Xong ');
    assert.deepEqual(h.task, before, 'rendering never writes translated words into the stored task');
    assert.throws(() => frame.feedback('unknown'), { message: 'unknown_feedback_grade' });
  });
}

test('NX235 feedback without task.frame uses the same translated canonical templates', t => {
  const task = structuredClone(musicianPlugin.makeTask('fallback', 'tho')); delete task.frame;
  const h = createHost({ lang: 'en', task }), frame = createServiceFrame(h.options);
  t.after(() => frame.dispose());
  for (const grade of Object.keys(english)) {
    frame.feedback(grade, { n: 2, step: 'chụp' });
    assert.equal(word(h), fill(english[grade], { n: 2, step: 'chụp' }));
  }
});

for (const lang of [undefined, 'vi', 'en', 'invalid']) {
  test(`NX235 stored custom word, shape and token stay authoritative for ${String(lang)}`, t => {
    const task = structuredClone(musicianPlugin.makeTask(7, 'tho'));
    task.frame.feedback.perfect = { ...task.frame.feedback.perfect, word: 'Đúng theo task', shape: 'ring', token: 'alert' };
    task.frame.feedback.step_done.word = 'Tự chọn {step} · {n} · {step}';
    const before = structuredClone(task), h = createHost({ lang, task }), frame = createServiceFrame(h.options);
    t.after(() => frame.dispose());
    frame.feedback('perfect');
    assert.equal(word(h), 'Đúng theo task');
    assert.equal(h.root.querySelector('.g6-feedback').getAttribute('data-token'), 'alert');
    assert.equal(h.root.querySelector('.g6-feedback').style['--g6-feedback-color'], 'var(--alert)');
    assert.equal(h.root.querySelector('.g6-feedback-shape').getAttribute('data-shape'), 'ring');
    frame.feedback('step_done', { step: 'giơ cờ', n: 0 });
    assert.equal(word(h), 'Tự chọn giơ cờ · 0 · giơ cờ');
    assert.deepEqual(task, before);
  });
}

test('NX235 canonical translation preserves custom visuals and does not translate other custom strings', () => {
  for (const custom of ['Chuẩn!', 'Khá', '', 'Lời riêng {step}']) {
    const task = structuredClone(musicianPlugin.makeTask('custom', 'tho'));
    task.frame.feedback.perfect = { ...task.frame.feedback.perfect, word: custom, shape: 'ring', token: 'alert', sfx: 'sfx-mg-good' };
    const h = createHost({ lang: 'en', task }), frame = createServiceFrame(h.options);
    try {
      frame.feedback('perfect', { step: 'giơ cờ' });
      assert.equal(word(h), custom === 'Chuẩn!' ? 'Perfect!' : fill(custom, { step: 'giơ cờ' }));
      assert.equal(h.root.querySelector('.g6-feedback-shape').getAttribute('data-shape'), 'ring');
      assert.equal(h.root.querySelector('.g6-feedback').getAttribute('data-token'), 'alert');
      assert.deepEqual(h.trace.at(-1), ['sfx.play', 'sfx-mg-good', { grade: 'perfect', atMs: 0 }]);
    } finally { frame.dispose(); }
  }
});

function inputTrace(lang) {
  const h = createHost({ lang }), before = structuredClone(h.task), frame = createServiceFrame(h.options);
  const button = h.doc.createElement('button'), captures = new Set(), inputs = [];
  frame.body.append(button);
  button.setPointerCapture = id => captures.add(id);
  button.releasePointerCapture = id => { if (captures.delete(id)) emit(button, 'lostpointercapture', { pointerId: id }); };
  const binding = frame.bindHold(button, {
    keyCodes: ['Space'], onPress: time => inputs.push(['press', time]), onRelease: time => inputs.push(['release', time]),
  });
  const activeListeners = h.listenerCount(), registrations = h.registrations.length;
  h.at(100); emit(button, 'pointerdown', { pointerId: 7 });
  h.at(125); emit(button, 'pointercancel', { pointerId: 9 });
  h.at(150); emit(button, 'pointercancel', { pointerId: 7 });
  frame.setSettings({ tapToHold: true, leftHanded: true });
  h.at(200); emit(button, 'pointerdown', { pointerId: 7 }); emit(button, 'pointerup', { pointerId: 7 });
  h.at(300); emit(button, 'pointerdown', { pointerId: 7 }); emit(button, 'pointerup', { pointerId: 7 });
  h.at(400); emit(h.input, 'keydown', { code: 'Space' }); emit(h.input, 'keydown', { code: 'Space', repeat: true });
  h.at(500); emit(h.doc.defaultView, 'blur');
  frame.setSettings({ tapToHold: false });
  h.at(600); emit(h.input, 'keydown', { code: 'Space' });
  h.at(650); emit(h.input, 'keyup', { code: 'Space' });
  frame.setStep('giơ cờ · 2/4'); assert.equal(h.root.querySelector('.g6-step').textContent, 'giơ cờ · 2/4');
  for (const time of [0, 750, h.task.durationMs, h.task.durationMs + 1000]) {
    h.at(time); frame.update(); frame.setQuality(0.75); frame.feedback('perfect');
  }
  assert.throws(() => frame.update(1), { message: 'nonmonotonic_service_clock' });
  assert.equal(h.listenerCount(), activeListeners);
  assert.equal(h.registrations.length, registrations);
  h.at(h.task.durationMs + 1200); emit(button, 'pointerdown', { pointerId: 8 });
  const leave = action(h, 'cancel'); emit(leave, 'click'); emit(leave, 'click'); frame.cancel();
  assert.equal(captures.size, 0); assert.equal(frame.disposed, true);
  assert.deepEqual(frame.dispose(), { ok: true, errors: [] });
  const calls = structuredClone(h.trace), reads = [...h.clockReads], count = inputs.length;
  emit(button, 'pointerdown', { pointerId: 8 }); emit(h.input, 'keydown', { code: 'Space' });
  binding.release(); frame.feedback('miss'); frame.update(); frame.setSettings({ leftHanded: false });
  assert.deepEqual(h.trace, calls);
  // The existing update() default argument reads the clock even after disposal.
  assert.deepEqual(h.clockReads, [...reads, h.task.durationMs + 1200]);
  assert.equal(inputs.length, count);
  assert.equal(h.listenerCount(), 0); assert.equal(h.root.children.length, 0); assert.deepEqual(h.task, before);
  assert.deepEqual(inputs.slice(0, 8), [
    ['press', 100], ['release', 150], ['press', 200], ['release', 300],
    ['press', 400], ['release', 500], ['press', 600], ['release', 650],
  ]);
  assert.equal(h.trace.filter(([kind]) => kind === 'cancel').length, 1);
  assert.deepEqual(h.trace.filter(([kind]) => kind.endsWith('.dispose') || kind === 'sfx.stopAll'),
    [['sfx.stopAll'], ['scene.dispose'], ['camera.dispose']]);
  return { trace: h.trace, clockReads: h.clockReads, inputs };
}

test('NX235 VI and EN have identical hold, cancel, disposal, clock, kit model and audio traces', () => {
  assert.deepEqual(inputTrace('en'), inputTrace('vi'));
});

test('NX235 repaint, dispose and reopen never duplicate controls, listeners or the stylesheet', () => {
  const h = createHost({ lang: 'en' });
  for (let i = 0; i < 3; i++) {
    const frame = createServiceFrame(h.options);
    assert.equal(h.listenerCount(), 3);
    assert.equal(h.doc.head.querySelectorAll('[data-g6-service-css]').length, 1);
    emit(action(h, 'left-handed'), 'click'); assert.equal(frame.settings.leftHanded, true);
    assert.deepEqual(frame.dispose(), { ok: true, errors: [] });
    assert.deepEqual(frame.dispose(), { ok: true, errors: [] });
    assert.equal(h.listenerCount(), 0); assert.equal(h.root.children.length, 0);
  }
});

test('NX235 both languages preserve full musician payloads, grading and minigame time', () => {
  const run = lang => {
    const h = createHost({ lang }), before = structuredClone(h.task), mounted = mountMusician(h.options);
    try {
      for (const beat of h.task.stimuli) {
        h.at(beat.targetAtMs); mounted.update();
        emit(h.input, 'keydown', { code: beat.lane ? 'KeyJ' : 'KeyF' });
      }
      h.at(h.task.durationMs); mounted.update(); emit(h.input, 'keydown', { code: 'Enter' });
      const events = h.trace.filter(([kind]) => kind === 'record').map(([, event]) => event);
      assert.equal(events.length, h.task.stimuli.length + 1);
      for (const [i, beat] of h.task.stimuli.entries()) assert.deepEqual(events[i], {
        atMs: beat.targetAtMs, reactionMs: beat.targetAtMs - beat.scheduledMs, kind: 'tap', payload: { beatId: beat.id, lane: beat.lane },
      });
      assert.deepEqual(events.at(-1), {
        atMs: h.task.durationMs, reactionMs: h.task.durationMs - h.task.completion.scheduledMs, kind: 'complete', payload: {},
      });
      const score = musicianPlugin.score(events, h.task);
      assert.deepEqual(score, { quality: h.task.grades.perfect, valid: true, flags: [] });
      assert.equal(musicianPlugin.minDurationS(h.task), h.task.durationMs / 1000);
      assert.equal(h.trace.filter(([kind]) => kind === 'finish').length, 1);
      assert.deepEqual(h.task, before);
      mounted.dispose(); assert.equal(h.listenerCount(), 0);
      return { trace: h.trace, clockReads: h.clockReads, score };
    } finally { mounted.dispose(); }
  };
  assert.deepEqual(run('en'), run('vi'));
});

test('NX235 real G14 kit keeps the existing markup, slots and translated frame title', () => {
  const tables = loadTables();
  for (const lang of ['en', 'vi']) {
    const h = createHost({ lang, kitFactory: doc => createV2Kit({ doc, tables, lang, tier: 1 }) });
    const frame = createServiceFrame(h.options);
    try {
      assert.ok(frame.element.className.split(' ').includes('v2k-mini-game-frame'));
      assert.equal(h.root.querySelectorAll('[data-service-action="cancel"]').length, 1);
      assert.equal(h.root.querySelector('.g6-job-chip').textContent, lang === 'en' ? 'Street musician' : 'Nghệ sĩ đường phố');
      frame.update(1500); frame.setQuality(0.75); frame.feedback('perfect');
      for (const slot of ['timer', 'quality', 'jobChip', 'step', 'leave']) assert.ok(h.root.querySelector(`[data-service-slot="${slot}"]`));
    } finally { frame.dispose(); }
    assert.equal(h.listenerCount(), 0);
  }
});

test('NX235 local frame catalogue has complete scanner-recognized pairs with exact placeholders', () => {
  const source = readFileSync(new URL('../../js/jobs4/service/frame.js', import.meta.url), 'utf8');
  assert.deepEqual(scanJsLiterals(source, { file: 'js/jobs4/service/frame.js' }), []);
});
