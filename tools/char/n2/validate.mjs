import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),v=require('C:/Users/Admin/hp-world-work/meshy/vendor/node_modules/gltf-validator');
const root='C:/Users/Admin/hp-world-work/char/n2';const result=[];
for(const sex of ['male','female'])for(const method of ['N1','B_raw','B','C']){
 const file=`${root}/${sex}_${method}.glb`;if(!fs.existsSync(file))continue;
 const b=fs.readFileSync(file),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
 const report=await v.validateBytes(new Uint8Array(b),{uri:file.split('/').at(-1),maxIssues:1000});
 const clips=(g.animations??[]).map(a=>a.name);if(clips.length!==10||new Set(clips).size!==10)throw Error(`${file}: expected ten distinct clips`);
 const x={sex,method,bytes:b.length,triangles:g.meshes.reduce((s,m)=>s+m.primitives.reduce((t,p)=>t+g.accessors[p.indices].count/3,0),0),joints:g.skins.map(s=>s.joints.length),clips,errors:report.issues.numErrors,warnings:report.issues.numWarnings,issues:report.issues.messages};result.push(x);
 console.log(JSON.stringify({...x,issues:undefined}));
 fs.writeFileSync(`${root}/${sex}_${method}_validation.json`,JSON.stringify(report,null,2));
 if(x.errors)throw Error('GLB validation failed');
}
fs.writeFileSync(`${root}/validation.json`,JSON.stringify(result,null,2));
