await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { replay } = await import('./fixtures/trjams2/replay.mjs');

test('TRJAMS2 disabled real fleet preserves its pre-threshold population and rescue clock', async () => {
  const r = await replay([1271, -489], 14), t = r.traffic;
  for (let tick = 0; tick < 590; tick++) r.step(tick);
  const before = JSON.stringify(t.agents.map(a => [a.audioId, a.e, a.dir, a.s, a.progressAt, a.stationary]));
  const stats = t.rescueStats(); assert.equal(stats.activations, 0);
  t.setEnabled(false);
  for (let tick = 590; tick < 1590; tick++) r.step(tick);
  assert.equal(JSON.stringify(t.agents.map(a => [a.audioId, a.e, a.dir, a.s, a.progressAt, a.stationary])), before);
  assert.deepEqual(t.rescueStats(), stats);
  t.cleanup();
});
