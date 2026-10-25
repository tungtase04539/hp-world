import * as THREE from 'three';
import {clubCanvas} from './club_badge.js';
// Material method B; retain the mesh, rig, animation and original skin texture.
export async function applyClubUniform(root,badge) {
 const canvas=await clubCanvas(badge),texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const undo=[];
 root.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const indices=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');if(!indices||!weights)return;
  if(!mesh.geometry.getAttribute('clubCloth')){
   const clothBones=new Set(mesh.skeleton.bones.map((b,i)=>/spine|chest|shoulder|^(left|right)arm$/i.test(b.name)?i:-1).filter(i=>i>=0)),mask=new Float32Array(indices.count);
   for(let i=0;i<indices.count;i++)for(let j=0;j<4;j++)if(clothBones.has(indices.getComponent(i,j)))mask[i]+=weights.getComponent(i,j);
   // Shared immutable classification attribute; positions/UV/skin weights stay
   // unchanged. Hands, neck, head and trousers use their original materials.
   mesh.geometry.setAttribute('clubCloth',new THREE.BufferAttribute(mask,1));
  }
  mesh.geometry.computeBoundingBox();const box=mesh.geometry.boundingBox,h=box.max.y-box.min.y;if(!(h>.1))return;
  const original=mesh.material;
  const convert=base=>{
   const m=base.clone(),before=base.onBeforeCompile,key=base.customProgramCacheKey?.()||'';
   m.onBeforeCompile=(s,renderer)=>{
    before?.call(m,s,renderer);
    s.uniforms.clubBadge={value:texture};s.uniforms.clubColor={value:new THREE.Color(badge.color)};
    s.uniforms.clubBounds={value:new THREE.Vector2(box.min.y,h)};
    s.vertexShader='attribute float clubCloth;varying float clubMask;varying vec3 clubBind;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclubBind=position;clubMask=clubCloth;');
    s.fragmentShader='varying float clubMask;varying vec3 clubBind;uniform sampler2D clubBadge;uniform vec3 clubColor;uniform vec2 clubBounds;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float cy=(clubBind.y-clubBounds.x)/clubBounds.y;
      float cx=clubBind.x/clubBounds.y;
      float cloth=smoothstep(0.05,0.35,clubMask);
      diffuseColor.rgb=mix(diffuseColor.rgb,clubColor,cloth*0.8);
      if(cy>0.62 && cy<0.75 && abs(cx)<0.09){
        vec2 cuv=vec2(cx/0.18+0.5,(cy-0.62)/0.13);
        if(cuv.x>0.0&&cuv.x<1.0&&cuv.y>0.0&&cuv.y<1.0){vec4 cb=texture2D(clubBadge,cuv);diffuseColor.rgb=mix(diffuseColor.rgb,cb.rgb,cb.a);}
      }`);
   };
   m.customProgramCacheKey=()=>key+'-club-v2';return m;
  };
  const replacement=Array.isArray(original)?original.map(convert):convert(original);mesh.material=replacement;
  undo.push(()=>{for(const m of Array.isArray(replacement)?replacement:[replacement])m.dispose();if(mesh.material===replacement)mesh.material=original;});
 });
 return ()=>{undo.forEach(f=>f());texture.dispose();};
}
