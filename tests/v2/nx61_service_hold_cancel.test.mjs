import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { createServiceFrame } from '../../js/jobs4/service/frame.js';
import { mountMechanic } from '../../js/jobs4/service/mechanic.js';
import { mechanicPlugin } from '../../js/shared/v2/jobs/service/mechanic.js';
import { createTestDocument } from '../../tools/qa/i1d_test_support.mjs';

function emit(target, type, fields = {}) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, fields);
  // Input timestamps deliberately differ from the injected elapsed clock.
  Object.defineProperty(event, 'timeStamp', { value: 900000 });
  target.dispatchEvent(event);
  return event;
}

function host({ keyboard = 'separate', structural = false } = {}) {
  const doc = createTestDocument(), targets = new Map();
  const watch = target => {
    if (targets.has(target) || typeof target?.addEventListener !== 'function') return target;
    const names = new Set(), add = target.addEventListener.bind(target);
    targets.set(target, names);
    target.addEventListener = (name, ...args) => { names.add(name); return add(name, ...args); };
    return target;
  };
  const createElement = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = watch(createElement(tag)), setAttribute = node.setAttribute.bind(node);
    // Keep dataset and attributes synchronized as they are in a browser DOM.
    node.setAttribute = (name, value) => {
      setAttribute(name, value);
      if (name.startsWith('data-')) node.dataset[name.slice(5).replace(/-([a-z])/g, (_match, c) => c.toUpperCase())] = String(value);
    };
    return node;
  };
  watch(doc); watch(doc.defaultView); watch(doc.head); watch(doc.body);
  const root = doc.createElement('main'), separate = doc.createElement('aside');
  doc.body.append(root, separate);
  doc.hidden = false; doc.visibilityState = 'visible';
  const view = doc.defaultView;
  if (structural) {
    doc.addEventListener = undefined;
    doc.defaultView = structural === 'empty-view' ? {} : undefined;
  }
  const target = keyboard === 'window' ? doc.defaultView : separate;
  // Existing host listeners must survive both disposal and reopening.
  const baselineListener = () => {};
  view.addEventListener('blur', baselineListener);
  separate.addEventListener('blur', baselineListener);
  const listenerCount = () => [...targets].reduce((sum, [node, names]) =>
    sum + [...names].reduce((n, name) => n + getEventListeners(node, name).length, 0), 0);
  const baseline = listenerCount(), actions = [], cancels = [], captureCalls = [];
  const kit = {
    ensureCss() {}, update() {}, glyph: () => doc.createElement('span'),
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(name =>
      [name, () => doc.createElement('section')])),
  };
  let now = 0;
  const options = {
    root, task: { jobId: 'nhac_si', durationMs: 60000 }, kit,
    clock: { now: () => now }, input: { target },
    runner: { record() {}, finish() {}, cancel: value => cancels.push(value) },
  };
  const at = value => { assert.ok(Number.isFinite(value) && value >= now); now = value; };
  const open = ({ tapToHold = false, onPress, onRelease, defaultTarget = false } = {}) => {
    const frame = createServiceFrame({ ...options, settings: { tapToHold } });
    const button = doc.createElement('button'), captures = new Set();
    frame.body.append(button);
    button.setPointerCapture = id => { captureCalls.push(['set', id]); captures.add(id); };
    button.releasePointerCapture = id => {
      captureCalls.push(['release', id]);
      if (captures.delete(id)) emit(button, 'lostpointercapture', { pointerId: id });
    };
    const binding = frame.bindHold(button, {
      keyCodes: ['Space', 'Enter'], ...(defaultTarget ? { target: frame.element } : {}),
      onPress: time => { actions.push(['press', time]); onPress?.(frame); },
      onRelease: time => { actions.push(['release', time]); onRelease?.(frame); },
    });
    const pointer = (type, fields = {}) => {
      const event = emit(button, type, fields);
      // A normal up automatically loses capture after all up handlers finish.
      if (type === 'pointerup' && captures.has(fields.pointerId)) button.releasePointerCapture(fields.pointerId);
      if (type === 'lostpointercapture') captures.delete(fields.pointerId);
      return event;
    };
    return { frame, button, binding, captures, pointer };
  };
  const clean = frame => {
    assert.deepEqual(frame.dispose(), { ok: true, errors: [] });
    assert.deepEqual(frame.dispose(), { ok: true, errors: [] });
    assert.equal(listenerCount(), baseline, 'all frame listeners return to the host baseline');
    assert.equal(root.children.length, 0);
  };
  return { doc, view, target, root, options, actions, cancels, captureCalls, baseline, listenerCount, at, open, clean };
}

