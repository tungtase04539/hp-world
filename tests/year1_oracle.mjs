import assert from 'node:assert/strict';
import fs from 'node:fs';

// YEAR1 Task 1/3: exact reviewed field, guidance, guard, focus and CSS changes only.
// Restore the hotfix dispatch bytes before applying older PLAYDATA1/R1 oracles.
export const YEAR1_HUNKS = JSON.parse(fs.readFileSync(new URL('./year1_allowed.json', import.meta.url), 'utf8'));
export function beforeYEAR1(source, file) {
  assert.ok(YEAR1_HUNKS[file], 'unlisted YEAR1 file: ' + file);
  for (const [index, { before, after }] of YEAR1_HUNKS[file].entries()) {
    assert.equal(source.split(after).length, 2, `${file}: YEAR1 hunk ${index + 1} must occur exactly once`);
    source = source.replace(after, () => before);
  }
  return source;
}
