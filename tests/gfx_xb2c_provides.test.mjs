import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { brandHits } from '../tools/ci_brand_grep.mjs';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');

test('XB2c provides the staged runtime, worker and cache exports', () => {
  const rows = [
    ['js/gfx/kits/runtime.js', /export function kitsOn\(/],
    ['js/gfx/kits/runtime.js', /export (?:async )?function prepareKits\(/],
    ['js/gfx/kits/runtime.js', /export function kitsTick\(/],
    ['js/gfx/kits/runtime.js', /export function kitsLibrary\(/],
    ['js/gfx/kits/runtime.js', /export function kitsState\(/],
    ['js/gfx/kits/cache.js', /export (?:async )?function openKitCache\(/],
    ['js/gfx/kits/worker.js', /(onmessage|addEventListener\(\s*['"]message)/],
    ['docs/gfx/XB2_KITS.md', /## Runtime/],
  ];
  for (const [file, pattern] of rows) assert.match(read(file), pattern, file);
  assert.equal(brandHits(read('js/gfx/kits/runtime.js')).length, 0);
  assert.equal(brandHits(read('js/gfx/kits/worker.js')).length, 0);
});

test('XB2c new modules have no forbidden browser/runtime imports at module scope', () => {
  for (const file of ['js/gfx/kits/runtime.js', 'js/gfx/kits/worker.js', 'js/gfx/kits/cache.js']) {
    const source = read(file);
    assert.doesNotMatch(source, /\beval\s*\(|new\s+Function\s*\(/, file);
    assert.doesNotMatch(source, /(?:from|import\s*\()\s*['"]three['"]/, file);
  }
  const worker = read('js/gfx/kits/worker.js');
  assert.doesNotMatch(worker, /(?:from|import\s*\()\s*['"](?:\.\.\/)+materials\/(?:library|shared)\.js/);
});

// The stop rule requires live hooks to be removed when OFF identity is unproven.
test('XB2c integration Provides remain pending after hook rollback',{todo:'Live hooks reverted: OFF pixel identity and the main.js Start barrier remain open'},()=>{
 assert.ok(/from ['"]\.\/gfx\/kits\/runtime\.js['"]/.test(read('js/citygen.js')),'citygen runtime import');
 assert.ok(/kitsTick\(/.test(read('js/world.js')),'world kitsTick hook');
});
