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
export function createFinalPass2({profile='T1',lut,fxaa,sharpen}={}) {
  return new FinalPass2({profile,lut,fxaa,sharpen});
}
class FinalPass2 extends Pass {
  constructor({profile,lut,fxaa,sharpen}) {
    super();this.profile=typeof profile==='string'?profile:profile.id;this.ownsLut=!lut;this.lut=lut??createLutDriver({identity:true});
    this.fxaa=fxaa??renderProfile(this.profile).aa==='FXAA';this.manualSharpen=sharpen!==undefined;
    this.material=material({fxaa:this.fxaa,taps:this.lut.taps,lut:this.lut});this.material.uniforms.uSharpen.value=sharpen??0;
    this.fsQuad=new FullScreenQuad(this.material);this.variants=new Map([[`${this.fxaa}/${this.lut.taps}`,this.material]]);
  }
  warmMaterials(){
    for(const v of finalVariants(this.profile)){const key=`${v.fxaa}/${v.taps}`;if(!this.variants.has(key))this.variants.set(key,material({...v,lut:this.lut}));}
    return [...this.variants.values()];
  }
  setSharpen(strength){this.manualSharpen=true;this.material.uniforms.uSharpen.value=Math.min(.25,Math.max(0,strength));}
  autoSharpen(strength){if(!this.manualSharpen)this.material.uniforms.uSharpen.value=strength;}
  setLut(driver){this.lut=driver;this.setFxaa(this.fxaa);}
  setFxaa(enabled){
    this.fxaa=!!enabled;const key=`${this.fxaa}/${this.lut.taps}`;
    if(!this.variants.has(key))this.variants.set(key,material({fxaa:this.fxaa,taps:this.lut.taps,lut:this.lut}));
    const old=this.material;this.material=this.variants.get(key);this.material.uniforms.uSourceTexel.value.copy(old.uniforms.uSourceTexel.value);
    this.material.uniforms.uSharpen.value=old.uniforms.uSharpen.value;this.fsQuad.material=this.material;
  }
  setSize(w,h){for(const m of this.variants.values())m.uniforms.uSourceTexel.value.set(1/w,1/h);}
  render(renderer,writeBuffer,readBuffer){
    const u=this.material.uniforms,textures=this.lut.textures;
    u.tDiffuse.value=readBuffer.texture;u.toneMappingExposure.value=renderer.toneMappingExposure;
    u.uSourceTexel.value.set(1/readBuffer.width,1/readBuffer.height);
    u.uLutA.value=textures.a;u.uLutB.value=textures.b;u.uLutWeather.value=textures.weather;
    u.uTimeMix.value=this.lut.mix;u.uWeatherWeight.value=this.lut.weatherWeight;
    renderer.setRenderTarget(this.renderToScreen?null:writeBuffer);this.fsQuad.render(renderer);
  }
  dispose(){for(const m of this.variants.values())m.dispose();this.variants.clear();if(this.ownsLut)this.lut.dispose();}
}
