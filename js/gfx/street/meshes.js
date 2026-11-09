import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildItemGeometry,triangleCount,colour,poleContacts} from './parts.js';
import {streetMaterials} from './materials.js';
import {wireMaterial} from './wire_material.js';
import {STREET_KIT,STREET_RULES} from './street_data.js';
import {dressingMaterials} from './materials.js';
import {itemEnvelope} from './awnings.js';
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

const compare=(a,b)=>a<b?-1:a>b?1:0;
const sourceItems=new Map(STREET_KIT.items.map(row=>[row.id,row]));
const RAD=Math.PI/180;
export const streetGeometryBytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength??0);
export function dressingPose(row){return row.pose??{x:row.x,y:row.y,z:row.z,yaw:row.yaw??0};}
export function dressingCell(row){const p=dressingPose(row);return row.cell??`${Math.floor(p.x/300)}:${Math.floor(p.z/300)}`;}
function matrix(p,scale=[1,1,1]){
 if(!p||![p.x,p.y,p.z,p.yaw??0,p.pitch??0,p.roll??0,...scale].every(Number.isFinite)||scale.some(n=>n<=0))throw Error('Invalid dressing transform');
 return new THREE.Matrix4().compose(new THREE.Vector3(p.x,p.y,p.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch??0,p.yaw??0,p.roll??0,'XYZ')),new THREE.Vector3(...scale));
}
function scaleOf(row){return typeof row.scale==='number'?[row.scale,row.scale,row.scale]:row.scale??[1,1,1];}
function inferredPass(row,key){return row.pass??(key==='facades'?3:key==='seats'?5:sourceItems.get(row.item)?.cat==='pole'?1:null);}

