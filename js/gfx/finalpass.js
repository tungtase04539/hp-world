import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { profileConfig } from './profile.js';
const vertexShader = `precision highp float;
  in vec3 position; in vec2 uv; out vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
const fragmentShader = `precision highp float;
  precision highp sampler3D;
  uniform sampler2D tDiffuse;
  uniform sampler3D uLutA, uLutB, uLutWeather;
  uniform vec2 uUvScale, uSourceTexel;
  uniform float uTimeBlend, uWeatherWeight, uSharpen, uLutSize;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  in vec2 vUv; out vec4 outColor;
  vec3 source(vec2 uv){return texture(tDiffuse,clamp(uv, uSourceTexel*.5, uUvScale-uSourceTexel*.5)).rgb;}
  float luma(vec3 c){return dot(CustomToneMapping(c),vec3(.2126,.7152,.0722));}
  vec3 display(vec3 c){return sRGBTransferOETF(vec4(CustomToneMapping(c),1.0)).rgb;}
  vec3 grade(vec3 c){
    vec3 uv=clamp(c,0.0,1.0)*(uLutSize-1.0)/uLutSize+.5/uLutSize;
    vec3 a=texture(uLutA,uv).rgb;
    #if LUT_TAPS == 3
      a=mix(a,texture(uLutB,uv).rgb,uTimeBlend);
      a=mix(a,texture(uLutWeather,uv).rgb,uWeatherWeight);
    #endif
    return a;
  }
  void main(){
    vec2 uv=vUv*uUvScale; vec3 c=source(uv);
    vec3 n=vec3(0.0),s=n,e=n,w=n;
    #if FXAA_ENABLED == 1
      n=source(uv+vec2(0.0,uSourceTexel.y)); s=source(uv-vec2(0.0,uSourceTexel.y));
      e=source(uv+vec2(uSourceTexel.x,0.0)); w=source(uv-vec2(uSourceTexel.x,0.0));
      float lc=luma(c),ln=luma(n),ls=luma(s),le=luma(e),lw=luma(w);
      float low=min(lc,min(min(ln,ls),min(le,lw))),high=max(lc,max(max(ln,ls),max(le,lw)));
      float span=high-low;
      if(span>max(.025,high*.14)){
        // Blend across the stronger luma gradient, in the original linear radiance.
        vec3 pair=abs(ln-ls)>abs(le-lw)?(n+s)*.5:(e+w)*.5;
        float edge=clamp(abs((ln+ls+le+lw)*.25-lc)/max(span,.0001),0.0,.5);
        c=mix(c,pair,.25+edge*.5);
      }
    #endif
    vec3 mapped=display(c), graded=grade(mapped);
    if(uSharpen>0.0){
      // A small, contrast-limited display-space detail term; grade still has 1/3 LUT taps.
      vec3 dn=display(source(uv+vec2(0.0,uSourceTexel.y))),ds=display(source(uv-vec2(0.0,uSourceTexel.y)));
      vec3 de=display(source(uv+vec2(uSourceTexel.x,0.0))),dw=display(source(uv-vec2(uSourceTexel.x,0.0)));
      vec3 lo=min(mapped,min(min(dn,ds),min(de,dw))),hi=max(mapped,max(max(dn,ds),max(de,dw)));
      vec3 gain=vec3(1.0)-clamp((hi-lo)*2.0,0.0,1.0);
      graded=clamp(graded+uSharpen*gain*(mapped-(dn+ds+de+dw)*.25),0.0,1.0);
    }
    float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    graded+=(noise-.5)/255.0;
    outColor=vec4(graded,1.0);
  }`;
export function finalVariants(profile) {
  const config = profileConfig(typeof profile === 'string' ? profile : profile.id);
  return (config.lutTaps === 3 ? [1, 3] : [1]).flatMap(taps => [false, true].map(fxaa => ({ aa: fxaa ? 'FXAA' : config.aa === 'MSAA' ? 'MSAA' : 'none', fxaa, taps })));
}
export function createFinalPass2({ profile, lut, fxaa, sharpen = 0 } = {}) {
  const config = profileConfig(typeof profile === 'string' ? profile : profile.id);
  class FinalPass2 extends Pass {
    constructor() {
      super(); this.name = 'X0d:FinalPass'; this.aa = fxaa ?? config.aa === 'FXAA' ? 'FXAA' : config.aa === 'MSAA' ? 'MSAA' : 'none';
      this.lut = lut; this.lutTaps = lut?.identity ? 1 : lut?.taps ?? config.lutTaps; this.fxaa = fxaa ?? config.aa === 'FXAA';
      this.materials = new Map(); this.strength = sharpen;
      for (const variant of finalVariants(config.id)) {
        const material = new THREE.RawShaderMaterial({ name: `X0d:Final:${variant.aa}:${variant.taps}`, glslVersion: THREE.GLSL3,
          vertexShader, fragmentShader, defines: { FXAA_ENABLED: variant.fxaa ? 1 : 0, LUT_TAPS: variant.taps },
          uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, uUvScale: { value: new THREE.Vector2(1, 1) }, uSourceTexel: { value: new THREE.Vector2(1, 1) },
            uLutA: { value: lut?.textures[0] ?? null }, uLutB: { value: lut?.textures[1] ?? lut?.textures[0] ?? null }, uLutWeather: { value: lut?.textures[2] ?? lut?.textures[0] ?? null },
            uTimeBlend: { value: 0 }, uWeatherWeight: { value: 0 }, uSharpen: { value: sharpen }, uLutSize: { value: 32 } },
          depthTest: false, depthWrite: false });
        this.materials.set(`${variant.fxaa}:${variant.taps}`, material);
      }
      this.select(); this.fsQuad = new FullScreenQuad(this.material);
    }
    select() { this.material = this.materials.get(`${this.fxaa}:${this.lutTaps}`); if (this.fsQuad) this.fsQuad.material = this.material; }
    setFxaa(on) { this.fxaa = !!on; this.aa = on ? 'FXAA' : config.aa === 'MSAA' ? 'MSAA' : 'none'; this.select(); }
    setIdentity(on) { this.lut.setIdentity(on); this.lutTaps = on ? 1 : this.lut.taps; this.select(); }
    setSharpen(value) { this.strength = Math.max(0, Math.min(.5, value)); for (const material of this.materials.values()) material.uniforms.uSharpen.value = this.strength; }
    render(renderer, writeBuffer, readBuffer) {
      const u = this.material.uniforms;
      u.tDiffuse.value = readBuffer.texture; u.toneMappingExposure.value = renderer.toneMappingExposure;
      u.uSourceTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
      if (this.lut) {
        u.uLutA.value = this.lut.textures[0]; u.uLutB.value = this.lut.textures[1] || this.lut.textures[0]; u.uLutWeather.value = this.lut.textures[2] || this.lut.textures[0];
        u.uTimeBlend.value = this.lut.timeBlend; u.uWeatherWeight.value = this.lut.weatherWeight;
      }
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsQuad.render(renderer);
    }
    dispose() { this.fsQuad.dispose(); for (const material of this.materials.values()) material.dispose(); this.materials.clear(); }
  }
  return new FinalPass2();
}
