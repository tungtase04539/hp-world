// Self-made bamboo spool: short axle, two end discs and a wound cord band.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {actorMaterial} from '../actor_material.js';
export function createKiteSpool(tier){
  const sides=tier===0?6:tier===1?8:12,parts=[];
  for(const [radius,length,x,color] of [[.023,.17,0,0xc99d59],[.064,.012,-.071,0xd8b66f],[.064,.012,.071,0xd8b66f],[.047,.118,0,0xa89a80],[.049,.002,-.025,0xd4c6aa],[.049,.002,.025,0xd4c6aa]]){
    const g=new THREE.CylinderGeometry(radius,radius,length,sides,1);g.rotateZ(Math.PI/2);g.translate(x,0,0);
    const c=new THREE.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(g);
  }
  const geometry=mergeGeometries(parts);for(const g of parts)g.dispose();
  const material=actorMaterial(tier<=1?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}));
  const mesh=new THREE.Mesh(geometry,material);mesh.name='kite_bamboo_spool';mesh.frustumCulled=false;
  return {mesh,dispose(){geometry.dispose();material.dispose();}};
}
