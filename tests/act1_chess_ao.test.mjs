import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoardAO} from '../js/act3d/board-lighting.js';
import {AO} from '../js/post.js';
test('ACT1 chess AO halves the prior smudge lease and restores exact external ownership',()=>{
  const before=AO.persp.strength;
  try{for(const tier of [0,1,2,3]){
    AO.persp.strength=.731;const lease=createBoardAO(tier);lease.gameChanged('chess');const applied=AO.persp.strength;
    assert.equal(applied,tier>=2?.731*.12:.731);lease.gameChanged('chess');assert.equal(AO.persp.strength,applied);
    lease.gameChanged('xiangqi');assert.equal(AO.persp.strength,.731);lease.gameChanged('chess');lease.dispose();assert.equal(AO.persp.strength,.731);
    lease.gameChanged('chess');AO.persp.strength=.811;lease.dispose();assert.equal(AO.persp.strength,.811);
  }}finally{AO.persp.strength=before;}
});
