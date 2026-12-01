import test from 'node:test';
import assert from 'node:assert/strict';
import { createV2Kit } from '../../js/ui/v2kit.js';
import { loadTables } from './harness.mjs';
import { fakeDocument } from './g5aK_callers.test.mjs';

function setup() {
  const doc = fakeDocument(); globalThis.document = doc;
  return { doc, kit: createV2Kit({ doc, tables: loadTables(), tier: 1 }) };
}
const count = (root, cls) => root.querySelectorAll('.' + cls).length;
function defaultHeader(frame) {
  const header = frame.children[0];
  assert.equal(header.className, 'v2k-mini-header');
  assert.equal(header.children.length, 3);
  assert.equal(header.children[0].tagName, 'H3'); assert.equal(header.children[0].className, 'v2k-title');
  assert.ok(header.children[1].classList.contains('v2k-shift-timer'));
  assert.ok(header.children[2].classList.contains('v2k-quality-meter'));
}
function defaultFooter(frame) {
  const footer = frame.children[2]; assert.equal(footer.className, 'v2k-actions');
  assert.equal(footer.children.length, 1); assert.equal(footer.children[0].tagName, 'BUTTON');
  assert.equal(footer.children[0].dataset.action, 'abandon');
}
function nodes(doc) { return Object.fromEntries(['headerElement', 'bodyElement', 'footerElement'].map(k => [k, doc.createElement('div')])); }

