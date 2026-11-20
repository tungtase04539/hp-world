// NQROOMS2: undo each exact approved hunk before older source-provenance checks.
import assert from 'node:assert/strict';
import proof from './source_hunks.json' with {type:'json'};
export function beforeNQROOMS2(source,file){
  const row=proof.files.find(r=>r.file===file);if(!row)return source;
  for(const h of row.blocks){
    assert.equal(source.split(h.after).length,2,'one reviewed NQROOMS2 hunk: '+file);
    source=source.replace(h.after,()=>h.before);
  }
  return source;
}
