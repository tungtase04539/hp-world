// One emit shader family. Cell batches use BatchedMesh for both paths, including one merged instance.
import {MeshBasicMaterial,DataTexture,RGBAFormat,RedFormat,FloatType,UnsignedByteType,NearestFilter,DoubleSide} from 'three';
import {KIT_DITHER_GLSL,KIT_RENDER} from '../kits/render_consts.js';
import {KIT_NIGHT_GLSL,NIGHT_RULES,nightProbability,nightColourHex} from '../kits/night.js';
import {paintLinear} from './tokens.js';
function rulesTexture(rules){
 const rows=Array.isArray(rules)?rules:NIGHT_RULES,data=new Float32Array(48*rows.length*5*4);
 for(let i=0;i<rows.length;i++)for(let h=0;h<48;h++){
  data.set([nightProbability(h/2,rows[i]),rows[i].coolShare??.55,
   rows[i].tvShare??.02,rows[i].altarShare??0],(i*48+h)*4);
  for(const [c,name]of ['warm','cool','tv','altar'].entries())
   data.set([...paintLinear(nightColourHex(h/2,rows[i],name)),1],((i+(c+1)*rows.length)*48+h)*4);
 }
 const t=new DataTexture(data,48,rows.length*5,RGBAFormat,FloatType);
 t.minFilter=t.magFilter=NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
export function createKitEmitMaterial({profile,hourUniform={value:12},rules,fadeTexture,timeUniform}={}){
 if(!['T3','T2','T2M','T1','T0'].includes(profile))throw Error('Kit emit profile required');
 const fallback=fadeTexture?null:new DataTexture(new Uint8Array([0]),1,1,RedFormat,UnsignedByteType),fade=fadeTexture||fallback,table=rulesTexture(rules);if(fallback){fallback.minFilter=fallback.magFilter=NearestFilter;fallback.generateMipmaps=false;fallback.needsUpdate=true;}
 const uniforms={kitHour:hourUniform,kitTime:timeUniform||{get value(){return hourUniform.value*3600;}},kitFade:{value:fade},kitFadeWidth:{value:fade.image?.width??1},kitNightTable:{value:table},kitWarm:{value:paintLinear(KIT_RENDER.nightColours.warm)},kitCool:{value:paintLinear(KIT_RENDER.nightColours.cool)},kitTV:{value:paintLinear(KIT_RENDER.nightColours.tv)},kitInterior:{value:paintLinear(KIT_RENDER.interiorDark)}};
 const material=new MeshBasicMaterial({name:'gfx_kit_emit_'+profile,color:0xffffff,fog:true,toneMapped:true,side:DoubleSide,depthWrite:true});
 material.customProgramCacheKey=()=> 'gfx2:xb2:emit:v2:'+profile;
 material.userData={gfx2:true,kitEmit:true,uniforms};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float kitBld;\nattribute float kitWin;\nattribute vec2 kitWinFB;\nattribute vec4 kitNight;\nattribute vec4 kitGlow;\nattribute vec4 kitFX;\nattribute vec3 gfxTint;\nflat varying float vKitBld;\nflat varying float vKitWin;\nflat varying vec2 vKitWinFB;\nflat varying vec4 vKitNight;\nflat varying vec4 vKitGlow;\nflat varying vec3 vKitTint;\nflat varying vec4 vKitFX;\nvarying vec2 vKitUV;');
  shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvKitBld=kitBld;vKitWin=kitWin;vKitWinFB=kitWinFB;vKitNight=kitNight;vKitGlow=kitGlow;vKitTint=gfxTint;vKitFX=kitFX;vKitUV=uv;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
flat varying float vKitBld;
flat varying float vKitWin;
flat varying vec2 vKitWinFB;
flat varying vec4 vKitNight;
flat varying vec4 vKitGlow;
flat varying vec3 vKitTint;
flat varying vec4 vKitFX;
varying vec2 vKitUV;
uniform float kitHour;
uniform float kitTime;
uniform sampler2D kitNightTable;
uniform vec3 kitWarm;
uniform vec3 kitCool;
uniform vec3 kitTV;
uniform vec3 kitInterior;
${KIT_DITHER_GLSL}
${KIT_NIGHT_GLSL}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
if(!kitFadeKeep(vKitBld,gl_FragCoord.xy)||vKitGlow.x>2.5)discard;
float clockH=mod(mod(kitHour,24.0)+24.0,24.0);
int h=int(floor(clockH));
ivec2 ruleSize=textureSize(kitNightTable,0);
ivec2 ruleUV=clamp(ivec2(int(floor(clockH*2.0)),int(vKitNight.x+0.5)),ivec2(0),ruleSize-ivec2(1));
vec4 nightRule=texelFetch(kitNightTable,ruleUV,0);
float probability=nightRule.r*vKitNight.y;
vec3 randomN=kitNightSample(uint(vKitWin),uint(vKitWinFB.x+0.5),uint(vKitWinFB.y+0.5),h);
float dusk=smoothstep(${KIT_RENDER.duskStart},${KIT_RENDER.duskEnd},clockH);
float dawn=1.0-smoothstep(${KIT_RENDER.dawnStart},${KIT_RENDER.dawnEnd},clockH);
float nightScale=clockH<12.0?dawn:dusk;
if(vKitGlow.x>0.5&&vKitGlow.x<1.5&&(vKitWinFB.x==0.0||vKitGlow.w>0.5&&clockH>=20.0&&clockH<22.0))probability=vKitNight.y;
if(vKitGlow.x>1.5)probability=vKitGlow.z;
float lit=randomN.x<probability?nightScale:0.0;
int colourIndex=randomN.y<vKitNight.w?3:randomN.y<vKitNight.w+vKitNight.z?2:
 randomN.y<vKitNight.w+vKitNight.z+nightRule.a?4:1;
vec3 colourN=texelFetch(kitNightTable,ruleUV+ivec2(0,colourIndex*(ruleSize.y/5)),0).rgb;
if(dot(vKitTint,vKitTint)>0.0)colourN=vKitTint;
float flicker=randomN.y<vKitNight.w?0.9+0.1*sin(kitTime*6.28318530718*vKitFX.y+vKitWin):1.0;
if(vKitFX.x>1.5&&vKitFX.x<2.5)flicker=fract(kitTime*vKitFX.y+vKitFX.w)<${KIT_RENDER.obstacleDuty}?1.0:0.0;
if(vKitFX.x>2.5&&vKitFX.x<3.5)flicker=fract((vKitUV.x*vKitFX.z-kitTime*${KIT_RENDER.shopChaseMps})/${KIT_RENDER.shopChasePeriodM}+vKitFX.w)<${KIT_RENDER.shopChaseDuty}?1.0:${KIT_RENDER.shopChaseDim};
if(vKitFX.x>3.5&&vKitFX.x<4.5)flicker=0.8+0.2*sin(kitTime*9.0+vKitFX.w*6.28318530718);
if(vKitFX.x>4.5&&vKitFX.x<5.5)flicker=clamp(1.0-length(vKitUV-vec2(0.5,0.8)),0.25,1.0);
if(vKitFX.x>5.5)lit*=1.0-step(${KIT_RENDER.groundNight.slitWidth},fract(vKitUV.x*8.0));
bool signFace=vKitGlow.w>1.5;
// D3-K interiors use card x lamp colour x lux gain, without residential curtains.
bool shopFace=vKitNight.x>=${NIGHT_RULES.findIndex(r=>r.plugin)}.0&&vKitNight.x<${NIGHT_RULES.findIndex(r=>r.plugin)+NIGHT_RULES.filter(r=>r.plugin).length}.0;
float curtain=vKitGlow.x< -0.5||signFace||shopFace?1.0:randomN.z;
vec3 unlit=signFace?vKitTint:kitInterior;
diffuseColor.rgb=mix(unlit,colourN*curtain*vKitGlow.y*flicker,lit);`);
 };
 material.addEventListener('dispose',()=>{table.dispose();fallback?.dispose();});return material;
}
