// Fixed WebGL2 program families; named blocks are the future TSL-port boundary.
import {MeshStandardMaterial,CompressedArrayTexture,MeshDepthMaterial,RGBADepthPacking,DataArrayTexture,DataTexture,RGBAFormat,RedFormat,FloatType,UnsignedByteType,NearestFilter,LinearFilter,LinearMipmapLinearFilter,ClampToEdgeWrapping,SRGBColorSpace,FrontSide} from 'three';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {chainBytes,predictFormat} from '../tex_formats.js';
import {createChunks} from './chunks.js';
import {KIT_DITHER_GLSL,KIT_RENDER} from '../kits/render_consts.js';
import {KIT_NIGHT_GLSL,NIGHT_RULES,nightProbability,windowLit} from '../kits/night.js';
import {wetApply} from './wet.js';
import {paintLinear} from './tokens.js';
export const cardWetApply=wetApply;
export const cardWindowLit=windowLit;
export const CARD_VERTEX_PARS=/* glsl */`
attribute float kitBld;
attribute float cardLayer;
attribute vec2 cardUV;
attribute vec4 cardRect;
attribute vec4 cardMetric;
attribute float kitWin;
attribute vec2 kitWinFB;
attribute vec4 kitNight;
attribute vec4 kitGlow;
attribute vec3 gfxTint;
uniform highp sampler2D cardSurfaceTable;
flat varying vec4 vCardWetParams;
flat varying vec4 vCardSurface;
flat varying float vCardLayer;
flat varying float vKitBld;
varying vec2 vCardUV;
varying vec3 vCardWorld;
flat varying vec4 vCardRect;
flat varying vec4 vCardMetric;
flat varying float vCardSeed;
flat varying vec2 vCardFB;
flat varying vec4 vCardNight;
flat varying vec4 vCardGlow;
flat varying vec3 vCardTint;
`;
export const CARD_VERTEX_END=/* glsl */`
vCardLayer=cardLayer;vKitBld=kitBld;vCardUV=cardUV;
vCardRect=cardRect;vCardMetric=cardMetric;vCardSeed=kitWin;vCardFB=kitWinFB;vCardNight=kitNight;vCardGlow=kitGlow;vCardTint=gfxTint;
vec4 cardWorld=vec4(transformed,1.0);
#ifdef USE_BATCHING
cardWorld=batchingMatrix*cardWorld;
#endif
#ifdef USE_INSTANCING
cardWorld=instanceMatrix*cardWorld;
#endif
vCardWorld=(modelMatrix*cardWorld).xyz;
int cardL=clamp(int(cardLayer+.5),0,textureSize(cardSurfaceTable,0).y-1);vCardWetParams=texelFetch(cardSurfaceTable,ivec2(8,cardL),0);vCardSurface=texelFetch(cardSurfaceTable,ivec2(9,cardL),0);
`;
export const CARD_FRAGMENT_PARS=/* glsl */`
uniform highp sampler2DArray cardAlbedo;
uniform highp sampler2DArray cardNumeric;
uniform highp sampler2D cardNightTable;
uniform highp sampler2D cardSurfaceTable;
flat varying vec4 vCardWetParams;
flat varying vec4 vCardSurface;
uniform float cardHour;
uniform float cardWet;
uniform float cardNear;
uniform float cardInset;
uniform vec4 cardWetParams;
uniform vec2 cardPorosity;
uniform vec3 cardWarm;
uniform vec3 cardCool;
uniform vec3 cardTV;
flat varying float vCardLayer;
flat varying float vKitBld;
varying vec2 vCardUV;
varying vec3 vCardWorld;
flat varying vec4 vCardRect;
flat varying vec4 vCardMetric;
flat varying float vCardSeed;
flat varying vec2 vCardFB;
flat varying vec4 vCardNight;
flat varying vec4 vCardGlow;
flat varying vec3 vCardTint;
${KIT_DITHER_GLSL}
${KIT_NIGHT_GLSL}
bool cardCell(vec2 uv,vec4 r){return r.z>0.0&&r.w>0.0&&all(greaterThanEqual(uv,r.xy))&&all(lessThan(uv,r.xy+r.zw));}
float cardDusk(){float h=mod(cardHour+24.0,24.0);return h<12.0?1.0-smoothstep(${KIT_RENDER.dawnStart},${KIT_RENDER.dawnEnd},h):smoothstep(${KIT_RENDER.duskStart},${KIT_RENDER.duskEnd},h);}
vec3 cardNightColour(float floorN,float bayN){
 float h=mod(cardHour+24.0,24.0);int rule=int(vCardNight.x+0.5);
 vec4 row=texelFetch(cardNightTable,ivec2(int(floor(h*2.0)),rule),0);
 vec3 draw=kitNightSample(uint(vCardSeed),uint(floorN),uint(bayN),int(floor(h)));
 float probability=row.x*vCardNight.y;
 if(vCardGlow.x>0.5&&(floorN==0.0||vCardGlow.w>0.5&&h>=20.0&&h<22.0))probability=vCardNight.y;
 vec3 colour=draw.y<vCardNight.w?cardTV:draw.y<vCardNight.w+vCardNight.z?cardCool:cardWarm;
 return colour*float(draw.x<probability)*draw.z*cardDusk();
}
void cardWetResponse(inout vec3 colour,inout float rough,float vertical,vec4 wetP,vec2 pore){
 float f=clamp(cardWet,0.0,1.0)*mix(1.0,0.55,vertical),darkF=f*mix(1.0,pore.x,pore.y);
 colour*=1.0+(wetP.x-1.0)*darkF;
 float lum=dot(colour,vec3(.2126,.7152,.0722));colour=max(vec3(0.0),mix(vec3(lum),colour,1.0+(wetP.y-1.0)*f));rough=mix(rough,wetP.z,f);
}
void cardApplyWet(inout vec3 c,inout float r,float vertical){cardWetResponse(c,r,vertical,cardWetParams,cardPorosity);}
`;
export const CARD_SAMPLE=/* glsl */`
if(!kitFadeKeep(vKitBld,gl_FragCoord.xy))discard;
#ifdef CARD_LOD2
vec2 cardUV0=clamp(vCardUV,vec2(0.0),vec2(1.0));
#else
vec2 cardUV0=fract(vCardUV);
#endif
vec2 cardSampleUV=cardUV0;
vec4 cardCellRect=vec4(0.0);for(int cellN=0;cellN<8;cellN++){vec4 r=texelFetch(cardSurfaceTable,ivec2(cellN,clamp(int(vCardLayer+.5),0,textureSize(cardSurfaceTable,0).y-1)),0);if(cardCell(cardUV0,r)){cardCellRect=r;break;}}
vec3 cardView=normalize(vViewPosition);
vec3 cardQ0=dFdx(-vViewPosition),cardQ1=dFdy(-vViewPosition);vec2 cardSt0=dFdx(vCardUV),cardSt1=dFdy(vCardUV);
vec3 cardT=normalize(cardQ0*cardSt1.y-cardQ1*cardSt0.y),cardB=normalize(-cardQ0*cardSt1.x+cardQ1*cardSt0.x);
vec3 cardViewTS=vec3(dot(cardView,cardT),dot(cardView,cardB),dot(cardView,normalize(vNormal)));
#ifdef CARD_PARALLAX
 if(cardCell(cardUV0,cardCellRect)){
  vec2 direction=cardViewTS.xy/max(.1,abs(cardViewTS.z));
  float fade=1.0-smoothstep(cardNear,cardNear*${KIT_RENDER.cardParallaxFade},length(vViewPosition));
  vec2 shift=direction*vCardSurface.z/max(vCardMetric.xy,vec2(.01))*fade;
  vec2 prior=cardSampleUV;float depth=0.0;
  for(int stepN=0;stepN<${KIT_RENDER.cardParallaxSteps};stepN++){float height=texture(cardNumeric,vec3(cardSampleUV.x,1.0-cardSampleUV.y,vCardLayer)).b;if(depth>=height)break;prior=cardSampleUV;cardSampleUV=clamp(cardSampleUV-shift/${KIT_RENDER.cardParallaxSteps}.0,cardCellRect.xy,cardCellRect.xy+cardCellRect.zw);depth+=1.0/${KIT_RENDER.cardParallaxSteps}.0;}
  cardSampleUV=(cardSampleUV+prior)*.5;
 }
#endif
vec4 cardA=texture(cardAlbedo,vec3(cardSampleUV.x,1.0-cardSampleUV.y,vCardLayer));
#ifndef CARD_T0
vec4 cardN=texture(cardNumeric,vec3(cardSampleUV.x,1.0-cardSampleUV.y,vCardLayer));
#else
vec4 cardN=vec4(.5,.5,0.0,0.0);
#endif
float cardCode=clamp(floor((cardA.a*255.0-${KIT_RENDER.cardAlphaBias}.0)/${KIT_RENDER.cardAlphaTint}.0+.5),0.0,7.0),cardMask=floor(cardCode/2.0);
#ifdef CARD_LOD2
// Far boxes derive window rows from their geometry, without a card bitmap mask.
cardMask=1.0;
#endif
vec3 cardBase=cardA.rgb*mix(vec3(1.0),vCardTint,mod(cardCode,2.0));
#ifdef CARD_INTERIOR
 if(cardMask==1.0&&cardCell(cardSampleUV,cardCellRect)){
  vec2 cellUV=(cardSampleUV-cardCellRect.xy)/cardCellRect.zw;
  float depth=mix(${KIT_RENDER.cardRoomDepth[0].toFixed(1)},${KIT_RENDER.cardRoomDepth[1].toFixed(1)},kitUnit(uint(vCardSeed)^uint(vCardFB.x+1.0)*9127u^uint(vCardFB.y+1.0)*1777u));
  vec2 roomXY=max(vec2(.01),vCardMetric.xy*cardCellRect.zw);
  vec3 ray=normalize(vec3(-cardViewTS.xy,-max(.001,abs(cardViewTS.z))));vec3 inv=1.0/max(abs(ray),vec3(.0001));vec3 hit=(vec3(roomXY*.5,depth)-vec3((cellUV-.5)*roomXY,0.0)*sign(ray))*inv;
  float plane=min(hit.x,min(hit.y,hit.z));float shade=plane==hit.y?.5:plane==hit.x?.65:.8;
  cardBase=mix(cardBase,vec3(.16,.145,.12)*shade,.65);
 }
#endif
#ifdef CARD_LOD2
 cardBase=vCardTint;
#endif
diffuseColor.rgb*=cardBase;
`;
export const CARD_LIGHT_END=/* glsl */`
#ifndef CARD_T0
vec2 nightUV=cardUV0;float floorN=vCardMetric.w+floor(vCardUV.y),bayN=floor((vCardMetric.z+floor(vCardUV.x))/max(1.0,texelFetch(cardNightTable,ivec2(0,int(vCardNight.x+.5)),0).g));
#ifdef CARD_LOD2
 float floors=max(1.0,vCardMetric.y),bays=max(1.0,vCardMetric.x),metres=cardUV0.y*vCardMetric.w,ground=max(.01,vCardMetric.z),upper=max(.01,(vCardMetric.w-ground)/max(1.0,floors-1.0));
 float storey=metres<ground?metres/ground:1.0+(metres-ground)/upper;nightUV=fract(vec2(cardUV0.x*bays,storey));floorN=min(floors-1.0,floor(storey));bayN=min(bays-1.0,floor(cardUV0.x*bays));
 bayN=floor(bayN/max(1.0,texelFetch(cardNightTable,ivec2(0,int(vCardNight.x+.5)),0).g));
#endif
if(cardCell(nightUV,
#ifdef CARD_LOD2
vCardRect
#else
cardCellRect
#endif
)&&vCardMetric.x>0.0&&cardMask>=1.0&&cardMask<=3.0)totalEmissiveRadiance+=cardNightColour(floorN,bayN);
#endif
`;
export const CARD_NORMAL=/* glsl */`
#ifdef CARD_NORMAL_MAP
vec2 xy=cardN.rg*2.0-1.0;vec3 mapN=vec3(xy,sqrt(max(0.0,1.0-dot(xy,xy))));
vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 st0=dFdx(cardSampleUV),st1=dFdy(cardSampleUV);
vec3 S=normalize(q0*st1.y-q1*st0.y),T=normalize(-q0*st1.x+q1*st0.x);normal=normalize(mat3(S,T,normal)*mapN);
#endif
`;
function surfaceTable(layers=[{}]){const data=new Float32Array(10*Math.max(1,layers.length)*4);for(let i=0;i<layers.length;i++){const l=layers[i],rects=l.windowRects??[KIT_RENDER.cardWindowRect];if(rects.length>8)throw Error('Card has more than eight window cells');for(let j=0;j<rects.length;j++)data.set(rects[j],(i*10+j)*4);const w=l.wet??{albedoWetMul:.78,satWetMul:1.05,roughWet:.35,darkPorosity:true,porosity:.7};data.set([w.albedoWetMul,w.satWetMul,w.roughWet,w.darkPorosity?1:0],(i*10+8)*4);data.set([w.porosity,w.darkPorosity?1:0,l.insetScaleM??KIT_RENDER.cardInsetM,l.rough??.75],(i*10+9)*4);}const t=new DataTexture(data,10,Math.max(1,layers.length),RGBAFormat,FloatType);t.minFilter=t.magFilter=NearestFilter;t.needsUpdate=true;return t;}
function table(){const data=new Float32Array(48*NIGHT_RULES.length*4);for(let r=0;r<NIGHT_RULES.length;r++)for(let h=0;h<48;h++)data.set([nightProbability(h/2,NIGHT_RULES[r]),(NIGHT_RULES[r].family==='collective_old'&&NIGHT_RULES[r].unit!=='stair'||NIGHT_RULES[r].family==='highrise_new'&&!['office','hotel'].includes(NIGHT_RULES[r].subtype))?2:1,0,0],(r*48+h)*4);const t=new DataTexture(data,48,NIGHT_RULES.length,RGBAFormat,FloatType);t.minFilter=t.magFilter=NearestFilter;t.needsUpdate=true;return t;}
function singletonArray(data,srgb=false){const t=new DataArrayTexture(new Uint8Array(data),1,1,1);t.minFilter=t.magFilter=LinearFilter;t.generateMipmaps=false;t.colorSpace=srgb?SRGBColorSpace:'';t.needsUpdate=true;return t;}
function replace(src,at,code){const marker='#include <'+at+'>';if(src.split(marker).length!==2)throw Error('Card shader include '+at+' must occur once');return src.replace(marker,code);}
export const CARD_DEPTH_VERTEX_PARS='attribute float kitBld;flat varying float vCardDepthBld;';
export const CARD_DEPTH_FRAGMENT_PARS='flat varying float vCardDepthBld;'+KIT_DITHER_GLSL;
/** Attach as mesh.customDepthMaterial. Roofs use the same factory with their existing kitBld. */
export function createKitLodDepthMaterial({profile,level=1,fadeTexture,chunks=createChunks(),registerWarm}={}){
 const owned=!fadeTexture,fade=fadeTexture??new DataTexture(new Uint8Array([85*level]),1,1,RedFormat,UnsignedByteType);if(owned){fade.minFilter=fade.magFilter=NearestFilter;fade.generateMipmaps=false;fade.needsUpdate=true;}
 const uniforms={kitFade:{value:fade},kitFadeWidth:{value:fade.image?.width??1}},m=new MeshDepthMaterial({depthPacking:RGBADepthPacking});m.customProgramCacheKey=()=> 'gfx2:xb2:depth:v1:'+profile+':'+chunks.hash();
 m.userData={gfx2:true,uniforms};m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);shader.vertexShader=replace(shader.vertexShader,'common','#include <common>\n'+CARD_DEPTH_VERTEX_PARS);shader.vertexShader=replace(shader.vertexShader,'project_vertex','#include <project_vertex>\nvCardDepthBld=kitBld;');shader.fragmentShader=replace(shader.fragmentShader,'common','#include <common>\n'+CARD_DEPTH_FRAGMENT_PARS);shader.fragmentShader=replace(shader.fragmentShader,'clipping_planes_fragment','#include <clipping_planes_fragment>\nif(!kitFadeKeep(vCardDepthBld,gl_FragCoord.xy))discard;');};
 m.addEventListener('dispose',()=>{if(owned)fade.dispose();});registerWarm?.({id:m.customProgramCacheKey(),material:m,targets:['shadow'],profiles:[profile]});return m;
}
function create({profile,cards,chunks=createChunks(),wetUniform={value:0},hourUniform={value:12},fadeTexture,msaa=false,registerWarm},lod2){
 if(!['T3','T2','T2M','T1','T0'].includes(profile))throw Error('Card profile required');
 const owned=[],own=t=>(owned.push(t),t),fade=fadeTexture??own(new DataTexture(new Uint8Array([lod2?170:85]),1,1,RedFormat,UnsignedByteType));if(!fadeTexture){fade.minFilter=fade.magFilter=NearestFilter;fade.generateMipmaps=false;fade.needsUpdate=true;}
 const surface=own(surfaceTable(cards?.albedoA?.userData?.cardLayers)),a=cards?.albedoA??own(singletonArray([185,181,166,144],true)),n=cards?.nrao??own(singletonArray([128,128,0,255])),night=own(table());
 const uniforms={cardSurfaceTable:{value:surface},cardAlbedo:{value:a},cardNumeric:{value:n},cardHour:hourUniform,cardWet:wetUniform,cardNightTable:{value:night},cardNear:{value:{T3:90,T2:70,T2M:40,T1:25,T0:0}[profile]},cardInset:{value:KIT_RENDER.cardInsetM},cardWetParams:{value:[.78,1.05,.35,0]},cardPorosity:{value:[.7,1]},cardWarm:{value:paintLinear(KIT_RENDER.nightColours.warm)},cardCool:{value:paintLinear(KIT_RENDER.nightColours.cool)},cardTV:{value:paintLinear(KIT_RENDER.nightColours.tv)},kitFade:{value:fade},kitFadeWidth:{value:fade.image?.width??1}};
 const defines={};if(lod2)defines.CARD_LOD2=1;else if(['T3','T2','T2M'].includes(profile))defines.CARD_NORMAL_MAP=1;if(!lod2&&['T3','T2'].includes(profile)){defines.CARD_PARALLAX=1;defines.CARD_INTERIOR=1;}if(profile==='T0')defines.CARD_T0=1;
 const m=new MeshStandardMaterial({name:'gfx_kit_'+(lod2?'l2':'card')+'_'+profile,color:0xffffff,vertexColors:true,roughness:.75,metalness:0,fog:true,side:FrontSide,defines});m.customProgramCacheKey=()=> 'gfx2:xb2:'+(lod2?'lod2':'card')+':v1:'+profile+':'+chunks.hash();
 m.userData={gfx2:true,kitCard:!lod2,kitLod2:lod2,uniforms,chunks,msaa,depthMaterial:createKitLodDepthMaterial({profile,level:lod2?2:1,fadeTexture:fade,chunks,registerWarm})};
 m.onBeforeCompile=shader=>{chunks.lock();Object.assign(shader.uniforms,uniforms,chunks.uniforms());shader.vertexShader=replace(shader.vertexShader,'common','#include <common>\n'+CARD_VERTEX_PARS+'\n'+chunks.code('vertex_pars'));shader.vertexShader=replace(shader.vertexShader,'fog_vertex','#include <fog_vertex>\n'+CARD_VERTEX_END+'\n'+chunks.code('vertex_end'));shader.fragmentShader=replace(shader.fragmentShader,'common','#include <common>\n'+CARD_FRAGMENT_PARS+'\n'+chunks.code('frag_pars'));shader.fragmentShader=replace(shader.fragmentShader,'map_fragment',CARD_SAMPLE);shader.fragmentShader=replace(shader.fragmentShader,'normal_fragment_maps','#include <normal_fragment_maps>\n'+CARD_NORMAL);shader.fragmentShader=replace(shader.fragmentShader,'roughnessmap_fragment','#include <roughnessmap_fragment>\nfloat cardVertical=step(.5,1.0-abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y));\n#ifdef CARD_LOD2\ndiffuseColor.rgb*=1.0+(vCardWetParams.x-1.0)*clamp(cardWet,0.0,1.0)*mix(1.0,.55,cardVertical)*mix(1.0,vCardSurface.x,vCardSurface.y);\n#else\nroughnessFactor=vCardSurface.w;vec3 wetColour=diffuseColor.rgb;cardWetResponse(wetColour,roughnessFactor,cardVertical,vCardWetParams,vCardSurface.xy);diffuseColor.rgb=wetColour;\n#endif\n');shader.fragmentShader=replace(shader.fragmentShader,'lights_fragment_end','#include <lights_fragment_end>\n'+CARD_LIGHT_END+'\n'+chunks.code('light_end'));if(chunks.code('fog'))shader.fragmentShader=replace(shader.fragmentShader,'fog_fragment',chunks.code('fog'));};
 m.addEventListener('dispose',()=>{m.userData.depthMaterial.dispose();owned.forEach(t=>t.dispose());});registerWarm?.({id:m.customProgramCacheKey(),material:m,targets:['scene'],profiles:[profile]});return m;
}
export function createFacadeCardMaterial(options={}){return create(options,false);}
export function createLod2Material(options={}){return create(options,true);}

