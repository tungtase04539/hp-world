// Remote casts have an independent lazy lifetime; no owner HUD or session is loaded.
import * as THREE from 'three';
import {waterLevelAt} from '../terrain.js';
import {FISHING_SPOTS} from '../shared/fish_spots.js';
import {floatTexture,floatGeometry} from './fish_mesh.js';
import {ROD_IDS,rodLookIndex,paintRodLook} from './rod_looks.js';
export function createFishRemote(game){
 const tier=game.tier??0,atlas=document.createElement('canvas'),strip=tier<=1?32:64;atlas.width=strip*5;atlas.height=strip*4;
 const ctx=atlas.getContext('2d');for(let i=0;i<5;i++){ctx.save();ctx.translate(i*strip,0);paintRodLook(ctx,strip,atlas.height,ROD_IDS[i]);ctx.restore();}
 const bamboo=new THREE.CanvasTexture(atlas);bamboo.colorSpace=THREE.SRGBColorSpace;bamboo.generateMipmaps=false;bamboo.minFilter=THREE.LinearFilter;
 const floatMap=floatTexture(),rodMat=new THREE.MeshStandardMaterial({map:bamboo,roughness:.73}),lineMat=new THREE.LineBasicMaterial({color:0xd9d0ba,transparent:true,opacity:.45});
 rodMat.onBeforeCompile=shader=>{shader.vertexShader='attribute float rodLook;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x=(vMapUv.x*(1.0-1.0/'+strip+'.0)+0.5/'+strip+'.0+rodLook)/5.0;\n#endif');};
 rodMat.customProgramCacheKey=()=> 'actgear2-rod-atlas-v1-'+strip;
 const tmp=new THREE.Vector3(),waterPlane=game.scene.getObjectByName('water');let night=false;
 const cap=[2,4,6,8][Math.min(3,tier)],remoteGroup=new THREE.Group();remoteGroup.name='hobby_fish_remote';remoteGroup.userData.dyn=true;
 const remoteRodGeo=new THREE.CylinderGeometry(.0025,.011,3.6,tier<=1?6:8,tier<=1?8:12,true),remoteFloatGeo=floatGeometry(tier),remoteFloatMat=new THREE.MeshStandardMaterial({map:floatMap,roughness:.36}),remoteRods=new THREE.InstancedMesh(remoteRodGeo,rodMat,cap),remoteFloats=new THREE.InstancedMesh(remoteFloatGeo,remoteFloatMat,cap),remoteData=new Float64Array(cap*9),remoteLines=new Float32Array(cap*6);
 remoteRodGeo.translate(0,1.8,0);
 const rodLooks=new THREE.InstancedBufferAttribute(new Float32Array(cap),1).setUsage(THREE.DynamicDrawUsage);remoteRodGeo.setAttribute('rodLook',rodLooks);
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(remoteLines,3).setUsage(THREE.DynamicDrawUsage));const remoteLine=new THREE.LineSegments(rg,lineMat);remoteLine.frustumCulled=false;
 remoteRods.frustumCulled=false;remoteFloats.frustumCulled=false;remoteGroup.add(remoteRods,remoteFloats,remoteLine);remoteGroup.visible=false;game.scene.add(remoteGroup);
 const dummy=new THREE.Object3D(),qYaw=new THREE.Quaternion(),qPitch=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2-.35),up=new THREE.Vector3(0,1,0);let remoteCount=0;
 function setRemote(list){remoteCount=0;dummy.scale.setScalar(1);const seen=new Set();for(const row of list){if(remoteCount>=cap)break;const s=FISHING_SPOTS.find(s=>s.id===row.spot_id);if(!s||s.zone==='far'||s.zone==='cityx'&&!game.world.cityx||seen.has(s.id))continue;seen.add(s.id);const i=remoteCount++,j=i*9;rodLooks.setX(i,rodLookIndex(row.rod_id));const y=game.surfaceY(s.x,s.z);remoteData.set([s.x,y,s.z,s.yaw,s.cx,s.cz,waterLevelAt(s.cx,s.cz),Date.parse(row.expires_at),Date.parse(row.bite_at)],j);qYaw.setFromAxisAngle(up,s.yaw);dummy.position.set(s.x,y+1.02,s.z);dummy.quaternion.copy(qYaw).multiply(qPitch);dummy.updateMatrix();remoteRods.setMatrixAt(i,dummy.matrix);tmp.set(0,3.6,0).applyMatrix4(dummy.matrix);remoteLines.set([tmp.x,tmp.y,tmp.z,s.cx,s.waterY+.01,s.cz],i*6);}
 rodLooks.needsUpdate=true;remoteRods.count=remoteFloats.count=remoteCount;remoteRods.instanceMatrix.needsUpdate=true;rg.setDrawRange(0,remoteCount*2);rg.attributes.position.needsUpdate=true;remoteGroup.visible=remoteCount>0;}
 // @frame
 function update(time,now,isNight){
  if(night!==isNight){night=isNight;lineMat.color.setHex(night?0x5a6577:0xd9d0ba);lineMat.opacity=night?.22:.45;}
  for(let i=0;i<remoteCount;i++){const j=i*9;const till=remoteData[j+8]-now,dip=till<=0&&now<=remoteData[j+7]?.1:till>=1000&&till<=1200||till>=400&&till<=600?.03:0;dummy.position.set(remoteData[j+4],remoteData[j+6]+(waterPlane?.position.y||0)+.01+Math.sin(time*2.4+i)*.015-dip,remoteData[j+5]);remoteLines[i*6+4]=dummy.position.y;dummy.quaternion.identity();dummy.scale.setScalar(now>remoteData[j+7]?0:1);dummy.updateMatrix();remoteFloats.setMatrixAt(i,dummy.matrix);}
  if(remoteCount){remoteFloats.instanceMatrix.needsUpdate=true;rg.attributes.position.needsUpdate=true;for(let i=0;i<remoteCount;i++){const j=i*9;if(now<=remoteData[j+7])continue;remoteRods.getMatrixAt(i,dummy.matrix);dummy.matrix.makeScale(0,0,0);remoteRods.setMatrixAt(i,dummy.matrix);for(let k=0;k<6;k++)remoteLines[i*6+k]=0;remoteRods.instanceMatrix.needsUpdate=true;rg.attributes.position.needsUpdate=true;}}
 }
 // @endframe

 let disposed=false;function destroy(){if(disposed)return;disposed=true;remoteGroup.removeFromParent();remoteRods.dispose();remoteFloats.dispose();for(const g of [remoteRodGeo,remoteFloatGeo,rg])g.dispose();for(const m of [rodMat,remoteFloatMat,lineMat])m.dispose();bamboo.dispose();floatMap.dispose();}
 return {setRemote,update,destroy,cap,root:remoteGroup};
}
