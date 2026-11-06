import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const files=['js/shared/v2/jobs/food/nem_cua_be.js','js/shared/v2/jobs/food/ca_phe.js','js/jobs4/food/nem_cua_be.js','js/jobs4/food/ca_phe.js'];
test('G4e lazy pair has no external runtime imports and no import side effects',async()=>{
  for(const f of files)assert.ok(fs.readFileSync(f,'utf8').length>100,f);
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
  for(const f of [...walk('js'),...walk('server/src'),'index.html']){
    if(files.includes(f)||!/\.(?:m?js|html)$/.test(f))continue;
    const s=fs.readFileSync(f,'utf8');assert.doesNotMatch(s,/(?:import|export)[^;\n]*(?:food\/(?:nem_cua_be|ca_phe)\.js)/,f);
  }
  const globals=Reflect.ownKeys(globalThis);for(const f of files)await import(new URL('../../'+f,import.meta.url));assert.deepEqual(Reflect.ownKeys(globalThis),globals);
  for(const f of files.slice(0,2))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\b(?:window|document|localStorage|fetch|setTimeout|setInterval|requestAnimationFrame)\b|node:|Date\.now|Math\.random/,f);
  for(const f of files.slice(2))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\b(?:fetch|localStorage|requestAnimationFrame|setInterval|setTimeout)\s*\(/,f);
  const source=fs.readFileSync('tools/qa/g4e_shots.mjs','utf8');assert.match(source,/game-shot\.mjs/);assert.match(source,/connectOverCDP/);assert.doesNotMatch(source,/chromium\.launch\s*\(/);
  assert.ok(execFileSync(process.execPath,['--check','tools/qa/g4e_shots.mjs']).length===0);
});
