import { PlaneGeometry,InstancedMesh,InstancedBufferAttribute } from 'three';
export function createDecalBatch({library,tokens,kind,capacity,profile}){
 if(!['rgba','poster'].includes(kind)||!Number.isInteger(capacity)||capacity<1)throw Error('Invalid decal batch');
 if(profile==='T0'||profile==='T1'&&kind==='poster')return null;
 const candidates=library.catalog.decals.filter(r=>r.kind===kind&&!(profile==='T1'&&r.use?.startsWith('ground')));
 if(!candidates.length)return null;
 // A catalog row can belong to a pool with no residency reservation. Start
 // from the caller's acquired rows; setDecal still selects each batch's pool.
 const initial=candidates.find(row=>library.place(row.uid).layer!==null)??candidates[0];
 let poolKey=library.place(initial.uid).poolKey;
 const geometry=new PlaneGeometry(1,1),mesh=new InstancedMesh(geometry,library.material(poolKey,'decal'),capacity);library.prepare(mesh);
 geometry.setAttribute('gfxDecal',new InstancedBufferAttribute(new Float32Array(capacity*4),4));mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;
 mesh.setDecal=(i,{id,matrix,hostId,opacity=1,flipX=false}={})=>{
  if(!Number.isInteger(i)||i<0||i>=capacity||!matrix?.isMatrix4||!Number.isFinite(opacity)||opacity<0||opacity>1)throw Error('Invalid decal instance');
  const row=tokens.resolve(id),place=library.place(id);if(row.kind!==kind||place.layer===null)throw Error('Acquire a decal of the batch kind before setDecal');
  if(profile==='T1'&&row.use?.startsWith('ground'))throw Error('T1 excludes ground decals');
  if(mesh.count===0){poolKey=place.poolKey;mesh.material=library.material(poolKey,'decal');}else if(place.poolKey!==poolKey)throw Error('Decal batch requires one texture pool');
  let host;try{host=tokens.token(hostId);}catch{host=tokens.token(tokens.resolve(hostId).tok);}
  const rough=Math.max(.04,Math.min(1,(host.roughness[0]+host.roughness[1])/2+row.roughOffset));
  library.setInstance(mesh,i,id,{mode:3});geometry.getAttribute('gfxDecal').setXYZW(i,rough,opacity,+flipX,kind==='poster'?1:0);geometry.getAttribute('gfxDecal').needsUpdate=true;
  mesh.setMatrixAt(i,matrix);mesh.instanceMatrix.needsUpdate=true;mesh.count=Math.max(mesh.count,i+1);return mesh;
 };
 return mesh;
}
