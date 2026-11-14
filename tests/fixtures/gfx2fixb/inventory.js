import * as T from 'three';
import {createClouds} from '/js/gfx/sky/clouds.js';
import {createSky2} from '/js/gfx/sky/sky2.js';
import {createFog2Pass} from '/js/gfx/weather/fog2.js';
import {BUDGET,SHARES} from '/js/gfx/budget.js';

const mipBytes=(size,channels,layers=1)=>{let bytes=0,levels=0;for(;;){bytes+=size*size*channels*layers;levels++;if(size===1)break;size=Math.max(1,size>>1);}return{bytes,levels};};
const geometryBytes=g=>Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0)+(g.index?.array.byteLength??0);

/** Account owned allocations, including sampler pairs, all layers and mips. */
export function inventory(renderer){
 const rows=[];
 for(const profile of ['T0','T1','T2M','T2','T3']){
  const clouds=createClouds({profile,seed:314159}),sky=createSky2({profile,clouds,registerWarm:()=>()=>{}}),shoreData=new Uint8Array(512*512*4);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){const distance=(x+.5-256)*8;shoreData.set([Math.max(0,Math.min(255,Math.round(128-distance*127/40))),0,0,255],(y*512+x)*4);}
  const shore=new T.DataTexture(shoreData,512,512),fog=createFog2Pass({profile,shoreTexture:shore}),array=clouds.uniforms.gfx4a_cloudArray.value,pair=clouds.uniforms.gfx4a_cloudPair.value,n=clouds.settings.resolution;
  const residentBefore=renderer.info.memory.textures;
  renderer.initTexture(array);renderer.initTexture(pair);if(fog)renderer.initTexture(fog.uniforms.gfx4d_shore.value);
  const arrayBytes=mipBytes(n,1,9),pairBytes=mipBytes(n,4),shoreBytes=fog?512*512*4:0,bytes=arrayBytes.bytes+pairBytes.bytes+shoreBytes;
  const skyGeometry=geometryBytes(sky.mesh.geometry),wispGeometry=fog?.wisps?geometryBytes(fog.wisps.object.geometry)+fog.wisps.object.instanceMatrix.array.byteLength:0;
  const mainCalls=1+(fog?.isPass?1:0)+(fog?.wisps?1:0),triangles=sky.mesh.geometry.index.count/3+(fog?.isPass?1:0)+(fog?.wisps?fog.wisps.object.instanceMatrix.count*2:0);
  rows.push({profile,source:'all procedural; authored rows absent at pinned base',textureCount:2+(fog?1:0),textures:[{role:'cloud array',format:'R8',colorSpace:array.colorSpace,layers:9,width:n,height:n,mips:arrayBytes.levels,bytes:arrayBytes.bytes,minFilter:array.minFilter,magFilter:array.magFilter},{role:'cloud shadow pair',format:'RGBA8',colorSpace:pair.colorSpace,layers:1,width:n,height:n,mips:pairBytes.levels,bytes:pairBytes.bytes,minFilter:pair.minFilter,magFilter:pair.magFilter},...(fog?[{role:'extended shore',format:'RGBA8',layers:1,width:512,height:512,mips:1,bytes:shoreBytes}]:[])],textureBytes:bytes,geometryBytes:skyGeometry+wispGeometry+(fog?.isPass?60:0),ownedRenderTargetBytes:0,transientDecodeTargetBytes:0,mainCallsMax:mainCalls,trianglesMax:triangles,sky:{layers:clouds.settings.layers,steps:clouds.settings.steps,static:clouds.settings.static,selfShadow:clouds.settings.selfShadow},fog:fog?.info()??null,budget:BUDGET[profile],sharedGroup:'water_sky_hlod_cityx',share:SHARES[profile]?.callsTotal.water_sky_hlod_cityx??null,allocation:{calls:SHARES[profile]?BUDGET[profile].callsTotal*.10:BUDGET[profile].callsTotal,triangles:SHARES[profile]?BUDGET[profile].trisTotal*.10:BUDGET[profile].trisTotal,textureBytesConservative:SHARES[profile]?BUDGET[profile].gfx2TexMiB*.10*1048576:BUDGET[profile].gfx2TexMiB*1048576},wholeProfileCertification:false});
  rows.at(-1).nativeTextureDelta=renderer.info.memory.textures-residentBefore;
  fog?.dispose();shore.dispose();sky.dispose();clouds.dispose();
  rows.at(-1).nativeTexturesAfterDispose=renderer.info.memory.textures-residentBefore;
 }
 return rows;
}