test('NX61 lostpointercapture without pointerup releases the real frame hold once', t => {
  const h = host(), b = h.open(); t.after(() => h.clean(b.frame));
  h.at(120); b.pointer('pointerdown', { pointerId: 7 });
  h.at(345); b.pointer('lostpointercapture', { pointerId: 7 });
  assert.equal(h.actions.filter(([kind]) => kind === 'release').length, 1,
    'lost capture must release once even when no pointerup arrives');
  assert.deepEqual(h.actions, [['press', 120], ['release', 345]]);
  h.at(500); b.pointer('lostpointercapture', { pointerId: 7 });
  b.pointer('pointercancel', { pointerId: 7 }); b.pointer('pointerup', { pointerId: 7 });
  b.binding.release();
  assert.deepEqual(h.actions, [['press', 120], ['release', 345]]);
});

for (const ending of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  for (const missingId of [false, true]) {
    test(`NX61 ${ending} accepts only the owner, including missing pointer IDs (${missingId})`, t => {
      const h = host(), b = h.open(); t.after(() => h.clean(b.frame));
      const owner = missingId ? {} : { pointerId: 0 }, foreign = { pointerId: 22 };
      h.at(10); b.pointer('pointerdown', owner);
      h.at(20); b.pointer('pointerdown', foreign); b.pointer(ending, foreign);
      if (!missingId) b.pointer(ending);
      assert.deepEqual(h.actions, [['press', 10]], 'foreign input cannot end or replace the owner');
      assert.deepEqual(h.captureCalls, [['set', owner.pointerId]], 'a foreign down never steals capture');
      h.at(30); b.pointer(ending, owner);
      assert.deepEqual(h.actions, [['press', 10], ['release', 30]]);
      assert.equal(b.captures.size, 0);
      h.at(40); b.pointer('pointerdown', foreign);
      h.at(50); b.pointer('pointerup', foreign);
      assert.deepEqual(h.actions.slice(-2), [['press', 40], ['release', 50]]);
    });
  }
}

test('NX61 a second down cannot toggle off an owned pointer hold', t => {
  const h = host(), b = h.open({ tapToHold: true }); t.after(() => h.clean(b.frame));
  h.at(10); b.pointer('pointerdown', { pointerId: 3 });
  h.at(20); b.pointer('pointerdown', { pointerId: 4 }); b.pointer('pointerdown', { pointerId: 3 });
  assert.deepEqual(h.actions, [['press', 10]]);
  h.at(30); b.pointer('pointercancel', { pointerId: 3 });
  assert.deepEqual(h.actions, [['press', 10], ['release', 30]]);
});

for (const missingId of [false, true]) {
  test(`NX61 normal up and automatic capture loss preserve the tap latch (${missingId})`, t => {
    const h = host(), b = h.open({ tapToHold: true }); t.after(() => h.clean(b.frame));
    const owner = missingId ? {} : { pointerId: 8 };
    h.at(100); b.pointer('pointerdown', owner);
    h.at(200); b.pointer('pointerup', owner);
    b.pointer('lostpointercapture', owner); b.pointer('pointercancel', { pointerId: 99 });
    emit(b.button, 'blur');
    assert.equal(getEventListeners(b.button, 'blur').length, 0, 'button focus belongs to the individual mount');
    assert.deepEqual(h.actions, [['press', 100]], 'a normal tap remains latched after capture and button focus loss');
    h.at(300); b.pointer('pointerdown', owner); b.pointer('pointerup', owner);
    assert.deepEqual(h.actions, [['press', 100], ['release', 300]]);
    h.at(400); b.pointer('pointerdown', owner); b.pointer('pointerup', owner);
    h.at(500); emit(h.view, 'blur');
    assert.deepEqual(h.actions.slice(-2), [['press', 400], ['release', 500]]);
  });
}

