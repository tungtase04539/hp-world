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
  // The ribbon normal follows the projected segment. A view-space tangent
  // points across receding wires and makes their apparent width vary on pan.
  vec2 direction=uOrtho>.5?other.xy-mvPosition.xy:
   other.xy/max(0.01,-other.z)-mvPosition.xy/max(0.01,-mvPosition.z);
  vec2 perpendicular=normalize(vec2(-direction.y,direction.x)+vec2(1e-10));
  float pixelWorld=2.0*(uOrtho>.5?1.0:max(0.01,-mvPosition.z))/(uViewport*projectionMatrix[1][1]);
  // Keep subpixel near strands legible; coverage still varies with diameter.
  float width=max(aDiameter,pixelWorld*(aFar>.5?3.0:1.75));
  // A soft fringe integrates the silhouette across pixels without reducing
  // the inherited coverage floor or changing the authored centreline.
  float ribbonWidth=width+pixelWorld*6.0;
  mvPosition.xy+=perpendicular*aSide*ribbonWidth*.5;
  gl_Position=projectionMatrix*mvPosition;
  vEdge=aEdge*ribbonWidth/pixelWorld*.5;vHalfWidth=width/pixelWorld*.5;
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
  alpha*=1.0-smoothstep(max(0.0,vHalfWidth-.875),vHalfWidth+3.0,abs(vEdge));
  if(alpha<.001)discard;
  gl_FragColor=vec4(vColour,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});shared.name='gfx_street_wires';return shared;
}
export function updateWireMaterial(profile,camera,height){const m=wireMaterial();m.uniforms.uViewport.value=height;m.uniforms.uOrtho.value=camera.isOrthographicCamera?1:0;m.uniforms.uFar.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][0];m.uniforms.uCull.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][1];}
