import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCorrector } from '../../js/net/correct.js';

const src = readFileSync(new URL('../../js/net/net.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('preFrame(dt) {'));
const gate = body.slice(0, body.indexOf('sendState(now)'));

test('net.js preFrame: pending guard is its own statement, outside the pulled branch', () => {
  assert.match(gate, /if \(corr\.pending\) return;/);
  assert.doesNotMatch(gate, /if \(pulled\) \{[^}]*corr\.pending/);
});

test('preFrame gate with the real corrector: no STATE while pending, even after invalid dt', () => {
  const pState = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, vy: 0, mounted: null };
  const corr = createCorrector({ pState, surfaceY: () => 0 });
  corr.apply({ x: 3, y: 0, z: 0 });
  let sent = 0;
  const frame = dt => { corr.step(dt); if (corr.pending) return; sent++; };
  for (const dt of [NaN, -1, 0, Infinity, undefined]) { frame(dt); assert.equal(corr.pending, true); }
  assert.equal(sent, 0);
  for (let i = 0; i < 200 && corr.pending; i++) frame(1 / 60);
  assert.equal(corr.pending, false);
  assert.equal(sent, 1);   // only the frame that completes the pull may send STATE
});
