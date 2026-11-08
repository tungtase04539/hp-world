import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildItemGeometry,triangleCount,colour} from './parts.js';
import {streetMaterials} from './materials.js';
import {wireMaterial} from './wire_material.js';
export function tag(mesh,name,cast=false){mesh.name='gfx_street_'+name;mesh.userData.gfxSys='street';mesh.userData.gfx2=true;mesh.userData.noCull=true;mesh.userData.dyn=true;mesh.userData.streetCast=cast;mesh.matrixAutoUpdate=false;mesh.castShadow=cast;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.updateMatrixWorld(true);return mesh;}
export function buildKitMeshes(plan){
 const materials=streetMaterials(),ids=[...new Set(plan.items.map(p=>p.item))].sort(),batches=[],costs={variants:{}};
 for(let lod=0;lod<3;lod++)for(const key of ['opaque','emit']){
  const geos=[],variants=new Map();let total=0;
  for(const id of ids){
   const g=buildItemGeometry(id,lod,{materialKey:key,legacyLamp:true}),tri=triangleCount(g);
   costs[id]||=[];costs[id][lod]||={};costs[id][lod][key]=tri;
   if(!tri){g.dispose();continue;}
   const index=geos.length;g.setAttribute('aVar',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(index),1));geos.push(g);variants.set(id,index);total+=tri;
  }
  costs.variants[lod]||={};costs.variants[lod][key]=total;if(!geos.length)continue;
  const g=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());
  const a=new THREE.InstancedBufferAttribute(new Float32Array(plan.items.length),1);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aVariant',a);
  const mesh=tag(new THREE.InstancedMesh(g,materials[key],plan.items.length),key+'_'+lod,lod===0&&key==='opaque');mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.customDepthMaterial=materials.depth;mesh.customDistanceMaterial=materials.distance;
  batches.push({mesh,lod,key,variants,activeTriangles:0});
 }
 return {batches,costs};
}
export function buildWireMeshes(plan){
 const cells=new Map();for(const wire of plan.wires){if(!cells.has(wire.cell))cells.set(wire.cell,[]);cells.get(wire.cell).push(wire);}
 const result=[];
 for(const [cell,wires]of cells){
  const n=wires.reduce((s,w)=>s+(w.pts.length/3-1)*6,0),pos=new Float32Array(n*3),other=new Float32Array(n*3),side=new Float32Array(n),edge=new Float32Array(n),d=new Float32Array(n),far=new Float32Array(n),colors=new Float32Array(n*3);let v=0;
  for(const w of wires){const col=colour(w.mv?'s.cable_grey':'s.cable');if(w.far)col.multiplyScalar(.25);
   // Both adjoining quads use the same tangent at their shared point. Separate
   // segment normals leave hard gaps/overlaps that a side fringe cannot filter.
   const tangent=(index,sign)=>{const prev=Math.max(0,index-3),next=Math.min(w.pts.length-3,index+3);return [0,1,2].map(k=>w.pts[index+k]+sign*(w.pts[next+k]-w.pts[prev+k]));};
   for(let i=0;i<w.pts.length-3;i+=3){const a=w.pts.slice(i,i+3),b=w.pts.slice(i+3,i+6);
    const start=tangent(i,1),endOther=tangent(i+3,-1);
    // End vertices reverse direction, so reverse their side signs as well.
    for(const [end,s]of [[0,-1],[0,1],[1,1],[1,1],[0,1],[1,-1]]){pos.set(end?b:a,v*3);other.set(end?endOther:start,v*3);side[v]=s;edge[v]=end?-s:s;d[v]=w.d;far[v]=w.far?1:0;colors.set([col.r,col.g,col.b],v*3);v++;}
   }
  }
  const g=new THREE.BufferGeometry();for(const [name,array,size]of [['position',pos,3],['aOther',other,3],['aSide',side,1],['aEdge',edge,1],['aDiameter',d,1],['aFar',far,1],['color',colors,3]])g.setAttribute(name,new THREE.BufferAttribute(array,size));g.computeBoundingSphere();g.computeBoundingBox();
  const mesh=tag(new THREE.Mesh(g,wireMaterial()),'wire_'+cell.replace(':','_'));mesh.renderOrder=2;result.push({mesh,cell,triangles:n/3,bounds:[g.boundingBox.min.x,g.boundingBox.min.z,g.boundingBox.max.x,g.boundingBox.max.z]});
 }
 return result;
}
