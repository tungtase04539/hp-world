import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {castCoverage} from './fade.js';
import {assetURL} from '../assets.js';
const sheets=new Map();
export async function castSheet(tier){
  const url=assetURL((tier<=1?'assets_lite':'assets')+'/npc4_cast_atlas.glb');
  let e=sheets.get(url);
  if(!e){
    e={refs:0};sheets.set(url,e);
    e.promise=new GLTFLoader().loadAsync(url).then(g=>g.parser.getDependency('texture',0)).then(t=>{
      t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;return t;
    }).catch(error=>{sheets.delete(url);throw error;});
  }
  e.refs++;const texture=await e.promise;
  return {texture,release(){if(--e.refs===0){sheets.delete(url);texture.dispose();texture.image?.close?.();}}};
}
export async function castBillboard(base,tier,pose,guard){
  const sheet=await castSheet(tier),group=new THREE.Group(),geo=new THREE.PlaneGeometry(1.1,2).translate(0,1,0);
  const mat=new THREE.MeshBasicMaterial({map:sheet.texture,alphaTest:.38,side:THREE.DoubleSide,fog:true});
  const weight={value:1};castCoverage(mat,weight,true);
  const mesh=new THREE.Mesh(geo,mat);group.add(mesh);const uv=geo.attributes.uv,world=new THREE.Vector3(),cameraPos=new THREE.Vector3(),rotation=new THREE.Quaternion(),forward=new THREE.Vector3();
  const row=guard?7:Number(base.slice(1))-9,bank=pose==='Sit'?2:pose==='Walk'?1:0;
  let last=-1;
  return {group,weight,update(camera){
    if(!camera)return;group.getWorldPosition(world);camera.getWorldPosition(cameraPos);group.getWorldQuaternion(rotation);forward.set(0,0,1).applyQuaternion(rotation);
    const yaw=Math.atan2(cameraPos.x-world.x,cameraPos.z-world.z)-Math.atan2(forward.x,forward.z);
    mesh.rotation.y=yaw;const view=(Math.round(yaw/(Math.PI/4))%8+8)%8;
    if(view===last)return;last=view;const col=bank*8+view;
    for(let i=0;i<4;i++)uv.setXY(i,(col+(i%2))/24,(row+(i>>1))/8);
    uv.needsUpdate=true;
  },dispose(){group.removeFromParent();geo.dispose();mat.dispose();sheet.release();}};
}
