import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { checkPinnedRegions } from './helpers/pin_regions.mjs';

const src = 'header\n// first\nalpha\n// second\nbeta\n// third\ngamma\n';
const markers = [[null, '// first'], ['// first', '// second'], ['// second', '// third'], ['// third', null]];
const sha = text => createHash('sha256').update(text).digest('hex');
const regions = markers.map(([from, to]) => {
  const a = from === null ? 0 : src.indexOf(from), b = to === null ? src.length : src.indexOf(to, a);
  return [from, to, sha(src.slice(a, b))];
});
const options = { file: 'js/models_kit.js' };

test('E10 unchanged pinned regions return no failures, including file boundaries', () => {
  assert.deepEqual(checkPinnedRegions(src, regions, options), []);
  assert.deepEqual(checkPinnedRegions(src, [], options), []);
});

test('E10 one changed byte names its region, lines, both hashes and re-pin procedure', t => {
  const changed = src.replace('beta', 'Beta'), failures = checkPinnedRegions(changed, regions, options);
  assert.equal(failures.length, 1);
  const failure = failures[0];
  assert.equal(failure.index, 2);
  assert.equal(failure.from, '// second'); assert.equal(failure.to, '// third');
  assert.deepEqual(failure.lines, [4, 5]);
  assert.equal(failure.expected, regions[2][2]);
  assert.equal(failure.actual, sha('// second\nBeta\n'));
  for (const part of ['region 2', '// second', '// third', 'lines 4–5', failure.expected, failure.actual, 'BASE.protected[2][2]', 'SAME commit', 'split the region', 'otherwise revert']) assert.ok(failure.message.includes(part), part);
  t.diagnostic(failure.message);
});

test('E10 a vanished marker is reported explicitly', () => {
  const failures = checkPinnedRegions(src.replace('// second', '// gone'), [regions[2]], options);
  assert.equal(failures.length, 1);
  assert.match(failures[0].message, /vanished marker "\/\/ second"/);
  assert.equal(failures[0].actual, null);
});
