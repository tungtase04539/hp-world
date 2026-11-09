// Replay the immutable post-XB5b9 input; store hashes, never a copied world.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {placeStreet} from '../../../js/gfx/street/place.js';
import {buildKitMeshes,buildWireMeshes,tag} from '../../../js/gfx/street/meshes.js';
import {countCost,itemLod,wireCellVisible} from '../../../js/gfx/street/cull.js';
import {streetMaterials} from '../../../js/gfx/street/materials.js';

const sha=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
function input(){
 const record=JSON.parse(gunzipSync(fs.readFileSync(new URL('../gfx_xb5b9/input.json.gz',import.meta.url)))),sides=record.sides.map(s=>({...s}));
 for(const s of sides)if(typeof s.opp==='number')s.opp=sides[s.opp];
 const poles=record.poles.map(p=>({...p,S:sides[p.S]})),result={sides,poleI:poles.filter(p=>p.kind===0),poleLampI:poles.filter(p=>p.kind===1),trafoI:poles.filter(p=>p.kind===2),spans:record.spans.map(s=>s.map(i=>poles[i]))};
 for(const [name,values] of Object.entries(record.calls))result[name]=(...args)=>{
  const key=JSON.stringify(args.map(a=>a&&typeof a==='object'?(a.ri!==undefined?'S:'+a.ri+':'+a.si+':'+a.side:'P:'+a.x+':'+a.z):a));
  if(!Object.hasOwn(values,key))throw Error('Unrecorded dispatch callback '+name+' '+key);return values[key];
 };return result;
}
function geometryDigest(g){
 const hash=createHash('sha256');
 for(const [name,a] of Object.entries({...g.attributes,...(g.index?{index:g.index}:{})})){hash.update(name);hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));}
 return hash.digest('hex');
}
export function dispatchEvidence(){
 const functions=Object.fromEntries(Object.entries({buildKitMeshes,buildWireMeshes,tag,itemLod,wireCellVisible,streetMaterials}).map(([k,fn])=>[k,sha(fn.toString())])),profiles={};
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const plan=placeStreet(input(),{profile}),before=sha(plan),kit=buildKitMeshes(plan),wire=buildWireMeshes(plan);
  try{profiles[profile]={stream:before,items:plan.items.length,wires:plan.wires.length,wireCells:wire.length,
   kit:sha(kit.batches.map(b=>[b.lod,b.key,geometryDigest(b.mesh.geometry)])),ribbons:sha(wire.map(b=>[b.cell,geometryDigest(b.mesh.geometry),b.bounds])),
   views:[{x:0,y:4,z:0},{x:320,y:4,z:0},{x:1000,y:4,z:1000}].map(position=>countCost(plan,{position},profile))};
   if(sha(plan)!==before)throw Error('Dispatch stream mutated');
  }finally{for(const b of [...kit.batches,...wire]){b.mesh.geometry.dispose();b.mesh.dispose?.();}}
 }return {schema:'hp.xb5b6.dispatch/1',functions,profiles};
}
