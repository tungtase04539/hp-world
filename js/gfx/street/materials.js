import * as THREE from 'three';
import {wireMaterial} from './wire_material.js';
import {STREET_KIT} from './street_data.js';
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

// These cached token materials have the same caller-owned lifetime as
// streetMaterials. They never allocate a second XB3 material library. Until
// the catalogue publishes XD3 rows, no unrelated artwork is substituted.
const dressingCache=new Map();
export function dressingMaterials(profile){
 if(dressingCache.has(profile))return dressingCache.get(profile);
 const low=['T0','T1'].includes(profile),night={value:0},classes=Object.values(STREET_KIT.material_classes);
 const rough=classes.map(c=>c.rough??.85),metal=classes.map(c=>c.metal??0),opacity=classes.map(c=>low?1:c.opacity??1);
 const make=key=>{
  const m=low?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1});
  m.name='street_dressing_'+key;m.side=THREE.DoubleSide;
  m.transparent=key==='transparent';m.depthWrite=!m.transparent;m.forceSinglePass=true;
  if(key==='alpha')m.alphaTest=STREET_KIT.material_classes.card.alphaTest;
  m.onBeforeCompile=shader=>{
   shader.uniforms.streetNight=night;shader.uniforms.streetRough={value:rough};shader.uniforms.streetMetal={value:metal};shader.uniforms.streetOpacity={value:opacity};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aMat; varying float vStreetClass;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetClass=aMat;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vStreetClass; uniform float streetNight; uniform float streetRough[${classes.length}]; uniform float streetMetal[${classes.length}]; uniform float streetOpacity[${classes.length}];`);
   if(!low)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=streetRough[int(vStreetClass+0.5)];')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=streetMetal[int(vStreetClass+0.5)];');
   if(key==='transparent')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=streetOpacity[int(vStreetClass+0.5)];');
   if(key==='emit')shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*streetNight;');
  };
  m.customProgramCacheKey=()=>`street-dressing/1/${low?'low':'standard'}/${key}`;return m;
 };
 const value={opaque:make('opaque'),alpha:make('alpha'),transparent:make('transparent'),emit:make('emit'),
  depth:new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),distance:new THREE.MeshDistanceMaterial({side:THREE.DoubleSide}),night};
 dressingCache.set(profile,value);return value;
}
