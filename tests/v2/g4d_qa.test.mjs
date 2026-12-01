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
test('G4d QA rejects scrolling, missing or clipped bread gauges',()=>{
 const word=(x,y,w)=>({x,y,w,h:14,scrollW:w,clientW:w,scrollH:14,clientH:14});
 const base={model:{jobId:'banh_mi_que'},boxes:[{selector:'.food-work',x:12,y:254,w:366,h:410},
  {selector:'.food-gauges',x:12,y:158,w:366,h:52,scrollW:364,clientW:364,scrollH:50,clientH:50,contrast:7,opaque:true}],
  gauges:[{id:'pips',x:19,y:161,w:352,h:21,word:word(35,161,336)},
   {id:'zones',x:19,y:185,w:172,h:21,word:word(35,185,156)},
   {id:'coverage',x:199,y:185,w:172,h:21,word:word(215,185,156)}],budget:{ok:true}};
 assert.equal(assertG4dLayout(base,390,844),true);
 const scrolling=structuredClone(base);scrolling.boxes[1].scrollW=434;assert.throws(()=>assertG4dLayout(scrolling,390,844),/scrolling/);
 const vertical=structuredClone(base);vertical.boxes[1].scrollH=58;assert.throws(()=>assertG4dLayout(vertical,390,844),/scrolling/);
 const missing=structuredClone(base);missing.gauges.pop();assert.throws(()=>assertG4dLayout(missing,390,844),/missing bread gauge/);
 const clipped=structuredClone(base);clipped.gauges[2].word.scrollW=200;assert.throws(()=>assertG4dLayout(clipped,390,844),/clipped gauge word coverage/);
});
test('G4d shooter uses helper CLI and CDP, one browser, unchanged G4b stage',()=>{
 const source=fs.readFileSync(new URL('../../tools/qa/g4d_shots.mjs',import.meta.url),'utf8');
 assert.match(source,/connectOverCDP/);assert.match(source,/game-shot\.mjs/);assert.doesNotMatch(source,/chromium\.launch\s*\(/);
 assert.doesNotMatch(source,/writeFileSync\([^\n]*g4b_stage\.html/);
});
