import * as THREE from 'three';
import {mergeParts} from '../kit.js';
const DEG=Math.PI/180;
// Extract oriented kit box faces into a single atlas mesh. The kit owns every intermediate resource.
export function atlasFaces(faces,texture,{tier,tracker,palette={},keys=[],columns=4,rows=4,regions={}}) {
  const parts=faces.map(f=>({t:'box',p:f.p,s:f.s,m:'matte',c:'#ffffff',ry:f.ry??0,rx:f.rx??0}));
  const batch=mergeParts(parts,palette,{tier,tracker}),mesh=batch.children[0],geometry=mesh.geometry,normal=geometry.attributes.normal,uv=geometry.attributes.uv,indices=[],tiles=[];
  for(let i=0;i<normal.count;i++){
    const face=faces[Math.floor(i/36)],angle=(face.ry??0)*DEG,side=face.side??1;
    if(normal.getX(i)*Math.sin(angle)*side+normal.getZ(i)*Math.cos(angle)*side>.999){
      const index=keys.indexOf(face.key);
      indices.push(i);tiles.push(regions[face.key]??[index%columns/columns,Math.floor(index/columns)/rows,1/columns,1/rows]);
    }
  }
  for(const [key,attr] of Object.entries(geometry.attributes)){
    const values=new attr.array.constructor(indices.length*attr.itemSize);
    for(let i=0;i<indices.length;i++){
      const index=indices[i];values.set(attr.array.subarray(index*attr.itemSize,(index+1)*attr.itemSize),i*attr.itemSize);
      if(key==='uv'){const [x,y,w,h]=tiles[i];values[i*2]=x+uv.getX(index)*w;values[i*2+1]=1-y-h+uv.getY(index)*h;}
    }
    geometry.setAttribute(key,new THREE.BufferAttribute(values,attr.itemSize));
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  mesh.material=tracker.own(new THREE.MeshBasicMaterial({map:texture,toneMapped:false,side:THREE.DoubleSide}));mesh.userData.nqAtlas=true;return mesh;
}