const focusLosses = [
  ['window blur', h => emit(h.view, 'blur')],
  ['keyboard target blur', h => emit(h.target, 'blur')],
  ['hidden flag', h => { h.doc.hidden = true; emit(h.doc, 'visibilitychange'); }],
  ['hidden visibilityState', h => { h.doc.visibilityState = 'hidden'; emit(h.doc, 'visibilitychange'); }],
];
for (const [name, loseFocus] of focusLosses) {
  for (const input of ['pointer', 'keyboard', 'tap latch', 'keyboard latch']) {
    test(`NX61 ${name} cancels a ${input} once at the injected time`, t => {
      const h = host(), b = h.open({ tapToHold: input.includes('latch') });
      t.after(() => h.clean(b.frame));
      h.at(123);
      if (input.startsWith('keyboard')) emit(h.target, 'keydown', { code: 'Space' });
      else b.pointer('pointerdown', { pointerId: 9 });
      if (input === 'tap latch') b.pointer('pointerup', { pointerId: 9 });
      if (input === 'keyboard latch') emit(h.target, 'keyup', { code: 'Space' });
      h.at(456); loseFocus(h);
      assert.deepEqual(h.actions, [['press', 123], ['release', 456]]);
      assert.equal(b.captures.size, 0);
      h.at(789); loseFocus(h); emit(h.view, 'blur'); emit(h.target, 'blur');
      h.doc.hidden = true; emit(h.doc, 'visibilitychange');
      b.pointer('pointercancel', { pointerId: 9 }); b.pointer('lostpointercapture', { pointerId: 9 });
      b.pointer('pointerup', { pointerId: 9 }); emit(h.target, 'keyup', { code: 'Space' }); b.binding.release();
      assert.deepEqual(h.actions, [['press', 123], ['release', 456]]);
    });
  }
}

test('NX61 visible visibilitychange leaves pointer, keyboard and toggle holds active', t => {
  const h = host(), b = h.open(); t.after(() => h.clean(b.frame));
  for (const input of ['pointer', 'keyboard', 'tap latch']) {
    b.frame.setSettings({ tapToHold: input === 'tap latch' });
    h.at(h.actions.length * 100 + 10);
    const pressedAt = h.options.clock.now();
    if (input === 'keyboard') emit(h.target, 'keydown', { code: 'Enter' });
    else b.pointer('pointerdown', { pointerId: 5 });
    if (input === 'tap latch') b.pointer('pointerup', { pointerId: 5 });
    for (const state of ['visible', 'prerender', undefined]) {
      h.doc.hidden = false; h.doc.visibilityState = state; emit(h.doc, 'visibilitychange');
      assert.deepEqual(h.actions.at(-1), ['press', pressedAt]);
    }
    h.at(pressedAt + 50); b.binding.release();
    assert.deepEqual(h.actions.at(-1), ['release', pressedAt + 50]);
  }
});

