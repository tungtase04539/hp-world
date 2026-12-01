// owner 20/11: D6 corridor section and central stair. Undo exact hunks only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import proof from './source_hunks.json' with {type:'json'};
import {canonical,digest} from '../integ2/census.mjs';
export const collisionHash=b=>digest(canonical({solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t)}));
export function beforeD6CORE1(source,file){
  const row=proof.files.find(r=>r.file===file);if(!row)return source;
  if(createHash('sha256').update(source).digest('hex')===row.baseSha256)return source;
  for(const h of row.blocks){
    assert.equal(source.split(h.after).length,2,'one reviewed D6CORE1 hunk: '+file);
    source=source.replace(h.after,()=>h.before);
  }
  return source;
}
