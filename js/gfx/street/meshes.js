import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildItemGeometry,triangleCount,colour,poleContacts} from './parts.js';
import {streetMaterials} from './materials.js';
import {wireMaterial} from './wire_material.js';
import {STREET_KIT,STREET_RULES} from './street_data.js';
import {dressingMaterials} from './materials.js';
import {budgetFor} from '../budget.js';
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
 const result=[],poles=new Map((plan.items||[]).filter(p=>p.kind==='pole').map(p=>[p.id,p]));
  const openPoleLeads=new Set();
 const renderPoints=wire=>{
  if(!['coil','tangle'].includes(wire.kind)||!poles.has(wire.pole))return wire.pts;
  const pole=poles.get(wire.pole),contacts=poleContacts(pole.item);
  if(contacts.length<2)return wire.pts;
  const world=p=>[pole.x+Math.cos(pole.yaw)*p[0]+Math.sin(pole.yaw)*p[2],pole.y+p[1],pole.z-Math.sin(pole.yaw)*p[0]+Math.cos(pole.yaw)*p[2]];
  const a=world(contacts[0]),b=world(contacts.at(-1)),heights=wire.pts.filter((_,i)=>i%3===1);
  // A pole can carry both authored coil and tangle records. They describe one
  // visible lead; drawing both between the same two contacts closes a loop.
  // Keep the first lead and make later records degenerate, preserving IDs,
  // segment count and submitted triangles without adding a second path.
  if(openPoleLeads.has(wire.pole))return Array.from({length:wire.pts.length},(_,i)=>a[i%3]);
  openPoleLeads.add(wire.pole);
  const sag=Math.max(.15,Math.min(.9,(Math.max(...heights)-Math.min(...heights))*.5)),points=[],segments=wire.pts.length/3-1;
  for(let i=0;i<=segments;i++){
   const t=i/segments;
   points.push(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t);
  }
  return points;
 };
 for(const [cell,wires]of cells){
  const n=wires.reduce((s,w)=>s+(w.pts.length/3-1)*6,0),pos=new Float32Array(n*3),other=new Float32Array(n*3),side=new Float32Array(n),edge=new Float32Array(n),d=new Float32Array(n),far=new Float32Array(n),colors=new Float32Array(n*3);let v=0;
  for(const w of wires){const pts=renderPoints(w),col=w.far?new THREE.Color(0x1d1d1f):colour(w.mv?'s.cable_grey':'s.cable');
   // Both adjoining quads use the same tangent at their shared point. Separate
   // segment normals leave hard gaps/overlaps that a side fringe cannot filter.
   const tangent=(index,sign)=>{const prev=Math.max(0,index-3),next=Math.min(pts.length-3,index+3);return [0,1,2].map(k=>pts[index+k]+sign*(pts[next+k]-pts[prev+k]));};
   for(let i=0;i<pts.length-3;i+=3){const a=pts.slice(i,i+3),b=pts.slice(i+3,i+6);
    const start=tangent(i,1),endOther=tangent(i+3,-1);
    // End vertices reverse direction, so reverse their side signs as well.
    for(const [end,s]of [[0,-1],[0,1],[1,1],[1,1],[0,1],[1,-1]]){pos.set(end?b:a,v*3);other.set(end?endOther:start,v*3);side[v]=s;edge[v]=end?-s:s;d[v]=w.d;far[v]=w.far?1:0;colors.set([col.r,col.g,col.b],v*3);v++;}
   }
  }
  const g=new THREE.BufferGeometry();for(const [name,array,size]of [['position',pos,3],['aOther',other,3],['aSide',side,1],['aEdge',edge,1],['aDiameter',d,1],['aFar',far,1],['color',colors,3]])g.setAttribute(name,new THREE.BufferAttribute(array,size));g.computeBoundingBox();
  // Cell submission follows the immutable placement stream. A pole lead is a
  // rendering detail; moving it onto its insulators must not select more cells.
  // Keep the actual rendered bounds too, rather than shrinking the mesh bounds.
  const authoredBounds=new THREE.Box3(),point=new THREE.Vector3();
  for(const w of wires)for(let i=0;i<w.pts.length;i+=3)authoredBounds.expandByPoint(point.set(Math.fround(w.pts[i]),Math.fround(w.pts[i+1]),Math.fround(w.pts[i+2])));
  g.boundingBox.union(authoredBounds);
  g.computeBoundingSphere();
  const mesh=tag(new THREE.Mesh(g,wireMaterial()),'wire_'+cell.replace(':','_'));mesh.renderOrder=2;result.push({mesh,cell,triangles:n/3,bounds:[authoredBounds.min.x,authoredBounds.min.z,authoredBounds.max.x,authoredBounds.max.z]});
 }
 return result;
}

