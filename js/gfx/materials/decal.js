import {InstancedMesh,InstancedBufferAttribute,PlaneGeometry} from 'three';
import {prepare} from './pool.js';
/** One batch has one pool. The first setDecal binds it; incompatible sizes throw. */
export function createDecalBatch(library,kind,capacity){
 if(!['rgba','poster'].includes(kind))throw Error('Invalid decal kind '+kind);
 if(library.profile==='T0'||library.profile==='T1'&&kind==='poster')return null;
 if(!Number.isInteger(capacity)||capacity<1)throw Error('Invalid decal capacity');
 const mesh=new InstancedMesh(new PlaneGeometry(1,1),null,capacity);prepare(mesh);
 mesh.geometry.setAttribute('gfxDecal',new InstancedBufferAttribute(new Float32Array(capacity*4),4));mesh.count=0;
 const leases=new Map();let poolKey=null,closed=false;
 mesh.setDecal=async(i,{id,matrix,hostId,opacity=1,flipX=false})=>{
  if(closed||!Number.isInteger(i)||i<0||i>=capacity)throw Error('Invalid decal instance');
  const row=library.tokens.resolve(id);if(row.kind!==kind)throw Error('Decal kind mismatch '+id);
  if(!matrix?.isMatrix4||!Number.isFinite(opacity))throw Error('Invalid decal matrix/opacity');
  const host=library.tokens.resolve(hostId),tok=library.tokens.token(host.tok),rough=(tok.roughness[0]+tok.roughness[1])/2+row.roughOffset;
  const lease=await library.acquire([id]),p=library.place(id);
  if(closed){if(!lease.released)library.release(lease);throw Error('Decal batch disposed during load');}
  if(poolKey&&poolKey!==p.poolKey){library.release(lease);throw Error('Decal batch spans pools '+poolKey+' and '+p.poolKey);}
  poolKey=p.poolKey;mesh.material=library.material(poolKey,'decal');
  if(leases.has(i))library.release(leases.get(i));leases.set(i,lease);
  mesh.geometry.getAttribute('gfxLayer').setX(i,p.layer);mesh.geometry.getAttribute('gfxLayer').needsUpdate=true;
  mesh.geometry.getAttribute('gfxAux').setXYZW(i,0,3,0,0);mesh.geometry.getAttribute('gfxAux').needsUpdate=true;
  mesh.geometry.getAttribute('gfxDecal').setXYZW(i,Math.max(0,Math.min(1,rough)),kind==='poster'?1:Math.max(0,Math.min(1,opacity)),Number(!!flipX),Number(kind==='poster'));mesh.geometry.getAttribute('gfxDecal').needsUpdate=true;
  mesh.setMatrixAt(i,matrix);mesh.instanceMatrix.needsUpdate=true;mesh.count=Math.max(mesh.count,i+1);mesh.computeBoundingSphere();return lease;
 };
 mesh.disposeDecals=()=>{if(closed)return;closed=true;for(const l of leases.values())library.release(l);leases.clear();mesh.geometry.dispose();mesh.dispose();};
 return mesh;
}
