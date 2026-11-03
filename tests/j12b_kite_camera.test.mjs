import {test} from 'node:test';
import assert from 'node:assert/strict';
import {kiteCameraYaw} from '../js/hobby/kite_camera.js';

test('camera keeps the nine-metre boom while choosing a clear side of a nearby trunk',()=>{
  const x=144,z=54,distance=9*Math.cos(.12),yaw=.7;
  const tx=x+Math.sin(yaw)*distance,tz=z+Math.cos(yaw)*distance;
  const blocked=(cx,cz,r)=>Math.hypot(cx-tx,cz-tz)<r+.55;
  const safe=kiteCameraYaw(x,z,yaw,distance,blocked);
  const cx=x+Math.sin(safe)*distance,cz=z+Math.cos(safe)*distance;
  assert.ok(Math.abs(safe-yaw)<=Math.PI/2);
  assert.equal(blocked(cx,cz,3.5),false);
  assert.ok(Math.abs(Math.hypot(cx-x,cz-z)-distance)<1e-12);
});

test('clear views retain their angle; a completely blocked arc has a stable finite fallback',()=>{
  for(const yaw of [-3,-.2,0,1.4,4]){
    assert.equal(kiteCameraYaw(0,0,yaw,9,()=>false),yaw);
    assert.equal(kiteCameraYaw(0,0,yaw,9,()=>true),yaw);
  }
});