const kitItems=new Map(STREET_KIT.items.map(i=>[i.id,i]));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const emptyGeometry=()=>{
 const g=new THREE.BufferGeometry();
 for(const [name,size]of [['position',3],['normal',3],['color',3],['aMat',1],['uv',2]])g.setAttribute(name,new THREE.Float32BufferAttribute([],size));
 return g;
};
export function dressingBucket(row,collection='items'){
 if(row.bucket)return row.bucket;
 if(row.kind==='sign'||row.renderRole==='sign-face')return 'signs';
 if(row.kind==='awning')return 'awnings';if(row.kind==='umbrella')return 'umbrellas';
 if(collection==='seats'||['quan','seat','seating'].includes(row.kind))return 'quan_items';
 if(collection==='facades'||row.kind==='facade_clutter')return 'facade_clutter';
 return 'clutter';
}

/** Partition roles before looking up geometry. Metadata and glyphs are not kit instances. */
export function dressingItems(plan){
 const result=[],seen=new Set();
 for(const collection of ['items','facades','seats'])for(const row of plan[collection]??[]){
  const pass=row.pass??(['pole','lamp','attachment','meter'].includes(row.kind)?1:collection==='facades'?3:collection==='seats'?5:7);
  if(pass<=2)continue;
  if(['clearance','sign-face','bike_row','bike','decal'].includes(row.renderRole)||['bike','bikeRow','decal'].includes(row.kind))continue;
  if(!kitItems.has(row.item))throw Error('Missing dressing kit geometry '+String(row.item)+' for '+row.id);
  if(typeof row.id!=='string'||seen.has(row.id))throw Error('Duplicate/missing dressing ID '+row.id);
  if(row.count!==undefined&&row.count!==1)throw Error('Dressing kit count must be one '+row.id);
  seen.add(row.id);
  const pose=row.pose??row,scale=row.scale??[1,1,1];
  if(!['x','y','z','yaw'].every(k=>Number.isFinite(pose[k]))||!['pitch','roll'].every(k=>pose[k]===undefined||Number.isFinite(pose[k]))||
   !Array.isArray(scale)||scale.length!==3||!scale.every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid dressing transform '+row.id);
  result.push({row,pass,collection,bucket:dressingBucket(row,collection),pose,scale,
   cell:row.cell??Math.floor(pose.x/300)+':'+Math.floor(pose.z/300)});
 }
 return result.sort((a,b)=>compare(a.row.id,b.row.id));
}

function clothPart(part,template){
 const indexed=new THREE.PlaneGeometry(part.s[0],part.s[1],8,1),g=indexed.toNonIndexed();indexed.dispose();const p=g.attributes.position,u=g.attributes.uv;
 for(let i=0;i<p.count;i++){
  const t=p.getX(i)/part.s[0]+.5;
  let y=p.getY(i)-(part.sag??0)*4*t*(1-t);
  if(part.valance==='scallop'&&p.getY(i)<0)y-=part.s[1]*.25*Math.sin(t*Math.PI*8)**2;
  p.setY(i,y);u.setXY(i,u.getX(i)*part.s[0],u.getY(i)*part.s[1]);
 }
 for(const name of ['color','aMat']){
  const source=template.attributes[name],data=new Float32Array(p.count*source.itemSize);
  for(let i=0;i<p.count;i++)for(let k=0;k<source.itemSize;k++)data[i*source.itemSize+k]=source.array[k];
  g.setAttribute(name,new THREE.BufferAttribute(data,source.itemSize));
 }
 g.computeVertexNormals();return g;
}

function transformedSource(row,lod,key){
 const item=kitItems.get(row.item),indices=row.partIndices??item.parts.map((_,i)=>i),transforms=new Map((row.partTransforms??[]).map(t=>[t.index,t]));
 if(!indices.every(i=>Number.isInteger(i)&&i>=0&&i<item.parts.length)||new Set(indices).size!==indices.length)throw Error('Invalid part indices '+row.id);
 // Producer transforms are authoritative, including the grounded tilted post.
 if(!transforms.size&&!item.parts.some(p=>p.sag||p.valance==='scallop'||p.billboard==='cross')){
  return buildItemGeometry({...item,parts:indices.map(i=>item.parts[i])},lod,{materialKey:key});
 }
 const parts=[];
 try{
  for(const index of indices){
   const p=item.parts[index],t=transforms.get(index),part={...p,p:[0,0,0],rx:0,ry:0,rz:0};
   const note=['cone','pyr'].includes(p.t)?'canopy':p.t==='c'&&p.s[2]>1?'cyl seg 6':item.lod.lod1;
   const source={...item,id:'street-part',cat:'part',parts:[part],lod:{lod1:note,lod2:item.lod.lod2}};
   // Keep source topology while applying an explicit per-part transform. LOD1
   // may simplify volumes, but must not reinterpret a rotated post as a card.
   let g=buildItemGeometry(source,lod,{materialKey:key});
   if(!triangleCount(g)){g.dispose();continue;}
   if(p.t==='p'&&(p.sag||p.valance==='scallop')){const next=clothPart(p,g);g.dispose();g=next;}
   const scale=t?.scale??[1,1,1],position=t?.position??p.p;
   const angles=t?[t.pitch,t.yaw,t.roll]:[(p.rx??0)*Math.PI/180,(p.ry??0)*Math.PI/180,(p.rz??0)*Math.PI/180];
   if(![...scale,...position,...angles].every(Number.isFinite))throw Error('Invalid part transform '+row.id);
   const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles)),new THREE.Vector3(...scale));
   g.applyMatrix4(matrix);parts.push({g,p,index});
   if(p.billboard==='cross'){
    const cross=g.clone();cross.translate(...position.map(n=>-n));cross.rotateY(Math.PI/2);cross.translate(...position);parts.push({g:cross,p,index});
   }
  }
  if(!transforms.size&&(item.cat==='awning'||item.cat==='umbrella'||item.id==='stall_table_umb')){
   const canopy=parts.filter(({p})=>['fabric','tarp','umbrella','translucent'].includes(p.m)||(item.cat==='awning'&&p.m==='metal_rust'));
   for(const v of parts)v.g.computeBoundingBox();
   const lift=canopy.length?Math.max(0,2.60001-Math.min(...canopy.map(v=>v.g.boundingBox.min.y))):0;
   if(lift)for(const {g,p}of parts){
    if(canopy.some(v=>v.g===g)||p.p[1]>2)g.translate(0,lift,0);
    else if(p.t==='c'&&p.s[2]>1){const a=g.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)*(p.s[2]+lift)/p.s[2]);g.computeVertexNormals();}
   }
  }
  return parts.length?mergeGeometries(parts.map(v=>v.g),false):emptyGeometry();
 }finally{for(const {g}of parts)g.dispose();}
}

