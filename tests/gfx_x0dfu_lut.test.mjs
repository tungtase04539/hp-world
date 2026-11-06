import test from 'node:test';
import assert from 'node:assert/strict';
import { createLutDriver, bakeLut, selectKeys, blendGrades } from '../js/gfx/lut.js';
import { LUT_DATA } from '../js/gfx/lut_data.js';

test('one-tap slice counts a partial layer and resumes within four touched z-layers', () => {
  let limited=false,probes=0;
  const now=()=>limited?(probes++<2?0:2):0;
  const d=createLutDriver({data:LUT_DATA,taps:1,now});
  try {
    const input={hours:12,sunEl:64.6425,weather:'clear',gameDtHours:1};
    const front=d.textures.a;
    d.update(input);
    limited=true;
    const partial=d.slice();
    assert.equal(partial.voxels,8);
    assert.equal(partial.layers,1,'the eight written voxels touch one z-layer');
    assert.equal(d.textures.a,front);
    limited=false;
    let voxels=partial.voxels,slices=1;
    while(d.pending&&slices++<32) {
      const s=d.slice();
      assert.ok(s.layers>0&&s.layers<=4,JSON.stringify(s));
      assert.ok(s.voxels<=4*32*32);
      voxels+=s.voxels;
      if(d.pending)assert.equal(d.textures.a,front);
    }
    assert.equal(d.pending,false);
    assert.equal(voxels,32**3,'every voxel is baked exactly once across partial slices');
    const pair=selectKeys(LUT_DATA,input);
    assert.deepEqual(d.textures.a.image.data,bakeLut(blendGrades(pair.a.grade,pair.b.grade,pair.t)));
  } finally { d.dispose(); }
});
