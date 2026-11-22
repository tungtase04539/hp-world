import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {castCoverage} from './fade.js';
import * as assets from '../assets.js';
import {cityStandingClips} from './standing.js';

export const castHeights={P9:1.64,P10:1.57,P11:1.58,P12:1.34,P13:1.40,P14:1.73,P15:1.68};
const sources=new Map(), loaders=new WeakMap();
export function castLoader(renderer=assets.assetRenderer?.()){
  if(!renderer)return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if(!loaders.has(renderer)){
    const ktx=new KTX2Loader().setTranscoderPath(new URL('../../lib/jsm/libs/basis/',import.meta.url).href).setWorkerLimit(1).detectSupport(renderer);
    loaders.set(renderer,new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx));
  }
  return loaders.get(renderer);
}
export function textureBytes(texture){
  if(texture.mipmaps?.length)return texture.mipmaps.reduce((sum,mip)=>sum+(mip.data?.byteLength??0),0);
  return Math.ceil((texture.image?.width??0)*(texture.image?.height??0)*4*(texture.generateMipmaps?4/3:1));
}
function resources(root){
  const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  root.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);if(o.geometry)geometries.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}
  });
  return {bytes:[...textures].reduce((n,t)=>n+textureBytes(t),0),dispose(){for(const v of [...skeletons,...geometries,...materials,...textures])v.dispose();}};
}
// Each successful acquisition owns one release, including a late completion after disposal.
export async function acquireCast(url){
  let entry=sources.get(url);
  if(!entry){
    entry={refs:0,bytes:0};sources.set(url,entry);
    entry.promise=castLoader().loadAsync(url).then(g=>{
      g.authoredCastIdle=true;
      const owned=resources(g.scene);entry.bytes=owned.bytes;
      g.scene.userData.releaseCastTemplate=()=>{
        if(--entry.refs!==0)return;
        sources.delete(url);owned.dispose();
      };
      return g;
    }).catch(e=>{sources.delete(url);throw e;});
  }
  entry.refs++;return entry.promise;
}
export const castResidency=()=>[...sources].map(([url,e])=>({url,refs:e.refs,textureBytes:e.bytes}));
export const castURL=(base,tier)=>assets.assetURL((tier<=1?'assets_lite':'assets')+'/npc4_'+base+'_l0_f0.glb');

// The shirt is a neutral fabric island. The spatial band excludes the head,
// trousers and hands, the colour test excludes skin at the collar and sleeves.
export function guardShirt(source,geometry){
  const material=source.clone();geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    s.uniforms.guardY={value:new THREE.Vector2(min.y,max.y-min.y)};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 guardY; varying float shirtBand;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfloat h=(position.y-guardY.x)/guardY.y; shirtBand=smoothstep(.48,.52,h)*(1.-smoothstep(.79,.84,h));');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float shirtBand;')
      .replace('#include <color_fragment>','#include <color_fragment>\nfloat neutral=1.-smoothstep(.10,.34,diffuseColor.r-diffuseColor.b); diffuseColor.rgb*=mix(vec3(1.),vec3(.20,.42,.69),shirtBand*neutral);');
  };
  material.customProgramCacheKey=()=>key+'|castGuardShirt';return material;
}

export async function castInstance(base,tier,{guard=false}={}){
  const source=await acquireCast(castURL(base,tier));
  try{
    const model=clone(source.scene),box=new THREE.Box3().setFromObject(model),scale=castHeights[base]/(box.max.y-box.min.y);
    const group=new THREE.Group();group.name='cast:'+base+(guard?':guard':'');group.add(model);
    model.scale.multiplyScalar(scale);model.position.set(-(box.min.x+box.max.x)*scale/2,-box.min.y*scale,-(box.min.z+box.max.z)*scale/2);
    const materials=[],weight={value:1};let tris=0;
    model.traverse(o=>{if(o.isSkinnedMesh){tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      o.material=castCoverage(guard?guardShirt(o.material,o.geometry):o.material.clone(),weight);materials.push(o.material);
    }});
    const mixer=new THREE.AnimationMixer(model);let current=null,dead=false,oneShot=false;
    function play(name='Idle',once=false){
      const clips=['Serve','Phone','Wave'].includes(name)?(source.castStanding??=cityStandingClips(source)):source.animations;
      const clip=clips.find(c=>c.name===name)??source.animations[0];
      if(current?.getClip()===clip&&!once)return;
      current?.stop(); current=mixer.clipAction(clip).reset();oneShot=once;
      current.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);current.clampWhenFinished=once;current.play();mixer.update(0);
    }
    play();
    // Skinned bounds in the authored standing pose give one planted floor offset
    // per immutable source, regardless of the original armature unit convention.
    if(source.castFloor===undefined){group.updateMatrixWorld(true);source.castFloor=new THREE.Box3().setFromObject(group,true).min.y;}
    model.position.y-=source.castFloor;
    return {group,tris,play,weight,update(dt){mixer.update(dt);if(oneShot&&!current.isRunning())play();},dispose(){if(dead)return;dead=true;
      mixer.stopAllAction();mixer.uncacheRoot(model);group.removeFromParent();model.traverse(o=>o.skeleton?.dispose());for(const m of materials)m.dispose();source.scene.userData.releaseCastTemplate();}};
  }catch(e){source.scene.userData.releaseCastTemplate();throw e;}
}
