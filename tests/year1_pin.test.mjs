import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { beforeYEAR1, YEAR1_HUNKS } from './year1_oracle.mjs';

// SHA-256 of the complete files at the owner-pinned hotfix dispatch 64498e7c.
const pins = {
  'js/entry.js': '45298f92829dbdf62c0ab78f4c9a5ad9218d8ad91ccbbbc9728c7be5a806159e',
  'css/ui3/entry_v2.css': '780e8e0824640ba50620d9e2efc92458d05ac9739e771e6c6bffd91e4311b83a',
};
const hash = source => createHash('sha256').update(source).digest('hex');
for (const [file, pin] of Object.entries(pins)) test('YEAR1 exact-hunk undo preserves all other bytes: ' + file, () => {
  const source = fs.readFileSync(file, 'utf8');
  assert.equal(hash(beforeYEAR1(source, file)), pin);
  for (const { after } of YEAR1_HUNKS[file]) {
    assert.throws(() => beforeYEAR1(source.replace(after, ''), file), /must occur exactly once/);
    assert.throws(() => beforeYEAR1(source + after, file), /must occur exactly once/);
  }
  assert.notEqual(hash(beforeYEAR1(source + '\n/* unrelated drift */\n', file)), pin);
});
