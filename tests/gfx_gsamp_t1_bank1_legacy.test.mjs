import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// GSAMPFFUF2c: a forced one-bank T1/T2M kit run lost the upper building; those
// profiles must keep the complete legacy buildings like the two-bank path.
test('kit runtime routes T1/T2M with one bank to the legacy fallback', () => {
  const src = fs.readFileSync(new URL('../js/gfx/kits/runtime.js', import.meta.url), 'utf8');
  const m = src.match(/if\((s\.kitBanks===2[^{]*)\)\{off\('two-bank-legacy'/);
  assert.ok(m, 'two-bank-legacy gate present');
  const gate = new Function('s', `return ${m[1]};`);
  for (const [banks, profile, legacy] of [[2, 'T3', true], [1, 'T1', true], [1, 'T2M', true], [1, 'T3', false], [1, 'T2', false], [4, 'T1', false]])
    assert.equal(gate({kitBanks: banks, profile}), legacy, `${profile}/banks=${banks}`);
});
