import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createFog2Pass, FOG_GLSL } from '/js/gfx/weather/fog2.js';
import { waterLevelAt } from '/js/terrain.js';

export function regionalProbe(renderer){
 // All-water numerical shore isolates the datum and density law; the sampled
 // water heights are the real terrain API, including Tam Bac and the ramp.
 const n=512,data=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){data[i*4]=255;data[i*4+3]=255;}
 const source=new T.DataTexture(data,n,n,T.RGBAFormat),rows=[],previous=renderer.getRenderTarget();
 const eye=[-1179.8,3.6,150.6],rt=new T.WebGLRenderTarget(1,1,{type:T.FloatType,format:T.RGBAFormat,depthBuffer:false});
 try{for(const profile of ['T3','T1']){
  const fog=createFog2Pass({profile,shoreTexture:source}),u=fog.uniforms;
  fog.setWaterLevelAt?.(waterLevelAt);u.gfx4d_fogCore.value=.035;u.gfx4d_fogAmount.value=1;u.gfx4d_fogNoise.value=0;u.gfx4d_cityCore.value=0;
  const datum=FOG_GLSL.includes('float gfx4d_waterLevelAt(')?'gfx4d_waterLevelAt(testWorld.xz)':'gfx4d_waterLevel';
  const material=new T.ShaderMaterial({uniforms:{...u,testEye:{value:new T.Vector3(...eye)},testWorld:{value:new T.Vector3()}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:FOG_GLSL+'\nuniform vec3 testEye,testWorld;void main(){gl_FragColor=vec4(gfx4d_fogFactor(testEye,testWorld),'+datum+',0.0,1.0);}',depthTest:false,depthWrite:false,toneMapped:false}),quad=new FullScreenQuad(material);
  try{for(const world of [[-1042,1.3,20],[-600,3,0],[680,3,-892]]){
   material.uniforms.testWorld.value.fromArray(world);renderer.setRenderTarget(rt);quad.render(renderer);const pixels=new Float32Array(4);renderer.readRenderTargetPixels(rt,0,0,1,1,pixels);
   rows.push({profile,eye,world,core:.035,coreTop:4,fadeTop:11,expectedDatum:waterLevelAt(world[0],world[2]),shaderDatum:pixels[1],factor:pixels[0]});
  }}finally{quad.dispose();material.dispose();fog.dispose();}
 }}finally{rt.dispose();source.dispose();renderer.setRenderTarget(previous);}
 return rows;
}
