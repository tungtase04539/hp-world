import assert from 'node:assert/strict';
import hunks from './hvtturn2_source_hunks.json' with {type:'json'};
export {hunks};
// int/ship7 (20/11): other branches' provenance tests share js/footprints.js with HVTTURN2.
// Undo exactly HVTTURN2's four reviewed hunks (each present once) so they can require their own pinned base underneath.
export function beforeHvtturn2(source,file='js/footprints.js'){
 assert.equal(hunks[file].chunks.length,4,'four reviewed HVTTURN2 hunks: '+file);
 for(const [added,old] of hunks[file].chunks){
  assert.equal(source.split(added).length,2,'one reviewed HVTTURN2 hunk: '+file);
  source=source.replace(added,()=>old);
 }
 return source;
}
