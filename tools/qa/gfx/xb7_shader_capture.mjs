import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
export const KIT_VARIANTS = [
  {name:'veh',shirts:true}, {name:'veh'},
  {name:'traffic_walk',walk:'cpu',shirts:true}, {name:'props_ped',walk:'path'},
];
export function shaderFor(THREE, material) {
  const lib=THREE.ShaderLib[material.isMeshLambertMaterial?'lambert':'standard'];
  return {vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader,uniforms:THREE.UniformsUtils.clone(lib.uniforms)};
}
export function assignStyle(material, style) {
  if(style==='skin') {
    material.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n// capture:skin');};
    material.customProgramCacheKey=()=> 'capture:skin';
  } else if(style==='npc') {
    material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n// capture:cloth');};
    material.customProgramCacheKey=()=> 'capture:cloth';
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=shader=>{compile.call(material,shader);shader.fragmentShader+='\n// capture:dither';};
    material.customProgramCacheKey=()=>key+':npc4_dither_v1';
  } else if(style==='club') {
    const base=material,clone=base.clone(),before=base.onBeforeCompile,key=base.customProgramCacheKey();
    clone.onBeforeCompile=(shader,renderer)=>{before.call(clone,shader,renderer);shader.fragmentShader+='\n// capture:club';};
    clone.customProgramCacheKey=()=>key+'-club-v2';
    return clone;
  }
  return material;
}
export async function capture(tree=process.cwd()) {
  const url=f=>pathToFileURL(path.join(tree,f)).href;
  const [THREE,M,{actorMaterial}]=await Promise.all([import('three'),import(url('js/models_kit.js')),import(url('js/actor_material.js'))]);
  const rows=[];const hash=s=>createHash('sha256').update(s).digest('hex');
  function record(id,material){const s=shaderFor(THREE,material);material.onBeforeCompile(s,null);rows.push({id,vertex:hash(s.vertexShader),fragment:hash(s.fragmentShader),key:material.customProgramCacheKey(),cache:hash(material.customProgramCacheKey())});}
  for(const opt of KIT_VARIANTS)for(const std of [true,false])record(`kit:${opt.name}:${!!opt.shirts}:${opt.walk||'none'}:${std}`,M.kitMaterial({...opt,std}));
  for(const std of [true,false])for(const style of ['plain','skin','npc','club']) {
    const m=actorMaterial(std?new THREE.MeshStandardMaterial():new THREE.MeshLambertMaterial());
    record(`actor:${std}:${style}`,assignStyle(m,style));
  }
  return rows;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await capture(process.argv[2]),null,2));
