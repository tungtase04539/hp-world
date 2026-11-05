// Existing signed shore texture remains the source of distance and lake identity.
export function shoreGLSL(profile) {
  const animated=['T3','T2','T2M'].includes(profile);
  return `
    float xbFoamBand=smoothstep(0.3,0.48,hpDepth)*(1.0-smoothstep(0.8,1.2,hpDepth))*hpIn;
    float xbFlotsam=0.45+0.55*sin(vHpWXZ.x*1.7+vHpWXZ.y*2.3${animated?'+uWaterTime*0.35':''});
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.22,0.20,0.14),xbFoamBand*xbFlotsam*0.32);
    float xbDamp=hpIn*smoothstep(-1.2,-0.3,hpDepth)*(1.0-step(0.0,hpDepth));
    diffuseColor.rgb*=1.0-xbDamp*0.22;
  `;
}
