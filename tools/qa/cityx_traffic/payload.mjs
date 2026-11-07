// Independent Node oracle over the ACTUAL cell polygons and road triangles.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {edgeY} from '../../../js/roadgraph.js';
import {groundHeight} from '../../../js/terrain.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function inside(P,x,z){let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])yes=!yes;return yes;}
export function distance(P,x,z){let best=Infinity;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;best=Math.min(best,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));}return best;}
export function loadPayload(root,payload){
 const dir=path.resolve(root,payload),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))),cells=new Map(),hashes=[];
 for(const tile of manifest.tiles){const file=path.join(dir,tile.file),bytes=fs.readFileSync(file);hashes.push({file:path.relative(root,file),sha256:sha(bytes)});const data=JSON.parse(gunzipSync(bytes));
  if(data.key!==tile.key||!Array.isArray(data.buildings)||!data.meshes)throw Error(`invalid payload ${tile.key}`);
  const meshes={};for(const kind of ['roads','roadsBand','sidewalk','sidewalkBand'])if(data.meshes[kind]){
   const geometry=new THREE.BufferGeometry();for(const k of ['position','index']){const a=data.meshes[kind][k];if(!a)continue;
    if(!['Float32Array','Uint32Array','Uint16Array'].includes(a.type))throw Error('unsupported geometry');const buffer=Buffer.from(a.data,'base64'),array=new globalThis[a.type](buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));
    if(k==='index')geometry.setIndex(new THREE.BufferAttribute(array,a.size));else geometry.setAttribute(k,new THREE.BufferAttribute(array,a.size));
   }meshes[kind]=geometry;
  }
  cells.set(tile.key,{data:{buildings:data.buildings,key:data.key},meshes});
 }
 const resident=new Set(),retiring=new Set(),groupByKey=new Map(),buildingGrid=new Map(),triangleGrid=new Map();let scene=null,disposed=false;
 const bucket=(grid,x,z)=>grid.get(`${Math.floor(x/24)},${Math.floor(z/24)}`)||[];
 function addBox(grid,minX,maxX,minZ,maxZ,item){for(let x=Math.floor(minX/24);x<=Math.floor(maxX/24);x++)for(let z=Math.floor(minZ/24);z<=Math.floor(maxZ/24);z++){const key=`${x},${z}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(item);}}
 for(const [key,cell]of cells){for(const [i,b]of cell.data.buildings.entries()){
  const xs=b[0].map(p=>p[0]),zs=b[0].map(p=>p[1]);addBox(buildingGrid,Math.min(...xs)-5,Math.max(...xs)+5,Math.min(...zs)-5,Math.max(...zs)+5,{key,id:i,P:b[0],top:2+b[1]});}
  for(const [kind,g]of Object.entries(cell.meshes)){const p=g.attributes.position.array,index=g.index?.array||Array.from({length:p.length/3},(_,i)=>i);
   for(let i=0;i<index.length;i+=3){const v=[0,1,2].map(k=>Array.from(p.slice(index[i+k]*3,index[i+k]*3+3))),[a,b,c]=v,den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-9)continue;
    addBox(triangleGrid,Math.min(a[0],b[0],c[0]),Math.max(a[0],b[0],c[0]),Math.min(a[2],b[2],c[2]),Math.max(a[2],b[2],c[2]),{key,kind,v,den});
   }
  }
 }
 function surface(x,z,roadOnly=false){const hits=[],radius=Math.hypot(x,z),seam=manifest.roadAudit.roadSeam;for(const t of bucket(triangleGrid,x,z)){if(!t.core&&!resident.has(t.key)||roadOnly&&!t.kind.startsWith('roads'))continue;if(!t.core&&(t.kind.endsWith('Band')?radius>seam:radius<seam))continue;const [a,b,c]=t.v,u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/t.den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/t.den,w=1-u-v;if(Math.min(u,v,w)>=-1e-6)hits.push({y:u*a[1]+v*b[1]+w*c[1],kind:t.kind,key:t.key});}return hits;}
 function attachCore(roadNet){for(const [key,tile] of roadNet.tiles)for(const kind of ['roads','sidewalk']){const g=tile[kind];if(!g)continue;for(let i=0;i<g.index.length;i+=3){const v=[0,1,2].map(k=>Array.from(g.position.slice(g.index[i+k]*3,g.index[i+k]*3+3))),[a,b,c]=v,den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-9)continue;addBox(triangleGrid,Math.min(a[0],b[0],c[0]),Math.max(a[0],b[0],c[0]),Math.min(a[2],b[2],c[2]),Math.max(a[2],b[2],c[2]),{key:`core:${key}`,core:true,kind,v,den});}}}
 function footprint(x,z,y=2.11,r=.1){for(const b of bucket(buildingGrid,x,z)){if(!resident.has(b.key)||y>b.top+.2)continue;if(inside(b.P,x,z)||distance(b.P,x,z)<r)return {key:b.key,id:b.id};}return null;}
 function publish(keys){if(disposed)throw Error('payload disposed');for(const key of keys){const c=cells.get(key);if(!c)throw Error(`unpublished payload ${key}`);resident.add(key);retiring.delete(key);if(scene&&!groupByKey.has(key)){const group=new THREE.Group();group.name=`cityx_${key}`;for(const [kind,g]of Object.entries(c.meshes)){const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());mesh.name=`cityx_${kind}`;group.add(mesh);}scene.add(group);groupByKey.set(key,group);}}}
 function remove(key){resident.delete(key);retiring.delete(key);const group=groupByKey.get(key);if(group){scene.remove(group);for(const m of group.children)m.material.dispose();groupByKey.delete(key);}}
 const cityx={stats:()=>({keys:[...resident],retiringKeys:[...retiring],disposed}),
  // Collision oracle used by runtime deliberately differs from the independent
  // body polygon/swept checker below: a disk query returning a displaced probe.
  collide(p,r){if(footprint(p.x,p.z,p.y??2.11,r)){p.x+=r+.01;}},topAt(x,z){let top=-1;for(const b of bucket(buildingGrid,x,z))if(resident.has(b.key)&&inside(b.P,x,z))top=Math.max(top,b.top);return top;},
  dispose(){disposed=true;for(const key of [...resident])remove(key);},publish,remove,retire(key){if(resident.has(key))retiring.add(key);},restore(key){retiring.delete(key);},
 };
 return {manifest,cells,hashes,cityx,surface,footprint,attachCore,attach(target){scene=target;},resident,retiring};
}
export function bodySamples(a){const h=a.h||0,hl=a.type==='walk'?.3:a.type==='bike'?1.05:a.kind==='van'||a.kind==='truck'?2.9:2.25,hw=a.type==='walk'?.3:a.type==='bike'?.48:1;
 const out=[];for(const along of [-hl,0,hl])for(const lateral of [-hw,0,hw])out.push([a.x+Math.sin(h)*along+Math.cos(h)*lateral,a.z+Math.cos(h)*along-Math.sin(h)*lateral]);return out;}
export function inspectBody(a,oracle,edge){const failures=[];if(Math.hypot(a.x,a.z)<1588)return failures;const y=a.y??edgeY(edge,a.dir,a.s)??groundHeight(a.x,a.z)+.11;
 for(const [x,z]of bodySamples(a)){const hit=oracle.footprint(x,z,y,.05);if(hit)failures.push({kind:'footprint',x,z,y,hit});
   if(a.type!=='walk'&&!edge.elev){const hits=oracle.surface(x,z,true);if(!hits.some(p=>Math.abs(p.y-y)<.7))failures.push({kind:'offCarriageway',x,z,y,hits});}
 }
 return failures;}
