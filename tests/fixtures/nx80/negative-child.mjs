import { test } from 'node:test';
import assert from 'node:assert/strict';
const mode = process.env.NX80_NEGATIVE;
if (mode === 'without-result') process.exit(0);
test('NX80 child assertion control', () => {
  if (mode === 'assertion') assert.equal(1, 2, 'NX80 substantive assertion');
  if (mode === 'early-exit') process.exit(0);
  if (mode === 'late-nonzero') process.on('beforeExit', () => { process.exitCode = 7; });
});
