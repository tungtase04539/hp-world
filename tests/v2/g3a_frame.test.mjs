import test from 'node:test';
import assert from 'node:assert/strict';
import { createPortFrame } from '../../js/jobs4/port/frame.js';

// A strict G14 port double: render/update dispatch by component, validate slot props,
// retain injected body/header and render the kit-owned leave button. Browser stage
// exercises the same ABI against real DOM; real G14 integration is explicitly G3h.
function environment() {
  const counts = { created: 0, listeners: 0, input: 0, camera: 0, releaseInput: 0, releaseCamera: 0, holds: [], calls: [], updates: [] };
  class Target extends EventTarget {
    addEventListener(type, f, opt) { counts.listeners++; super.addEventListener(type, f, opt); }
    removeEventListener(type, f, opt) { counts.listeners--; super.removeEventListener(type, f, opt); }
  }
  class El extends Target {
    constructor(tag, doc) {
      super(); counts.created++; this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.children = []; this.dataset = {}; this.style = { setProperty: (k, v) => { this.style[k] = v; } };
      this.classList = { add: c => { this.className += ' ' + c; } }; this.className = ''; this.attrs = {}; this.textContent = ''; this.hidden = false;
    }
    append(...els) { for (const el of els) { el.remove(); this.children.push(el); el.parentNode = this; } }
    remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter(e => e !== this); this.parentNode = null; } }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getBoundingClientRect() { return { width: 390, height: 844 }; }
    closest(selector) { if (selector === '[data-action="leave"]' && this.dataset.action === 'leave') return this; return this.parentNode?.closest(selector); }
    find(fn) { return fn(this) ? this : this.children.map(c => c.find(fn)).find(Boolean); }
  }
  const win = new Target(); win.matchMedia = () => Object.assign(new Target(), { matches: false });
  const doc = { defaultView: win, documentElement: { dataset: {} } }; doc.createElement = tag => new El(tag, doc); doc.head = doc.createElement('head');
  const host = doc.createElement('main'), clock = { nowMs: () => 321 };
  const assertKeys = (p, keys) => assert.deepEqual(Object.keys(p).sort(), keys.sort());
  const render = {
    ShiftTimer(p) { assertKeys(p, ['remainingS']); const el = doc.createElement('span'); el.component = 'timer'; update(el, p); counts.calls.push('ShiftTimer'); return el; },
    QualityMeter(p) { assertKeys(p, ['quality', 'estimate', 'label']); const el = doc.createElement('meter'); el.component = 'quality'; el.setAttribute('role', 'progressbar'); update(el, p); counts.calls.push('QualityMeter'); return el; },
    MiniGameFrame(p) {
      assertKeys(p, ['title', 'header', 'body']); assert.ok(p.header instanceof El && p.body instanceof El);
      const el = doc.createElement('section'); el.component = 'frame'; el.titleEl = doc.createElement('h2');
      const footer = doc.createElement('footer'), leave = doc.createElement('button'); leave.dataset.action = 'leave'; leave.setAttribute('type', 'button'); leave.textContent = 'Bỏ ca';
      footer.append(leave); el.append(el.titleEl, p.header, p.body, footer); update(el, { title: p.title }); counts.calls.push('MiniGameFrame'); return el;
    }
  };
  function update(el, p) {
    counts.updates.push({ component: el.component, p });
    if (el.component === 'frame') { assertKeys(p, ['title']); el.titleEl.textContent = p.title; }
    else if (el.component === 'timer') { assertKeys(p, ['remainingS']); el.textContent = p.remainingS + ' còn lại' + (p.remainingS <= 60 ? ' · Sắp hết giờ' : ''); }
    else if (el.component === 'quality') {
      assertKeys(p, ['quality', 'estimate', 'label']); el.setAttribute('aria-valuemin', '.8'); el.setAttribute('aria-valuemax', '1.25'); el.setAttribute('aria-valuenow', p.quality);
      el.textContent = p.label + ' · ' + (p.quality >= 1.15 ? 'Rất khéo' : p.quality >= 1.05 ? 'Khéo' : p.quality >= .9 ? 'Ổn' : 'Tạm được');
    } else assert.fail('update must target a rendered G14 component');
  }
  const kit = { render, update, ensureCss() { counts.calls.push('ensureCss'); } };
  const input = { acquire({ owner, root, onDisconnect }) { assert.equal(owner, 'port'); assert.ok(root.component === 'frame'); counts.input++; counts.disconnect = onDisconnect;
    return { releaseHolds: reason => counts.holds.push(reason), release: () => counts.releaseInput++ }; } };
  const camera = { acquire({ owner, root }) { assert.equal(owner, 'port'); assert.ok(root.component === 'frame'); counts.camera++;
    return { resize: p => { counts.lastResize = p; }, release: () => counts.releaseCamera++ }; } };
  return { counts, doc, win, host, kit, input, camera, clock };
}
const evt = (type, extras) => Object.assign(new Event(type, { cancelable: true }), extras);

