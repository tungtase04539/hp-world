import assert from 'node:assert/strict';
import hunks from './hvtlamp1_source_hunks.json' with {type:'json'};
export {hunks};
export function beforeHvtlamp(source,file='js/bridges.js'){
 for(const [added,old] of hunks[file].chunks){
  assert.equal(source.split(added).length,2,'one reviewed HVTLAMP1R hunk: '+file);
  source=source.replace(added,old);
 }
 return source;
}
