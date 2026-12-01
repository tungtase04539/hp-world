import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateReachability,evaluateCoverage} from '../../../../tools/qa/nxj_talent_viewports.mjs';

const measured=()=>({rect:{left:10,top:100,right:210,bottom:144,width:200,height:44},
 viewport:{offsetLeft:0,offsetTop:0,width:390,height:844,scale:1},
 clips:[{clipX:true,clipY:true,rect:{left:0,top:80,right:390,bottom:800}}],rendered:true,disabled:false,
 hitTests:[[110,122],[13,103],[207,103],[13,141],[207,141]].map(([x,y])=>({x,y,within:true}))});

test('real measurements require visible bounds and all five native hit tests',()=>{
 const row=measured();assert.equal(evaluateReachability(row).actionable,true);
 row.hitTests[4].within=false;assert.equal(evaluateReachability(row).reachable,false);
 row.hitTests[4].within=true;row.clips.push({clipX:false,clipY:true,rect:{left:0,top:80,right:390,bottom:140}});
 assert.equal(evaluateReachability(row).fullyVisible,false);
});
test('nested scrolling can reveal controls, without changing disabled state',()=>{
 const row=measured();row.clips[0].rect.top=120;assert.equal(evaluateReachability(row).reachable,false);
 row.clips[0].rect.top=80;row.disabled=true;
 assert.equal(evaluateReachability(row).reachable,true);assert.equal(evaluateReachability(row).actionable,false);
});
test('visual viewport offsets clip a control even inside layout viewport',()=>{
 const row=measured();row.viewport.offsetTop=120;row.viewport.height=400;
 assert.equal(evaluateReachability(row).fullyVisible,false);
});
test('missing, nonfinite, empty and incomplete measurements fail closed',()=>{
 for(const row of [null,{missing:true},{...measured(),hitTests:[]},{...measured(),rendered:false},
  {...measured(),rect:{...measured().rect,width:0}},
  {...measured(),viewport:{...measured().viewport,scale:NaN}},
  {...measured(),clips:[{rect:{left:0,top:NaN,right:390,bottom:844}}]}])assert.equal(evaluateReachability(row).reachable,false);
});
test('missing solo mode or duplicate matrix row cannot pass through category coverage',()=>{
 const cases=['free','paid','paid-zero','unavailable-flag','unavailable-fee','unavailable-missing','soloV2','soloLegacy','legacy','legacy-unavailable'];
 const rows=['640x360','390x844','1280x800'].flatMap(viewport=>['vi','en'].flatMap(lang=>cases.map(id=>({id:`${viewport}-${lang}-${id}`,pass:true}))));
 assert.equal(evaluateCoverage(rows).pass,true);
 const missing=rows.filter(row=>row.id!=='390x844-en-soloV2');
 assert.equal(evaluateCoverage(missing).pass,false);
 assert.deepEqual(evaluateCoverage(missing).missing,['390x844-en-soloV2']);
 assert.equal(evaluateCoverage([...missing,rows[0]]).pass,false);
 rows[0].pass=false;assert.equal(evaluateCoverage(rows).pass,false);
});
