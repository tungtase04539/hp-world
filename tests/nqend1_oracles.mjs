// NQEND1: exact reviewed source delta from owner-pinned live base ff5fc93b148387af7e0b5af52a9be27516d7a7b7.
import assert from 'node:assert/strict';
import rows from './nqend1_source_hunks.json' with {type:'json'};
import {beforeNQROOMS2} from '../tools/qa/nqrooms2/oracles.mjs'; // NQROOMS2: undo only its approved source hunks first.
import {beforeNQPASS1} from './nqpass1_oracles.mjs'; // NQPASS1: exact additive passage/closure provenance.
export function beforeNQEND1(source,file){
  source=beforeNQPASS1(source,file);
  source=beforeNQROOMS2(source,file);
  const row=rows.find(r=>r.file===file);if(!row)return source;
  for(const h of row.blocks){assert.equal(source.split(h.after).length,2,'one reviewed NQEND1 hunk: '+file);source=source.replace(h.after,()=>h.before);}
  return source;
}
