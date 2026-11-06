import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

test('G4f stage is an isolated real runner/kit composition with event-only finish transport',()=>{
  const file=new URL('../../tools/qa/g4f_stage.html',import.meta.url);assert.equal(existsSync(file),true,'missing G4f isolated integration stage');
  const text=readFileSync(file,'utf8');
  for(const path of ['js/jobs4/runner.js','js/ui/v2kit.js','js/jobs4/food/presentation.js','js/jobs4/food/index.js'])assert.ok(text.includes(path),path);
  assert.match(text,/transport/);assert.match(text,/finish/);assert.match(text,/onResult/);assert.match(text,/textContent/);assert.doesNotMatch(text,/js\/main\.js|localStorage|setInterval/);
});
test('G4f shooter CLI supports installed helper and output paths without opening a second browser',()=>{
  const file=new URL('../../tools/qa/g4f_shots.mjs',import.meta.url);assert.equal(existsSync(file),true,'missing G4f shooter CLI');
  const r=spawnSync(process.execPath,[file.pathname,'--help'],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/--out/);assert.match(r.stdout,/--helper/);
  const s=readFileSync(file,'utf8');assert.match(s,/connectOverCDP/);assert.doesNotMatch(s,/chromium\.launch|video:|tracing\.start/);
});
