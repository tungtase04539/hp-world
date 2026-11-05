import * as THREE from 'three';
import {clearDisc} from '../../clearance.js';
import {TIER,GPU_NAME} from '../../device.js';
import {qaAllowed} from '../../qagate.js';
import {STREET_RULES} from './street_data.js';
import {STREET_ON,STREET_WIRES} from './flag.js';
import {streetProfile} from './profile.js';
import {placeStreet} from './place.js';
import {buildKitMeshes,buildWireMeshes} from './meshes.js';
import {streetMaterials} from './materials.js';
import {updateWireMaterial} from './wire_material.js';
import {grid,nearby,itemLod,wireCellVisible} from './cull.js';
export {STREET_ON,streetMaterials};
export function adaptInput(input,ctx){
 if(!input.SL)return input;
 const {SL}=input;
 return {...input,sides:SL.sides,inBuilding:SL.inBuilding,onCarriage:SL.onCarriage,nearPano:SL.nearPano,clearDisc,openReal:SL.openReal,obstHit:(x,z,r)=>SL.obst.hit(x,z,r),groundY:(x,z)=>Math.max(ctx.groundHeightNoDeck(x,z),ctx.LAND_H)+(SL.onCarriage(x,z)?.11:.18),featured:SL.featured,wideAt:(...p)=>SL.roadIdx.wideAt(...p),crossSection:SL.XS};
}
export function buildStreetDressing(input,ctx){
 const profile=streetProfile(),plan=placeStreet(adaptInput(input,ctx),{profile});
 for(const c of plan.colliders){ctx.addCollider?.(c.x,c.z,c.r);input.SL?.obst.add(c.x,c.z,c.r);}
 const {batches,costs}=buildKitMeshes(plan),wireBatches=STREET_WIRES?buildWireMeshes(plan):[],meshes=[...batches,...wireBatches].map(b=>b.mesh);
 for(const mesh of meshes)ctx.scene.add(mesh);
 const index=grid(plan.items),dir=new THREE.Vector3(),last=new THREE.Vector3(Infinity,Infinity,Infinity),lastDir=new THREE.Vector3(),matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),scale=new THREE.Vector3(1,1,1),axis=new THREE.Vector3(0,1,0),position=new THREE.Vector3();
 let force=true,hiddenWires=false,hiddenKit=false,disposed=false,updates=[],currentCamera;
 const api={plan,stats,frameStats,setVisible};
 function publish(){if(qaAllowed()&&globalThis.window?.__hp){window.__hp.gfx||={};window.__hp.gfx.street=api;}}
 function update(camera){
  if(disposed)return;const start=performance.now();publish();currentCamera=camera;
  const mats=streetMaterials();mats.emit.emissiveIntensity=(ctx.sharedMats?.lampGlow?.emissiveIntensity||0)/1.6*1.9;
  for(const m of meshes)m.castShadow=m.userData.streetCast;
  const height=ctx.renderer?.domElement?.height||globalThis.window?.__hp?.renderer?.domElement?.height||360;
  updateWireMaterial(profile,camera,height);camera.getWorldDirection(dir);
  if(!force&&last.distanceToSquared(camera.position)<=4&&lastDir.dot(dir)>Math.cos(3*Math.PI/180))return;
  force=false;last.copy(camera.position);lastDir.copy(dir);
  const view={position:camera.position,direction:dir,isOrthographicCamera:camera.isOrthographicCamera};
  for(const b of batches){b.mesh.count=0;b.activeTriangles=0;}
  const candidates=camera.isOrthographicCamera?plan.items:nearby(index,last.x,last.z,STREET_RULES.caps.lod_radius_m[profile][2]);
  for(const item of candidates){const lod=itemLod(item,view,profile);if(lod<0)continue;
   position.set(item.x,item.y,item.z);quat.setFromAxisAngle(axis,item.yaw);matrix.compose(position,quat,scale);
   for(const b of batches){if(b.lod!==lod||!b.variants.has(item.item))continue;const i=b.mesh.count++;b.mesh.setMatrixAt(i,matrix);b.mesh.geometry.attributes.aVariant.setX(i,b.variants.get(item.item));b.activeTriangles+=costs[item.item][lod][b.key];}
  }
  for(const b of batches){b.mesh.visible=!hiddenKit&&b.mesh.count>0;b.mesh.instanceMatrix.needsUpdate=true;b.mesh.geometry.attributes.aVariant.needsUpdate=true;}
  for(const b of wireBatches)b.mesh.visible=!hiddenWires&&wireCellVisible(b.cell,view,profile,b.bounds);
  if(qaAllowed()&&updates.length<1000)updates.push(performance.now()-start);
 }
 function frameStats(){
  const materials={opaque:{calls:0,triangles:0,submittedTriangles:0},emit:{calls:0,triangles:0,submittedTriangles:0},wires:{calls:0,triangles:0,submittedTriangles:0}};
  for(const b of batches)if(b.mesh.visible&&b.mesh.count){const m=materials[b.key];m.calls++;m.triangles+=b.activeTriangles;m.submittedTriangles+=costs.variants[b.lod][b.key]*b.mesh.count;}
  for(const b of wireBatches)if(b.mesh.visible){materials.wires.calls++;materials.wires.triangles+=b.triangles;materials.wires.submittedTriangles+=b.triangles;}
  return {profile,tier:TIER,gpu:GPU_NAME,calls:Object.values(materials).reduce((s,m)=>s+m.calls,0),triangles:Object.values(materials).reduce((s,m)=>s+m.triangles,0),submittedTriangles:Object.values(materials).reduce((s,m)=>s+m.submittedTriangles,0),shadowTriangles:batches.filter(b=>b.mesh.visible&&b.mesh.castShadow).reduce((s,b)=>s+b.activeTriangles,0),shadowSubmittedTriangles:batches.filter(b=>b.mesh.visible&&b.mesh.castShadow).reduce((s,b)=>s+costs.variants[b.lod][b.key]*b.mesh.count,0),materials};
 }
 function stats(){const sorted=[...updates].sort((a,b)=>a-b);return {...plan.stats,profile,frame:frameStats(),updateMedianMs:sorted.length?sorted[Math.floor(sorted.length/2)]:null,updateSamples:sorted.length};}
 function setVisible(kind,on){if(!qaAllowed())return;if(kind==='wires')hiddenWires=!on;else if(kind==='kit')hiddenKit=!on;else return;force=true;if(currentCamera)update(currentCamera);}
 function dispose(){if(disposed)return;disposed=true;for(const m of meshes){m.removeFromParent();m.geometry.dispose();m.dispose?.();}if(globalThis.window?.__hp?.gfx?.street===api)delete window.__hp.gfx.street;}
 return {plan,meshes,update,stats,frameStats,dispose};
}
