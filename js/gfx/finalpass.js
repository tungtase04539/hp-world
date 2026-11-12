import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { renderProfile } from './profile.js';
import { createLutDriver } from './lut.js';

const VS=`precision highp float; in vec3 position; in vec2 uv; out vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const FS=/* glsl */`precision highp float;
  precision highp sampler3D;
  uniform sampler2D tDiffuse;
  uniform sampler3D uLutA, uLutB, uLutWeather;
  uniform vec2 uUvScale, uSourceTexel;
  uniform float uTimeMix, uWeatherWeight, uSharpen;
  in vec2 vUv; out vec4 outColor;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  vec3 source(vec2 uv){return texture(tDiffuse,clamp(uv,uSourceTexel*.5,uUvScale-uSourceTexel*.5)).rgb;}
  float luma(vec3 c){return dot(CustomToneMapping(c),vec3(.2126,.7152,.0722));}
  // Original edge filter: choose the local luma-gradient axis, then integrate
  // two half-texel samples across that edge in scene-linear colour.
  vec3 antialias(vec2 p){
    vec3 c=source(p);
    #if FXAA_ENABLED == 1
      float lc=luma(c), ln=luma(source(p+vec2(0.,uSourceTexel.y))), ls=luma(source(p-vec2(0.,uSourceTexel.y)));
      float le=luma(source(p+vec2(uSourceTexel.x,0.))), lw=luma(source(p-vec2(uSourceTexel.x,0.)));
      float hi=max(lc,max(max(ln,ls),max(le,lw))),lo=min(lc,min(min(ln,ls),min(le,lw)));
      float edge=hi-lo;
      if(edge>max(.025,hi*.12)){
        vec2 g=vec2(le-lw,ln-ls);float lengthG=length(g);
        vec2 axis=lengthG>.0001?g/lengthG:vec2(1.,0.);
        vec2 delta=axis*uSourceTexel*.5;
        vec3 integrated=(source(p+delta)+source(p-delta))*.5;
        c=mix(c,integrated,clamp(edge/max(hi,.05),0.,.8));
      }
    #endif
    return c;
  }
  vec3 lutUv(vec3 c){return clamp(c,0.,1.)*(31./32.)+vec3(.5/32.);}
  vec3 displayColour(vec3 linearColour){
    vec3 c=sRGBTransferOETF(vec4(CustomToneMapping(linearColour),1.)).rgb;
    #if LUT_TAPS == 3
      vec3 graded=mix(texture(uLutA,lutUv(c)).rgb,texture(uLutB,lutUv(c)).rgb,uTimeMix);
      return mix(graded,texture(uLutWeather,lutUv(c)).rgb,uWeatherWeight);
    #else
      return texture(uLutA,lutUv(c)).rgb;
    #endif
  }
  void main(){
    vec2 p=vUv*uUvScale;
    vec3 c=displayColour(antialias(p));
    // CAS-lite: bounded local detail after the grade, controlled by one uniform.
    if(uSharpen>0.){
      vec3 n=displayColour(source(p+vec2(0.,uSourceTexel.y))),s=displayColour(source(p-vec2(0.,uSourceTexel.y)));
      vec3 e=displayColour(source(p+vec2(uSourceTexel.x,0.))),w=displayColour(source(p-vec2(uSourceTexel.x,0.)));
      vec3 low=min(c,min(min(n,s),min(e,w))),high=max(c,max(max(n,s),max(e,w)));
      vec3 headroom=max(vec3(0.),min(low,vec3(1.)-high));
      vec3 strength=min(vec3(.25),vec3(uSharpen))*(.25+headroom);
      c=clamp(c+(c*4.-n-s-e-w)*strength,low,high);
    }
    float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    c+=(noise-.5)/255.;
    outColor=vec4(c,1.);
  }`;
export function finalVariants(profile) {
  const p=renderProfile(typeof profile==='string'?profile:profile.id),out=[];
  for(const taps of p.lutTaps===3?[1,3]:[1])for(const fxaa of [false,true])out.push({fxaa,taps});
  return out;
}
function material({fxaa,taps,lut}) {
  const textures=lut.textures;
  return new THREE.RawShaderMaterial({name:`X0d.final.${fxaa?'fxaa':'none'}.lut${taps}`,glslVersion:THREE.GLSL3,
    defines:{FXAA_ENABLED:fxaa?1:0,LUT_TAPS:taps},vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false,
    uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1},uUvScale:{value:new THREE.Vector2(1,1)},uSourceTexel:{value:new THREE.Vector2(1,1)},
      uLutA:{value:textures.a},uLutB:{value:textures.b},uLutWeather:{value:textures.weather},uTimeMix:{value:0},uWeatherWeight:{value:0},uSharpen:{value:0}}});
}
function validateLut(driver,owned=false) {
  const textures=driver?.textures;
  if(!textures?.a?.isTexture||!textures.b?.isTexture||!textures.weather?.isTexture)throw new TypeError('Invalid LUT driver textures');
  if(!Number.isFinite(driver.mix)||!Number.isFinite(driver.weatherWeight)||(driver.taps!==1&&driver.taps!==3))throw new TypeError('Invalid LUT driver state');
  if(owned&&typeof driver.dispose!=='function')throw new TypeError('Owned LUT driver requires dispose');
  return driver;
}
function syncLut(uniforms,driver) {
  const textures=driver.textures;
  uniforms.uLutA.value=textures.a;uniforms.uLutB.value=textures.b;uniforms.uLutWeather.value=textures.weather;
  uniforms.uTimeMix.value=driver.mix;uniforms.uWeatherWeight.value=driver.weatherWeight;
}
export function createFinalPass2({profile='T1',lut,fxaa,sharpen}={}) {
  return new FinalPass2({profile,lut,fxaa,sharpen});
}
class FinalPass2 extends Pass {
  constructor({profile,lut,fxaa,sharpen}) {
    super();this.profile=typeof profile==='string'?profile:profile.id;this.disposed=false;this.ownsLut=lut==null;
    this.lut=validateLut(lut??createLutDriver({identity:true}),this.ownsLut);
    this.fxaa=fxaa??renderProfile(this.profile).aa==='FXAA';this.manualSharpen=sharpen!==undefined;
    this.material=material({fxaa:this.fxaa,taps:this.lut.taps,lut:this.lut});this.material.uniforms.uSharpen.value=sharpen??0;
    this.fsQuad=new FullScreenQuad(this.material);
    // FullScreenQuad shares a module-level geometry; release only our own copy.
    this.fsQuad._mesh.geometry=this.fsQuad._mesh.geometry.clone();
    this.variants=new Map([[`${this.fxaa}/${this.lut.taps}`,this.material]]);
  }
  warmMaterials(){
    if(this.disposed)return [];
    for(const v of finalVariants(this.profile)){const key=`${v.fxaa}/${v.taps}`;if(!this.variants.has(key))this.variants.set(key,material({...v,lut:this.lut}));}
    return [...this.variants.values()];
  }
  setSharpen(strength){if(this.disposed)return;this.manualSharpen=true;this.material.uniforms.uSharpen.value=Math.min(.25,Math.max(0,strength));}
  autoSharpen(strength){if(!this.disposed&&!this.manualSharpen)this.material.uniforms.uSharpen.value=strength;}
  setLut(driver){
    if(this.disposed||driver===this.lut)return;
    validateLut(driver);if(this.ownsLut)validateLut(this.lut,true);
    const old=this.lut,owned=this.ownsLut;this.lut=driver;this.ownsLut=false;
    this.setFxaa(this.fxaa);
    for(const m of this.variants.values())syncLut(m.uniforms,driver);
    if(owned)old.dispose();
  }
  setFxaa(enabled){
    if(this.disposed)return;
    this.fxaa=!!enabled;const key=`${this.fxaa}/${this.lut.taps}`;
    if(!this.variants.has(key))this.variants.set(key,material({fxaa:this.fxaa,taps:this.lut.taps,lut:this.lut}));
    const old=this.material.uniforms;this.material=this.variants.get(key);const u=this.material.uniforms;
    u.uSourceTexel.value.copy(old.uSourceTexel.value);u.uUvScale.value.copy(old.uUvScale.value);
    u.uSharpen.value=old.uSharpen.value;u.tDiffuse.value=old.tDiffuse.value;u.toneMappingExposure.value=old.toneMappingExposure.value;
    syncLut(u,this.lut);this.fsQuad.material=this.material;
  }
  setSize(w,h){if(this.disposed)return;for(const m of this.variants.values())m.uniforms.uSourceTexel.value.set(1/w,1/h);}
  render(renderer,writeBuffer,readBuffer){
    if(this.disposed)return;
    const u=this.material.uniforms;
    u.tDiffuse.value=readBuffer.texture;u.toneMappingExposure.value=renderer.toneMappingExposure;
    u.uSourceTexel.value.set(1/readBuffer.width,1/readBuffer.height);
    syncLut(u,this.lut);
    renderer.setRenderTarget(this.renderToScreen?null:writeBuffer);this.fsQuad.render(renderer);
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;
    const owned=this.ownsLut;this.ownsLut=false;
    for(const m of this.variants.values())m.dispose();this.variants.clear();this.fsQuad.dispose();
    if(owned)this.lut.dispose();
  }
}
