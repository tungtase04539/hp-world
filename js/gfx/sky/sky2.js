import { ShaderMaterial, Mesh, SphereGeometry, BackSide, Vector2, Vector3, Vector4, Color, Scene, PerspectiveCamera, WebGLRenderTarget, RGBAFormat, UnsignedByteType, LinearFilter } from 'three';
import { ATM, airMass, skyK, skyRadiance, skyIrradiance, sunIrradiance, sunTransmittance, cloudSun, skyGLSL, elevDeg } from '../../skymodel.js';
import { registerWarm as coreRegisterWarm } from '../warmup.js';
import { SKY_DATA } from './sky_data.js';
import { sunDirectionAt } from './tod.js';
import { cloudUniformGLSL, cloudViewAt } from './clouds.js';

// Read-only port of HPSky's LIGHT coefficients. Keeping these here avoids
// importing daynight's gameplay graph; the probe copies live legacy uniforms.
const LEGACY=Object.freeze({gain:1.2,gainLow:.76,sat:.45,gradeLo:[.84,.90,.97],gradeHi:[1.08,1.10,1.18],hemiScale:.55,hazeDesat:.35,ground:[.17,.155,.135]});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const components=v=>Array.isArray(v)||ArrayBuffer.isView(v)?Array.from(v):[v.x??v.r,v.y??v.g,v.z??v.b];
const norm=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const lum=c=>dot(c,[.2126,.7152,.0722]);
const glsl=x=>Number(x).toFixed(12);
const vec=a=>'vec3('+a.map(glsl).join(',')+')';

/** XD6 §2.4: compact low-sun correction, zero outside the neighbours of K07.
 * The generator inverses XD6's display transform to derive K ratios. The
 * zenith removes the olive cast; sunward attenuation reaches its warm chip.
 * Away-horizon scattering stays unchanged. No raster supplies these constants. */
