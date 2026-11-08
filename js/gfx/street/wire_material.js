import * as THREE from 'three';
import {WIRE_RADIUS} from './wires.js';
let shared;
export function wireMaterial(){
 if(shared)return shared;
 shared=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uViewport:{value:360},uFar:{value:120},uCull:{value:250},uOrtho:{value:0}}]),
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
  float width=max(aDiameter,pixelWorld*(aFar>.5?5.0:1.8));
  // Extend the filtered silhouette without thinning its authored core. The
  // smooth fringe reaches zero at the actual ribbon edge in drawing-buffer pixels.
  float ribbonWidth=width+pixelWorld*9.0;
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
  alpha*=1.0-smoothstep(max(0.0,halfWidth-.75),halfWidth+4.5,edge);
  if(alpha<.001)discard;
  gl_FragColor=vec4(vColour,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});shared.name='gfx_street_wires';return shared;
}
export function updateWireMaterial(profile,camera,height){const m=wireMaterial();m.uniforms.uViewport.value=height;m.uniforms.uOrtho.value=camera.isOrthographicCamera?1:0;m.uniforms.uFar.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][0];m.uniforms.uCull.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][1];}