function canopyPlane(g){
 const p=g.attributes.position,m=g.attributes.aMat,classes=Object.keys(STREET_KIT.material_classes),canopy=new THREE.Box3();let exemplar=-1;
 for(let i=0;i<p.count;i++)if(['fabric','tarp','umbrella','translucent','metal_rust'].includes(classes[m.getX(i)])){canopy.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i));exemplar=i;}
 if(exemplar<0)return emptyGeometry();
 const {min:a,max:b}=canopy,vertices=[a.x,b.y,a.z,b.x,b.y,a.z,b.x,a.y,b.z,a.x,a.y,b.z],indices=[0,2,1,0,3,2];
 const result=emptyGeometry(),P=[],C=[],M=[],UV=[];
 for(const i of indices){P.push(...vertices.slice(i*3,i*3+3));C.push(...[0,1,2].map(k=>g.attributes.color.array[exemplar*3+k]));M.push(m.getX(exemplar));UV.push((i===1||i===2)?1:0,i>=2?1:0);}
 result.setAttribute('position',new THREE.Float32BufferAttribute(P,3));result.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
 result.setAttribute('aMat',new THREE.Float32BufferAttribute(M,1));result.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));result.computeVertexNormals();return result;
}

/** The same real geometry supplies construction and costs; no guessed tri padding. */
export function buildDressingGeometry(row,lod=0,profile='T3',key='opaque'){
 const item=kitItems.get(row.item);if(!item||![0,1,2].includes(lod)||!['opaque','emit'].includes(key))throw Error('Missing dressing geometry cost '+row.item+':'+lod+':'+key);
 if(lod===2&&item.lod.lod2==='none')return emptyGeometry();
 let g;
 if(item.cat==='awning'&&(lod>0||['T0','T1'].includes(profile))){
  const full=transformedSource(row,0,key);try{g=canopyPlane(full);}finally{full.dispose();}
 }else g=transformedSource(row,Math.min(lod,1),key);
 g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function dressingMatrix(record){
 const {pose,scale}=record;
 // Layout ABI: pitch, then roll, then yaw (YZX active Euler).
 return new THREE.Matrix4().compose(new THREE.Vector3(pose.x,pose.y,pose.z),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.pitch??0,pose.yaw,pose.roll??0,'YZX')),new THREE.Vector3(...scale));
}