test('NX61 window keyboard target gets one blur listener and keeps key repeat semantics', t => {
  const h = host({ keyboard: 'window' }), b = h.open(); t.after(() => h.clean(b.frame));
  assert.equal(getEventListeners(h.view, 'blur').length, 2, 'one baseline plus one cancellation listener');
  h.at(10); emit(h.target, 'keydown', { code: 'KeyZ' }); emit(h.target, 'keyup', { code: 'KeyZ' });
  emit(h.target, 'keydown', { code: 'Space', repeat: true });
  assert.deepEqual(h.actions, []);
  assert.equal(emit(h.target, 'keydown', { code: 'Space' }).defaultPrevented, true);
  h.at(20); emit(h.target, 'keydown', { code: 'Space', repeat: true });
  emit(h.target, 'keydown', { code: 'Space' }); emit(h.target, 'keyup', { code: 'KeyZ' });
  assert.deepEqual(h.actions, [['press', 10]]);
  h.at(30); emit(h.target, 'keyup', { code: 'Space' });
  assert.deepEqual(h.actions, [['press', 10], ['release', 30]]);
  b.frame.setSettings({ tapToHold: true });
  h.at(40); emit(h.target, 'keydown', { code: 'Enter' }); emit(h.target, 'keyup', { code: 'Enter' });
  h.at(50); emit(h.target, 'keydown', { code: 'Enter', repeat: true });
  assert.deepEqual(h.actions.at(-1), ['press', 40]);
  h.at(60); emit(h.target, 'keydown', { code: 'Enter' });
  assert.deepEqual(h.actions.at(-1), ['release', 60]);
  h.at(70); emit(h.target, 'keydown', { code: 'Space' });
  h.at(80); emit(h.view, 'blur');
  assert.deepEqual(h.actions.slice(-2), [['press', 70], ['release', 80]]);
});

test('NX61 the default frame keyboard target releases on its own blur', t => {
  const h = host(), b = h.open({ defaultTarget: true }); t.after(() => h.clean(b.frame));
  h.at(15); emit(b.frame.element, 'keydown', { code: 'Space' });
  h.at(35); emit(b.frame.element, 'blur');
  assert.deepEqual(h.actions, [['press', 15], ['release', 35]]);
});

for (const structural of [true, 'empty-view']) {
  test(`NX61 structural ownerDocument may omit event methods or defaultView (${structural})`, t => {
    const h = host({ structural }), b = h.open(); t.after(() => h.clean(b.frame));
    h.at(1); b.pointer('pointerdown');
    h.at(2); b.pointer('lostpointercapture');
    assert.deepEqual(h.actions, [['press', 1], ['release', 2]]);
  });
}

for (const input of ['pointer', 'keyboard', 'tap latch']) {
  test(`NX61 disposing a ${input} clears capture and listeners without recording another action`, () => {
    const h = host(), b = h.open({ tapToHold: input === 'tap latch' });
    h.at(10);
    if (input === 'keyboard') emit(h.target, 'keydown', { code: 'Space' });
    else b.pointer('pointerdown');
    if (input === 'tap latch') b.pointer('pointerup');
    h.at(20); h.clean(b.frame);
    assert.equal(b.captures.size, 0);
    const calls = h.captureCalls.length;
    b.frame.dispose(); b.binding.release(); emit(h.view, 'blur'); emit(h.target, 'blur');
    h.doc.hidden = true; emit(h.doc, 'visibilitychange');
    b.pointer('lostpointercapture'); b.pointer('pointercancel'); b.pointer('pointerup'); b.pointer('pointerdown');
    emit(h.target, 'keydown', { code: 'Space' }); emit(h.target, 'keyup', { code: 'Space' });
    assert.deepEqual(h.actions, [['press', 10]]);
    assert.equal(h.captureCalls.length, calls);
  });
}

