import test from 'node:test';
import assert from 'node:assert/strict';
import { createGovernor, DEMOTION_KEY, readDemotion } from '../js/gfx/governor.js';

test('governor requires ten uninterrupted seconds at floor, GPU bound; never promotes or changes cap', () => {
  let at=0; const saved=new Map();
  const g=createGovernor({ profile:'T2M',gpu:'adapter',now:()=>at,storage:{setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)} });
  const bad={scale:.5,floor:.5,overBudget:true,cpuBound:false};
  g.push(bad); at=9900; g.push(bad); assert.equal(g.profile,'T2M');
  at=10000; g.push({...bad,cpuBound:true}); at=11000; g.push(bad);
  at=20900; g.push(bad); assert.equal(g.profile,'T2M');
  at=21000; g.push(bad); assert.equal(g.profile,'T1'); assert.equal(g.demoted,true);
  at=90000; g.push({scale:1,floor:.5,overBudget:false,cpuBound:false}); assert.equal(g.profile,'T1');
  assert.equal('frameCap' in g,false);
  assert.deepEqual(JSON.parse(saved.get(DEMOTION_KEY)),{demoted:true,gpu:'adapter',at:21000});
  assert.equal(readDemotion({getItem:k=>saved.get(k)},'adapter').demoted,true);
  assert.equal(readDemotion({getItem:k=>saved.get(k)},'other'),null);
});
test('only T2M demotes; T1 exposes overBudgetAtFloor; interruption resets the streak', () => {
  let at=0;const bad={scale:.5,floor:.5,overBudget:true,cpuBound:false};
  for(const profile of ['T3','T2','T1','T0']) {
    const g=createGovernor({profile,now:()=>at});g.push(bad);at+=20000;g.push(bad);
    assert.equal(g.profile,profile);assert.equal(g.overBudgetAtFloor,profile==='T1');
    g.push({...bad,cpuBound:true});
    assert.equal(g.overBudgetAtFloor,profile==='T1'); // HUD reports exhaustion even when fewer pixels cannot help.
  }
  const g=createGovernor({profile:'T2M',now:()=>at,storage:{setItem(){throw Error('denied');}}});
  g.push(bad);at+=9000;g.push({...bad,scale:.6});at+=1000;g.push(bad);at+=9900;g.push(bad);assert.equal(g.profile,'T2M');
  at+=100;g.push(bad);assert.equal(g.profile,'T1');
});
