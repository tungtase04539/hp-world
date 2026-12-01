import { createHash } from 'node:crypto';
export const hash = value => createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
export const attributeHash = attr => hash(Buffer.from(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength).toString('base64'));
export function signature(world) {
  const meshes=world.root.children.map(m=>({name:m.name,
    attributes:Object.fromEntries(['position','normal','uv','color','aSurface'].map(k=>[k,attributeHash(k==='color'&&m.geometry.attributes.nx05Paint?m.geometry.attributes.nx05Paint:m.geometry.attributes[k])])),
    bounds:{box:m.geometry.boundingBox,sphere:m.geometry.boundingSphere},
    state:Object.fromEntries(['side','transparent','opacity','depthWrite','alphaTest','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','forceSinglePass'].map(k=>[k,m.material[k]])),
  }));
  const stats=world.stats();
  return {meshes,cells:stats.cells,calls:stats.calls,triangles:stats.triangles,placementCount:stats.placementCount,plan:hash(world.plan),objects:hash(stats.objects)};
}
