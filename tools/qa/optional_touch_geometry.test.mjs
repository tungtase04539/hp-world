import {test} from 'node:test';
import assert from 'node:assert/strict';
import {APPROACH_RADII,FINAL_WAYPOINT_TOLERANCE,assertQuestArrival} from './optional_touch_geometry.mjs';
test('every approach and final stopping error fits trusted four-metre authority',()=>{
 for(const radius of APPROACH_RADII)for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  const pose={x:(radius+FINAL_WAYPOINT_TOLERANCE)*Math.cos(a),z:(radius+FINAL_WAYPOINT_TOLERANCE)*Math.sin(a)};
  assert.ok(assertQuestArrival({x:0,z:0},pose)<4);
 }
});
test('rejects the observed 4.18m arrival and nonfinite poses before sending intent',()=>{
 assert.throws(()=>assertQuestArrival({x:40,z:54},{x:44.1681,z:54.2984}));
 assert.throws(()=>assertQuestArrival({x:0,z:0},{x:NaN,z:0}));
});
