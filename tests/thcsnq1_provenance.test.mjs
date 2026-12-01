import {beforeHvt1World} from './hvt1_oracles.mjs';
import {beforeRoadclear3} from '../tools/qa/roadclear/roadclear3_provenance.mjs'; // ROADCLEAR3
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');

// THCSNQ1 / owner tasks 1–2: six added world lines and one tree-fit argument are the missing default hook
// and campus claim. Undoing ONLY those additions recovers the pinned live base.
// Historical Do Son boot pins intentionally stay historical; no blind re-pin.
import { beforeThcsnq1World, THCSNQ1_WORLD_ADDITIONS } from './thcsnq1_oracles.mjs';
test('THCSNQ1 school re-pin is exactly the reviewed gate/frontage delta from the live base',()=>{
  const delta=JSON.parse(read('tests/thcsnq1_pin_delta.json')), source=read('js/lm/thcsnq.js');
  const approved='6ec89ab56bce5488f1b31c79a6ed8002d739f56fc1fdffc26bd0ab6acd30ebdb';
  assert.equal(delta.approved,approved);
  assert.equal(sha(source),delta.current);
  assert.equal(read('tests/pages/rgclean3j_slice.test.mjs').match(/"js\/lm\/thcsnq\.js": "([0-9a-f]{64})"/)?.[1],delta.current);
  const undo=input=>{
    for(const {after,before} of [...delta.changes].reverse()){
      assert.equal(input.split(after).length,2,'each reviewed block occurs exactly once');
      input=input.replace(after,()=>before);
    }
    assert.equal(sha(input),approved,'no unreviewed byte differs from the pinned live base');
  };
  undo(source);
  for(const {after} of delta.changes)assert.throws(()=>undo(source.replace(after,after+after)),{code:'ERR_ASSERTION'});
  assert.throws(()=>undo(source+'\n// unrelated mutation\n'),{code:'ERR_ASSERTION'});
});
test('THCSNQ1 live world equals pinned 57cb59fe plus exactly the seven reviewed hook changes',()=>{
  let source=beforeHvt1World(read('js/world.js')); // HVT1: exact two-addition proof in hvt1_world_provenance.test.mjs.
  assert.equal(sha(source),'12ff0eb4f64c78f1fb5b6e203e24fc5facc223d000451d77ff76d30852f03eea');
  for (const added of THCSNQ1_WORLD_ADDITIONS) assert.throws(()=>beforeThcsnq1World(source.replace(added,added+' '+added)),{code:'ERR_ASSERTION'});
  source=beforeThcsnq1World(source);
  assert.equal(sha(source),'00bb1b32caca3760e2c439be86a67c85d4ae88a470230c63ac2c9c69dd3e3fa0','approved live base world blob');
});
test('THCSNQ1 leaves other school producers, generated map, road/sidewalk and main line pins unchanged',()=>{
  const pins={
    'js/lm/thcstp.js':'9a8c7483aadee95509f2204f2dc98d804fd3d0e200e15ebf2774308dff7764d8',
    'js/lm/school_kit.js':'794826a93d3c594accd74447854a6d26f0597a2a1ce2c579d0efe02478ae3ace',
    'js/schools/data.js':'0f40669567ea60e0c673265e65feec6ae3d51d316bd9ebbba6ac053415418c34',
    'js/schools/index.js':'65d03687c8d3a03320839d61291f541557d226c9b4646d9bd3b0979b143dcd24',
    'js/mapdata.js':'863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7',
    'js/landmark_polys.js':'1a8b98450d17f42e202605efd997670275fa637acbbfd59504926f9740534d75',
    'js/roadnet.js':'c720fd240cf1d06eac9dffafc93a61f408588c2b7ba5777c2167efec1dacee2d',
    'js/xsection.js':'b720b65994a2ff392bb9d8bb7aa79f8d6f45ef21182924fd14cf80c2d70d6587',
  };
  // ROADCLEAR3 owner decision: close road-ribbon seams; retain this historical pin via exact-hunk provenance.
  for(const [file,pin]of Object.entries(pins))assert.equal(sha(beforeRoadclear3(read(file),file)),pin,file);
  assert.equal(read('js/main.js').split('\n').length-1,1798);
});
