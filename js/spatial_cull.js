import * as THREE from 'three';

// D13 experiment: exact geometry, no distance limit, no occlusion assumptions.
// Default OFF until the complete per-view performance/visual gate passes.
export const D13_CELLS = new URLSearchParams(globalThis.location?.search || '').get('d13cells') === '1';
let buildSerial=0;
// Three uses Math.random for UUIDs. Optional mesh construction must not advance
// the world's random stream and change NPC/traffic populations in an A/B run.
// These builders are synchronous; no other task can observe the temporary source.
export function withBuildRandom(build) {
  const previous=Math.random,pool=new Uint32Array(256);
  let cursor=pool.length,state=(0xd13cc011^Math.imul(++buildSerial,0x9e3779b9))>>>0;
  Math.random=()=>{
    if(globalThis.crypto?.getRandomValues){if(cursor===pool.length){globalThis.crypto.getRandomValues(pool);cursor=0;}return pool[cursor++]/4294967296;}
    state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;
  };
  try{return build();}finally{Math.random=previous;}
}

// Whole triangles stay intact. Every vertex attribute is shared unchanged; only
// indices are partitioned. Bounds use actual vertices, never nominal cell edges.
export function partitionGeometry(geometry, size) {
  if (!(size > 0) || !Number.isFinite(size)) throw new RangeError('cell size');
  const p = geometry.attributes.position;
  if (!p?.array || Object.keys(geometry.morphAttributes).length || geometry.groups.length) return [];
  if (Object.values(geometry.attributes).some(a => a.isInstancedBufferAttribute || !a.array)) return [];
  const index = geometry.index;
  const count = index ? index.count : p.count;
  const first = geometry.drawRange.start, end = Math.min(count, first + geometry.drawRange.count);
  if (first % 3 || (end - first) % 3) return [];
  const cells = new Map();
  for (let i = first; i < end; i += 3) {
    const a = index ? index.getX(i) : i, b = index ? index.getX(i+1) : i+1, c = index ? index.getX(i+2) : i+2;
    const x = (p.getX(a)+p.getX(b)+p.getX(c))/3, z = (p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
    const key = `${Math.floor(x/size)},${Math.floor(z/size)}`;
    let ids = cells.get(key); if (!ids) cells.set(key, ids=[]); ids.push(a,b,c);
  }
  if (cells.size < 2) return [];
  return [...cells].map(([key, ids]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name,a);
    g.setIndex(ids);
    // computeBoundingBox scans ALL shared positions, including vertices outside
    // this cell. Compute the tight box from this cell's indices instead.
    const box = new THREE.Box3(), point = new THREE.Vector3();
    for (const id of ids) box.expandByPoint(point.fromBufferAttribute(p,id));
    g.boundingBox=box; g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    g.boundingSphere.radius += Math.max(1e-5,g.boundingSphere.radius*1e-7);
    return {key, geometry:g};
  });
}

export function installSpatialCells(scene, tier, enabled = D13_CELLS) {
  const stats={enabled,size:tier<=1?192:256,sources:0,cells:0,triangles:0,indexBytes:0};
  if (!enabled) return {stats:()=>({...stats})};
  return withBuildRandom(()=>{
  const candidates=[];
  scene.traverse(o=>{
    // Only the global static merge owns these geometries. Fabric, trees, props,
    // landmarks, shader deformation and their context-restore hooks retain ownership.
    if (!o.isMesh || o.isInstancedMesh || !/^(mrg[m\d]|parcel_(walls|rails)$)/.test(o.name) || o.children.length || o.matrixAutoUpdate) return;
    if (Array.isArray(o.material) || o.material.transparent || o.geometry.attributes.position.count<12000) return;
    candidates.push(o);
  });
  for (const o of candidates) {
    const parts=partitionGeometry(o.geometry,stats.size);
    if (!parts.length) continue;
    const source=o.geometry, empty=new THREE.BufferGeometry();
    empty.setAttribute('position',new THREE.Float32BufferAttribute([],3));
    // Keep the carrier's original bounds: legacy nearCull/farHide retains a
    // reference to this object. A zero sphere at the origin would hide every
    // child when the player is far from the origin, including nearby geometry.
    if(!source.boundingBox)source.computeBoundingBox();
    if(!source.boundingSphere)source.computeBoundingSphere();
    empty.boundingBox=source.boundingBox.clone(); empty.boundingSphere=source.boundingSphere.clone();
    o.geometry=empty; stats.sources++;
    for (const part of parts) {
      const cell=new THREE.Mesh(part.geometry,o.material);
      cell.name=`d13_cell_${o.name}_${part.key}`;
      cell.castShadow=o.castShadow;cell.receiveShadow=o.receiveShadow;
      cell.layers.mask=o.layers.mask;cell.renderOrder=o.renderOrder;
      cell.matrixAutoUpdate=false;cell.userData.noMerge=true;
      o.add(cell);cell.updateMatrixWorld(true);
      stats.cells++;stats.triangles+=part.geometry.index.count/3;
      stats.indexBytes+=part.geometry.index.array.byteLength;
    }
    // source has shared attributes: never dispose it here (WebGLAttributes removes
    // shared buffers). It can be collected after build; children retain the data.
    void source;
  }
  return {stats:()=>({...stats})};
  });
}