// Bounds/byte metadata may outlive a cell; attribute arrays may not. Union all
// existing LODs before selecting cells, including transformed canopies/cards.
export function dressingResidencyRecords(plan){
 return dressingItems(plan).map(record=>{
  const matrix=dressingMatrix(record),bounds=new THREE.Box3();let geometryBytes=0;
  for(let lod=0;lod<3;lod++)for(const key of ['opaque','emit']){
   const g=buildDressingGeometry(record.row,lod,plan.profile,key);
   try{
    g.applyMatrix4(matrix);g.computeBoundingBox();bounds.union(g.boundingBox);
    geometryBytes+=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+g.attributes.position.count*4;
   }finally{g.dispose();}
  }
  return {...record,bounds,geometryBytes};
 }).filter(r=>!r.bounds.isEmpty());
}

export function dressingCamera(camera,view={}){
 const p=camera?.position??camera;if(!p||![p.x,p.z,p.y??0].every(Number.isFinite))throw Error('Finite street camera required');
 const direction=view.direction??camera.direction??(typeof camera.getWorldDirection==='function'?camera.getWorldDirection(new THREE.Vector3()):undefined);
 let intersectsBox=view.intersectsBox??camera.intersectsBox;
 if(!intersectsBox&&camera.projectionMatrix&&camera.matrixWorldInverse){
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  intersectsBox=box=>frustum.intersectsBox(box);
 }
 return {position:p,direction,isOrthographicCamera:!!camera.isOrthographicCamera,intersectsBox};
}

