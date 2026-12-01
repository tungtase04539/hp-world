import * as THREE from 'three';

export function beaconFade(distance){return distance>8&&distance<=400?Math.min(1,(distance-8)/6,(400-distance)/40):0;}
export function createRouteBeacon(scene,{tier=0}={}){
 const geometry=new THREE.CylinderGeometry(.55,.55,30,tier<=1?8:16,1,true);
 const canvas=document.createElement('canvas');canvas.width=1;canvas.height=64;
 const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,64);
 gradient.addColorStop(0,'#000000');gradient.addColorStop(.25,'#777777');gradient.addColorStop(1,'#ffffff');ctx.fillStyle=gradient;ctx.fillRect(0,0,1,64);
 const alphaMap=new THREE.CanvasTexture(canvas);
 const material=new THREE.MeshBasicMaterial({color:0xffcf6a,alphaMap,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
 // Soften grazing faces while retaining a glow even when looking steeply down.
 // Keep the existing mesh, vertical alpha map and single additive draw.
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying float vBeaconFacing;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvBeaconFacing=abs(dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz)));');
  shader.fragmentShader='varying float vBeaconFacing;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=mix(0.35,1.0,pow(vBeaconFacing,3.0));');
 };
 material.customProgramCacheKey=()=> 'actgear2p-soft-beacon-floor-v1';
 const mesh=new THREE.Mesh(geometry,material);mesh.name='route_beacon';mesh.visible=false;mesh.raycast=()=>{};scene.add(mesh);
 let disposed=false;
 function update(destination,distance,groundY=0,night=false,blocked=false){
  const fade=destination?.guide&&!blocked?beaconFade(distance):0;mesh.visible=fade>0;material.opacity=(night?.55:.35)*fade;
  if(mesh.visible){mesh.position.set(destination.x,groundY+15,destination.z);mesh.updateMatrixWorld(true);}
 }
 function hide(){mesh.visible=false;}
 function destroy(){if(disposed)return;disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();alphaMap.dispose();}
 return {mesh,update,hide,destroy};
}
