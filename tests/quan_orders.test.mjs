import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuanOrder, chooseQuanOrder, completeQuanOrder, QUAN_ORDER_HANDOFF_MS} from '../js/shared/quan_orders.js';

test('seeded order exposes a readable triage window and exact choice', () => {
  const order = createQuanOrder(7, 1000);
  assert.equal(order.state, 'triage');
  assert.ok(order.expiresAt > 1000);
  const picked = chooseQuanOrder(order, order.variant, 2000);
  assert.equal(picked.ok, true);
  assert.equal(picked.exact, true);
  assert.equal(picked.order.state, 'cooking');
});

test('wrong choice gives partial feedback, early handoff is rejected, completion is bounded', () => {
  const order = createQuanOrder(9, 0);
  const wrong = order.variant === 'mild-greens' ? 'no-chilli' : 'mild-greens';
  const picked = chooseQuanOrder(order, wrong, 100);
  assert.equal(picked.ok, true);
  const early = completeQuanOrder(picked.order, 100 + QUAN_ORDER_HANDOFF_MS - 1);
  assert.equal(early.error, 'handoff_early');
  const done = completeQuanOrder(picked.order, 100 + QUAN_ORDER_HANDOFF_MS);
  assert.equal(done.ok, true);
  assert.ok(done.reward >= 0 && done.reward <= 100);
});

test('expired and duplicate transitions never grant a reward', () => {
  const order = createQuanOrder(2, 0);
  assert.equal(chooseQuanOrder(order, order.variant, order.expiresAt + 1).error, 'order_expired');
  assert.equal(completeQuanOrder(order, 0).error, 'order_not_cooking');
});
