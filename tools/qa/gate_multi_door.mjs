import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
import {createFootprints,spawnPointFree} from '../../js/shared/footprints.js';
const g=await openGame({port:11360,quality:'lite',extra:'&solo=1'});
try{
 const places=await g.pg.evaluate(()=>__hp.interior.places),fp=createFootprints();
 const door=places.find(p=>p.kind==='shop'&&spawnPointFree(fp,p.x,p.z));
 assert.ok(door,'No live rendered doorway admits an unchanged returning-character spawn');assert.deepEqual(g.errors,[]);
 fs.writeFileSync('phaseD/c2/gate-multi-evidence/door.json',JSON.stringify({door,errors:g.errors,method:'rendered live doorway intersected with server spawnPointFree; no relocation or authority bypass'},null,2));
}finally{await g.close();}
