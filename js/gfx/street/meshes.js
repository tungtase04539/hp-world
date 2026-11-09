import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildItemGeometry,triangleCount,colour,itemById,normalizedPart} from './parts.js';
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
 // A service jumper is open between two distinct authored insulators. The
 // placement stream retains the original coil record; only its mesh changes.
 const poles=new Map((plan.items||[]).filter(p=>p.kind==='pole').map(p=>[p.id,p]));
 function points(w){
  const pole=poles.get(w.pole);
  if(!pole||!['coil','tangle'].includes(w.kind))return w.pts;
  const item=itemById(pole.item),ins=item.parts.filter(p=>p.c==='s.insulator');
  const low=Math.min(...ins.map(p=>p.p[1])),row=ins.filter(p=>Math.abs(p.p[1]-low)<.1);
  if(row.length<2)return w.pts;
  const contact=source=>{
   const q=normalizedPart(item,source),v=new THREE.Vector3(...q.p);v.y+=q.s[2]/2;
   if(q.streetTurn)v.applyAxisAngle(new THREE.Vector3(0,1,0),-Math.PI/2);
   v.applyAxisAngle(new THREE.Vector3(0,1,0),pole.yaw);return [v.x+pole.x,v.y+pole.y,v.z+pole.z];
  };
  const a=contact(row[0]),b=contact(row.at(-1)),n=w.pts.length/3-1;
  const ys=w.pts.filter((_,i)=>i%3===1),sag=Math.max(.25,Math.min(w.kind==='tangle'?1.2:.6,(Math.max(...ys)-Math.min(...ys))*.5));
  // Bow out of the insulator plane so the open jumper clears the shaft.
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
  const result=[];for(let i=0;i<=n;i++){const t=i/n,bend=4*t*(1-t);result.push(a[0]+dx*t-dz/length*.3*bend,a[1]+(b[1]-a[1])*t-sag*bend,a[2]+dz*t+dx/length*.3*bend);}
  return result;
 }
 const cells=new Map();for(const wire of plan.wires){if(!cells.has(wire.cell))cells.set(wire.cell,[]);cells.get(wire.cell).push(wire);}
 const result=[];
 for(const [cell,wires]of cells){
  const n=wires.reduce((s,w)=>s+(w.pts.length/3-1)*6,0),pos=new Float32Array(n*3),other=new Float32Array(n*3),side=new Float32Array(n),edge=new Float32Array(n),d=new Float32Array(n),far=new Float32Array(n),colors=new Float32Array(n*3);let v=0;
  for(const w of wires){const col=colour(w.mv?'s.cable_grey':'s.cable');if(w.far)col.multiplyScalar(.25);
   const pts=points(w);
   // Both adjoining quads use the same tangent at their shared point. Separate
   // segment normals leave hard gaps/overlaps that a side fringe cannot filter.
   const tangent=(index,sign)=>{const prev=Math.max(0,index-3),next=Math.min(pts.length-3,index+3);return [0,1,2].map(k=>pts[index+k]+sign*(pts[next+k]-pts[prev+k]));};
   for(let i=0;i<pts.length-3;i+=3){const a=pts.slice(i,i+3),b=pts.slice(i+3,i+6);
    const start=tangent(i,1),endOther=tangent(i+3,-1);
    // End vertices reverse direction, so reverse their side signs as well.
    for(const [end,s]of [[0,-1],[0,1],[1,1],[1,1],[0,1],[1,-1]]){pos.set(end?b:a,v*3);other.set(end?endOther:start,v*3);side[v]=s;edge[v]=end?-s:s;d[v]=w.d;far[v]=w.far?1:0;colors.set([col.r,col.g,col.b],v*3);v++;}
   }
  }
  const g=new THREE.BufferGeometry();for(const [name,array,size]of [['position',pos,3],['aOther',other,3],['aSide',side,1],['aEdge',edge,1],['aDiameter',d,1],['aFar',far,1],['color',colors,3]])g.setAttribute(name,new THREE.BufferAttribute(array,size));g.computeBoundingSphere();g.computeBoundingBox();
  // Keep the authored selection envelope (also used by countCost). The small
  // local jumper correction must not change weak-tier cell admission.
  const box=new THREE.Box3(),point=new THREE.Vector3();for(const w of wires)for(let i=0;i<w.pts.length;i+=3)box.expandByPoint(point.set(Math.fround(w.pts[i]),Math.fround(w.pts[i+1]),Math.fround(w.pts[i+2])));
  const mesh=tag(new THREE.Mesh(g,wireMaterial()),'wire_'+cell.replace(':','_'));mesh.renderOrder=2;result.push({mesh,cell,triangles:n/3,bounds:[box.min.x,box.min.z,box.max.x,box.max.z]});
 }
 return result;
}