test('G3a disabled and preaborted frame constructors make zero calls, including hostile getters', () => {
  const f = createPortFrame({ enabled: false, get root() { return null; }, kit: new Proxy({}, { get() { throw Error('no kit access'); } }) });
  assert.equal(f.root, null); f.update(); f.resize(); f.setEstimate(); f.showFeedback(); f.dispose(); f.dispose(); assert.ok(Object.isFrozen(f));
  const e = environment(), before = { created: e.counts.created, listeners: e.counts.listeners };
  const controller = new AbortController(); controller.abort(); createPortFrame({ ...e, root: e.host, enabled: true, signal: controller.signal });
  assert.deepEqual({ created: e.counts.created, listeners: e.counts.listeners }, before); assert.equal(e.counts.input, 0); assert.equal(e.host.children.length, 0);
});

test('G3a actual G14 slot/update ABI, estimate → authoritative result, D5 layouts, safe areas and reduced motion', () => {
  const e = environment(), notices = [], f = createPortFrame({ ...e, root: e.host, enabled: true, needsEffects: { heavyTaskMul: .9 }, onEvent: x => notices.push(x) });
  assert.deepEqual(e.counts.calls.slice(0, 3), ['ShiftTimer', 'QualityMeter', 'MiniGameFrame']);
  assert.equal(f.root.find(n => n.component === 'quality').textContent, 'Ước tính · Ổn');
  f.update({ title: 'Ca cảng', remainingS: 59, quality: 1.25, gameHour: 21, reducedMotion: true, step: 'Kiện 1/8' });
  assert.equal(f.root.titleEl.textContent, 'Ca cảng'); assert.match(f.root.find(n => n.component === 'timer').textContent, /Sắp hết giờ/);
  assert.equal(f.root.dataset.theme, 'night'); assert.equal(f.root.dataset.motion, 'reduced'); assert.equal(f.root.dataset.heavySpeed, '.9'.replace(/^\./, '0.'));
  f.setEstimate(.8, { authoritative: true }); assert.equal(f.root.find(n => n.component === 'quality').textContent, 'Kết quả · Tạm được');
  assert.throws(() => f.setEstimate(Infinity), /invalid_quality/);
  for (const [width, height, layout] of [[1280, 720, 'pc'], [390, 844, 'port'], [844, 390, 'land']]) {
    f.resize({ width, height, safeArea: { top: 33, bottom: 29 } }); assert.equal(f.root.dataset.layout, layout);
    assert.equal(f.root.style['--pc-port-safe-top'], '33px'); assert.equal(e.counts.lastResize.width, width);
  }
  f.showFeedback('perfect', { atMs: 100 }); const fb = f.root.find(n => n.dataset.portSlot === 'feedback');
  assert.match(fb.textContent, /✓ Chuẩn!/); assert.equal(fb.dataset.shape, 'check-disc'); f.update({ nowMs: 701 }); assert.equal(fb.hidden, true);
  const child = e.doc.createElement('canvas'); f.root.find(n => n.dataset.portSlot === 'stage').append(child);
  f.update({ title: 'Đổi tên' }); assert.ok(f.root.find(n => n === child)); // updating frame cannot rebuild/drop injected scene
  f.dispose(); f.dispose(); assert.equal(e.counts.releaseInput, 1); assert.equal(e.counts.releaseCamera, 1); assert.equal(e.counts.listeners, 0);
  assert.equal(e.doc.head.children.length, 0); assert.equal(e.host.children.length, 0); assert.equal(notices.at(-1).reason, 'dispose');
});

