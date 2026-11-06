import * as THREE from 'three';
import {wireMaterial} from './wire_material.js';
const head='attribute float aVar;\nattribute float aVariant;\n';
const begin='#include <begin_vertex>\nif (abs(aVar-aVariant)>0.5) transformed=vec3(0.0);';
export function variantShader(shader){shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+head).replace('#include <begin_vertex>',begin);}
let cached;
export function streetMaterials(){
 if(cached)return cached;
 const opaque=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0});
 const emit=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,emissive:0xffffff,emissiveIntensity:0});
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
 const distance=new THREE.MeshDistanceMaterial();
 for(const m of [opaque,emit,depth,distance]){m.onBeforeCompile=variantShader;m.customProgramCacheKey=()=> 'gfx_street_variant_v1';}
 // Emissive colour follows each head's authored vertex colour in the same program.
 for(const m of [opaque,emit])m.onBeforeCompile=sh=>{variantShader(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');};
 cached={opaque,emit,depth,distance,wire:wireMaterial()};return cached;
}
