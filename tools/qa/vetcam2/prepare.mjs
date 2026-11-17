import fs from 'node:fs';
import path from 'node:path';
import {readGlb,imageBytes} from '../../lib/glb_io.mjs';
import {loadGLB,imageSource} from './glbload.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('prepare.mjs <source.glb> <bake-directory>');
fs.mkdirSync(output,{recursive:true});
const source=readGlb(fs.readFileSync(input)),g=await loadGLB(input),j=source.json;
const manifest={source:path.resolve(input),materials:j.materials,textureSources:j.textures.map(imageSource),
  joints:j.skins[0].joints.map(i=>j.nodes[i].name),images:[],primitives:[]};
for(let i=0;i<j.images.length;i++){
  const bytes=imageBytes(source,i),meta=await getSharp()(bytes).metadata();
  const filename=`image-${i}.${meta.format==='jpeg'?'jpg':meta.format}`;
  fs.writeFileSync(path.join(output,filename),bytes);
  manifest.images.push({file:filename,width:meta.width,height:meta.height});
}
for(const [k,p]of j.meshes[0].primitives.entries()){
  const row={material:p.material};
  for(const semantic of ['POSITION','TEXCOORD_0','NORMAL','TANGENT','JOINTS_0','WEIGHTS_0']){
    if(p.attributes[semantic]===undefined)continue;
    row[semantic]=`p${k}-${semantic}.bin`;
    fs.writeFileSync(path.join(output,row[semantic]),g.accessor(p.attributes[semantic]));
  }
  row.indices=`p${k}-indices.bin`;
  fs.writeFileSync(path.join(output,row.indices),Uint32Array.from(g.accessor(p.indices)));
  manifest.primitives.push(row);
}
fs.writeFileSync(path.join(output,'input.json'),JSON.stringify(manifest,null,2)+'\n');
