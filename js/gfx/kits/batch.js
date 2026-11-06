// Main-thread bridge. Each XB3 per-instance parameter tuple needs its own geometry/instance.
import * as DefaultTHREE from 'three';
import {KIT_RENDER} from './render_consts.js';
const {createKitEmitMaterial}=await import(new URL('../materials/kit_emit.js',import.meta.url));
const logged=new Set(),emitMaterials=new WeakMap();
export function multiDrawSupported(renderer){return !!renderer?.extensions?.has?.('WEBGL_multi_draw');}
const attrs={positions:['position',3],normals:['normal',3],uvs:['uv',2],colors:['color',3],gfxTint:['gfxTint',3],gfxAux:['gfxAux',4],kitBld:['kitBld',1],kitWin:['kitWin',1],kitWinFB:['kitWinFB',2],kitNight:['kitNight',4],kitGlow:['kitGlow',4],kitFX:['kitFX',4]};
export function chunkGeometry(THREE,chunk,lease){
 const geometry=new THREE.BufferGeometry(),n=chunk.positions.length/3,layers=new Map((lease?.slots||[]).map(s=>[s.uid,s]));
 for(const [key,[name,size]]of Object.entries(attrs))if(chunk[key])geometry.setAttribute(name,new THREE.BufferAttribute(chunk[key],size,key==='colors'||key==='normals'&&chunk[key] instanceof Int8Array));
 const gfxLayer=new Float32Array(n);for(let v=0;v<n;v++){if(chunk.kind==='emit')continue;const uid=chunk.uids[chunk.gfxMat[v]],slot=layers.get(uid);if(!slot||slot.layer==null)throw Error('Acquire kit uid before upload '+uid);if(slot.poolKey!==chunk.poolKey||slot.kind!==chunk.kind)throw Error('Kit lease pool/program mismatch '+uid);gfxLayer[v]=slot.layer;}
 geometry.setAttribute('gfxLayer',new THREE.BufferAttribute(gfxLayer,1));geometry.setIndex(new THREE.BufferAttribute(chunk.index,1));geometry.userData.gfxMaterialId=chunk.uids[0];geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
function subset(chunk,pg){
 const ids=pg.vertices,map=new Map(ids.map((v,i)=>[v,i])),out={...chunk,paramGroups:[pg]};
 for(const [key,[,size]]of Object.entries(attrs))if(chunk[key]){const source=chunk[key],dest=new source.constructor(ids.length*size);for(let i=0;i<ids.length;i++)for(let j=0;j<size;j++)dest[i*size+j]=source[ids[i]*size+j];out[key]=dest;}
 out.gfxMat=new Uint16Array(ids.map(i=>chunk.gfxMat[i]));const index=[];for(const t of pg.triangles)for(let k=0;k<3;k++){const v=map.get(chunk.index[t*3+k]);if(v===undefined)throw Error('Kit parameter group has mixed triangle');index.push(v);}out.index=new (ids.length<=65535?Uint16Array:Uint32Array)(index);out.tris=index.length/3;return out;
}
function mergeGeometries(THREE,geometries){
 const out=new THREE.BufferGeometry();if(!geometries.length){out.setAttribute('position',new THREE.BufferAttribute(new Float32Array(),3));out.setIndex([]);out.computeBoundingBox();out.computeBoundingSphere();return out;}
 const vertices=geometries.reduce((s,g)=>s+g.attributes.position.count,0),indices=geometries.reduce((s,g)=>s+g.index.count,0),index=new (vertices<=65535?Uint16Array:Uint32Array)(indices);
 for(const name of Object.keys(geometries[0].attributes)){const a=geometries[0].attributes[name],data=new a.array.constructor(vertices*a.itemSize);let pos=0;for(const g of geometries){data.set(g.attributes[name].array,pos);pos+=g.attributes[name].array.length;}out.setAttribute(name,new THREE.BufferAttribute(data,a.itemSize,a.normalized));}
 let vertexOffset=0,indexOffset=0;for(const g of geometries){for(let i=0;i<g.index.count;i++)index[indexOffset++]=g.index.array[i]+vertexOffset;vertexOffset+=g.attributes.position.count;}out.setIndex(new THREE.BufferAttribute(index,1));out.computeBoundingBox();out.computeBoundingSphere();return out;
}
export function createKitCellBatch({THREE=DefaultTHREE,library,profile,cell,poolKey,kind,capacity,multiDraw,renderer,emitMaterial}){
 const useMulti=multiDraw??multiDrawSupported(renderer);if(!logged.has(useMulti)){logged.add(useMulti);console.info('[gfx/kits] multiDraw',useMulti);}
 if(!capacity||!['vertices','indices','buildings'].every(k=>Number.isInteger(capacity[k])&&capacity[k]>0))throw Error('Kit batch fixed capacities required');
 const isEmit=kind==='emit';let material,ownedEmit=null;
 if(isEmit){if(emitMaterial)material=emitMaterial;else{let cached=emitMaterials.get(library);if(!cached){cached=new Map();emitMaterials.set(library,cached);}if(!cached.has(profile))cached.set(profile,{material:createKitEmitMaterial({profile}),refs:0});ownedEmit=cached.get(profile);ownedEmit.refs++;material=ownedEmit.material;}}else material=library.material(poolKey,kind);
 // Emit never reads XB3 per-instance parameters: one merged BatchedMesh instance also avoids a second emit program.
 const mesh=useMulti?new THREE.BatchedMesh(capacity.buildings,capacity.vertices,capacity.indices,material):isEmit?new THREE.BatchedMesh(1,capacity.vertices,capacity.indices,material):new THREE.Mesh(new THREE.BufferGeometry(),material);
 mesh.name='gfx_kit_l0_'+cell.tx+'_'+cell.tz+'_'+poolKey.replace(/[^a-zA-Z0-9]/g,'_')+'_'+kind;mesh.frustumCulled=true;mesh.matrixAutoUpdate=false;mesh.castShadow=!isEmit&&KIT_RENDER.shadow[profile].live>0;mesh.receiveShadow=true;mesh.userData={gfx2:true,gfxSys:'buildings',kitCell:[cell.tx,cell.tz]};
 if(mesh.isBatchedMesh){mesh.perObjectFrustumCulled=!['T2M','T1','T0'].includes(profile);mesh.sortObjects=false;}
 mesh.visible=false;const entries=new Map(),hidden=new Set(),identity=new THREE.Matrix4(),feed=useMulti&&!isEmit?library.batchParams(mesh):null;let dirty=false,disposed=false,allocatedVertices=0,freedVertices=0,optimizations=0,rebuilds=0,liveVertices=0,liveIndices=0,instances=0,mergedId=null,mergedInstance=null;
 const open=()=>{if(disposed)throw Error('Kit cell disposed');};
 function bounds(){const box=new THREE.Box3();for(const [id,e]of entries)if(!hidden.has(id))for(const g of e.geometries)box.union(g.boundingBox);if(box.isEmpty()){mesh.visible=false;return;}mesh.visible=true;mesh.geometry.boundingBox=box;mesh.geometry.boundingSphere=box.getBoundingSphere(new THREE.Sphere());if(mesh.isBatchedMesh){mesh.boundingBox=box.clone();mesh.boundingSphere=mesh.geometry.boundingSphere.clone();}}
 function add(buildingId,chunk,lease){
  open();if(entries.has(buildingId))throw Error('Kit building already added '+buildingId);if(chunk.poolKey!==poolKey||chunk.kind!==kind)throw Error('Kit batch accepts one pool/program');
  if(!chunk.index.length)return;
  const parts=!isEmit?(chunk.paramGroups||[]).filter(pg=>pg.triangles.length).map(pg=>({chunk:subset(chunk,pg),pg})):[{chunk,pg:null}];if(useMulti&&!isEmit&&!parts.length)throw Error('XB3 batching requires chunk.paramGroups');
  const vertices=chunk.positions.length/3,indices=chunk.index.length;if(liveVertices+vertices>capacity.vertices||liveIndices+indices>capacity.indices||useMulti&&instances+parts.length>capacity.buildings)throw Error('Kit batch capacity exceeded');
  const entry={chunk,lease,geometries:[],geometryIds:[],instanceIds:[]};
  try{for(const p of parts){const g=chunkGeometry(THREE,p.chunk,lease);library.prepare(g);entry.geometries.push(g);if(useMulti){const gid=mesh.addGeometry(g),iid=mesh.addInstance(gid);entry.geometryIds.push(gid);entry.instanceIds.push(iid);mesh.setMatrixAt(iid,identity);if(feed)feed.set(iid,p.pg.uid,{paintHex:p.pg.paintHex,shelter:p.pg.shelter,mode:p.pg.mode,offset:p.pg.offset});}}
   entries.set(buildingId,entry);liveVertices+=vertices;liveIndices+=indices;instances+=parts.length;allocatedVertices+=vertices;dirty=true;bounds();
  }catch(error){for(const iid of entry.instanceIds)mesh.deleteInstance(iid);for(const gid of entry.geometryIds)mesh.deleteGeometry(gid);entry.geometries.forEach(g=>g.dispose());throw error;}
 }
 function remove(buildingId){open();const e=entries.get(buildingId);if(!e)return false;if(useMulti){e.instanceIds.forEach(i=>mesh.deleteInstance(i));e.geometryIds.forEach(g=>mesh.deleteGeometry(g));}e.geometries.forEach(g=>g.dispose());entries.delete(buildingId);hidden.delete(buildingId);liveVertices-=e.chunk.positions.length/3;liveIndices-=e.chunk.index.length;instances-=e.geometries.length;freedVertices+=e.chunk.positions.length/3;dirty=true;
  if(useMulti&&allocatedVertices>0&&freedVertices/allocatedVertices>KIT_RENDER.fragmentation){mesh.optimize();optimizations++;allocatedVertices=liveVertices;freedVertices=0;}bounds();return true;
 }
 function setVisible(buildingId,visible){open();const e=entries.get(buildingId);if(!e)return false;if(visible)hidden.delete(buildingId);else hidden.add(buildingId);if(useMulti)e.instanceIds.forEach(i=>mesh.setVisibleAt(i,visible));dirty=true;bounds();return true;}
 function flush(){open();if(!dirty)return;dirty=false;if(!useMulti){const gs=[...entries].filter(([id])=>!hidden.has(id)).flatMap(([,e])=>e.geometries),geometry=mergeGeometries(THREE,gs);if(gs.length)library.prepare(geometry);
   if(isEmit){if(mergedInstance!==null){mesh.deleteInstance(mergedInstance);mesh.deleteGeometry(mergedId);mesh.optimize();mergedInstance=mergedId=null;}if(gs.length){mergedId=mesh.addGeometry(geometry);mergedInstance=mesh.addInstance(mergedId);mesh.setMatrixAt(mergedInstance,identity);}geometry.dispose();}else{mesh.geometry.dispose();mesh.geometry=geometry;}rebuilds++;}
  if(mesh.geometry.attributes.position?.count>0)library.prepare(mesh);bounds();
 }
 function stats(){const visible=[...entries].filter(([id])=>!hidden.has(id));return {multiDraw:useMulti,buildings:entries.size,visible:visible.length,instances:useMulti?instances:visible.length?1:0,vertices:visible.reduce((s,[,e])=>s+e.chunk.positions.length/3,0),indices:visible.reduce((s,[,e])=>s+e.chunk.index.length,0),triangles:visible.reduce((s,[,e])=>s+e.chunk.tris,0),fragmentation:allocatedVertices?freedVertices/allocatedVertices:0,optimizations,rebuilds};}
 return {mesh,add,remove,has:id=>entries.has(id),setVisible,count:()=>entries.size,flush,stats,dispose(){if(disposed)return;disposed=true;for(const e of entries.values())e.geometries.forEach(g=>g.dispose());entries.clear();hidden.clear();if(mesh.isBatchedMesh)mesh.dispose();else mesh.geometry.dispose();if(ownedEmit&&--ownedEmit.refs===0){ownedEmit.material.dispose();emitMaterials.get(library).delete(profile);}}};
}
