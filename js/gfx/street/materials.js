import * as THREE from 'three';
import {wireMaterial} from './wire_material.js';
import {STREET_KIT} from './street_data.js';
const head='attribute float aVar;\nattribute float aVariant;\n';
const begin='#include <begin_vertex>\nif (abs(aVar-aVariant)>0.5) transformed=vec3(0.0);';
export function variantShader(shader){shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+head).replace('#include <begin_vertex>',begin);}
let cached,dressingCached;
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

// Session 2 uses world-space merged ranges, never the legacy variant shader.
// These lazily cached materials have the same caller-owned lifetime as poles.
// Class parameters travel with vertices, so adding a prop cannot add a material.
export function dressingMaterials(){
 if(dressingCached)return dressingCached;
 const classes=Object.values(STREET_KIT.material_classes);
 const rough=classes.map(c=>Number(c.rough??.85)),metal=classes.map(c=>Number(c.metal??0));
 const declarations=`varying float vStreetClass;\nconst float streetRough[${classes.length}]=float[${classes.length}](${rough.map(n=>n.toFixed(4)).join(',')});\nconst float streetMetal[${classes.length}]=float[${classes.length}](${metal.map(n=>n.toFixed(4)).join(',')});\n`;
 const make=emissive=>{
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide,
   emissive:emissive?0xffffff:0x000000,emissiveIntensity:0});
  m.forceSinglePass=true;m.name='street-dressing-'+(emissive?'emit':'solid');
  m.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aMat;\nvarying float vStreetClass;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetClass=aMat;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+declarations)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=streetRough[int(vStreetClass+0.5)];')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=streetMetal[int(vStreetClass+0.5)];');
   if(emissive)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');
  };
  m.customProgramCacheKey=()=> 'street-dressing/classes/1/'+(emissive?'emit':'solid');
  return m;
 };
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
 const distance=new THREE.MeshDistanceMaterial({side:THREE.DoubleSide});
 dressingCached={opaque:make(false),emit:make(true),depth,distance};return dressingCached;
}
