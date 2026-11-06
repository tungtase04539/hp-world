import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/v2/port/ship_shift.css', import.meta.url), 'utf8');
const topOf = (re) => Number((css.match(re) || [])[1]);

test('G3f portrait: notice sits below the gauges pill', () => {
  const gauges = topOf(/\[data-layout="port"\] \.pc-port-gauges \{ top:(\d+)px/);
  const notice = topOf(/\[data-layout="port"\] \.pc-ship-notice \{ top:(\d+)px/);
  assert.ok(Number.isFinite(gauges) && Number.isFinite(notice));
  assert.ok(notice >= gauges + 40, 'notice must clear the one-row gauges pill');
});
