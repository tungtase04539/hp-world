import test from 'node:test';
import assert from 'node:assert/strict';
import {updateActorBatch} from '../js/npc4_batch.js';

const attribute=itemSize=>({itemSize,updateRanges:[],version:0,
  clearUpdateRanges(){this.updateRanges.length=0;},addUpdateRange(start,count){this.updateRanges.push({start,count});},
  set needsUpdate(value){if(value)this.version++;}});

test('batch upload restores the entire active prefix after empty, shrinking and growing populations',()=>{
  const mesh={visible:true,instanceMatrix:attribute(16),instanceColor:attribute(3)},custom={atlas:attribute(2),shirt:attribute(3)};
  for(const count of [0,12,2,0,24,1]){
    updateActorBatch(mesh,count,custom);
    assert.equal(mesh.visible,true);assert.equal(mesh.count,count);
    if(count)for(const attr of [mesh.instanceMatrix,mesh.instanceColor,...Object.values(custom)])assert.deepEqual(attr.updateRanges,[{start:0,count:count*attr.itemSize}]);
  }
});

test('empty batches do not dirty buffers and optional colours/attributes are supported',()=>{
  const matrix=attribute(16),mesh={visible:true,instanceMatrix:matrix,instanceColor:null};
  updateActorBatch(mesh,0);assert.equal(matrix.version,0);
  updateActorBatch(mesh,3);assert.equal(matrix.version,1);assert.deepEqual(matrix.updateRanges,[{start:0,count:48}]);
  updateActorBatch(mesh,0);assert.equal(matrix.version,1);assert.equal(mesh.visible,true);
});
