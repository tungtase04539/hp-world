import * as THREE from 'three';
import {LU_META,LU_CLS} from '../../landuse_data.js';
import {luUnfilter} from '../../landuse.js';
import {ROADS_DT} from '../../mapdata.js';
import {roadHW,sidewalkW} from '../../xsection.js';
import {waterSD,groundHeightNoDeck} from '../../terrain.js';
import {footprintIndex} from '../../footprints.js';
import {rbData,rbGrid} from '../../rbdata.js';
import {SURFACE_DATA} from '../surfaces/surface_data.js';
import {claimAt} from '../../claims.js';
const profiles={T3:{radius:30,grid:17,cap:27000,fade:6},T2:{radius:22,grid:13,cap:12000,fade:5}};
export function grassBudget(profile){const p=profiles[profile];return {instances:p?.cap||0,triangles:(p?.cap||0)*4,radius:p?.radius||0,density:p?p.grid*p.grid/64:0};}
const hash=(x,z,s=0)=>{let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s+1,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
// Keep the original raster read-only; claims and the actual raised paving take
// precedence. Snapshot triangles before freezeStatic releases their CPU buffers.
function pavingIndex(scene, recs) {
 const cells=new Map(),C=8,margin=.2;
 const key=(x,z)=>Math.floor(x/C)+','+Math.floor(z/C);
 const insert=(row,x0,z0,x1,z1)=>{for(let x=Math.floor(x0/C);x<=Math.floor(x1/C);x++)for(let z=Math.floor(z0/C);z<=Math.floor(z1/C);z++){
  const k=x+','+z;let list=cells.get(k);if(!list)cells.set(k,list=[]);list.push(row);
 }};
 scene?.updateMatrixWorld(true);
 scene?.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||!(o.name==='garden_paths'||/plaza|paving|ribbon/.test(o.name)))return;
  const p=o.geometry?.attributes.position,ix=o.geometry?.index;if(!p)return;
  for(let i=0;i<(ix?.count??p.count);i+=3){
   const v=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,ix?ix.getX(i+j):i+j).applyMatrix4(o.matrixWorld));
   const normal=new THREE.Vector3().subVectors(v[1],v[0]).cross(new THREE.Vector3().subVectors(v[2],v[0])).normalize();
   if(normal.y<.9||v.some(q=>Math.abs(q.y-groundHeightNoDeck(q.x,q.z))>.7))continue;
   const tri=v.map(q=>[q.x,q.z]);insert({tri},Math.min(...v.map(q=>q.x))-margin,Math.min(...v.map(q=>q.z))-margin,Math.max(...v.map(q=>q.x))+margin,Math.max(...v.map(q=>q.z))+margin);
  }
 });
 for(const r of recs||[])if(r.pit)insert({pit:r},r.x-1.2,r.z-1.2,r.x+1.2,r.z+1.2);
 return (x,z)=>{
  if(claimAt(x,z,['plaza','parking']))return true;
  for(const row of cells.get(key(x,z))||[]){
   if(row.pit){const r=row.pit,dx=x-r.x,dz=z-r.z,c=Math.cos(r.yaw||0),s=Math.sin(r.yaw||0);if(Math.abs(dx*c-dz*s)<=.62+margin&&Math.abs(dx*s+dz*c)<=.62+margin)return true;continue;}
   let pos=false,neg=false;
   for(let j=0;j<3;j++){const [ax,az]=row.tri[j],[bx,bz]=row.tri[(j+1)%3],dx=bx-ax,dz=bz-az,cross=dx*(z-az)-dz*(x-ax);pos||=cross>0;neg||=cross<0;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    if((x-ax-t*dx)**2+(z-az-t*dz)**2<=margin*margin)return true;
   }
   if(!(pos&&neg))return true;
  }
  return false;
 };
}
export function createLawnSampler(options={}){return buildLawnSampler(options);}
async function buildLawnSampler({world={},scene,recs=world.trees?.recs}={}) {
 const paved=pavingIndex(scene,recs);
 const bytes=Uint8Array.from(atob(LU_CLS),c=>c.charCodeAt(0));
 const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
 const cls=luUnfilter(new Uint8Array(buf),LU_META.n),roads=new Map(),fp=footprintIndex({...world,rbData:world.rbData||world.fpData||rbData(),rbGrid:world.rbGrid||world.fpGrid||rbGrid()}),C=16;
 const key=(x,z)=>Math.floor(x/C)*100003+Math.floor(z/C);
 for(const rd of ROADS_DT){const width=roadHW(rd)+sidewalkW(rd)+.35;
  for(let i=1;i<rd.pts.length;i++){const [ax,az]=rd.pts[i-1],[bx,bz]=rd.pts[i],s={ax,az,dx:bx-ax,dz:bz-az,width};s.l2=s.dx*s.dx+s.dz*s.dz||1;
   for(let x=Math.floor((Math.min(ax,bx)-width)/C);x<=Math.floor((Math.max(ax,bx)+width)/C);x++)for(let z=Math.floor((Math.min(az,bz)-width)/C);z<=Math.floor((Math.max(az,bz)+width)/C);z++){const k=x*100003+z;let a=roads.get(k);if(!a)roads.set(k,a=[]);a.push(s);}
  }
 }
 const lawn=(x,z)=>{const i=Math.floor((x-LU_META.x0)/LU_META.res),j=Math.floor((z-LU_META.z0)/LU_META.res);return i>=0&&j>=0&&i<LU_META.n&&j<LU_META.n&&cls[j*LU_META.n+i]===LU_META.classes.GRASS;};
 const road=(x,z)=>{for(const s of roads.get(key(x,z))||[]){const t=Math.max(0,Math.min(1,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.l2));if((x-s.ax-t*s.dx)**2+(z-s.az-t*s.dz)**2<=s.width*s.width)return true;}return false;};
 const sample=(x,z)=>lawn(x,z)&&!paved(x,z)&&!road(x,z)&&waterSD(x,z)>0.35&&!fp.blocked(x,z);
 sample.cellHasLawn=(x,z)=>{const i=Math.floor((x-LU_META.x0)/2),j=Math.floor((z-LU_META.z0)/2);for(let dz=0;dz<4;dz++)for(let dx=0;dx<4;dx++)if(i+dx>=0&&j+dz>=0&&i+dx<LU_META.n&&j+dz<LU_META.n&&cls[(j+dz)*LU_META.n+i+dx]===LU_META.classes.GRASS)return true;return false;};
 sample.inspect=(x,z)=>({lawn:lawn(x,z),paved:paved(x,z),road:road(x,z),water:waterSD(x,z)<=.35,footprint:fp.blocked(x,z)});
 sample.kerb=(x,z)=>{let best=null;for(const s of roads.get(key(x,z))||[]){const t=Math.max(0,Math.min(1,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.l2)),dx=s.ax+t*s.dx-x,dz=s.az+t*s.dz-z,d=Math.hypot(dx,dz);if(!best||d<best.d)best={dx:dx/(d||1),dz:dz/(d||1),d};}return best;};
 return sample;
}
function bladeTexture(){const n=128,a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const h=1-y/(n-1),u=x/(n-1);let alpha=0;
 for(let b=0;b<7;b++){const base=.2+b*.1,top=.45+hash(b,3)*.55,t=h/top;if(t>1)continue;const centre=base+(hash(b,5)-.5)*.3*t*t,width=.026*(1-t);if(Math.abs(u-centre)<width)alpha=255;}
 const k=(y*n+x)*4;a[k]=a[k+1]=a[k+2]=255;a[k+3]=alpha;}
 const t=new THREE.DataTexture(a,n,n);t.flipY=true;t.needsUpdate=true;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;return t;}
