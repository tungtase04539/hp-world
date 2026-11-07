import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('G6f smoke owns one browser, uses unchanged diag through a launch-only loader and visits real-kit all6',()=>{
 const source=fs.readFileSync(new URL('../../tools/qa/g6f_boot_smoke.mjs',import.meta.url),'utf8');
 assert.equal((source.match(/chromium\.launch\(/g)||[]).length,1);
 assert.match(source,/tools\/qa\/launch\.mjs/);
 assert.match(source,/tools\/diag\.mjs/);
 assert.match(source,/connectOverCDP/);
 assert.match(source,/close:async\(\)=>\{\}/);
 assert.match(source,/mountServiceJob/);
 assert.match(source,/createV2Kit/);
 assert.match(source,/base-off/);assert.match(source,/final-off/);assert.match(source,/final-on/);
 assert.doesNotMatch(source,/expectedFixtureOnly|herokit: không đọc/);
});
