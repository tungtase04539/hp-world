import {buildLayout} from '../nqcampus/layout_probe.mjs';
import {createHash} from 'node:crypto';
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const rows=[];
for(const root of [process.argv[2],undefined]){
 const b=await buildLayout(root),terraces=structuredClone(b.pend.terraces);for(const t of terraces){delete t.stairCameras;if(t.walls)t.walls=t.walls.filter(w=>!w.stairHall);}
 rows.push({root:root??'branch',tier:b.k.tier,triangles:[...b.buffers.values()].reduce((s,b)=>s+b.i.length/3,0),drawCalls:b.buffers.size,solids:b.pend.solids.length,colliders:b.pend.colliders.length,terraces:terraces.length,collisionDigest:sha({solids:b.pend.solids,colliders:b.pend.colliders,terraces,stairs:b.info.campus.stairs})});
}
console.log(JSON.stringify(rows));
