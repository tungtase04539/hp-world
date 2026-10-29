import test from 'node:test';
import assert from 'node:assert/strict';
import {cityxEnabled,cityxBudget,cityxSelect,cityxOwnsDetail} from '../js/cityx_policy.js';
import {createCityxLoader} from '../js/cityx_loader.js';
const tiles=Array.from({length:30},(_,i)=>({x:i,z:4,key:`${i},4`,triangles:20000,calls:8,bytes:2e6}));
const p={x:1400,z:1900},c={...p,y:8};
test('release is opt in; only the explicit flag enables CITYX',()=>{
  for(const s of ['', '?cityx=0','?cityx','?cityx=true','?other=1'])assert.equal(cityxEnabled(s),false);
  assert.equal(cityxEnabled('?cityx=1'),true);
});
test('all four independent tier budgets constrain selection; zoom retains HLOD',()=>{
  for(let tier=0;tier<4;tier++){
    const b=cityxBudget(tier),selected=cityxSelect(tiles,p,c,tier);
    assert.ok(selected.length<=b.cells);
    for(const k of ['triangles','calls','bytes'])assert.ok(selected.reduce((n,t)=>n+t[k],0)<=b[k]);
    assert.deepEqual(cityxSelect(tiles,p,{...c,y:1201},tier),[]);
    for(const k of ['triangles','calls','bytes'])assert.deepEqual(cityxSelect([{...tiles[0],[k]:b[k]+1}],p,c,tier),[]);
  }
});
test('camera can preload detail independently from player',()=>{
  const s=cityxSelect(tiles,{x:-10000,z:0},{x:9000,z:1800,y:30},2);
  assert.ok(s.some(t=>t.x===20));
});
test('complementary HLOD ownership never leaves a gap or double draws',()=>{
  for(let f=0;f<=1;f+=.01)for(let n=0;n<1;n+=.013){
    const detail=cityxOwnsDetail(f,n),hlod=n>=f;assert.equal(Number(detail)+Number(hlod),1);
  }
});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('load incrementally, publish complete cells only, unload and dispose exactly once',async()=>{
  let clock=0,steps=0,published=0,removed=0,disposed=0;
  const loader=createCityxLoader({tier:2,tiles,now:()=>clock,load:async()=>({}),
    build:function*(){try{for(let i=0;i<5;i++){steps++;clock+=1;yield;}return {value:{dispose(){disposed++;}},cost:{triangles:2,calls:1,bytes:10}};}finally{}},
    publish(){published++;},remove(k,v){removed++;v.dispose();}});
  loader.update(p,c);await flush();loader.pump();assert.equal(steps,2);assert.equal(published,0);
  loader.pump();loader.pump();assert.equal(published,1);
  loader.update(p,{...c,y:2000});assert.equal(removed,1);assert.equal(disposed,1);
  loader.dispose();loader.dispose();assert.equal(disposed,1);
});
test('stale requests cannot publish after camera changes; abort in-flight IO',async()=>{
  let resolve,signal,published=0;
  const loader=createCityxLoader({tier:2,tiles,load:(t,s)=>{signal=s;return new Promise(r=>resolve=r);},
    build:function*(){throw Error('stale build');},publish(){published++;},remove(){}});
  loader.update(p,c);await flush();loader.update(p,{...c,y:2000});assert.equal(signal.aborted,true);
  resolve({});await flush();loader.pump();assert.equal(published,0);assert.equal(loader.stats().resident,0);loader.dispose();
});
test('actual geometry exceeding estimate is disposed without hiding HLOD',async()=>{
  let disposed=0;
  const loader=createCityxLoader({tier:0,tiles,load:async()=>({}),build:function*(){return {value:{dispose(){disposed++;}},cost:{triangles:1e9,calls:1,bytes:1}};},
    publish(){assert.fail('over budget publication');},remove(){}});
  loader.update(p,c);await flush();loader.pump();assert.equal(disposed,1);assert.equal(loader.stats().resident,0);loader.dispose();
});
