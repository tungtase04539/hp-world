import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assertG4dLayout} from '../../tools/qa/g4d_shots.mjs';

test('G4d QA layout enforces work exclusion, hit areas and counter budgets',()=>{
 const base={boxes:[{selector:'.food-work',x:150,y:84,w:544,h:238},{selector:'.food-control',id:'R1',x:762,y:92,w:56,h:56,contrast:7,opaque:true}],budget:{ok:true}};
 assert.equal(assertG4dLayout(base,844,390),true);
 const overlap=structuredClone(base);overlap.boxes[1].x=200;assert.throws(()=>assertG4dLayout(overlap,844,390),/overlap/);
 const small=structuredClone(base);small.boxes[1].w=30;assert.throws(()=>assertG4dLayout(small,844,390),/target/);
 const budget=structuredClone(base);budget.budget.ok=false;assert.throws(()=>assertG4dLayout(budget,844,390),/budget/);
});
test('G4d shooter uses helper CLI and CDP, one browser, unchanged G4b stage',()=>{
 const source=fs.readFileSync(new URL('../../tools/qa/g4d_shots.mjs',import.meta.url),'utf8');
 assert.match(source,/connectOverCDP/);assert.match(source,/game-shot\.mjs/);assert.doesNotMatch(source,/chromium\.launch\s*\(/);
 assert.doesNotMatch(source,/writeFileSync\([^\n]*g4b_stage\.html/);
});
