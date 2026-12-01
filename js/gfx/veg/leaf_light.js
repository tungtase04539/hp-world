import { VEG_DATA } from './veg_data.js';
export function leafLightGLSL(profile) {
  if(profile==='T0')return '#include <lights_fragment_end>';
  const transmission=['T3','T2','T2M'].includes(profile);
  const shadow=['T3','T2'].includes(profile)?`
    // The composed light path owns RGBA packed maps, not native comparison
    // textures. Reuse its visibility for transmission as well as direct light.
    #if defined( gfx4b_SUN_INDEX )
      xbShadow = gfx4b_shadow();
    #elif defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      xbShadow = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize,
        directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
    #endif` : '';
  const vec=a=>'vec3('+a.map(x=>Number(x).toFixed(3)).join(',')+')';
  return `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  if (vVegLeaf > 0.5) {
    vec3 xbL=directionalLights[0].direction;
    vec3 xbSun=directionalLights[0].color;
    float xbDay=step(0.0,inverseTransformDirection(xbL,viewMatrix).y)*(1.0-step(0.4170096,uVegNight));
    float xbNL=dot(normal,xbL);
    float xbWrap=max(0.0,(xbNL+0.35)/1.35)-max(0.0,xbNL);
    if(gl_FrontFacing) reflectedLight.directDiffuse += xbSun*BRDF_Lambert(diffuseColor.rgb)*max(0.0,xbWrap)*xbDay;
    ${transmission?`float xbShadow=1.0;${shadow}
    vec3 xbTint=mix(${vec(VEG_DATA.light.translucency.tint.green)},${vec(VEG_DATA.light.translucency.tint.red)},step(2.5,vVegVariant));
    float xbK=uVegK[int(vVegSpecies+0.5)];
    if(abs(vVegSpecies-1.0)<0.1&&vVegVariant>2.5)xbK=0.45;
    vec3 xbT=diffuseColor.rgb*xbTint*xbK*pow(saturate(dot(normalize(vViewPosition),-xbL)),3.0)
      *(1.0-0.7*vVegDepth)*xbShadow*xbSun*xbDay*uVegWeatherLight;
    float xbLum=dot(xbT,vec3(0.2126,0.7152,0.0722));
    xbT*=min(1.0,0.6*dot(xbSun,vec3(0.2126,0.7152,0.0722))/max(xbLum,0.00001));
    reflectedLight.indirectDiffuse+=xbT;`:''}
  }
  #endif`;
}
export const leafLightMode=profile=>({T3:'full',T2:'full',T2M:'sun',T1:'wrap',T0:'off'}[profile]);
