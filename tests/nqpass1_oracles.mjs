import assert from 'node:assert/strict';
import proof from './nqpass1_source_additions.json' with {type:'json'};
// NQPASS1 owner mandate: a ground passage, its camera envelope and three
// visible closures. Older provenance checks still authenticate their own bytes.
export function beforeNQPASS1(source,file){
  if(file!==proof.file)return source;
  for(const addition of proof.additions){
    assert.equal(source.split(addition).length,2,'one reviewed NQPASS1 addition');
    source=source.replace(addition,'');
  }
  return source;
}
