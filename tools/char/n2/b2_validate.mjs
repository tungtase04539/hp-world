import fs from 'node:fs';
import {createRequire} from 'node:module';
import crypto from 'node:crypto';
const require=createRequire(import.meta.url),validator=require('C:/Users/Admin/hp-world-work/meshy/vendor/node_modules/gltf-validator');
const root='C:/Users/Admin/hp-world-work/char/n2_b2';
const catalog=JSON.parse(fs.readFileSync(new URL('./wardrobe.json',import.meta.url)));
const rows=[];
if(catalog.outfits.length!==8||new Set(catalog.outfits.map(o=>o.id)).size!==8)throw Error('Expected eight unique outfits');
for(const outfit of catalog.outfits)for(const sex of ['male','female'])for(const tier of ['full','lite']){
 const relative=outfit.variants[sex][tier],file=`${root}/${relative}`;
 const bytes=fs.readFileSync(file),doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 const result=await validator.validateBytes(new Uint8Array(bytes),{uri:relative,maxIssues:1000});
 const clips=doc.animations.map(a=>a.name);
 if(clips.length!==10||new Set(clips).size!==10||doc.skins.length!==1||doc.skins[0].joints.length!==24)throw Error(`Rig/clip contract: ${relative}`);
 const row={id:outfit.id,sex,tier,path:relative,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),errors:result.issues.numErrors,warnings:result.issues.numWarnings,clips,joints:24,triangles:doc.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0)};
 rows.push(row);console.log(`${relative}: ${row.errors} errors / ${row.warnings} warnings`);
 fs.mkdirSync(`${root}/validation`,{recursive:true});fs.writeFileSync(`${root}/validation/${outfit.id}_${sex}_${tier}.json`,JSON.stringify(result,null,2));
 if(row.errors)throw Error(`GLB validation: ${relative}`);
}
fs.writeFileSync(`${root}/validation.json`,JSON.stringify(rows,null,2));