export function lowSunDesat(el){const c=SKY_DATA.lowSun;return el<=c.lower||el>=c.upper?0:smooth(c.lower,c.el,el)*(1-smooth(c.el,c.upper,el));}
function correctedK(dir,s,K,enabled=1){
  const c=SKY_DATA.lowSun,weight=lowSunDesat(elevDeg(s[1]))*enabled,height=smooth(c.horizonY,1,dir[1]);
  const toward=Math.max(0,(dir[0]*s[0]+dir[2]*s[2])/((Math.hypot(dir[0],dir[2])||1)*(Math.hypot(s[0],s[2])||1)));
  return K.map((v,i)=>v*mix(1,mix(mix(1,c.horizonSun[i],toward*toward),c.zenith[i],height),weight));
}
function scattering(dir,s,K){
  const mu=dot(dir,s),m=airMass(Math.max(dir[1],0)),pr=3/(16*Math.PI)*(1+mu*mu)+ATM.iso,d=1+ATM.g**2-2*ATM.g*mu,pm=(1-ATM.g**2)/(4*Math.PI*d*Math.sqrt(d));
  return K.map((k,c)=>{const r=ATM.tauR[c],t=ATM.aod*ATM.aerosolTint[c],total=r+t;return k*((r*pr+t*pm)/total*(1-Math.exp(-total*m))+ATM.ms*ATM.msTint[c]*(1-Math.exp(-ATM.msTau*m))+ATM.constB[c]);});
}
function modelColor(dir,s,K,low){const base=skyRadiance(dir,s),raw=scattering(dir,s,skyK(s)),changed=scattering(dir,s,correctedK(dir,s,K,low));return base.map((v,i)=>v-raw[i]+changed[i]);}
function shaderSource(){return /* glsl */`
uniform vec3 uSunDir, uMoonDir, uFog, uGround;
uniform vec3 uSkyK, uSunT, uSkyUp, uCloudSun;
uniform float uSunUp, uMoonUp, uNight, uGain, uEnv, uSat, uHaze;
uniform float gfx4a_lowSunEnabled, gfx4a_skyMul, gfx4a_flash, gfx4a_flashAz;
uniform float gfx4a_rawLayer, gfx4a_rawNext, gfx4a_rawMix;
uniform float gfx4a_cloudDebug;
uniform vec2 gfx4a_rawSize;
varying vec3 vDir;
const vec3 SKY_GRADE_LO = ${vec(LEGACY.gradeLo)};
const vec3 SKY_GRADE_HI = ${vec(LEGACY.gradeHi)};
${skyGLSL()}
${cloudUniformGLSL()}
float gfx4a_lowSunDesat(float gfx4a_el) {
  return skySmooth(${glsl(SKY_DATA.lowSun.lower)},${glsl(SKY_DATA.lowSun.el)},gfx4a_el)*(1.0-skySmooth(${glsl(SKY_DATA.lowSun.el)},${glsl(SKY_DATA.lowSun.upper)},gfx4a_el));
}
vec3 gfx4a_correctK(vec3 gfx4a_v, vec3 gfx4a_s, vec3 gfx4a_K) {
  float gfx4a_height = skySmooth(${glsl(SKY_DATA.lowSun.horizonY)},1.0,gfx4a_v.y);
  float gfx4a_toward = max(0.0,dot(gfx4a_v.xz,gfx4a_s.xz)/max(1e-8,length(gfx4a_v.xz)*length(gfx4a_s.xz)));
  vec3 gfx4a_ratio = mix(mix(vec3(1.0),${vec(SKY_DATA.lowSun.horizonSun)},gfx4a_toward*gfx4a_toward),${vec(SKY_DATA.lowSun.zenith)},gfx4a_height);
  return gfx4a_K*mix(vec3(1.0),gfx4a_ratio,gfx4a_lowSunDesat(skyElev(gfx4a_s.y))*gfx4a_lowSunEnabled);
}
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
void main() {
  // Loader readback uses this already-warmed env program, not a third program.
  if(gfx4a_rawLayer>=0.0) {
    float gfx4a_raw = textureLod(gfx4a_decodeArray,vec3(gl_FragCoord.xy/gfx4a_rawSize,gfx4a_rawLayer),0.0).r;
    if(gfx4a_rawNext>=0.0) gfx4a_raw=mix(gfx4a_raw,textureLod(gfx4a_decodeArray,vec3(gl_FragCoord.xy/gfx4a_rawSize,gfx4a_rawNext),0.0).r,gfx4a_rawMix);
    gl_FragColor = vec4(vec3(gfx4a_raw),1.0);return;
  }
  vec3 v = normalize(vDir), s = uSunDir;
  vec3 col = skyRadianceK(v,s,gfx4a_correctK(v,s,uSkyK))*gfx4a_skyMul;
  vec3 Ts = uSunT;
  float sunUp = uSunUp, mu = dot(v,s);
  if(uEnv<0.5) col += skySmooth(0.99995,0.999972,mu)*SKY_E0*Ts*38.0*sunUp;
  col += SKY_E0*Ts*sunUp*0.02*pow(max(mu,0.0),400.0);
  float muM = dot(v,uMoonDir), moonUp = uMoonUp;
  col += uNight*moonUp*vec3(0.62,0.64,0.68)*(skySmooth(0.99993,0.99996,muM)*1.6+0.0035*pow(max(muM,0.0),40.0));
  if(uEnv<0.5 && uNight>0.02 && v.y>0.0) {
    vec3 sp=v*170.0,cell=floor(sp);float h=hash13(cell);
    if(h>0.972) {
      vec3 c=cell+0.5+(vec3(hash13(cell+1.7),hash13(cell+3.1),hash13(cell+5.3))-0.5)*0.6;
      col+=uNight*vec3(0.85,0.9,1.0)*smoothstep(0.24,0.0,length(sp-c))*(h-0.972)*2.2*skySmooth(0.03,0.3,v.y);
    }
  }
  float gfx4a_bearing = dot(v.xz,vec2(sin(gfx4a_flashAz),-cos(gfx4a_flashAz)))/max(length(v.xz),1e-8);
  float gfx4a_radial = pow(smoothstep(cos(radians(40.0)),1.0,gfx4a_bearing),2.0);
  float gfx4a_vertical = exp(-12.0*(v.y-0.5)*(v.y-0.5));
  float gfx4a_bolt = gfx4a_flash*6.0*gfx4a_radial*gfx4a_vertical; // XD6 §5.4 peak.
  col += vec3(gfx4a_bolt);
  // Derivatives must be evaluated outside the divergent horizon branch. The
  // layer altitude is world Y, so projection uses its height above this eye.
  float gfx4a_height=max(0.0,gfx4a_cloudProjection.x-cameraPosition.y);
  vec2 gfx4a_world = v.xz/max(v.y,0.03)*gfx4a_height+cameraPosition.xz+gfx4a_cloudProjection.zw;
  vec2 gfx4a_uv = gfx4a_world/gfx4a_cloudProjection.y;
  float gfx4a_minLod = clamp(log2(1.0/max(v.y,0.05))*1.25,0.0,log2(float(gfx4a_CLOUD_RES)));
  float gfx4a_lod = gfx4a_skyLod(gfx4a_uv,gfx4a_minLod);
  float gfx4a_veilLod = gfx4a_skyLod(gfx4a_world/${glsl(SKY_DATA.cloudShadow.tileM.cirrus)},max(1.0,gfx4a_minLod));
  if(v.y>0.0 && gfx4a_cloudEnabled>0.5 && gfx4a_height>0.0) {
    float gfx4a_horizonFade = skySmooth(0.025,0.20,v.y);
    float gfx4a_density = gfx4a_skyMask(gfx4a_uv,gfx4a_lod)*gfx4a_horizonFade,gfx4a_thickness=gfx4a_density;
    if(gfx4a_cloudDebug>0.5) { gl_FragColor=vec4(vec3(gfx4a_density),1.0);return; }
    #if gfx4a_CLOUD_STEPS > 0
      gfx4a_thickness=0.0;
      for(int gfx4a_i=0;gfx4a_i<gfx4a_CLOUD_STEPS;gfx4a_i++) {
        gfx4a_thickness+=gfx4a_skyMask(gfx4a_uv+s.xz*float(gfx4a_i+1)/float(gfx4a_CLOUD_RES),gfx4a_lod)*gfx4a_horizonFade/float(gfx4a_CLOUD_STEPS);
      }
    #elif gfx4a_SELF_SHADOW > 0
      gfx4a_thickness=gfx4a_skyMask(gfx4a_uv+s.xz/float(gfx4a_CLOUD_RES),gfx4a_lod)*gfx4a_horizonFade;
    #endif
    vec3 gfx4a_base = uCloudSun*(1.0-gfx4a_cloudShape.x*gfx4a_thickness)+uSkyUp+vec3(gfx4a_bolt);
    gfx4a_base += uCloudSun*gfx4a_cloudShape.y*pow(max(mu,0.0),8.0)*(1.0-gfx4a_density);
    col=mix(col,gfx4a_base,gfx4a_density);
    #if gfx4a_CLOUD_LAYERS > 1
      float gfx4a_veil = gfx4a_skyMask(gfx4a_world/${glsl(SKY_DATA.cloudShadow.tileM.cirrus)},gfx4a_veilLod)*gfx4a_cloudShape.z*gfx4a_horizonFade;
      col=mix(col,uCloudSun+uSkyUp+vec3(gfx4a_bolt),gfx4a_veil);
    #endif
  }
  col*=uGain;
  col=mix(vec3(dot(col,vec3(0.2126,0.7152,0.0722))),col,uSat);
  if(uEnv<0.5) {
    float dw=clamp((1.0-uSat)/0.55,0.0,1.0);
    col*=mix(vec3(1.0),mix(SKY_GRADE_LO,SKY_GRADE_HI,skySmooth(0.12,0.6,v.y)),dw);
    col=mix(col,uFog,exp(-max(v.y,0.0)*10.0)*uHaze);
    col=mix(col,uFog,skySmooth(0.0,-0.05,v.y));
  } else col=mix(col,uGround,skySmooth(0.03,-0.10,v.y));
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;}
const vertexShader=/* glsl */`
varying vec3 vDir;
void main() {
  vDir=(modelMatrix*vec4(position,0.0)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  gl_Position.z=gl_Position.w;
}`;

function frameState(frame,clouds){
  const sun=frame.sunDir?components(frame.sunDir):sunDirectionAt(frame.hours??12,frame.doy??SKY_DATA.datePins.default),el=frame.sunEl??elevDeg(sun[1]),moon=norm([-sun[0],-sun[1],-sun[2]+.25]),night=frame.night??1-smooth(-5,4,el),weather=clouds?.state().light??{sunMul:1,skyMul:1,skyDesat:0},day=smooth(3,15,el),gain=mix(LEGACY.gainLow,LEGACY.gain,day),sat=mix(1,LEGACY.sat,day)*(1-weather.skyDesat);
  return {sun,el,moon,night,weather,gain,sat};
}
export function createSky2({profile='T0',clouds,registerWarm=coreRegisterWarm}={}){
  if(!clouds)throw Error('Sky2 requires clouds');const id=typeof profile==='string'?profile:profile.id,settings=SKY_DATA.profiles[id];if(!settings)throw new RangeError('Unknown sky profile: '+id);
  const uniforms={...clouds.uniforms,uSunDir:{value:new Vector3()},uMoonDir:{value:new Vector3()},uFog:{value:new Color()},uGround:{value:new Color()},uSkyK:{value:new Vector3()},uSunT:{value:new Vector3()},uSkyUp:{value:new Vector3()},uCloudSun:{value:new Vector3()},uSunUp:{value:1},uMoonUp:{value:0},uNight:{value:0},uGain:{value:1},uEnv:{value:0},uSat:{value:1},uHaze:{value:1},gfx4a_lowSunEnabled:{value:1},gfx4a_skyMul:{value:1},gfx4a_flash:{value:0},gfx4a_flashAz:{value:0},gfx4a_rawLayer:{value:-1},gfx4a_rawSize:{value:new Vector2(1,1)},gfx4a_cloudDebug:{value:0}};
  Object.assign(uniforms,{gfx4a_rawNext:{value:-1},gfx4a_rawMix:{value:0}});
  const envUniforms={...uniforms,uEnv:{value:1},uGain:{value:LEGACY.hemiScale},uSat:{value:.45},uHaze:{value:0}};
  const defines={gfx4a_CLOUD_RES:settings.resolution,gfx4a_CLOUD_LAYERS:settings.layers,gfx4a_CLOUD_STEPS:settings.steps,gfx4a_SELF_SHADOW:settings.selfShadow?1:0},fragmentShader=shaderSource();
  const material=new ShaderMaterial({name:'GFX2Sky',uniforms,defines:{...defines},vertexShader,fragmentShader,side:BackSide,depthWrite:false,depthTest:true,fog:false});
  const envMaterial=new ShaderMaterial({name:'GFX2SkyEnv',uniforms:envUniforms,defines:{...defines},vertexShader,fragmentShader,side:BackSide,depthWrite:false,depthTest:false,fog:false});
  material.customProgramCacheKey=envMaterial.customProgramCacheKey=()=>`gfx2:xb4a:sky2:v1:${id}`;
  const mesh=new Mesh(new SphereGeometry(10,32,16),material);mesh.name='gfx2_sky_dome';mesh.renderOrder=1e6;mesh.frustumCulled=false;
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{mesh.position.setFromMatrixPosition(camera.matrixWorld);mesh.updateMatrixWorld(true);mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);};
  const remove=[],tag='xb4a.'+mesh.uuid;
  try{remove.push(registerWarm({id:tag+'.dome',material,targets:['scene'],profiles:[id]}),registerWarm({id:tag+'.env',material:envMaterial,targets:['post'],profiles:[id]}));}catch(error){for(const fn of remove)fn();mesh.geometry.dispose();material.dispose();envMaterial.dispose();throw error;}
  let disposed=false;
  function update(frame={}){
    if(disposed)throw Error('Sky2 disposed');const state=frameState(frame,clouds),s=state.sun,w=state.weather,up=skyRadiance([0,1,0],s),E=skyIrradiance(s),sunE=sunIrradiance(s[1]);
    uniforms.uSunDir.value.fromArray(s);uniforms.uMoonDir.value.fromArray(state.moon);uniforms.uNight.value=state.night;uniforms.uSkyK.value.fromArray(skyK(s));uniforms.uSunT.value.fromArray(sunTransmittance(s[1])).multiplyScalar(w.sunMul);
    uniforms.uSkyUp.value.fromArray(up).multiplyScalar(w.skyMul);uniforms.uCloudSun.value.fromArray(cloudSun(s[1])).multiplyScalar(w.sunMul);
    uniforms.uSunUp.value=smooth(-1,1,state.el);uniforms.uMoonUp.value=smooth(-2,3,elevDeg(state.moon[1]));uniforms.uGain.value=state.gain;uniforms.uSat.value=state.sat;uniforms.gfx4a_skyMul.value=w.skyMul;
    const direction=new Vector3(0,0,-1);if(frame.camera?.getWorldDirection)frame.camera.getWorldDirection(direction);const hz=skyRadiance([direction.x*.9986,.052,direction.z*.9986],s),l=lum(hz),sat=state.sat*(1-LEGACY.hazeDesat);
    uniforms.uFog.value.setRGB(...hz.map(v=>(l+(v-l)*sat)*state.gain));uniforms.uGround.value.setRGB(...LEGACY.ground.map((g,i)=>g*(E[i]*LEGACY.hemiScale+sunE[i]*Math.max(0,s[1])*w.sunMul)/Math.PI));
    return state;
  }
  async function prepare(renderer){
    await clouds.ready;if(disposed||clouds.info().cpuReady)return;if(!renderer)throw Error('Decoded cloud mirror requires renderer');
    const texture=clouds.uniforms.gfx4a_decodeArray.value,w=texture.image.width,h=texture.image.height,target=new WebGLRenderTarget(w,h,{format:RGBAFormat,type:UnsignedByteType,minFilter:LinearFilter,magFilter:LinearFilter,depthBuffer:false}),scene=new Scene(),camera=new PerspectiveCamera(90,1,1,100),quad=new Mesh(mesh.geometry,envMaterial);
    quad.frustumCulled=false;scene.add(quad);const previous=renderer.getRenderTarget(),viewport=renderer.getViewport(new Vector4()),scissor=renderer.getScissor(new Vector4()),scissorTest=renderer.getScissorTest(),autoClear=renderer.autoClear,layers=[];
    try{renderer.autoClear=true;renderer.setScissorTest(false);uniforms.gfx4a_rawSize.value.set(w,h);for(let layer=0;layer<texture.image.depth;layer++){uniforms.gfx4a_rawLayer.value=layer;renderer.setRenderTarget(target);renderer.render(scene,camera);const pixels=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,pixels);const grey=new Uint8Array(w*h);for(let i=0;i<grey.length;i++)grey[i]=pixels[i*4];layers.push(grey);}clouds.setDecodedLayers(layers,w,h);}
    finally{uniforms.gfx4a_rawLayer.value=-1;renderer.autoClear=autoClear;renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);target.dispose();scene.remove(quad);}
  }
  update();return {mesh,envMaterial,uniforms,update,prepare,
    setFlash(intensity,azimuthRad=0){uniforms.gfx4a_flash.value=Number.isFinite(intensity)?clamp(intensity):0;uniforms.gfx4a_flashAz.value=azimuthRad;},
    info:()=>({profile:id,layers:settings.layers,steps:settings.steps,flash:uniforms.gfx4a_flash.value}),
    dispose(){if(disposed)return;disposed=true;for(const fn of remove)fn();mesh.removeFromParent();mesh.geometry.dispose();material.dispose();envMaterial.dispose();},
  };
}

function hash13(input){let p=input.map(v=>v*.1031-Math.floor(v*.1031)),d=dot(p,[p[2]+31.32,p[1]+31.32,p[0]+31.32]);p=p.map(v=>v+d);const x=(p[0]+p[1])*p[2];return x-Math.floor(x);}
/** Scene-linear mirror, before tone mapping. chip:true is the builder's bare
 * scattering observer (without disc/moon/stars/haze/grade), not a second look. */
export function skyColorJS(direction,state={}){
  const v=norm(components(direction)),u=state.uniforms??{},get=(name,fallback)=>u[name]?.value??fallback,from=(name,fallback)=>components(get(name,fallback)),s=norm(from('uSunDir',state.sunDir??sunDirectionAt(state.hours??12,state.doy??278))),K=from('uSkyK',skyK(s)),low=get('gfx4a_lowSunEnabled',state.lowSunEnabled??1);
  let col=modelColor(v,s,K,low);if(state.chip)return col;
  const f=frameState({...state,sunDir:s},state.clouds),env=get('uEnv',state.env?1:0),sunUp=get('uSunUp',smooth(-1,1,f.el)),moon=from('uMoonDir',f.moon),moonUp=get('uMoonUp',smooth(-2,3,elevDeg(moon[1]))),night=get('uNight',f.night),Ts=from('uSunT',sunTransmittance(s[1])),mu=dot(v,s),muM=dot(v,moon),skyMul=get('gfx4a_skyMul',1);
  col=col.map((c,i)=>c*skyMul+ATM.E0[i]*Ts[i]*sunUp*((env<.5?smooth(.99995,.999972,mu)*38:0)+.02*Math.max(mu,0)**400)+night*moonUp*[.62,.64,.68][i]*(smooth(.99993,.99996,muM)*1.6+.0035*Math.max(muM,0)**40));
  if(env<.5&&night>.02&&v[1]>0){const sp=v.map(x=>x*170),cell=sp.map(Math.floor),h=hash13(cell);if(h>.972){const c=cell.map((x,i)=>x+.5+(hash13(cell.map(v=>v+[1.7,3.1,5.3][i]))-.5)*.6),star=night*smooth(.24,0,Math.hypot(...sp.map((x,i)=>x-c[i])))*(h-.972)*2.2*smooth(.03,.3,v[1]);col=col.map((x,i)=>x+star*[.85,.9,1][i]);}}
  const flash=get('gfx4a_flash',state.flash??0),az=get('gfx4a_flashAz',state.flashAz??0),bearing=(v[0]*Math.sin(az)-v[2]*Math.cos(az))/Math.max(Math.hypot(v[0],v[2]),1e-8),bolt=flash*6*smooth(Math.cos(40*Math.PI/180),1,bearing)**2*Math.exp(-12*(v[1]-.5)**2);col=col.map(x=>x+bolt);
  const clouds=state.clouds;
  if(clouds&&v[1]>0&&get('gfx4a_cloudEnabled',1)>.5&&(state.cameraPosition?.[1]??0)<clouds.uniforms.gfx4a_cloudProjection.value.x){
    const c=clouds.state(),p=clouds.uniforms.gfx4a_cloudProjection.value,camera=state.cameraPosition??[0,0,0],height=p.x-camera[1],world=[v[0]/Math.max(v[1],.03)*height+camera[0]+p.z,v[2]/Math.max(v[1],.03)*height+camera[2]+p.w],uv=world.map(x=>x/p.y),a=SKY_DATA.weather[c.a].cloud,b=SKY_DATA.weather[c.b].cloud;
    const baked=clouds.uniforms.gfx4a_cloudBaked.value,view=cloudViewAt(v[1],clouds.settings.resolution),remap=(raw,row,isBaked)=>isBaked?raw:smooth(1-row.coverage-row.soft,1-row.coverage+row.soft,raw),mask=(uv,lod=view.lod)=>mix(remap(clouds.raw(...uv,SKY_DATA.states.indexOf(c.a),lod,true),a,baked.x),remap(clouds.raw(...uv,SKY_DATA.states.indexOf(c.b),lod,true),b,baked.y),c.t)*view.densityFade,density=mask(uv);let thickness=density;
    if(clouds.settings.steps){thickness=0;for(let i=0;i<clouds.settings.steps;i++)thickness+=mask(uv.map((x,j)=>x+s[j===0?0:2]*(i+1)/clouds.settings.resolution))/clouds.settings.steps;}else if(clouds.settings.selfShadow)thickness=mask(uv.map((x,j)=>x+s[j===0?0:2]/clouds.settings.resolution));
    const sunC=from('uCloudSun',cloudSun(s[1])),up=from('uSkyUp',skyRadiance([0,1,0],s)),cc=sunC.map((value,i)=>value*(1-c.cloud.baseDark*thickness)+up[i]+bolt+value*c.cloud.silver*Math.max(mu,0)**8*(1-density));col=col.map((value,i)=>mix(value,cc[i],density));
    if(clouds.settings.layers>1){const veil=mask(world.map(x=>x/SKY_DATA.cloudShadow.tileM.cirrus),Math.max(1,view.lod))*c.cloud.highVeil;col=col.map((value,i)=>mix(value,sunC[i]+up[i]+bolt,veil));}
  }
  const gain=get('uGain',env?LEGACY.hemiScale:f.gain),sat=get('uSat',env?.45:f.sat);col=col.map(v=>v*gain);const l=lum(col);col=col.map(v=>mix(l,v,sat));
  if(env<.5){const dw=clamp((1-sat)/.55),fog=from('uFog',state.fog??[0,0,0]),haze=get('uHaze',state.haze??0);col=col.map((x,i)=>x*mix(1,mix(LEGACY.gradeLo[i],LEGACY.gradeHi[i],smooth(.12,.6,v[1])),dw));col=col.map((x,i)=>mix(mix(x,fog[i],Math.exp(-Math.max(v[1],0)*10)*haze),fog[i],smooth(0,-.05,v[1])));}else{const ground=from('uGround',state.ground??[0,0,0]);col=col.map((x,i)=>mix(x,ground[i],smooth(.03,-.10,v[1])));}return col;
}
