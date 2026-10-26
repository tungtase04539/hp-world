import {headWeight} from './fpv_math.js';
export function createHeadAdapter(THREE,player,uniform,patched){
  function adapt(mesh){
    if(!mesh.isMesh)return;
    const old=patched.get(mesh);
    if(old&&mesh.geometry===old.geo&&mesh.material===old.material)return;
    if(old){
      if(mesh.geometry===old.geo)mesh.geometry=old.sourceGeo;
      if(mesh.material===old.material)mesh.material=old.sourceMaterial;
      old.geo.dispose();
      for(const m of Array.isArray(old.material)?old.material:[old.material])m.dispose();
      patched.delete(mesh);
    }
    let headAttachment=false;for(let parent=mesh.parent;parent&&parent!==player.group;parent=parent.parent)if(parent.isBone&&/^(head|hair|hat)/i.test(parent.name))headAttachment=true;
    if(!mesh.isSkinnedMesh&&!headAttachment)return;
    const sourceGeo=mesh.geometry,geo=sourceGeo.clone(),indices=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;if(mesh.isSkinnedMesh&&(!indices||!weights)){geo.dispose();return;}
    const mask=new Float32Array(geo.attributes.position.count);for(let i=0;i<mask.length;i++)mask[i]=headAttachment?1:headWeight(mesh.skeleton,indices.array,weights.array,i*4);
    geo.setAttribute('fpvHead',new THREE.BufferAttribute(mask,1));
    const original=mesh.material;
    const clone=m=>{const result=m.clone(),before=m.onBeforeCompile,cache=m.customProgramCacheKey.bind(m);result.onBeforeCompile=s=>{
      before.call(result,s);s.uniforms.fpvLocal=uniform;
      s.vertexShader='attribute float fpvHead; varying float vFpvHead;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFpvHead=fpvHead;');
      s.fragmentShader='uniform float fpvLocal; varying float vFpvHead;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(fpvLocal>.5 && vFpvHead>.35) discard;');
    };result.customProgramCacheKey=()=>cache()+'|fpv-head-v1';return result;};
    mesh.geometry=geo;mesh.material=Array.isArray(original)?original.map(clone):clone(original);patched.set(mesh,{geo,material:mesh.material,sourceGeo,sourceMaterial:original});
    // customDepthMaterial remains unchanged, so the complete head casts shadows.
  }
  return adapt;
}
