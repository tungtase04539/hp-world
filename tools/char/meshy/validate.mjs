// Validate actual web exports with Khronos validator, and independently inspect tier/skin/clip data.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const validator=require('C:/Users/Admin/hp-world-work/meshy/vendor/node_modules/gltf-validator');
const root='C:/Users/Admin/hp-world-work/meshy';
const reports=[];
const characters=process.argv[2]?[process.argv[2]==='male'?'N1_Nam':process.argv[2]==='female'?'N1_Nu':null]:['N1_Nam','N1_Nu'];
if(characters.includes(null))throw Error('Expected male|female');
for(const tier of ['full','lite'])for(const cid of characters) {
 const file=path.join(root,'web',tier,cid+'.glb'),data=fs.readFileSync(file);
 const report=await validator.validateBytes(new Uint8Array(data),{uri:path.basename(file),maxIssues:1000});
 const length=data.readUInt32LE(12),gltf=JSON.parse(data.subarray(20,20+length).toString());
 const triangles=gltf.meshes.reduce((n,m)=>n+m.primitives.reduce((s,p)=>{if(p.mode!==undefined&&p.mode!==4)throw Error('Non-triangle primitive');return s+(p.indices===undefined?gltf.accessors[p.attributes.POSITION].count:gltf.accessors[p.indices].count)/3;},0),0);
 const skins=gltf.skins??[], clips=(gltf.animations??[]).map(a=>a.name);
 const selection=JSON.parse(fs.readFileSync(path.join(root,'selection.json'),'utf8'));
 const sex=cid==='N1_Nam'?'male':'female';
 const expectedCount=selection[sex]?.walk_v3?10:9;
 if(selection[sex]?.gender_v2 && (clips.length!==expectedCount || new Set(clips).size!==expectedCount || !clips.includes(sex==='male'?'Pocket':'HairTuck') || (selection[sex]?.walk_v3&&!clips.includes('WalkHappy'))))throw Error(`Gender clip set failed ${file}`);
 const max=tier==='full'?30000:15000;
 if(triangles>max||!skins.length||!['Idle','Walk','Run','Wave','Phone','Sit','Stand','SitDown'].every(c=>clips.includes(c)))throw Error(`Tier/skin/clips failed ${file}`);
 const entry={file,triangles,skins:skins.length,bones:skins.map(s=>s.joints.length),clips,validator:report};
 reports.push(entry);
 fs.writeFileSync(path.join(root,`${cid}_${tier}_validation.json`),JSON.stringify(entry,null,2));
 if(report.issues.numErrors)throw Error(`Khronos validator ${report.issues.numErrors} errors ${file}`);
}
fs.writeFileSync(path.join(root,'validation.json'),JSON.stringify(reports,null,2));
console.log(JSON.stringify(reports.map(({validator,...r})=>({...r,errors:validator.issues.numErrors,warnings:validator.issues.numWarnings}))));