function tuftGeometry(token){const g=new THREE.BufferGeometry(),p=[],uv=[],norm=[],col=[],idx=[],root=new THREE.Color(token.albedo_srgb.typ),tip=new THREE.Color(token.albedo_srgb.light);
 for(let q=0;q<2;q++){const b=p.length/3;for(const [x,y] of [[-.18,0],[.18,0],[-.18,.32],[.18,.32]]){p.push(q?0:x,y,q?x:0);uv.push((x+.18)/.36,y/.32);norm.push(0,1,0);col.push(...(y?tip:root).toArray());}idx.push(b,b+1,b+2,b+2,b+1,b+3);}
 // Match the lawn at the roots, interpolating to its lighter yellow-green token.
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);return g;}
export function createGrass({profile='T3',sample=()=>false,groundHeight=groundHeightNoDeck,season}={}) {
 const cfg=profiles[profile];if(!cfg)return {mesh:null,update(){},stats:()=>({instances:0,triangles:0,rebuilds:0})};
 const token=SURFACE_DATA.materials.find(m=>m.id==='ground.grass'),mat=new THREE.MeshLambertMaterial({map:bladeTexture(),vertexColors:true,side:THREE.DoubleSide,alphaTest:.4});
 const dry={value:0};const seasonUpdate=()=>{const m=season?.date().month;dry.value=m===12||m<=3?.15:0;};seasonUpdate();const off=season?.onChange(seasonUpdate);
 mat.onBeforeCompile=sh=>{sh.uniforms.uGrassDry=dry;sh.vertexShader='varying vec3 vGrassRoot;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGrassRoot=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;');
 // Crossed cards represent a tuft volume: both faces receive the same upward
 // lighting. Undo DoubleSide's fragment flip of the authored up normal.
 sh.fragmentShader='varying vec3 vGrassRoot;uniform float uGrassDry;\n'+sh.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
 normal *= faceDirection; nonPerturbedNormal = normal;`).replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
 float d=distance(vGrassRoot.xz,cameraPosition.xz);float rank=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
 if(rank>1.0-smoothstep(${(cfg.radius-cfg.fade).toFixed(1)},${cfg.radius.toFixed(1)},d))discard;
 float tuftRank=fract(sin(dot(vGrassRoot.xz,vec2(12.9898,78.233)))*43758.5453);
 if(tuftRank<uGrassDry)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.23,0.18,0.055),smoothstep(0.55,0.95,vMapUv.y));`);};
 mat.customProgramCacheKey=()=>`xb6-grass-${profile}`;
 const mesh=new THREE.InstancedMesh(tuftGeometry(token),mat,cfg.cap);mesh.name='gfx2_grass';mesh.userData.gfxSys='veg';mesh.userData.noCull=true;mesh.userData.noMerge=true;mesh.castShadow=false;mesh.receiveShadow=false;mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(),cfg.radius+20);mesh.frustumCulled=true;
 const cache=new Map();let lastX=Infinity,lastZ=Infinity,rebuilds=0;
 function cell(cx,cz){const key=cx*100003+cz;if(cache.has(key))return cache.get(key);if(sample.cellHasLawn&&!sample.cellHasLawn(cx*8,cz*8)){const c={cx,cz,a:new Float32Array(0),n:0};cache.set(key,c);return c;}const a=new Float32Array(cfg.grid*cfg.grid*16);let n=0;
 for(let j=0;j<cfg.grid;j++)for(let i=0;i<cfg.grid;i++){const ix=cx*cfg.grid+i,iz=cz*cfg.grid+j,h=hash(ix,iz),x=cx*8+(i+.2+h*.6)*8/cfg.grid,z=cz*8+(j+.2+hash(ix,iz,3)*.6)*8/cfg.grid;
 if(!sample(x,z))continue;const k=n++*16,angle=h*Math.PI*2,s=.7+hash(ix,iz,5)*.5,c=Math.cos(angle)*s,sn=Math.sin(angle)*s;
 a[k]=c;a[k+2]=-sn;a[k+5]=s;a[k+8]=sn;a[k+10]=c;a[k+12]=x;a[k+13]=groundHeight(x,z)+.015;a[k+14]=z;a[k+15]=1;
 }const record={cx,cz,a:a.subarray(0,n*16),n};cache.set(key,record);return record;}
 function update(x,z){const cx=Math.floor(x/8),cz=Math.floor(z/8);mesh.castShadow=false;if(cx===lastX&&cz===lastZ)return false;lastX=cx;lastZ=cz;rebuilds++;
 const r=cfg.radius+Math.SQRT2*8,reach=Math.ceil(r/8),mx=cx*8+4,mz=cz*8+4,limit=cfg.radius+Math.SQRT2*4+.05;let count=0;
 for(let j=cz-reach;j<=cz+reach;j++)for(let i=cx-reach;i<=cx+reach;i++){if(Math.hypot(i*8+4-mx,j*8+4-mz)>r)continue;const c=cell(i,j);
 // Every camera position in this cell is within sqrt(2)*4 of its centre.
 // Classify the stored Float32 roots; .05 guards shader distance rounding.
 for(let k=0;k<c.n*16&&count<cfg.cap;k+=16){if(Math.hypot(c.a[k+12]-mx,c.a[k+14]-mz)>limit)continue;
 mesh.instanceMatrix.array.set(c.a.subarray(k,k+16),count*16);count++;}}
 mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere.center.set(mx,groundHeight(mx,mz)+.2,mz);
 for(const [key,c] of cache)if(Math.abs(c.cx-cx)>reach+2||Math.abs(c.cz-cz)>reach+2)cache.delete(key);return true;}
 return {mesh,update,stats:()=>({instances:mesh.count,triangles:mesh.count*4,rebuilds,cachedCells:cache.size}),dispose(){off?.();mesh.geometry.dispose();mat.map.dispose();mat.dispose();cache.clear();}};
}
