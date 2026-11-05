import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGfx2, GFX2_NAMES } from '../js/gfx/flags.js';

test('gfx2 grammar: absent/zero/all/list, case and core implications', () => {
  for (const s of ['', '?gfx2=0', '?gfx2=', '?gfx2=DIET,all']) assert.equal(parseGfx2(s, { warn() {} }).on, false);
  const all = parseGfx2('?gfx2=1');
  assert.equal(all.all, true);
  assert.deepEqual([...all.set], [...GFX2_NAMES]);
  for (const name of GFX2_NAMES) {
    const f = parseGfx2(`?gfx2=${name}`);
    assert.equal(f.has(name), true); assert.equal(f.has('core'), true);
    assert.equal(f.has('unknown'), false); assert.equal(f.all, false);
  }
  const warnings = [];
  const f = parseGfx2('?gfx2=grade,diet,DIET,all,missing', { warn: x => warnings.push(x) });
  assert.deepEqual([...f.set].sort(), ['core', 'diet', 'grade']);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /DIET.*all.*missing/);
});

test('gfx2 look works publicly; QA overrides require permission and valid values', () => {
  const url = '?gfx2=grade&qaProfile=T2M&dynres=0.6&lut=identity&fxaa=0';
  const denied = parseGfx2(url, { qa: false });
  assert.equal(denied.on, true);
  assert.deepEqual(denied.qa, {});
  assert.deepEqual(parseGfx2(url, { qa: true }).qa, { profile: 'T2M', dynres: .6, lutIdentity: true, fxaa: false });
  for (const dynres of ['off', 'auto', '.5', '1']) assert.notEqual(parseGfx2(`?gfx2=core&dynres=${dynres}`, { qa: true }).qa.dynres, undefined);
  for (const dynres of ['.49', '1.01', 'NaN', '']) assert.equal(parseGfx2(`?gfx2=1&dynres=${dynres}`, { qa: true }).qa.dynres, undefined);
  assert.deepEqual(parseGfx2('?gfx2=1&qaProfile=t1&lut=other&fxaa=2', { qa: true }).qa, {});
});
