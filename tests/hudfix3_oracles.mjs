import assert from 'node:assert/strict';
import proof from '../tools/qa/hudfix3/source_hunks.json' with {type:'json'};
export function beforeHUDFIX3(source,file){
  const row=proof.files.find(row=>row.file===file);if(!row)return source;
  for(const block of row.blocks){
    assert.equal(source.split(block.after).length,2,'one exact HUDFIX3 hunk: '+file);
    source=source.replace(block.after,()=>block.before);
  }
  return source;
}
