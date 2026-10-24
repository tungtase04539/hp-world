import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),validator=require('C:/Users/Admin/hp-world-work/meshy/vendor/node_modules/gltf-validator');
const root='C:/Users/Admin/hp-world-work/npc4',reports=[];
for(const tier of ['near','lod'])for(const file of fs.readdirSync(root+'/web/'+tier).filter(f=>f.endsWith('.glb'))){
 const b=fs.readFileSync(root+'/web/'+tier+'/'+file),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
 const r=await validator.validateBytes(new Uint8Array(b),{uri:file,maxIssues:100});
 const tris=g.meshes.reduce((n,m)=>n+m.primitives.reduce((n,p)=>n+g.accessors[p.indices??p.attributes.POSITION].count/3,0),0);
 const clips=(g.animations??[]).map(a=>a.name),joints=(g.skins??[]).map(s=>s.joints.length);
 for(const m of g.meshes)for(const p of m.primitives)if(p.attributes.WEIGHTS_1!==undefined)throw Error('More than four skin influence channels');
 const geometryHashes=g.meshes.flatMap(m=>m.primitives.map(p=>{
  const a=g.accessors[p.attributes.POSITION],v=g.bufferViews[a.bufferView],offset=28+b.readUInt32LE(12)+(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??12;
  const hash=crypto.createHash('sha256');for(let i=0;i<a.count;i++)hash.update(b.subarray(offset+i*stride,offset+i*stride+12));return hash.digest('hex');
 }));
 const required={P1:'Serve',P2:'Deliver',P3:'Carry',P4:'Exercise',P5:'StudentWalk',P6:'Guitar',P7:'Exercise',P8:'StudentWalk'}[file.slice(0,2)];
 if(!clips.includes(required)||joints.some(n=>n!==24))throw Error('Missing occupation clip or unexpected skeleton: '+file);
 const jointNames=(g.skins??[]).map(s=>s.joints.map(i=>g.nodes[i].name).sort());
 const entry={file,tier,triangles:tris,clips,joints,jointNames,bytes:b.length,geometryHashes,errors:r.issues.numErrors,warnings:r.issues.numWarnings,issues:r.issues.messages};reports.push(entry);
 if(r.issues.numErrors||tris>(tier==='near'?8000:2000)||!clips.length||!joints.length)throw Error(JSON.stringify(entry));
}
if(reports.length!==(process.argv.includes('--expand')?96:72))throw Error('Expected complete near/LOD exports');
const contract=JSON.stringify(reports[0].jointNames);if(reports.some(r=>JSON.stringify(r.jointNames)!==contract))throw Error('Skeleton name contract differs');
for(const id of ['P1','P2','P3','P4','P5','P6','P7','P8']){
 const a=reports.find(r=>r.file===id+'_look0_face0.glb'&&r.tier==='near'),b=reports.find(r=>r.file===id+'_look0_face1.glb'&&r.tier==='near');
 if(a&&b&&JSON.stringify(a.geometryHashes)===JSON.stringify(b.geometryHashes))throw Error('Head geometry did not change: '+id);
}
fs.writeFileSync(root+'/validation.json',JSON.stringify(reports,null,2));console.log(JSON.stringify({files:reports.length,errors:reports.reduce((s,r)=>s+r.errors,0),warnings:reports.reduce((s,r)=>s+r.warnings,0)}));
