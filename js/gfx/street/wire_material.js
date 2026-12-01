import * as THREE from 'three';
import {WIRE_RADIUS} from './wires.js';
// Widths and filter support are drawing-buffer pixels. Weak tiers keep the
// narrow footprint; changing quality updates uniforms on the shared program.
export const WIRE_FILTER=Object.freeze({
 T3:Object.freeze({near:1.5,far:3,fringe:8.5,sigma:4}),
 T2:Object.freeze({near:1.5,far:3,fringe:2.25,sigma:1.1}),
 T2M:Object.freeze({near:1.5,far:3,fringe:1.75,sigma:1}),
 T1:Object.freeze({near:1.5,far:3,fringe:1,sigma:0.85}),
 T0:Object.freeze({near:1.5,far:3,fringe:0.75,sigma:0.85})
});
let shared;
export function wireMaterial(){
 if(shared)return shared;
 shared=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uViewport:{value:360},uFar:{value:120},uCull:{value:250},uOrtho:{value:0},uNearWidth:{value:1.5},uFarWidth:{value:3},uFringe:{value:8.5},uSigma:{value:4}}]),
 vertexShader:`
 #include <common>
 #include <fog_pars_vertex>
 attribute vec3 aOther;
 attribute float aSide;
 attribute float aDiameter;
 attribute float aFar;
 attribute float aEdge;
 attribute vec3 color;
 uniform float uViewport;
 uniform float uOrtho;
 uniform float uNearWidth;
 uniform float uFarWidth;
 uniform float uFringe;
 varying float vCoverage;
 varying float vDist;
 varying float vFar;
 varying vec3 vColour;
 varying float vEdge;
 varying float vHalfWidth;
 void main(){
  vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
  vec4 other=modelViewMatrix*vec4(aOther,1.0);
  // A perspective segment must use its projected direction. The cross product
  // form avoids dividing by z for segments that cross the camera plane.
  vec2 direction=uOrtho>.5?other.xy-mvPosition.xy:other.xy*mvPosition.z-mvPosition.xy*other.z;
  vec2 perpendicular=normalize(vec2(-direction.y,direction.x)+vec2(1e-10));
  float pixelWorld=2.0*(uOrtho>.5?1.0:max(0.01,-mvPosition.z))/(uViewport*projectionMatrix[1][1]);
  // Keep subpixel near strands legible; coverage still varies with diameter.
  float width=max(aDiameter,pixelWorld*(aFar>.5?uFarWidth:uNearWidth));
  // Extend the filtered silhouette without thinning its authored core. The
  // smooth fringe reaches zero at the actual ribbon edge in drawing-buffer pixels.
  float ribbonWidth=width+pixelWorld*(2.0*uFringe);
  mvPosition.xy+=perpendicular*aSide*ribbonWidth*.5;
  gl_Position=projectionMatrix*mvPosition;
  vEdge=aEdge*ribbonWidth/pixelWorld*.5;vHalfWidth=width/pixelWorld*.5;
  // Cancel perspective interpolation in the fragment shader: edge distance
  // is measured in drawing-buffer pixels, not metres along the segment.
  vEdge*=gl_Position.w;vHalfWidth*=gl_Position.w;
  vCoverage=clamp(aDiameter/width,.85,1.0);vDist=length(mvPosition.xyz);vFar=aFar;vColour=color;
  #include <fog_vertex>
 }`,
 fragmentShader:`
 #include <common>
 #include <fog_pars_fragment>
 uniform float uFar;
 uniform float uCull;
 uniform float uFringe;
 uniform float uSigma;
 varying float vCoverage;
 varying float vDist;
 varying float vFar;
 varying vec3 vColour;
 varying float vEdge;
 varying float vHalfWidth;
 void main(){
  float blend=smoothstep(.85*uFar,uFar,vDist);
  float alpha=vCoverage*(vFar>.5?.6*blend:1.0-blend)*(1.0-smoothstep(.85*uCull,uCull,vDist));
  float halfWidth=vHalfWidth*gl_FragCoord.w,edge=abs(vEdge)*gl_FragCoord.w;
  alpha*=exp(-.5*pow(edge/max(halfWidth,uSigma),2.0))*(1.0-smoothstep(halfWidth+uFringe-.5,halfWidth+uFringe,edge));
  // Distant strands share pixels. Fade their contrast instead of widening
  // the weak-tier footprint; the close core retains full coverage.
  alpha*=mix(1.0,.4,smoothstep(1.5,4.0,vDist));
  if(alpha<.001)discard;
  gl_FragColor=vec4(vColour,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});shared.name='gfx_street_wires';return shared;
}
export function updateWireMaterial(profile,camera,height){const m=wireMaterial(),f=WIRE_FILTER[profile];m.uniforms.uNearWidth.value=f.near;m.uniforms.uFarWidth.value=f.far;m.uniforms.uFringe.value=f.fringe;m.uniforms.uSigma.value=f.sigma;m.uniforms.uViewport.value=height;m.uniforms.uOrtho.value=camera.isOrthographicCamera?1:0;m.uniforms.uFar.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][0];m.uniforms.uCull.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][1];}
