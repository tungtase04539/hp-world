// Recompute CITYX's road audit after a core-only rendering change. A manifest
// update is allowed only when every shipped extension road mesh is identical.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {buildRoadNet} from '../../js/roadnet.js';
import {roadDeps,triangleKey} from '../gen_cityx.mjs';
import {CITYX_TILE as T,cityxInBounds} from '../../js/cityx_policy.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const manifestPath=path.join(root,'content/cityx/manifest.json');
const original=fs.readFileSync(manifestPath),manifest=JSON.parse(original);
const sha=b=>createHash('sha256').update(b).digest('hex');
const types={position:['Float32Array',3],normal:['Int8Array',3],uv:['Float32Array',2],
 aSurf:['Float32Array',4],aZeb:['Float32Array',2],index:['Uint32Array',1]};
const {roads,deps}=roadDeps(),core=buildRoadNet(roads,deps);
const coreTotal=[...core.tiles.values()].reduce((n,t)=>n+(t.roads?.index.length||0)/3+(t.sidewalk?.index.length||0)/3,0);
let maxRadius=0,compared=0,missing=0,extra=0,verifiedMeshes=0;
for(const t of core.tiles.values())for(const kind of ['roads','sidewalk']){
 const g=t[kind];if(g)for(let i=0;i<g.position.length;i+=3)maxRadius=Math.max(maxRadius,Math.hypot(g.position[i],g.position[i+2]));
}
const roadSeam=Math.ceil(maxRadius+2),verified=new Set(),tileHashes={};
const tileIndex=new Map(manifest.tiles.map(t=>[t.key,t]));
// Use the generator's exact core-band/outer ownership and packing rules.
for(const band of [true,false]){
 const net=buildRoadNet(band?roads:roadDeps(true).roads,{...deps,emitRadius:5100});
 for(const [key,t]of net.tiles){
  const [x,z]=key.split(',').map(Number);if(!cityxInBounds((x+.5)*T,(z+.5)*T))continue;
  let shipped=null;
  for(const kind of ['roads','sidewalk']){
   const g=t[kind];if(!g)continue;
   const old=core.tiles.get(key)?.[kind],seen=new Set();
   if(old)for(let k=0;k<old.index.length;k+=3)seen.add(triangleKey(old,k));
   if(band)compared+=(old?.index.length||0)/3;
   const remaining=new Set(seen),B={position:[],normal:[],uv:[],aSurf:[],aZeb:[],index:[]},remap=new Map();
   for(let k=0;k<g.index.length;k+=3){
    const s=triangleKey(g,k);if(seen.has(s)){remaining.delete(s);continue;}
    const radii=[0,1,2].map(j=>{const i=g.index[k+j]*3;return Math.hypot(g.position[i],g.position[i+2]);});
    if(band?Math.min(...radii)>roadSeam:Math.max(...radii)<=roadSeam)continue;
    extra++;
    for(let j=0;j<3;j++){
     const i=g.index[k+j];
     if(!remap.has(i)){
      remap.set(i,B.position.length/3);
      for(const a of ['position','normal','uv','aSurf','aZeb']){const n=types[a][1];B[a].push(...g[a].subarray(i*n,(i+1)*n));}
     }
     B.index.push(remap.get(i));
    }
   }
   if(band){missing+=remaining.size;for(let i=1;i<B.position.length;i+=3)B.position[i]+=.03;}
   if(!B.index.length)continue;
   if(!shipped){
    const entry=tileIndex.get(key);assert.ok(entry,`missing shipped tile ${key}`);
    const bytes=fs.readFileSync(path.join(root,'content/cityx',entry.file));
    assert.equal(sha(bytes),entry.sha256,`tile hash ${key}`);
    tileHashes[entry.file]=sha(bytes);shipped=JSON.parse(gunzipSync(bytes));
   }
   const meshName=kind+(band?'Band':''),packed=shipped.meshes[meshName];
   assert.ok(packed,`missing shipped mesh ${key}/${meshName}`);
   assert.deepEqual(Object.keys(packed).sort(),Object.keys(B).filter(a=>B[a].length).sort());
   for(const [a,values]of Object.entries(B)){
    const [type,size]=types[a],array=new globalThis[type](a==='normal'?values.map(v=>Math.round(v*127*100)/100):values);
    assert.equal(packed[a].type,type);assert.equal(packed[a].size,size);
    assert.equal(sha(Buffer.from(packed[a].data,'base64')),sha(Buffer.from(array.buffer)),`changed extension mesh ${key}/${meshName}/${a}`);
   }
   verified.add(key+'/'+meshName);verifiedMeshes++;
  }
 }
}
for(const entry of manifest.tiles){
 const tile=JSON.parse(gunzipSync(fs.readFileSync(path.join(root,'content/cityx',entry.file))));
 for(const name of Object.keys(tile.meshes))if(/^(roads|sidewalk)/.test(name))assert.ok(verified.has(entry.key+'/'+name),`unverified shipped mesh ${entry.key}/${name}`);
}
assert.equal(missing,0);assert.equal(extra,manifest.roadAudit.extraTriangles);assert.equal(roadSeam,manifest.roadAudit.roadSeam);
const before={...manifest.roadAudit};
Object.assign(manifest.roadAudit,{coreTrianglesRetained:coreTotal,coreTrianglesCompared:compared,coreOutsideExtension:coreTotal-compared,missingCoreTriangles:missing});
const updated=Buffer.from(JSON.stringify(manifest,null,2)+'\n');
const result={before,after:manifest.roadAudit,verifiedMeshes,tileHashes,originalManifestSha256:sha(original),updatedManifestSha256:sha(updated),written:process.argv.includes('--write')};
const outAt=process.argv.indexOf('--evidence');
if(outAt>=0)fs.writeFileSync(process.argv[outAt+1],JSON.stringify(result,null,2)+'\n');
if(result.written)fs.writeFileSync(manifestPath,updated);
console.log(JSON.stringify({before,after:manifest.roadAudit,verifiedMeshes,written:result.written}));