/** Partition every rendering role before any geometry allocation. */
export function dressingRows(plan){
 const unique=key=>{const rows=plan[key]??[],map=new Map();for(const row of rows){if(typeof row.id!=='string'||map.has(row.id))throw Error('Duplicate/missing dressing ID '+row.id);map.set(row.id,row);}return map;};
 const legacy=[],kit=[],signFaces=[],signs=unique('signs'),bikes=unique('bikes'),bikeRows=unique('bikeRows'),decals=unique('decals');
 const seen=new Set(),clearance=[];
 for(const key of ['items','facades','seats'])for(const row of plan[key]??[]){
  if(typeof row.id!=='string'||seen.has(row.id))throw Error('Duplicate/missing dressing ID '+row.id);seen.add(row.id);
  const role=row.renderRole;
  if(role==='clearance'){clearance.push(row);continue;}
  if(role==='sign-face'){if(!row.sign||!signs.has(row.sign.id))throw Error('Missing sign descriptor '+row.id);signFaces.push(row);continue;}
  if(role==='parked_bike'||row.kind==='bike'){if(!bikes.has(row.id))bikes.set(row.id,row);continue;}
  if(role==='bike_row'||row.kind==='bikeRow'){if(!bikeRows.has(row.id))bikeRows.set(row.id,row);continue;}
  if(row.kind==='decal'||row.bucket==='decals'){if(!decals.has(row.id))decals.set(row.id,row);continue;}
  const item=sourceItems.get(row.item);if(!item)throw Error('Unknown dressing kit item '+row.item);
  const pass=inferredPass(row,key);if(!Number.isInteger(pass)||pass<1||pass>8)throw Error('Missing dressing pass '+row.id);
  (pass<=2?legacy:kit).push({...row,pass});
 }
 return {legacy,kit:kit.sort((a,b)=>compare(a.id,b.id)),signFaces,signs:[...signs.values()],bikes:[...bikes.values()],bikeRows:[...bikeRows.values()],decals:[...decals.values()],clearance};
}
function merge(parts){
 if(!parts.length){const g=new THREE.BufferGeometry();for(const [n,s] of [['position',3],['normal',3],['color',3],['aMat',1],['uv',2]])g.setAttribute(n,new THREE.Float32BufferAttribute([],s));return g;}
 const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!g)throw Error('Incompatible dressing geometry');return g;
}
function sourcePart(item,p,lod){
 // Suppress the item's automatic canopy lift: partTransforms already include
 // the planner's measured lift and grounded support extension.
 const local={...p,p:[0,0,0],rx:0,ry:0,rz:0};
 let g=buildItemGeometry({id:item.id+'/part',cat:'assembly',parts:[local],lod:item.lod},lod);
 if(p.cloth&&p.sag&&(p.t==='p'||p.face||p.card)&&lod===0){
  const c=Array.from(g.attributes.color.array.slice(0,3)),m=g.attributes.aMat.getX(0);g.dispose();
  const plane=new THREE.PlaneGeometry(p.s[0],p.s[1],8,1);g=plane.toNonIndexed();plane.dispose();
  const pos=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<pos.count;i++){const t=pos.getX(i)/p.s[0]+.5;pos.setY(i,pos.getY(i)-p.sag*4*t*(1-t));uv.setXY(i,uv.getX(i)*p.s[0],uv.getY(i)*p.s[1]);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:pos.count},()=>c).flat(),3));
  g.setAttribute('aMat',new THREE.Float32BufferAttribute(new Float32Array(pos.count).fill(m),1));g.computeVertexNormals();
 }
 if(lod===1&&g.attributes.position.count){
  const near=sourcePart(item,p,0);near.computeBoundingBox();g.computeBoundingBox();
  const fullSize=near.boundingBox.getSize(new THREE.Vector3()),size=g.boundingBox.getSize(new THREE.Vector3()),centre=g.boundingBox.getCenter(new THREE.Vector3()),target=near.boundingBox.getCenter(new THREE.Vector3());
  // A reduced cone/card must stay in its original envelope; in particular a
  // centred card cannot lower a planner-lifted canopy into the body band.
  g.translate(-centre.x,-centre.y,-centre.z);g.scale(size.x?Math.min(1,fullSize.x/size.x):1,size.y?Math.min(1,fullSize.y/size.y):1,size.z?Math.min(1,fullSize.z/size.z):1);g.translate(target.x,target.y,target.z);near.dispose();
 }
 return g;
}
/** Real source geometry, including part-space transforms, then the full pose. */
export function dressingGeometry(row,lod=0,profile='T3'){
 const item=sourceItems.get(row.item);if(!item)throw Error('Unknown dressing kit item '+row.item);
 if(![0,1,2].includes(lod))throw Error('Unknown dressing LOD');
 let level=lod;
 if(item.cat==='awning'&&(profile==='T1'||profile==='T0'))level=1;
 // The source builder implements only pole LOD2. Keep the authored LOD1
 // silhouette where the source requests a far card, disc, box or facade bake.
 // Rows explicitly authored as "none" retain that zero-cost LOD.
 if(level===2&&item.cat!=='pole'&&item.lod.lod2.trim()!=='none')level=1;
 let g;
 if(item.cat==='awning'&&['T1','T0'].includes(profile)){
  const index=(row.partIndices??[0])[0],p=item.parts[index],t=row.partTransforms?.find(t=>t.index===index);
  if(!p)throw Error('Missing awning canopy '+row.id);
  const size=p.t==='b'?[p.s[0],p.s[2]]:p.t==='qcyl'?[p.s[0],p.s[1]*Math.SQRT2]:p.s;
  g=sourcePart(item,{...p,t:'p',s:size,cloth:false,sag:0},0);
  if(p.t==='b')g.rotateX(-Math.PI/2);
  if(p.t==='qcyl')g.rotateX(Math.PI/4).translate(0,-p.s[1]/2,p.s[1]/2);
  const pos=t?.position??p.p;
  g.applyMatrix4(matrix({x:pos[0],y:pos[1],z:pos[2],pitch:t?.pitch??(p.rx??0)*RAD,yaw:t?.yaw??(p.ry??0)*RAD,roll:t?.roll??(p.rz??0)*RAD},t?.scale??[1,1,1]));
  if(!row.partTransforms)g.translate(0,itemEnvelope(item.id).lift,0);
 }else if(row.partTransforms||row.partIndices||level===0&&item.parts.some(p=>p.cloth&&p.sag)){
  const indices=row.partIndices??item.parts.map((_,i)=>i),transforms=new Map((row.partTransforms??[]).map(t=>[t.index,t]));
  if(new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||!item.parts[i]))throw Error('Invalid dressing part indices '+row.id);
  const parts=[];
  try{for(const index of indices){
   const p=item.parts[index],t=transforms.get(index),part=sourcePart(item,p,level);
   const pos=t?.position??p.p,pose={x:pos[0],y:pos[1],z:pos[2],pitch:t?.pitch??(p.rx??0)*RAD,yaw:t?.yaw??(p.ry??0)*RAD,roll:t?.roll??(p.rz??0)*RAD};
   part.applyMatrix4(matrix(pose,t?.scale??[1,1,1]));
   if(!row.partTransforms&&item.cat==='awning'){
    const lift=itemEnvelope(item.id).lift;
    if(lift){if(['fabric','tarp','translucent','metal_rust'].includes(p.m)||p.p[1]>2)part.translate(0,lift,0);
     else if(p.t==='c'&&p.s[2]>1)part.scale(1,(p.s[2]+lift)/p.s[2],1);}
   }
   parts.push(part);
  }g=merge(parts);}catch(e){parts.forEach(p=>p.dispose());throw e;}
 }else g=buildItemGeometry(item,level);
 const world=matrix(dressingPose(row),scaleOf(row));g.applyMatrix4(world);g.computeBoundingBox();g.computeBoundingSphere();
 g.userData={item:item.id,lod,sourceLod:level,triangles:triangleCount(g),id:row.id};return g;
}
function declaredBounds(row){
 const box=new THREE.Box3(),m=matrix(dressingPose(row),scaleOf(row));
 for(const value of [row.body,row.geometryBody,row.canopyBounds])if(value?.min&&value?.max){
  const b=new THREE.Box3(new THREE.Vector3(...value.min),new THREE.Vector3(...value.max));if(value.space!=='world')b.applyMatrix4(m);box.union(b);
 }
 if(Array.isArray(row.bounds)&&row.bounds.length===6)box.union(new THREE.Box3(new THREE.Vector3(...row.bounds.slice(0,3)),new THREE.Vector3(...row.bounds.slice(3))));
 return box;
}
/** Bounds affect rejection; authored distance bands select the LOD. */
export function dressingLod(row,bounds,camera,profile){
 const p=camera.position??camera,pose=dressingPose(row),r=STREET_RULES.caps.lod_radius_m[profile];
 if(!r||![p.x,p.z].every(Number.isFinite))throw Error('Invalid dressing view/profile');
 const dx=Math.max(bounds[0]-p.x,0,p.x-bounds[3]),dz=Math.max(bounds[2]-p.z,0,p.z-bounds[5]);
 if(!camera.isOrthographicCamera&&dx*dx+dz*dz>r[2]*r[2])return -1;
 const d=camera.direction;
 if(d&&!camera.isOrthographicCamera){const max=(d.x>=0?bounds[3]:bounds[0])*d.x+(d.z>=0?bounds[5]:bounds[2])*d.z-p.x*d.x-p.z*d.z;if(max < -8)return -1;}
 const distance=Math.hypot(pose.x-p.x,pose.z-p.z);
 return profile==='T0'?1:distance<r[0]?0:distance<r[1]?1:2;
}
function materialGroup(materialClass,profile){
 const name=Object.keys(STREET_KIT.material_classes)[materialClass];
 if(!name)throw Error('Unknown street material class '+materialClass);
 if(name==='emit')return 'emit';
 if(['glass','translucent'].includes(name)&&!['T0','T1'].includes(profile))return 'transparent';
 return name==='card'?'alpha':'opaque';
}