/** Prepacked arrays bypass loadArray (X0e rejects prepacked array layers). Same loader and byte rules.
 * The two card files differ by exactly one mip; T1/T0 drop one more LITE mip.
 */
export function createCardTextureAdapter({renderer,profile,transcoderPath=new URL('../../../lib/jsm/libs/basis/',import.meta.url).href}={}){
 const loader=new KTX2Loader().setTranscoderPath(transcoderPath).setWorkerLimit(1).detectSupport(renderer),c=loader.workerConfig,caps={astc:!!c.astcSupported,bptc:!!c.bptcSupported,s3tc:!!c.dxtSupported,etc2:!!c.etc2Supported,etc1:!!c.etc1Supported},resident=new Set(),root=new URL('../../../',import.meta.url);let disposed=false;
 return {caps,createDataArrayTexture(data,w,h,d){const t=new DataArrayTexture(data,w,h,d);t.minFilter=t.magFilter=LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;},async load(row,map){if(disposed)throw Error('Card textures disposed');const file=['T3','T2'].includes(profile)?'full':'lite',entry=row.maps[map],url=new URL(entry[file],root);if(url.origin!==root.origin)throw Error('Card URL must be same-origin');let t=await loader.loadAsync(url.href);if(t.isCompressedTexture&&!t.isCompressedArrayTexture){const flat=t;t=new CompressedArrayTexture(flat.mipmaps,flat.image.width,flat.image.height,1,flat.format,flat.type);flat.dispose();}try{const kind=map==='albedo'?'albedoA':'nrao',target=predictFormat(kind,caps),skip=['T1','T0'].includes(profile)?1:0;t.mipmaps=t.mipmaps.slice(skip);if(!t.mipmaps.length||t.format!==target.format)throw Error('Card target/mip mismatch');const top=t.mipmaps[0];t.image.width=top.width;t.image.height=top.height;t.colorSpace=map==='albedo'?SRGBColorSpace:'';t.flipY=false;t.generateMipmaps=false;t.minFilter=t.mipmaps.length>1?LinearMipmapLinearFilter:LinearFilter;t.magFilter=LinearFilter;t.wrapS=t.wrapT=ClampToEdgeWrapping;t.needsUpdate=true;const actual=t.mipmaps.reduce((n,m)=>n+m.data.byteLength,0),expected=chainBytes(top.width,top.height,t.mipmaps.length,target,t.image.depth??1);if(actual!==expected)throw Error('Card array allocated bytes mismatch');resident.add(t);t.addEventListener('dispose',()=>resident.delete(t));return t;}catch(e){t.dispose();throw e;}},dispose(){disposed=true;for(const t of resident)t.dispose();resident.clear();loader.dispose();}};
}
