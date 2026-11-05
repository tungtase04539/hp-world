import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {cloneN1} from '../../js/n1_character.js';

// Exact shipped GLB, decoded without raster textures (geometry is unchanged).
const sha=fs.readFileSync(new URL('../../js/assets.js',import.meta.url),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
export const shippedActorSpec=`${sha}:assets/N1_Nam.glb`;
let template;
export async function shippedActor(){
  if(!template)template=(async()=>{
    const data=execFileSync('git',['show',`${sha}:assets/N1_Nam.glb`],{maxBuffer:64*1024*1024});
    const len=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+len));
    delete json.images;delete json.textures;
    for(const m of json.materials||[]){for(const key of Object.keys(m))if(key.endsWith('Texture'))delete m[key];
      for(const key of Object.keys(m.pbrMetallicRoughness||{}))if(key.endsWith('Texture'))delete m.pbrMetallicRoughness[key];}
    const bytes=Buffer.from(JSON.stringify(json).padEnd(Math.ceil(Buffer.byteLength(JSON.stringify(json))/4)*4,' '));
    const bin=data.subarray(20+len),out=Buffer.alloc(20+bytes.length+bin.length);
    out.writeUInt32LE(0x46546c67);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(bytes.length,12);out.writeUInt32LE(0x4e4f534a,16);bytes.copy(out,20);bin.copy(out,20+bytes.length);
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
  })();
  const gltf=await template,scene=cloneN1(gltf.scene);
  const actor=new THREE.Group();actor.add(scene);return {actor,head:scene.getObjectByName('Head')};
}