test('G5aK kit slots: default MiniGameFrame keeps its header, body and abandon structure', () => {
  const { doc, kit } = setup(), bodyElement = doc.createElement('article');
  for (const props of [{}, { bodyElement }]) {
    const frame = kit.render.MiniGameFrame({ title: 'Ca thử', remainingMs: 240000, quality: 1.25, ...props });
    assert.equal(frame.children.length, 3); defaultHeader(frame); defaultFooter(frame);
    assert.equal(frame.children[1].className, 'v2k-mini-body');
    assert.deepEqual(frame.children[1].children, props.bodyElement ? [bodyElement] : []);
    assert.match(frame.querySelector('.v2k-shift-timer').textContent, /04:00/);
    assert.match(frame.querySelector('.v2k-quality-meter').textContent, /1,25/);
  }
});
for (const mode of ['header', 'footer', 'all']) test(`G5aK kit slots: independent ${mode} caller Elements replace exactly their defaults`, () => {
  const { doc, kit } = setup(), all = nodes(doc);
  const props = mode === 'all' ? all : { [mode + 'Element']: all[mode + 'Element'] };
  const frame = kit.render.MiniGameFrame(props); doc.body.append(frame);
  assert.equal(frame.children.length, 3);
  if (props.headerElement) {
    assert.equal(frame.children[0].className, 'v2k-mini-header'); assert.deepEqual(frame.children[0].children, [all.headerElement]);
    assert.equal(count(frame, 'v2k-title'), 0); assert.equal(count(frame, 'v2k-shift-timer'), 0); assert.equal(count(frame, 'v2k-quality-meter'), 0);
  } else defaultHeader(frame);
  if (props.footerElement) {
    assert.equal(frame.children[2].className, 'v2k-mini-footer'); assert.deepEqual(frame.children[2].children, [all.footerElement]);
    assert.equal(frame.querySelectorAll('[data-action="abandon"]').length, 0);
  } else defaultFooter(frame);
  assert.deepEqual(frame.children[1].children, props.bodyElement ? [all.bodyElement] : []);
});
test('G5aK kit slots: three repaints keep root/slot identity, one wrapper each, and discard manual root additions', () => {
  const { doc, kit } = setup(), slots = nodes(doc), frame = kit.render.MiniGameFrame(slots); doc.body.append(frame);
  const manual = doc.createElement('aside'); frame.append(manual);
  for (const title of ['Ca một', 'Ca hai', 'Ca ba']) {
    assert.equal(kit.update(frame, { title }), frame);
    for (const [key, node] of Object.entries(slots)) {
      assert.ok(frame.contains(node), `${key} must survive kit.update`);
      assert.equal(frame.querySelector('.v2k-mini-' + key.replace('Element', '')).children[0], node);
    }
    for (const cls of ['v2k-mini-header', 'v2k-mini-body', 'v2k-mini-footer']) assert.equal(count(frame, cls), 1);
    assert.equal(frame.children.length, 3); assert.equal(frame.contains(manual), false); assert.equal(manual.parentNode, null);
  }
});
test('G5aK kit slots: replacement detaches caller nodes without disposal; null restores independent defaults', () => {
  const { doc, kit } = setup(), slots = nodes(doc), frame = kit.render.MiniGameFrame(slots); doc.body.append(frame);
  let disposals = 0; for (const el of Object.values(slots)) el.dispose = () => disposals++;
  const replacement = doc.createElement('header');
  kit.update(frame, { headerElement: replacement });
  assert.deepEqual(frame.children[0].children, [replacement]); assert.equal(slots.headerElement.isConnected, false);
  assert.equal(frame.contains(slots.headerElement), false); assert.equal(frame.contains(slots.footerElement), true);
  kit.update(frame, { headerElement: null }); defaultHeader(frame); assert.equal(replacement.isConnected, false);
  assert.deepEqual(frame.children[2].children, [slots.footerElement]);
  const replacementFooter = doc.createElement('footer');
  kit.update(frame, { footerElement: replacementFooter }); defaultHeader(frame);
  assert.deepEqual(frame.children[2].children, [replacementFooter]);
  assert.equal(slots.footerElement.isConnected, false); assert.equal(frame.contains(slots.footerElement), false);
  kit.update(frame, { footerElement: null }); defaultHeader(frame); defaultFooter(frame);
  assert.equal(replacementFooter.isConnected, false);
  assert.equal(slots.footerElement.isConnected, false); assert.equal(frame.contains(slots.bodyElement), true); assert.equal(disposals, 0);
});
for (const name of ['headerElement', 'bodyElement', 'footerElement']) test(`G5aK kit slots: focused control in ${name} survives repaint by identity`, () => {
  const { doc, kit } = setup(), slots = nodes(doc), button = doc.createElement('button');
  slots[name].append(button);
  const frame = kit.render.MiniGameFrame(slots); doc.body.append(frame); button.focus();
  const before = button.focusCalls;
  for (const title of ['A', 'B', 'C']) { kit.update(frame, { title }); assert.equal(doc.activeElement, button); assert.ok(frame.contains(button)); }
  assert.equal(button.focusCalls, before + 3, 'detaching a subtree loses focus in this DOM, as in the browser');
});
test('G5aK kit slots: caller focus restores the exact control even with duplicate data-action values', () => {
  const { doc, kit } = setup(), headerElement = doc.createElement('header');
  const a = doc.createElement('button'), b = doc.createElement('button');
  a.dataset.action = b.dataset.action = 'abandon'; headerElement.append(a, b);
  const frame = kit.render.MiniGameFrame({ headerElement }); doc.body.append(frame); b.focus();
  kit.update(frame, { title: 'Đổi tên' }); assert.equal(doc.activeElement, b);
  assert.equal(frame.querySelectorAll('[data-action="abandon"]').length, 3);
});
test('G5aK kit slots: generated abandon retains the existing action-based focus restore', () => {
  const { doc, kit } = setup(), frame = kit.render.MiniGameFrame({}); doc.body.append(frame);
  const first = frame.querySelector('[data-action="abandon"]'); first.focus(); kit.update(frame, { title: 'Mới' });
  const next = frame.querySelector('[data-action="abandon"]'); assert.notEqual(next, first); assert.equal(doc.activeElement, next);
});
test('G5aK kit slots: removed focus is not restored, and non-Element slots and old header/footer props stay ignored', () => {
  const { doc, kit } = setup(), headerElement = doc.createElement('button'), frame = kit.render.MiniGameFrame({ headerElement });
  doc.body.append(frame); headerElement.focus(); kit.update(frame, { headerElement: null });
  assert.equal(doc.activeElement, doc.body); assert.equal(headerElement.focusCalls, 1);
  for (const value of [null, 'text', 0, {}, { nodeType: 3 }, []]) {
    const frame = kit.render.MiniGameFrame({ headerElement: value, bodyElement: value, footerElement: value, header: doc.createElement('header'), footer: doc.createElement('footer') });
    defaultHeader(frame); defaultFooter(frame); assert.deepEqual(frame.children[1].children, []);
  }
});
