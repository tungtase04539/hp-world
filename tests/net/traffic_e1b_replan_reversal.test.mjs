import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,traverse} from './traffic_e1b_replan_fixture.mjs';

test('E1b (a): an old walker keeps the continuation at a pass-through node',{todo:"V2 rejected: headline (15,3,3,2) lock.max 74.50→98.40",skip:'Rejected repair; executable BASE and variant assertions are retained in evidence/e1b/tests and rejected patches'},()=>{
  const f=setup('passThrough');
  try{
    const {traffic:t}=f,n=t.graph.nodes[t.graph.edges[0].b];
    assert.equal(n.out.length,2);
    assert.equal(t.junctionControl.controls.has(0),false);
    assert.equal(t.junctionControl.walkControls.has(0),false);
    const result=traverse(f);
    assert.ok(f.a.replanAt>0,'the original walker retry clock still runs');
    assert.equal(result.reversalChoice,false,'vehicle replan must not replace the continuation with a reversal');
    assert.equal(result.edge,1,'walker reaches the continuation');
    assert.equal(result.dir,0);
  }finally{f.close();}
});

test('E1b (b): an old walker never replans to a reversal at a T-stem corner',{todo:"V1 rejected: harness (1,25) max 1209.10→1582.55",skip:'Rejected repair; executable BASE and variant assertions are retained in evidence/e1b/tests and rejected patches'},()=>{
  const f=setup('corner');
  try{
    assert.equal(f.traffic.graph.nodes[f.traffic.graph.edges[0].b].out.length,3);
    assert.ok(f.traffic.junctionControl.controls.has(0)||f.traffic.junctionControl.walkControls.has(0));
    const result=traverse(f);
    assert.ok(f.a.replanAt>0,'the original walker retry clock still runs');
    assert.equal(result.reversalChoice,false,'vehicle replan must not replace the pavement turn with a reversal');
    assert.notEqual(result.edge,0,'walker takes the pavement branch');
  }finally{f.close();}
});

test('E1b (c): an old walker still replans between non-reversal branches at a four-way junction',()=>{
  const f=setup('fourWay');
  try{
    const original={e:1,dir:0,cos:1,side:0};f.a.next=original;
    f.step();
    assert.ok(f.a.replanAt>0,'existing retry bookkeeping still runs');
    assert.notEqual(f.a.next,original);
    assert.equal(f.a.next.e,3,'only other same-pavement branch remains eligible');
    assert.equal(f.a.next.dir,0);
  }finally{f.close();}
});

test('E1b (d): the first route choice still reverses at a true dead end',()=>{
  const f=setup('deadEnd');
  try{
    assert.equal(f.traffic.graph.nodes[f.traffic.graph.edges[0].b].out.length,1);
    const result=traverse(f);
    assert.equal(result.edge,0);assert.equal(result.dir,1);
    assert.deepEqual(f.a.prev,{e:0,dir:0});
  }finally{f.close();}
});
