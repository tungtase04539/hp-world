import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mode = process.env.NX80_NEGATIVE;
if (mode === 'without-result') process.exit(0);
if (mode === 'owned-survivor') {
  // A real descendant, held at an explicit IPC barrier with a bounded lifetime.
  setTimeout(() => process.exit(2), 30000);
  process.send?.({ event: 'ready', pid: process.pid });
} else test('NX80 child assertion control', async () => {
  if (mode === 'assertion') assert.equal(1, 2, 'NX80 substantive assertion');
  if (mode === 'early-exit') process.exit(0);
  if (mode === 'late-nonzero') process.on('beforeExit', () => { process.exitCode = 7; });
  if (mode === 'wait') {
    fs.appendFileSync(process.env.NX80_TRACE, JSON.stringify({ event: 'cancel-ready', pid: process.pid }) + '\n');
    await new Promise(resolve => setTimeout(resolve, 30000));
  }
});