/** One merged index buffer per cell/render state, with explicit LOD ranges.
 * Only selected ranges enter drawRange; unused variants submit zero triangles. */
export function buildBoundedKitMeshes(plan,options={}){
 const profile=options.profile??plan.profile,materials=options.materials??dressingMaterials(profile),rows=dressingRows(plan).kit;
 const groups=new Map(),records=[],batches=[],temporary=new Set();
 const maxBytes=Math.min(options.maxBufferBytes??Infinity,budgetFor(profile).gfx2TexMiB*1048576);let accumulated=0;
 function admit(bytes){accumulated+=bytes;if(accumulated>maxBytes)throw Error('Street kit buffer budget exceeded before publication');}
 try{
  for(const row of rows){
   const record={row,id:row.id,pass:row.pass,cell:dressingCell(row),bounds:null,lods:[]},full=declaredBounds(row);
   for(const lod of [0,1,2]){
    const g=dressingGeometry(row,lod,profile);temporary.add(g);full.union(g.boundingBox);admit(streetGeometryBytes(g));
    const classes=g.attributes.aMat,indices=g.index?.array??Array.from({length:g.attributes.position.count},(_,i)=>i),split=new Map();
    for(let i=0;i<indices.length;i+=3){const key=materialGroup(classes.getX(indices[i]),profile);if(!split.has(key))split.set(key,[]);split.get(key).push(indices[i],indices[i+1],indices[i+2]);}
    for(const [key,index] of split){
     const cast=lod===0&&key==='opaque'&&options.castShadow!==false,id=record.cell+'|'+key+'|'+cast;
     if(!groups.has(id))groups.set(id,{cell:record.cell,key,cast,parts:[]});
     // Keep only this material's vertices. No collapsed triangles or spare
     // variants are copied once per instance.
     const part=new THREE.BufferGeometry();temporary.add(part);
     for(const [name,a] of Object.entries(g.attributes)){const values=new a.array.constructor(index.length*a.itemSize);for(let i=0;i<index.length;i++)for(let j=0;j<a.itemSize;j++)values[i*a.itemSize+j]=a.array[index[i]*a.itemSize+j];part.setAttribute(name,new THREE.BufferAttribute(values,a.itemSize,a.normalized));}
     admit(streetGeometryBytes(part)+index.length*4);
     groups.get(id).parts.push({g:part,record,lod,triangles:index.length/3});
    }
    accumulated-=streetGeometryBytes(g);temporary.delete(g);g.dispose();
   }
   record.bounds=[...full.min.toArray(),...full.max.toArray()];records.push(record);
  }
  for(const [id,group] of [...groups].sort(([a],[b])=>compare(a,b))){
   const inputBytes=group.parts.reduce((n,p)=>n+streetGeometryBytes(p.g),0);if(accumulated+inputBytes>maxBytes)throw Error('Street kit merge peak exceeds buffer budget');
   const g=mergeGeometries(group.parts.map(p=>p.g),false);temporary.add(g);let start=0;
   const ranges=group.parts.map(p=>{const range={id:p.record.id,pass:p.record.pass,lod:p.lod,start,count:p.triangles*3,triangles:p.triangles};start+=range.count;p.record.lods.push({lod:p.lod,key:group.key,cast:group.cast,triangles:p.triangles});return range;});
   for(const p of group.parts){temporary.delete(p.g);p.g.dispose();}
   g.setIndex(new THREE.BufferAttribute(new Uint32Array(start),1));g.index.setUsage(THREE.DynamicDrawUsage);g.setDrawRange(0,0);g.computeBoundingBox();g.computeBoundingSphere();
   const mesh=tag(new THREE.Mesh(g,materials[group.key]),'dressing_'+id.replaceAll('|','_'),group.cast);mesh.visible=false;
   mesh.customDepthMaterial=materials.depth;mesh.customDistanceMaterial=materials.distance;
   mesh.userData.cell=group.cell;mesh.userData.streetRanges=ranges;mesh.userData.streetRole='kit';
   const batch={mesh,cell:group.cell,key:group.key,cast:group.cast,ranges,selected:[]};batches.push(batch);temporary.delete(g);
  }
 }catch(error){for(const g of temporary)g.dispose();for(const b of batches)b.mesh.geometry.dispose();throw error;}
 const byId=new Map(records.map(r=>[r.id,r]));
 function update(camera){
  const lods=new Map(records.map(r=>[r.id,dressingLod(r.row,r.bounds,camera,profile)]));
  for(const b of batches){let n=0;b.selected=[];for(const r of b.ranges)if(lods.get(r.id)===r.lod){b.selected.push(r);for(let i=0;i<r.count;i++)b.mesh.geometry.index.array[n++]=r.start+i;}
   b.mesh.geometry.index.needsUpdate=true;b.mesh.geometry.setDrawRange(0,n);b.mesh.visible=n>0;
  }
 }
 return {batches,records,byId,update,materials,dispose(){for(const b of batches){b.mesh.removeFromParent();b.mesh.geometry.dispose();}batches.length=0;records.length=0;byId.clear();}};
}