export function buildDressingMeshes(plan,options={}){
 const profile=plan.profile,materials=dressingMaterials(),groups=new Map(),records=[],batches=[];
 const maxBufferBytes=Math.min(options.maxBufferBytes??Infinity,budgetFor(profile).gfx2TexMiB*1048576);
 if(!Number.isFinite(maxBufferBytes)||maxBufferBytes<=0)throw Error('Invalid dressing buffer bound');
 let sourceBytes=0,vertices=0;
 try{
  for(const record of dressingItems(plan)){
   const matrix=dressingMatrix(record),bounds=new THREE.Box3();record.lodTriangles=[0,0,0];
   for(let lod=0;lod<3;lod++)for(const key of ['opaque','emit']){
    const g=buildDressingGeometry(record.row,lod,profile,key),triangles=triangleCount(g);
    if(!triangles){g.dispose();continue;}
    sourceBytes+=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0);vertices+=g.attributes.position.count;
    // Source buffers coexist with their merged copy and a Uint32 index during
    // construction. Bound that measured peak before retaining the next part.
    if(sourceBytes*2+vertices*Uint32Array.BYTES_PER_ELEMENT>maxBufferBytes){g.dispose();throw Error('Dressing owned buffer budget exceeded');}
    record.lodTriangles[lod]+=triangles;
    g.applyMatrix4(matrix);g.computeBoundingBox();bounds.union(g.boundingBox);
    const cast=lod===0&&key==='opaque'&&!['T0','T1'].includes(profile),batchKey=record.cell+'|'+key+'|'+cast;
    if(!groups.has(batchKey))groups.set(batchKey,{cell:record.cell,key,cast,parts:[]});
    groups.get(batchKey).parts.push({g,record,lod,triangles});
   }
   record.bounds=bounds;records.push(record);
  }
  for(const group of [...groups.values()].sort((a,b)=>compare(a.cell,b.cell)||compare(a.key,b.key)||Number(b.cast)-Number(a.cast))){
   const geometry=mergeGeometries(group.parts.map(p=>p.g),false),ranges=[];let offset=0;
   for(const part of group.parts){
    const count=part.g.attributes.position.count;ranges.push({record:part.record,lod:part.lod,start:offset,count,triangles:part.triangles});offset+=count;
   }
   geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(offset),1));geometry.index.setUsage(THREE.DynamicDrawUsage);geometry.setDrawRange(0,0);
   geometry.computeBoundingBox();geometry.computeBoundingSphere();
   const mesh=tag(new THREE.Mesh(geometry,materials[group.key]),'dressing_'+group.cell+'_'+group.key+'_'+Number(group.cast),group.cast);
   Object.assign(mesh.userData,{streetSession:2,cell:group.cell,streetRanges:ranges.map(r=>({id:r.record.row.id,pass:r.record.pass,lod:r.lod,start:r.start,count:r.count}))});
   mesh.customDepthMaterial=materials.depth;mesh.customDistanceMaterial=materials.distance;mesh.visible=false;
   batches.push({mesh,ranges,cell:group.cell,key:group.key,cast:group.cast});
  }
  return {batches,records};
 }catch(error){for(const batch of batches){batch.mesh.geometry.dispose();batch.mesh.dispose?.();}throw error;
 }finally{for(const group of groups.values())for(const part of group.parts)part.g.dispose();}
}

export function dressingLod(record,camera,profile){
 const p=camera.position??camera,r=STREET_RULES.caps.lod_radius_m[profile],b=record.bounds;
 if(b.isEmpty())return -1;
 const dx=Math.max(b.min.x-p.x,0,p.x-b.max.x),dz=Math.max(b.min.z-p.z,0,p.z-b.max.z),distance=Math.hypot(dx,dz);
 if(distance>r[2]&&!camera.isOrthographicCamera)return -1;
 const dir=camera.direction;
 if(dir){
  const x=dir.x>=0?b.max.x:b.min.x,z=dir.z>=0?b.max.z:b.min.z;
  if((x-p.x)*dir.x+(z-p.z)*dir.z < -8)return -1;
 }
 if(typeof camera.intersectsBox==='function'&&!camera.intersectsBox(b))return -1;
 const lod=profile==='T0'?1:distance<r[0]?0:distance<r[1]?1:2;
 return record.lodTriangles?.[lod]===0?-1:lod;
}

export function updateDressingMeshes(model,camera,profile){
 const lods=new Map(model.records.map(r=>[r.row.id,dressingLod(r,camera,profile)]));
 for(const batch of model.batches){
  const index=batch.mesh.geometry.index;let count=0;
  for(const range of batch.ranges)if(lods.get(range.record.row.id)===range.lod)for(let i=0;i<range.count;i++)index.array[count++]=range.start+i;
  index.needsUpdate=true;batch.mesh.geometry.setDrawRange(0,count);batch.mesh.visible=count>0;
 }
 return lods;
}
