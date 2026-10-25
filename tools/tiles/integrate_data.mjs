// Reproducible EXP-INT metadata pass. The source database is never overwritten.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {decode,encode} from './format.mjs';
import {Grid,bbox,segDist} from '../bgeom.mjs';
const [source,destination]=process.argv.slice(2);
assert(source&&destination,'Usage: node tools/tiles/integrate_data.mjs SOURCE_ROOT NEW_EXTERNAL_ROOT');
assert.notEqual(path.resolve(source),path.resolve(destination),'Keep original database immutable');
assert(!fs.existsSync(destination),'Destination must be new');
const sourceIndexBytes=fs.readFileSync(path.join(source,'tiles/index.json')),index=JSON.parse(sourceIndexBytes),roads=new Map(),buildings=new Map();
const sha=data=>createHash('sha256').update(data).digest('hex');
const read=id=>{const bytes=fs.readFileSync(path.join(source,'assets_tiles',id+'.bin'));assert.equal(sha(bytes),index[id].sha256);return decode(bytes);};
for(const id of Object.keys(index)){const tile=read(id);for(const r of tile.roads)roads.set(r.id,r);for(const b of tile.buildings)buildings.set(b.id,b);}
const list=[...roads.values()].filter(r=>!r.bridge&&!r.layer).sort((a,b)=>a.id.localeCompare(b.id)),grid=new Grid(100);list.forEach((r,i)=>grid.insert(i,bbox(r.pts)));
const fronts=new Map();
for(const b of buildings.values()){
 const bounds=bbox(b.p),near=new Set();grid.query([bounds[0]-100,bounds[1]-100,bounds[2]+100,bounds[3]+100],i=>near.add(i));
 let best=Infinity,frontEdge=0,street='';
 for(const ri of [...near].sort((a,b)=>a-b)){const r=list[ri];for(let i=0;i<b.p.length;i++){const a=b.p[i],c=b.p[(i+1)%b.p.length],mid=[(a[0]+c[0])/2,(a[1]+c[1])/2];for(let j=1;j<r.pts.length;j++){const d=segDist(...mid,...r.pts[j-1],...r.pts[j]);if(d<best){best=d;frontEdge=i;street=r.name||'';}}}}
 fronts.set(b.id,{frontEdge,street,frontSource:'nearest-ground-road-100m'});
}
fs.mkdirSync(path.join(destination,'assets_tiles'),{recursive:true});fs.mkdirSync(path.join(destination,'tiles'));
let bytes=0;const output={};
for(const id of Object.keys(index)){const tile=read(id);tile.buildings=tile.buildings.map(b=>({...b,...fronts.get(b.id)}));const packed=encode(tile);fs.writeFileSync(path.join(destination,'assets_tiles',id+'.bin'),packed);bytes+=packed.length;output[id]={...index[id],bytes:packed.length,sha256:sha(packed)};}
fs.writeFileSync(path.join(destination,'tiles/index.json'),JSON.stringify(output,null,2));
const manifest=JSON.parse(fs.readFileSync(path.join(source,'tiles/manifest.json')));Object.assign(manifest,{bytes,MB:bytes/1e6,integration:{version:1,sourceIndexSHA256:sha(sourceIndexBytes),buildings:fronts.size,fronts:'Global nearest ground road within 100m; edge 0 without a candidate. Stable metadata replicated across every seam.'}});
fs.writeFileSync(path.join(destination,'tiles/manifest.json'),JSON.stringify(manifest,null,2));fs.copyFileSync(path.join(source,'tiles/LICENSE.txt'),path.join(destination,'tiles/LICENSE.txt'));
console.log(JSON.stringify({tiles:Object.keys(output).length,bytes,buildings:fronts.size,sourceIndexSHA256:sha(sourceIndexBytes)},null,2));
