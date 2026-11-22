import assert from 'node:assert/strict';
import hunks from './npc4_hunks.json' with {type:'json'};
export function beforeNpcMeshy7(source){
  for(const {before,after} of hunks){
    assert.equal(source.split(after).length,2,'exactly one reviewed NPCMESHY7 hunk');
    source=source.replace(after,()=>before);
  }
  return source;
}
