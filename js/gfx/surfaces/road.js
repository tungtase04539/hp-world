import {gfx2Profile} from '../veg/gfx2.js';
export {gfx2On} from '../veg/gfx2.js';
import {SURFACE_GLSL,classUniforms} from './classes.js';
import {roadClassGLSL} from './sidewalk.js';
import {bindWetMaterial} from './wet_input.js';
import {RIPPLES_GLSL,rippleDensity} from '../water/ripples.js';
import {SURFACE_DATA} from './surface_data.js';
export function applyRoadSurfaces(mat,{THREE,profile=gfx2Profile().profile}={}) {
 if(mat.userData.xb6Surfaces)return;
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey(),U={...classUniforms(THREE),...bindWetMaterial(mat,profile)},density=rippleDensity(profile);
 const wet=profile==='T3'?SURFACE_DATA.xb6fT3Asphalt:null;
 Object.defineProperty(mat,'__xb6Base',{value:{compile:prev,key,map:mat.map,color:mat.color?.clone(),roughness:mat.roughness}});
 mat.onBeforeCompile=(sh,r)=>{prev.call(mat,sh,r);Object.assign(sh.uniforms,U);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\n${SURFACE_GLSL}\n${roadClassGLSL()}\n${density?RIPPLES_GLSL:''}\nint xbClass; float xbPaint;`)
   .replace('vec3 col;','vec3 col; xbClass=xb6RoadClass(Ly,mac.a); xbPaint=0.0; bool xbClamped=false;')
   .replace('pw = max(pw, pc);','pw = max(pw, pc);\ncol=xb6Albedo(col,xbClass);xbClamped=true;xbPaint=max(pw,py);');
  const wetStart=sh.fragmentShader.indexOf('    // The macro sample is already available:'),wetEnd=sh.fragmentShader.indexOf('    diffuseColor.rgb *= col;',wetStart);
  if(wetStart<0||wetEnd<0)throw Error('XB6 road wet anchor missing');
  sh.fragmentShader=sh.fragmentShader.slice(0,wetStart)+`
    rnWetFace=face?0.0:1.0;
    rnPuddle=0.0;
    if(xbClass>=0){
      if(!xbClamped)col=xb6Albedo(col,xbClass);
      // Ribbon roads overload aSurf.w with lane count on this base (E3).
      // Recover actual gutter distance from hw and lateral UV there.
      float xbKerb=Ly==0&&((MKb&128)==0)?max(0.0,hw-abs(vRUv.y)):abs(vSurf.y);
      rnPuddle=${wet?`xb6PuddleMask(wxz,Ly==0?vec2(${wet.puddleMaskEdges.join(',')}):vec2(0.54,0.78))`:'xb6PuddleMask(wxz)'}*xb6LowPoint(xbKerb)*uSurfaceWet[xbClass].w*uSurfaceFill*rnWetFace*(1.0-xbPaint);
      col=mix(xb6Wet(col,xbClass,uSurfaceWetness),col*mix(1.0,0.90,uSurfaceWetness),xbPaint);
      ${wet?`if(Ly==0){
        col*=mix(1.0,${wet.wetAlbedoMul},uSurfaceWetness*(1.0-xbPaint)*rnWetFace);
        col=mix(col,vec3(${wet.puddleAlbedo}),rnPuddle*${wet.puddleContrast});
      }else `:''}col=mix(col,vec3(0.02),rnPuddle*0.65);
    }
`+sh.fragmentShader.slice(wetEnd);
  // Remove the previous ripple path before adding the shared analytic function.
  sh.fragmentShader=sh.fragmentShader.replace(/#ifndef RN_LITE\s*if \(rnPuddle \* uWeatherRain > 0\.001\) \{[\s\S]*?\n  \}\s*#endif/,'');
  if(density)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 xbR=xb6RippleNormal(vWP.xz,uSurfaceTime,uSurfaceRain,${density.toFixed(1)})*rnPuddle;
    normal=normalize(normal+mat3(viewMatrix)*vec3(xbR.x,0.0,xbR.y));`);
  // Blinn exponent from roughness: clamp(2/r^4 - 2, 2, 256). Same Phong program.
  sh.fragmentShader=sh.fragmentShader.replace(/material.specularShininess = mix\(shininess, mix\(65.0, 180.0, rnPuddle\), uWeatherWet\);\s*material.specularColor = mix\(material.specularColor, vec3\(.14\), uWeatherWet\);/,`
    if(xbClass>=0){float r=mix(uSurfaceAlbedo[xbClass].w,uSurfaceWet[xbClass].z,uSurfaceWetness);r=mix(r,0.04,rnPuddle);
    material.specularShininess=clamp(2.0/pow(max(r,0.04),4.0)-2.0,2.0,256.0);
    material.specularColor=mix(material.specularColor,vec3(${wet?`xbClass<=1?${wet.wetSpecular}:0.04`:'0.04'}),uSurfaceWetness);}`);
 };
 mat.customProgramCacheKey=()=>key+`|xb6-surfaces-${profile}`;mat.needsUpdate=true;mat.userData.xb6Surfaces=true;
}
