// CPU-only audit. Generated evidence stays outside the code worktree.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { decodeTile } from '../../js/tiles/codec.js';
import { buildTile } from '../../js/tiles/build.js';
import { TileEngine } from '../../js/tiles/engine.js';
import { createTileRegistries } from '../../js/tiles/registries.js';
import assert from 'node:assert/strict';
const root=process.argv[2];if(!root)throw Error('Usage: node tools/tiles/engine_check.mjs EXTERNAL_DATA_ROOT [EXTERNAL_REPORT]');
const index=JSON.parse(await fs.readFile(path.join(root,'tiles/index.json'),'utf8'));
const registry=createTileRegistries();let loads=0,maxBytes=0,maxTriangles=0,maxTiles=0;
const load=async(id,meta)=>{
 const buffer=await fs.readFile(path.join(root,'assets_tiles',`${id}.bin`));
 assert.equal(buffer.length,meta.bytes);assert.equal(createHash('sha256').update(buffer).digest('hex'),meta.sha256);
 const tile=await decodeTile(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));assert.equal(tile.id,id);loads++;
 const data=buildTile(tile);for(const mesh of data.meshes)assert(mesh.positions.every(Number.isFinite));return data;
};
const engine=new TileEngine({index,tier:1,load,mount:()=>({dispose(){}}),registries:registry.registries,onError:e=>{throw e;}});
// Twenty consecutive grid cells through the real catalogue, no GPU or browser.
const cells=Object.keys(index).map(id=>({id,coords:id.split('_').map(Number)})).filter(t=>Math.hypot(...t.coords)>7).sort((a,b)=>a.coords[1]-b.coords[1]||a.coords[0]-b.coords[0]).slice(0,20);
for(const cell of cells){
 const [x,z]=cell.coords;engine.update({x:x*250+125,z:z*250+125,vx:16,vz:0});
 while(engine.pending||engine.queue.length)await new Promise(r=>setTimeout(r,2));
 assert(engine.resident.has(cell.id));maxBytes=Math.max(maxBytes,engine.stats.bytes);maxTriangles=Math.max(maxTriangles,engine.stats.triangles);maxTiles=Math.max(maxTiles,engine.stats.tiles);
}
engine.dispose();assert.equal(engine.stats.bytes,0);for(const store of Object.values(registry.stores))assert.equal(store.size,0);
const report={catalogueTiles:Object.keys(index).length,journey:cells.map(c=>c.id),loads,maxBytes,maxTriangles,maxTiles,afterDispose:{...engine.stats},browser:false,gpu:false};
if(process.argv[3])await fs.writeFile(process.argv[3],JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
