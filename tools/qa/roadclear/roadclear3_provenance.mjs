import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {beforeROADCLEAR4} from './roadclear4_provenance.mjs'; // ROADCLEAR4: retain every historical source pin.
export const ROADCLEAR3_HUNKS=JSON.parse(readFileSync(new URL('./roadclear3_hunks.json',import.meta.url),'utf8'));
// Undo only reviewed exact hunks; missing or duplicate anchors are failures.
// Other jobs compose this before their existing source oracle, retaining every
// historical pin underneath. Runtime/geometry hashes are never substituted.
export function beforeRoadclear3(source,file){
 if(source.includes('// ROADCLEAR4'))source=beforeROADCLEAR4(source,file);
 const row=ROADCLEAR3_HUNKS.find(r=>r.file===file);if(!row)return source;
 source=source.replace(/\r\n?/g,'\n'); // Same source oracle for Windows checkouts and LF worktrees.
 for(const {before,after} of row.hunks){assert.equal(source.split(after).length,2,'one ROADCLEAR3 hunk in '+file);source=source.replace(after,before);}
 return source;
}
export const ROADCLEAR3_TREE_PINS=JSON.parse(readFileSync(new URL('./roadclear3_tree_pins.json',import.meta.url),'utf8'));
// Full record identity is quantised to 1e-5 on ARM and x64; broad refuges and their trees stay intact.
export const canonicalRoadclear3Trees=records=>JSON.stringify(records.map(r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,typeof r[k]==='number'?Math.round(r[k]*1e5)/1e5:r[k]]))));
export function roadclear3MarkingHash(scene,pattern=/^roads_/,fields=['position','uv','aSurf','aZeb','index']){
 const meshes=[];scene.traverse(m=>{if(pattern.test(m.name))meshes.push(m);});meshes.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 const hash=createHash('sha256');for(const mesh of meshes){hash.update(mesh.name);for(const key of fields){
  const attr=key==='index'?mesh.geometry.index:mesh.geometry.attributes[key];hash.update(key);if(!attr){hash.update('absent');continue;}const a=attr.array;hash.update(String(a.length));
  for(let i=0;i<a.length;i+=4096)hash.update(JSON.stringify(Array.from(a.subarray(i,i+4096),v=>Math.round(v*1e5))));
 }}return hash.digest('hex');
}
export function beforeRoadclear3Traffic(scene,traffic,legacy){
 const pins=JSON.parse(readFileSync(new URL('./roadclear3_marking_pins.json',import.meta.url),'utf8'));
 assert.equal(roadclear3MarkingHash(scene),pins.head.roads,'complete current road geometry, UV and marking attributes at 1e-5');
 return {...traffic,markingBuffersHash:legacy.markingBuffersHash}; // all other control/traffic fields remain independently pinned.
}
