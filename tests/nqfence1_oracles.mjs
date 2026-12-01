import assert from 'node:assert/strict';
import pins from './nqfence1_tree_preservation.json' with {type:'json'};
// int/ship7 (20/11): NQFENCE1 removes the generic building supports that intruded on the school lot, so six
// boundary-adjacent trees get a new canopy fit (same trunk, species, height, order, count). Older tree pins
// (HVT1, THCSNQ1) restore exactly those recorded fields first; tests/nqfence1_tree_preservation.test.mjs pins
// both the reviewed final records and the base they restore to.
const FIT_FIELDS=new Set(['cs','ox','oz','tiltX','tiltZ','sq','snx','snz','zx','zz','fd','Rf','wox','woz','amp','wallTilt']);
export function beforeNqfence1Trees(records,tier){
 const pin=pins.tiers[tier];assert.ok(pin,'NQFENCE1 tree pin for tier '+tier);
 assert.equal(pins.base,'32ef7417e4f04e4e05337fb98557b674cb937056');assert.equal(pin.edits.length,6);assert.equal(records.length,pin.count);
 const restored=records.map(r=>({...r}));
 for(const edit of pin.edits){
  const matches=restored.filter(r=>r.x===edit.x&&r.z===edit.z&&r.src===edit.src);assert.equal(matches.length,1,'one NQFENCE1 refit tree at its unchanged trunk');
  for(const key of [...Object.keys(edit.before),...edit.beforeAbsent])assert.ok(FIT_FIELDS.has(key),'only canopy-fit fields are restored');
  Object.assign(matches[0],edit.before);for(const key of edit.beforeAbsent)delete matches[0][key];
 }
 return restored;
}
// The bake-registry row NQFENCE1 added to js/gfx/street_qa/plans.js.
export const NQFENCE1_REGISTRY_ROW='  "js/lot_clearance.js", // NQFENCE1: lot exclusion is a static bake input.\n';