for (const ending of ['pointerup', 'pointercancel', 'lostpointercapture', 'window blur', 'target blur', 'hidden', 'toggle']) {
  test(`NX61 ${ending} tolerates onRelease cancelling the frame, then reopening`, () => {
    const h = host();
    const b = h.open({ tapToHold: ending === 'toggle', onRelease: frame => frame.cancel() });
    h.at(10); b.pointer('pointerdown', { pointerId: 6 });
    h.at(20);
    if (ending === 'window blur') emit(h.view, 'blur');
    else if (ending === 'target blur') emit(h.target, 'blur');
    else if (ending === 'hidden') { h.doc.hidden = true; emit(h.doc, 'visibilitychange'); }
    else if (ending === 'toggle') { b.pointer('pointerup', { pointerId: 6 }); b.pointer('pointerdown', { pointerId: 6 }); }
    else b.pointer(ending, { pointerId: 6 });
    assert.deepEqual(h.actions, [['press', 10], ['release', 20]]);
    assert.equal(b.frame.disposed, true);
    assert.deepEqual(h.cancels, [{ reason: 'user' }]);
    assert.equal(b.captures.size, 0); h.clean(b.frame);
    h.doc.hidden = false;
    const reopened = h.open();
    h.at(30); b.pointer('pointerdown', { pointerId: 6 }); emit(h.target, 'keyup', { code: 'Space' });
    assert.equal(h.actions.length, 2, 'old input has no callback after disposal');
    reopened.pointer('pointerdown', { pointerId: 6 });
    h.at(40); emit(h.view, 'blur');
    assert.deepEqual(h.actions.slice(-2), [['press', 30], ['release', 40]]);
    assert.equal(h.cancels.length, 1); h.clean(reopened.frame);
  });
}

test('NX61 onPress may cancel while the pointerdown handler is running', () => {
  const h = host(), b = h.open({ onPress: frame => frame.cancel() });
  h.at(10); b.pointer('pointerdown', { pointerId: 0 });
  assert.deepEqual(h.actions, [['press', 10]]);
  assert.equal(b.captures.size, 0);
  assert.equal(h.cancels.length, 1); h.clean(b.frame);
});

for (const ending of ['window blur', 'target blur', 'hidden', 'button blur', 'same-time cancel']) {
  test(`NX61 real mechanic ${ending} records at most one release with shared frame cancellation`, () => {
    const h = host(), log = [];
    const task = mechanicPlugin.makeTask('nx61:mechanic', 'tho');
    const mounted = mountMechanic({ ...h.options, task,
      runner: { record: event => log.push(event), finish() {}, cancel: value => h.cancels.push(value) },
    });
    const plan = mounted.qaPlan({ input: 'keyboard' });
    const pressIndex = plan.findIndex(action => action.type === 'keyDown' && action.code === 'KeyT');
    assert.ok(pressIndex >= 0);
    for (const action of plan.slice(0, pressIndex + 1)) {
      h.at(action.atMs); mounted.update();
      if (action.type === 'select') {
        const select = h.root.querySelector(action.selector);
        assert.ok(select, action.selector); select.value = String(action.value); emit(select, 'change');
      } else {
        emit(h.target, 'keydown', { code: action.code });
        if (action.type === 'key') emit(h.target, 'keyup', { code: action.code });
      }
    }
    assert.equal(mounted.inspect().holding, true);
    const pressedAt = log.at(-1).atMs;
    if (ending !== 'same-time cancel') h.at(pressedAt + 300);
    if (ending === 'window blur') emit(h.view, 'blur');
    else if (ending === 'target blur' || ending === 'same-time cancel') emit(h.target, 'blur');
    else if (ending === 'hidden') { h.doc.hidden = true; emit(h.doc, 'visibilitychange'); }
    else emit(h.root.querySelector('[data-service-action="torque"]'), 'blur');
    const releases = log.filter(event => event.kind === 'release');
    if (ending === 'same-time cancel') {
      assert.equal(releases.length, 0); assert.equal(h.cancels.length, 1);
      assert.equal(mounted.inspect().disposed, true);
    } else {
      assert.equal(releases.length, 1);
      assert.equal(releases[0].atMs, pressedAt + 300);
      assert.equal(mounted.inspect().holding, false);
    }
    emit(h.view, 'blur'); emit(h.target, 'blur'); emit(h.doc, 'visibilitychange');
    assert.equal(log.filter(event => event.kind === 'release').length, releases.length);
    mounted.dispose(); mounted.dispose();
    assert.equal(h.listenerCount(), h.baseline);
    assert.equal(h.root.children.length, 0);
  });
}
