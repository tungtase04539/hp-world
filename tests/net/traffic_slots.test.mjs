import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_fixture.mjs';

test('same approach shares preserved lateral order but serializes crossing slots',()=>{
  const {jc,west,east}=setup();
  const a={approach:west^1,next:east,entryLat:1,slot:{lane:0,lat:1}};
  const b={...a,entryLat:3,slot:{lane:1,lat:3}};
  assert.equal(jc.movementConflict(a,b),false);
  b.slot.lat=.5;assert.equal(jc.movementConflict(a,b),true);
  b.slot.lat=1.2;assert.equal(jc.movementConflict(a,b),true);
});
