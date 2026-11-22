import { beforeDriveMain } from '../tools/qa/drive2/main_delta.mjs';
import assert from 'node:assert/strict';
import proof from '../tools/qa/spawn1/provenance.json' with {type:'json'};
// SPAWN1 owner decision: only the in-place fallback expression at line 408 changes.
export function beforeSPAWN1(source,file) {
  if (file !== proof.file) return source;
  if (source.includes('const resolveAll = (p, r = 0.45, vehicle)')) source = beforeDriveMain(source);
  for (const block of proof.blocks) {
    assert.equal(source.split(block.after).length,2,'one reviewed SPAWN1 block: '+file);
    source=source.replace(block.after,()=>block.before);
  }
  return source;
}
