// Self-made bamboo spool: short axle, two end discs and a wound cord band.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function createKiteSpool(tier){
  const sides=tier===0?6:tier===1?8:12,parts=[];
  for(const [radius,length,x,color,rim] of [[.023,.27,0,0x8a5a2b],[.064,.012,-.071,0xa8743a,0x6b4a2a],[.064,.012,.071,0xa8743a,0x6b4a2a],[.047,.118,0,0xe9dbc0],[.050,.010,-.025,0x6b5236],[.050,.010,.025,0x6b5236]]){
    const g=new THREE.CylinderGeometry(radius,radius,length,sides,1);g.rotateZ(Math.PI/2);g.translate(x,0,0);
    const c=new THREE.Color(color),edge=new THREE.Color(rim??color),colors=new Float32Array(g.attributes.position.count*3);
    // Cylinder side vertices form the dark rim; the cap vertices keep the wood face.
    for(let i=0;i<colors.length;i+=3){const ink=rim&&Math.abs(g.attributes.normal.getX(i/3))<.5?edge:c;colors[i]=ink.r;colors[i+1]=ink.g;colors[i+2]=ink.b;}g.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(g);
  }
  const geometry=mergeGeometries(parts);for(const g of parts)g.dispose();
  const material=tier<=1?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,envMapIntensity:.85});
  // A white actor fill turns the small brown rims ivory. Keep the same gentle
  // fill strength, tinted by each wood/cord vertex colour instead.
  material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .085;');};
  material.customProgramCacheKey=()=> 'j12bh-spool-coloured-fill-v1';
  const mesh=new THREE.Mesh(geometry,material);mesh.name='kite_bamboo_spool';mesh.frustumCulled=false;
  // Grip the exposed axle end. A palm centred on the cord hides both the winding
  // and the wood behind the N1 fist from the default rear camera.
  const grip=new THREE.Vector3(-.115,0,0);
  // @frame
  function place(palm,rotation,angle){
    mesh.position.copy(grip).applyQuaternion(rotation).add(palm);
    mesh.quaternion.copy(rotation);mesh.rotateX(angle);
  }
  // @endframe
  return {mesh,place,dispose(){geometry.dispose();material.dispose();}};
}