test('G3a CSS refcount, pointercancel/blur release, Esc/leave/disconnect/abort cancel and resize/remount', () => {
  for (const why of ['escape', 'leave', 'disconnect', 'abort']) {
    const e = environment(), cancels = [], notices = [], controller = new AbortController();
    const f = createPortFrame({ ...e, root: e.host, enabled: true, profile: 'T0', onCancel: r => cancels.push(r), onEvent: n => notices.push(n), signal: controller.signal });
    assert.equal(f.root.dataset.overlay, 'dom');
    f.root.dispatchEvent(evt('pointercancel')); e.win.dispatchEvent(evt('blur'));
    assert.deepEqual(notices.map(n => n.reason), ['pointercancel', 'blur']);
    if (why === 'escape') e.win.dispatchEvent(evt('keydown', { key: 'Escape' }));
    if (why === 'leave') f.root.find(n => n.dataset.action === 'leave').dispatchEvent = () => f.root.dispatchEvent(evt('click', { target: f.root.find(n => n.dataset.action === 'leave') }));
    if (why === 'leave') f.root.dispatchEvent(new class extends Event { constructor() { super('click'); } get target() { return f.root.find(n => n.dataset.action === 'leave'); } }());
    if (why === 'disconnect') e.counts.disconnect();
    if (why === 'abort') controller.abort();
    assert.deepEqual(cancels, [why]); assert.equal(e.host.children.length, 0); assert.equal(e.counts.listeners, 0);
    f.dispose(); const remount = createPortFrame({ ...e, root: e.host, enabled: true }); remount.resize({ width: 844, height: 390 }); assert.equal(remount.root.dataset.layout, 'land'); remount.dispose();
  }
  const e = environment(), a = createPortFrame({ ...e, root: e.host, enabled: true }), b = createPortFrame({ ...e, root: e.host, enabled: true });
  assert.equal(e.doc.head.children.length, 1); a.dispose(); assert.equal(e.doc.head.children.length, 1); b.dispose(); assert.equal(e.doc.head.children.length, 0);
});

test('G3a a failing input lease still releases recorded holds, camera, DOM and CSS exactly once', () => {
  const e = environment(), notices = [];
  const input = { acquire() { return {
    releaseHolds() { throw Error('input hold failure'); },
    release() { e.counts.releaseInput++; throw Error('input release failure'); }
  }; } };
  const frame = createPortFrame({ ...e, input, root: e.host, enabled: true, onEvent: n => notices.push(n) });
  assert.throws(() => frame.dispose(), /input release failure/);
  assert.equal(notices.length, 1); assert.equal(notices[0].reason, 'dispose');
  assert.equal(e.counts.releaseInput, 1); assert.equal(e.counts.releaseCamera, 1);
  assert.equal(e.counts.listeners, 0); assert.equal(e.host.children.length, 0); assert.equal(e.doc.head.children.length, 0);
  frame.dispose(); assert.equal(notices.length, 1);
});

test('G3a rotation hint follows portrait layout while an explicit hint survives updates and resizes', () => {
  for (const [width, height] of [[1280, 720], [390, 844], [844, 390]]) {
    const e = environment(); e.host.getBoundingClientRect = () => ({ width, height });
    const f = createPortFrame({ ...e, root: e.host, enabled: true });
    const hint = f.root.find(n => n.dataset.portSlot === 'hint');
    assert.equal(hint.textContent, 'Xoay ngang để dễ điều khiển');
    assert.equal(hint.hidden, f.root.dataset.layout !== 'port', 'initial mount');
    for (const [w, h] of [[390, 844], [844, 390], [1280, 720], [390, 844]]) {
      f.resize({ width: w, height: h }); f.update({ title: 'Cảng', remainingS: 42 });
      assert.equal(hint.hidden, f.root.dataset.layout !== 'port', 'default hint after resize + update');
    }
    for (const text of ['Đưa kiện vào ô', 'Xoay ngang để dễ điều khiển']) {
      f.update({ hint: text });
      for (const [w, h] of [[1280, 720], [844, 390], [390, 844]]) {
        f.resize({ width: w, height: h }); f.update({ quality: 1 });
        assert.equal(hint.textContent, text); assert.equal(hint.hidden, false, 'explicit hint');
      }
    }
    f.dispose();
  }
});
