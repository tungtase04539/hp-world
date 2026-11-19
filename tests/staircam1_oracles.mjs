import assert from 'node:assert/strict';
import proof from '../tools/qa/staircam/provenance.json' with {type:'json'};
// int/ship7 (20/11): STAIRCAM1's own reviewed blocks (tools/qa/staircam/provenance.json, also proven by
// tests/staircam1_provenance.test.mjs), reusable by other branches' provenance tests on the merged line.
export function beforeStaircam1(source,file){
 const row=proof.files.find(r=>r.file===file);assert.ok(row,'STAIRCAM1 has reviewed blocks for '+file);
 for(const block of row.blocks){
  assert.equal(source.split(block.after).length,2,'exactly one reviewed STAIRCAM1 block: '+file);
  source=source.replace(block.after,()=>block.before);
 }
 return source;
}
// The bake-registry row STAIRCAM1 added to js/gfx/street_qa/plans.js (js/footprints.js imports js/cam_stairs.js).
export const STAIRCAM1_REGISTRY_ROW='  "js/cam_stairs.js", // STAIRCAM1: imported by js/footprints.js, so it is a static bake-world input.\n';
