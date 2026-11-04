import test from 'node:test';
import assert from 'node:assert/strict';
import {crossingFixture} from '../../tools/qa/cd10/cd12a_fixture.mjs';

// Investigation control, deliberately passes BASE: measured court waits are <= C.
// Do not turn this into failing-first proof for an unreproduced host observation.
for(const heading of [[-1,1],[1,-1]])test(`real Phố Ga court ${heading} keeps the exact full-cycle turnback`,t=>{
  const f=crossingFixture([670.1,24.9],1529542322,heading),{a,c,e,jc,routes}=f;
  t.after(()=>f.dispose());assert.ok(jc.walkTurnbackBoxes.has(c.j));
  const corner=routes.find(n=>Math.abs(n.turn)>.5);assert.ok(corner);
  Object.assign(a,{next:routes.find(n=>n.cos>.7),side:Math.sign(corner.turn),latCur:Math.sign(corner.turn)*4,
    rb:7,s:e.L-7.9,lat01:.4,crossDone:false});
  f.position();jc.safeToCross=()=>false;const original={dir:a.dir,s:a.s,x:a.x,z:a.z,lat:a.latCur};
  for(let frame=0;frame<1200;frame++){
    assert.equal(f.tick(frame*.05),true);assert.equal(a.dir,original.dir);assert.equal(a.s,original.s);
  }
  f.tick(60);
  assert.equal(a.dir,original.dir^1);assert.equal(a.s,e.L-original.s);
  assert.equal(a.x,original.x);assert.equal(a.z,original.z);assert.equal(a.latCur,-original.lat);
  assert.equal(jc.state.get(c.j).pedestrians.size,0);
});
