import test from 'node:test';
import assert from 'node:assert/strict';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { PerspectiveCamera, Vector2 } from 'three';
import { registerBloomWarm, listWarm, warmAll } from '../js/gfx/warmup.js';

test('core registers every night bloom kernel before Start, on its real post target', async () => {
  const bloom=new UnrealBloomPass(new Vector2(64,36)),camera=new PerspectiveCamera();
  const remove=registerBloomWarm({id:'test-night-bloom',bloomPass:bloom});
  let target='previous';const postRT={name:'post'},seen=[];
  try {
    const entries=listWarm().filter(e=>e.id.startsWith('test-night-bloom.'));
    assert.equal(entries.length,8);
    assert.deepEqual(entries.slice(1,6).map(e=>e.material.defines.KERNEL_PAIRS),[3,5,7,9,11]);
    const renderer={getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},compileAsync:async scene=>{
      assert.equal(target,postRT);seen.push(scene.children[0].material);
    }};
    await warmAll(renderer,camera,{profile:'T1',postRT});assert.equal(seen.length,0);
    await warmAll(renderer,camera,{profile:'T3',postRT});
    assert.deepEqual(seen,[bloom.materialHighPassFilter,...bloom.separableBlurMaterials,bloom.compositeMaterial,bloom.blendMaterial]);
    assert.equal(target,'previous');
  } finally { remove();remove();bloom.dispose(); }
  assert.equal(listWarm().some(e=>e.id.startsWith('test-night-bloom.')),false);
});
