import * as THREE from 'three';
import {groundHeightNoDeck} from '../../terrain.js';
import {treeHash} from './tree_season.js';
export const litterBudget=p=>['T3','T2','T2M'].includes(p)?6000:0;
const hash=(i,s)=>{let h=Math.imul(i+1,374761393)^Math.imul(s,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
function texture(){const n=64,w=n*5,a=new Uint8Array(w*n*4),cols=[[176,67,42],[199,40,26],[106,109,51],[138,98,176],[74,50,34]];
 for(let cell=0;cell<5;cell++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){let alpha=0;for(let k=0;k<7;k++){const cx=.15+hash(k,cell+3)*.7,cy=.15+hash(k,cell+9)*.7,dx=x/n-cx,dy=y/n-cy;
 if((dx/(cell===4?.025:.055))**2+(dy/(cell===0?.1:cell===4?.16:.045))**2<1)alpha=255;}
 const i=(y*w+cell*n+x)*4;for(let k=0;k<3;k++)a[i+k]=cols[cell][k];a[i+3]=alpha;}
 const t=new THREE.DataTexture(a,w,n);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;t.magFilter=THREE.LinearFilter;return t;}
export function createLitter({profile='T3',recs=[],season,sample,groundHeight=groundHeightNoDeck}={}) {
 const cap=litterBudget(profile);if(!cap)return {mesh:null,update(){},invalidateRecords(){},dispose(){},stats:()=>({instances:0})};const radius=profile==='T2M'?40:60;
 const geom=new THREE.PlaneGeometry(1,1);geom.rotateX(-Math.PI/2);const kinds=new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2);geom.setAttribute('aLitter',kinds);
 const sweep={value:1},mat=new THREE.MeshLambertMaterial({map:texture(),side:THREE.DoubleSide,alphaTest:.4,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 mat.onBeforeCompile=sh=>{sh.uniforms.uLitterSweep=sweep;sh.vertexShader='attribute vec2 aLitter;varying float vLitterStreet;varying vec3 vLitterRoot;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv.x=(vMapUv.x+aLitter.x)/5.0;vLitterStreet=aLitter.y;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLitterRoot=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;');
 sh.fragmentShader='varying float vLitterStreet;varying vec3 vLitterRoot;uniform float uLitterSweep;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
 float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
 float coverage=(1.0-smoothstep(${radius-8}.0,${radius}.0,distance(vLitterRoot.xz,cameraPosition.xz)))*mix(1.0,uLitterSweep,vLitterStreet);if(r>coverage)discard;`);};
 mat.customProgramCacheKey=()=>`xb6-litter-${profile}`;
 const mesh=new THREE.InstancedMesh(geom,mat,cap);mesh.name='gfx2_litter';mesh.userData.gfxSys='veg';mesh.userData.noCull=true;mesh.userData.noMerge=true;mesh.castShadow=false;mesh.receiveShadow=false;mesh.count=0;mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(),radius+20);mesh.frustumCulled=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 const cellSize=32,index=new Map(),candidates=[],ownedMap=mat.map;
 let indexedLength=0,indexDirty=true,disposed=false,dirty=true,cx0=Infinity,cz0=Infinity;
 const off=season.onChange(()=>{if(!disposed)dirty=true;});
 function indexRecords(){
  if(indexDirty||recs.length<indexedLength){index.clear();indexedLength=0;indexDirty=false;}
  for(let i=indexedLength;i<recs.length;i++){const r=recs[i],key=`${Math.floor(r.x/cellSize)},${Math.floor(r.z/cellSize)}`;
   let cell=index.get(key);if(!cell)index.set(key,cell=[]);cell.push(i);}
  indexedLength=recs.length;
 }
 function nearby(x,z){
  candidates.length=0;const reach=radius+6,minX=Math.floor((x-reach)/cellSize),maxX=Math.floor((x+reach)/cellSize),minZ=Math.floor((z-reach)/cellSize),maxZ=Math.floor((z+reach)/cellSize);
  for(let ix=0;ix<=maxX-minX;ix++)for(let iz=0;iz<=maxZ-minZ;iz++){
   const gx=minX+ix,gz=minZ+iz,dx=Math.max(gx*cellSize-x,0,x-(gx+1)*cellSize),dz=Math.max(gz*cellSize-z,0,z-(gz+1)*cellSize);
   if(dx*dx+dz*dz>reach*reach)continue;
   const cell=index.get(`${gx},${gz}`);if(cell)for(const i of cell)candidates.push(i);
  }
  // Original array order controls both the leaf hash and cap truncation.
  candidates.sort((a,b)=>a-b);return candidates;
 }
 function invalidateRecords(){if(disposed)return;indexDirty=true;dirty=true;}
 indexRecords();
 function update(x,z,time=0){if(disposed)return false;mesh.castShadow=false;const hour=((time%1)+1)%1*24;sweep.value=hour<5?1:hour<6?1-.4*(hour-5):.6+.4*Math.min(1,(hour-6)/18);
 const cx=Math.floor(x/8),cz=Math.floor(z/8),changed=indexDirty||recs.length!==indexedLength;if(cx===cx0&&cz===cz0&&!dirty&&!changed)return false;if(changed)indexRecords();cx0=cx;cz0=cz;dirty=false;let count=0;
 const indices=nearby(x,z);
 for(let q=0;q<indices.length&&count<cap;q++){const i=indices[q],r=recs[i];if((r.x-x)**2+(r.z-z)**2>(radius+6)**2)continue;const c=season.channels(r.sp,treeHash(r)),n=Math.round(c.litter*6),R=.9*(r.Rf||r.Rr||r.r||4),kerb=sample?.kerb?.(r.x,r.z);
 for(let j=0;j<n&&count<cap;j++){const h=hash(i*7+j,4),bias=hash(i*7+j,8)<.6&&kerb;let angle=h*Math.PI*2;if(bias)angle=Math.atan2(kerb.dz,kerb.dx)+(h-.5)*Math.PI;
 const reach=Math.sqrt(hash(i*7+j,5))*R,px=r.x+Math.cos(angle)*reach,pz=r.z+Math.sin(angle)*reach,k=count*16,scale=1.2+hash(i*7+j,7)*.6,co=Math.cos(angle)*scale,si=Math.sin(angle)*scale;
 const a=mesh.instanceMatrix.array;a[k]=co;a[k+1]=0;a[k+2]=-si;a[k+3]=0;a[k+4]=0;a[k+5]=1;a[k+6]=0;a[k+7]=0;a[k+8]=si;a[k+9]=0;a[k+10]=co;a[k+11]=0;a[k+12]=px;a[k+13]=groundHeight(px,pz)+.035+(r.park?.12:0);a[k+14]=pz;a[k+15]=1;
 const month=season.date().month;const kind=r.sp===1&&(month===12||month===1)?0:r.sp===2&&c.flower>.1?1:r.sp===4&&c.flower>.1?3:r.sp===2&&c.fruit>.5&&h<.35?4:2;
 kinds.setXY(count,kind,r.park||sample?.(r.x,r.z)?0:1);count++;}}
 mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true;kinds.needsUpdate=true;mesh.boundingSphere.center.set(x,groundHeight(x,z)+.1,z);return true;}
 return {mesh,update,invalidateRecords,stats:()=>({instances:mesh.count,triangles:mesh.count*2,indexedRecords:indexedLength,indexCells:index.size}),dispose(){if(disposed)return;disposed=true;off();index.clear();candidates.length=0;indexedLength=0;geom.dispose();ownedMap.dispose();mat.dispose();}};
}
