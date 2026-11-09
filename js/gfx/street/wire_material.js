import * as THREE from 'three';
import {WIRE_RADIUS} from './wires.js';
// Widths and fringe extents are drawing-buffer pixels. Weak profiles stay
// narrower; distance attenuation applies to both the core and its faint fringe.
export const WIRE_STYLE=Object.freeze({
 T3:Object.freeze({near:1.5,far:3,fringe:6,distance:4,tail:.3,thinAlpha:.5}),
 T2:Object.freeze({near:1.5,far:3,fringe:4.5,distance:4,tail:.45,thinAlpha:.1}),
 T2M:Object.freeze({near:1.5,far:3,fringe:4,distance:4,tail:.3,thinAlpha:.1}),
 T1:Object.freeze({near:1.5,far:3,fringe:3.5,distance:4,tail:.18,thinAlpha:.1}),
 T0:Object.freeze({near:1.5,far:3,fringe:3,distance:4,tail:.18,thinAlpha:.1}),
});
let shared;
export function wireMaterial(){
 if(shared)return shared;
 shared=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uViewport:{value:360},uFar:{value:120},uCull:{value:250},uOrtho:{value:0},uNearWidth:{value:1.5},uFarWidth:{value:3},uFringe:{value:6},uDistance:{value:4},uTail:{value:.3},uThinAlpha:{value:.5},uLowLight:{value:1}}]),
 vertexShader:`
 #include <common>
 #include <fog_pars_vertex>
 uniform float toneMappingExposure;
 uniform float uLowLight;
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
  float lowLight=uLowLight*smoothstep(1.2,3.5,toneMappingExposure);
  float width=max(aDiameter,pixelWorld*(aFar>.5?uFarWidth:uNearWidth));
  // At night use a finite 3px dark core: translucent wide bundles otherwise
  // turn into a broad dark band when their lost opacity is restored.
  width=mix(width,pixelWorld*3.0,lowLight);
  // A faint fringe filters subpixel motion without painting a solid dark band.
  // Its support ends exactly at the ribbon edge.
  float ribbonWidth=width+pixelWorld*(2.0*uFringe);
  mvPosition.xy+=perpendicular*aSide*ribbonWidth*.5;
  gl_Position=projectionMatrix*mvPosition;
  vEdge=aEdge*ribbonWidth/pixelWorld*.5;vHalfWidth=width/pixelWorld*.5;
  // Cancel perspective interpolation in the fragment shader: edge distance
  // is measured in drawing-buffer pixels, not metres along the segment.
  vEdge*=gl_Position.w;vHalfWidth*=gl_Position.w;
  vCoverage=mix(clamp(aDiameter/width,.85,1.0),1.0,lowLight);vDist=length(mvPosition.xyz);vFar=aFar;vColour=color;
  #include <fog_vertex>
 }`,
 fragmentShader:`
 #include <common>
 #include <fog_pars_fragment>
 #ifndef TONE_MAPPING
 uniform float toneMappingExposure;
 #endif
 uniform float uLowLight;
 uniform float uFar;
 uniform float uCull;
 uniform float uFringe;
 uniform float uDistance;
 uniform float uTail;
 uniform float uThinAlpha;
 varying float vCoverage;
 varying float vDist;
 varying float vFar;
 varying vec3 vColour;
 varying float vEdge;
 varying float vHalfWidth;
 void main(){
  float lowLight=uLowLight*smoothstep(1.2,3.5,toneMappingExposure);
  float blend=smoothstep(.85*uFar,uFar,vDist);
  float alpha=vCoverage*(vFar>.5?.6*blend:1.0-blend)*(1.0-smoothstep(.85*uCull,uCull,vDist));
  float halfWidth=vHalfWidth*gl_FragCoord.w,edge=abs(vEdge)*gl_FragCoord.w;
  float core=1.0-smoothstep(max(0.0,halfWidth-mix(.25,.5,uLowLight)),halfWidth+mix(.75,1.5,uLowLight),edge);
  float fringe=uTail*(1.0-smoothstep(halfWidth,halfWidth+uFringe,edge));
  // T3 filters a finite core; weak profiles retain their earlier distance fade.
  alpha*=max(core,fringe)*mix(clamp(uDistance/max(vDist,1.0),mix(uThinAlpha,.1,smoothstep(.75,2.0,halfWidth)),1.0),1.0,lowLight);
  if(alpha<.001)discard;
  // Unlit cable colours must not become light beams under night exposure.
  gl_FragColor=vec4(mix(vColour,vec3(0.0),lowLight),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});shared.name='gfx_street_wires';return shared;
}
export function updateWireMaterial(profile,camera,height){const m=wireMaterial(),s=WIRE_STYLE[profile];m.uniforms.uNearWidth.value=s.near;m.uniforms.uFarWidth.value=s.far;m.uniforms.uFringe.value=s.fringe;m.uniforms.uDistance.value=s.distance;m.uniforms.uTail.value=s.tail;m.uniforms.uThinAlpha.value=s.thinAlpha;m.uniforms.uLowLight.value=profile==='T3'?1:0;m.uniforms.uViewport.value=height;m.uniforms.uOrtho.value=camera.isOrthographicCamera?1:0;m.uniforms.uFar.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][0];m.uniforms.uCull.value=camera.isOrthographicCamera?4000:WIRE_RADIUS[profile][1];}
