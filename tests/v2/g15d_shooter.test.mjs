import test from 'node:test';
import assert from 'node:assert/strict';
import { settleV2Entry } from '../../tools/qa/g15d_shots.mjs';

test('G15d QA completes the actual origin entry action and waits for it to close before transit captures', async () => {
  let visible = true;
  const trace = [];
  const page = { locator(selector) {
    assert.equal(selector, '.v2-origin-layer');
    return { count: async () => 1, isVisible: async () => visible,
      locator(button) {
        assert.equal(button, '.v2-origin-button');
        return { async click(options) { assert.equal(options.force, undefined); trace.push('confirm origin'); visible = false; } };
      },
      async waitFor(options) { trace.push('wait:' + options.state); assert.equal(visible, false); },
    };
  } };
  assert.equal(await settleV2Entry(page), true);
  assert.deepEqual(trace, ['confirm origin', 'wait:hidden']);
  assert.equal(await settleV2Entry(page), false, 'an already completed entry does not buy/restart anything');
});

test('G15d QA propagates a real entry failure instead of forcing pointer events or calling it a transit screenshot pass', async () => {
  const page = { locator: () => ({ count: async () => 1, isVisible: async () => true,
    locator: () => ({ click: async () => { throw Error('origin confirmation refused'); } }) }) };
  await assert.rejects(settleV2Entry(page), /origin confirmation refused/);
});
