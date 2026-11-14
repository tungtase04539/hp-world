// Fixed WebGL2 program families; named blocks are the future TSL-port boundary.
import {MeshStandardMaterial,CompressedArrayTexture,MeshDepthMaterial,RGBADepthPacking,DataArrayTexture,DataTexture,RGBAFormat,RedFormat,FloatType,UnsignedByteType,NearestFilter,LinearFilter,LinearMipmapLinearFilter,ClampToEdgeWrapping,SRGBColorSpace,FrontSide} from 'three';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {chainBytes,predictFormat} from '../tex_formats.js';
import {createChunks} from './chunks.js';
import {KIT_RENDER} from '../kits/render_consts.js';
import {KIT_FADE_VERTEX_GLSL,KIT_FADE_FRAGMENT_GLSL} from '../kits/fade.js';
import {KIT_NIGHT_GLSL,NIGHT_RULES,nightProbability,windowLit,nightColourHex} from '../kits/night.js';
import {wetApply} from './wet.js';
import {paintLinear} from './tokens.js';
export const cardWetApply=wetApply;
export const cardWindowLit=windowLit;
export const CARD_FACE_HEADER_TEXELS=3;
const CARD_META_GLSL=/* glsl */`
uniform highp sampler2D cardMeta;
uniform ivec3 cardMetaOrigins;
uniform ivec2 cardNightSize,cardSurfaceSize,cardFaceSize;
vec4 cardMetaFetch(int offset){
 ivec2 size=textureSize(cardMeta,0);
 return texelFetch(cardMeta,ivec2(offset%size.x,offset/size.x),0);
}
vec4 cardSurfaceFetch(ivec2 at){return cardMetaFetch(cardMetaOrigins.y+at.y*cardSurfaceSize.x+at.x);}
vec4 cardNightFetch(ivec2 at){return cardMetaFetch(cardMetaOrigins.x+at.y*cardNightSize.x+at.x);}
`;
export const CARD_VERTEX_PARS=/* glsl */`
${CARD_META_GLSL}
${KIT_FADE_VERTEX_GLSL}
flat varying vec2 vCardFade;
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
vCardLayer=cardLayer;vKitBld=kitBld;vCardUV=cardUV;vCardFade=kitFadeAt(kitBld);
vCardRect=cardRect;vCardMetric=cardMetric;vCardSeed=kitWin;vCardFB=kitWinFB;vCardNight=kitNight;vCardGlow=kitGlow;vCardTint=gfxTint;
vec4 cardWorld=vec4(transformed,1.0);
#ifdef USE_BATCHING
cardWorld=batchingMatrix*cardWorld;
#endif
#ifdef USE_INSTANCING
cardWorld=instanceMatrix*cardWorld;
#endif
vCardWorld=(modelMatrix*cardWorld).xyz;
int cardL=clamp(int(cardLayer+.5),0,cardSurfaceSize.y-1);vCardWetParams=cardSurfaceFetch(ivec2(8,cardL));vCardSurface=cardSurfaceFetch(ivec2(9,cardL));
`;
export const CARD_FRAGMENT_PARS=/* glsl */`
uniform highp sampler2DArray cardAlbedo;
uniform highp sampler2DArray cardNumeric;
#if CARD_BANKS > 1
uniform highp sampler2DArray cardAlbedo1;
uniform highp sampler2DArray cardNumeric1;
#endif
#if CARD_BANKS > 2
uniform highp sampler2DArray cardAlbedo2;
uniform highp sampler2DArray cardAlbedo3;
uniform highp sampler2DArray cardNumeric2;
uniform highp sampler2DArray cardNumeric3;
#endif
${CARD_META_GLSL}
flat varying vec2 vCardFade;
uniform float cardTime;
uniform float cardPacking;
uniform vec3 cardInterior;
vec4 cardMetricNow;
vec4 cardCellNight;
vec4 cardCellGlow;
vec4 cardCellFX;
vec3 cardCellTint;
float cardCellSeed;
vec2 cardCellFB;
float cardCellLit;
vec2 cardCellUV;
vec4 cardWetNow;
vec4 cardSurfaceNow;
vec4 cardLumNow;
vec4 cardPatchRect;
vec2 cardPatchRepeat;
float cardBankNow;
float cardLayerNow;
vec4 cardColourAt(vec2 uv,vec2 dx,vec2 dy){
 vec3 at=vec3(uv.x,1.0-uv.y,cardLayerNow);dx.y=-dx.y;dy.y=-dy.y;
#if CARD_BANKS > 1
 if(cardBankNow<.5)return textureGrad(cardAlbedo,at,dx,dy);
#if CARD_BANKS > 2
 if(cardBankNow<1.5)return textureGrad(cardAlbedo1,at,dx,dy);
 if(cardBankNow<2.5)return textureGrad(cardAlbedo2,at,dx,dy);
 return textureGrad(cardAlbedo3,at,dx,dy);
#else
 return textureGrad(cardAlbedo1,at,dx,dy);
#endif
#else
 return textureGrad(cardAlbedo,at,dx,dy);
#endif
}
vec4 cardNumericAt(vec2 uv,vec2 dx,vec2 dy){
 vec3 at=vec3(uv.x,1.0-uv.y,cardLayerNow);dx.y=-dx.y;dy.y=-dy.y;
#if CARD_BANKS > 1
 if(cardBankNow<.5)return textureGrad(cardNumeric,at,dx,dy);
#if CARD_BANKS > 2
 if(cardBankNow<1.5)return textureGrad(cardNumeric1,at,dx,dy);
 if(cardBankNow<2.5)return textureGrad(cardNumeric2,at,dx,dy);
 return textureGrad(cardNumeric3,at,dx,dy);
#else
 return textureGrad(cardNumeric1,at,dx,dy);
#endif
#else
 return textureGrad(cardNumeric,at,dx,dy);
#endif
}
vec4 cardFaceFetch(int offset){
 return cardMetaFetch(cardMetaOrigins.z+offset);
}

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
${KIT_FADE_FRAGMENT_GLSL}
${KIT_NIGHT_GLSL}
bool cardCell(vec2 uv,vec4 r){return r.z>0.0&&r.w>0.0&&all(greaterThanEqual(uv,r.xy))&&all(lessThan(uv,r.xy+r.zw));}
float cardDusk(){float h=mod(cardHour+24.0,24.0);return h<12.0?1.0-smoothstep(${KIT_RENDER.dawnStart},${KIT_RENDER.dawnEnd},h):smoothstep(${KIT_RENDER.duskStart},${KIT_RENDER.duskEnd},h);}
vec3 cardNightColour(float floorN,float bayN){
 float h=mod(cardHour+24.0,24.0);int rule=int(cardCellNight.x+0.5);
 vec4 row=cardNightFetch(ivec2(int(floor(h*2.0)),rule));
 vec3 draw=kitNightSample(uint(cardCellSeed),uint(floorN),uint(bayN),int(floor(h)));
 float probability=row.x*cardCellNight.y;
 if(cardCellGlow.x>0.5&&cardCellGlow.x<1.5&&(floorN==0.0||cardCellGlow.w>0.5&&h>=20.0&&h<22.0))probability=cardCellNight.y;
 if(cardCellGlow.x>1.5)probability=cardCellGlow.z;
 int colourIndex=draw.y<cardCellNight.w?3:draw.y<cardCellNight.w+cardCellNight.z?2:draw.y<cardCellNight.w+cardCellNight.z+row.a?4:1;
 vec3 colour=cardNightFetch(ivec2(int(floor(h*2.0)),rule+colourIndex*${NIGHT_RULES.length})).rgb;
 if(dot(cardCellTint,cardCellTint)>0.0)colour=cardCellTint;
 float flicker=draw.y<cardCellNight.w?0.9+0.1*sin(cardTime*6.28318530718*cardCellFX.y+cardCellSeed):1.0;
 if(cardCellFX.x>1.5&&cardCellFX.x<2.5)flicker=fract(cardTime*cardCellFX.y+cardCellFX.w)<${KIT_RENDER.obstacleDuty}?1.0:0.0;
 if(cardCellFX.x>2.5&&cardCellFX.x<3.5)flicker=fract((cardCellUV.x*cardCellFX.z-cardTime*${KIT_RENDER.shopChaseMps})/${KIT_RENDER.shopChasePeriodM}+cardCellFX.w)<${KIT_RENDER.shopChaseDuty}?1.0:${KIT_RENDER.shopChaseDim};
 if(cardCellFX.x>3.5&&cardCellFX.x<4.5)flicker=0.8+0.2*sin(cardTime*9.0+cardCellFX.w*6.28318530718);
 if(cardCellFX.x>4.5&&cardCellFX.x<5.5)flicker=clamp(1.0-length(cardCellUV-vec2(.5,.8)),.25,1.0);
 bool signFace=cardCellGlow.w>1.5;
 bool shopFace=cardCellNight.x>=${NIGHT_RULES.findIndex(r=>r.plugin)}.0&&cardCellNight.x<${NIGHT_RULES.findIndex(r=>r.plugin)+NIGHT_RULES.filter(r=>r.plugin).length}.0;
 float curtain=cardCellGlow.x<-.5||signFace||shopFace?1.0:draw.z;
 cardCellLit=float(draw.x<probability)*cardDusk();
 if(cardCellFX.x>5.5)cardCellLit*=1.0-step(${KIT_RENDER.groundNight.slitWidth},fract(cardCellUV.x*8.0));
 return colour*curtain*cardCellGlow.y*flicker*cardCellLit;
}
void cardWetResponse(inout vec3 colour,inout float rough,float vertical,vec4 wetP,vec2 pore){
 float f=clamp(cardWet,0.0,1.0)*mix(1.0,0.55,vertical),darkF=f*mix(1.0,pore.x,pore.y);
 colour*=1.0+(wetP.x-1.0)*darkF;
 float lum=dot(colour,vec3(.2126,.7152,.0722));colour=max(vec3(0.0),mix(vec3(lum),colour,1.0+(wetP.y-1.0)*f));rough=mix(rough,wetP.z,f);
}
void cardApplyWet(inout vec3 c,inout float r,float vertical){cardWetResponse(c,r,vertical,cardWetParams,cardPorosity);}
`;
export const CARD_SAMPLE=/* glsl */`
if(!kitFadeKeep(vCardFade,gl_FragCoord.xy))discard;
#ifdef CARD_LOD2
vec2 cardUV0=clamp(vCardUV,vec2(0.0),vec2(1.0));
#else
vec2 cardUV0=fract(vCardUV);
#endif
vec2 cardSampleUV=cardUV0;
cardMetricNow=vCardMetric;
cardWetNow=vCardWetParams;cardSurfaceNow=vCardSurface;
cardLumNow=vec4(0.0,1.0,0.0,0.0);
cardBankNow=0.0;cardLayerNow=vCardLayer;
cardPatchRect=vec4(0.0,0.0,1.0,1.0);cardPatchRepeat=vec2(1.0);
cardCellSeed=vCardSeed;cardCellFB=vCardFB;cardCellNight=vCardNight;cardCellGlow=vCardGlow;
cardCellTint=vec3(0.0);cardCellFX=vec4(0.0,${KIT_RENDER.nightTVHz},1.0,0.0);
cardCellUV=fract(vCardUV);
#ifdef CARD_LOD2
// LOD2 walls have positive bay counts; roofs use zero. Neither encodes a face.
bool cardHasFace=false,cardHasCell=false;
#else
bool cardHasFace=vCardMetric.x<-.5,cardHasCell=false;
#endif
vec2 cardRayUV=vec2(0.0);
float cardFaceDepth=0.0;
vec3 cardMaterialBase=vec3(0.0);
vec4 cardMaterialPBR=vec4(.75,0.0,0.0,-1e20);
vec4 cardMaterialWet=vec4(1.0);
vec2 cardMaterialPore=vec2(0.0);
float cardCellDepth=-1e20;
bool cardHasMaterial=false;
int cardCellIndex=-1;
vec4 cardActualRect=vec4(0.0);
vec4 cardCellRect=vec4(0.0);
#ifndef CARD_LOD2
for(int cellN=0;cellN<8;cellN++){vec4 r=cardSurfaceFetch(ivec2(cellN,clamp(int(vCardLayer+.5),0,cardSurfaceSize.y-1)));if(cardCell(cardUV0,r)){cardCellRect=r;break;}}
if(cardHasFace){
 int faceN=int(-vCardMetric.x-1.0+.5);
 vec4 face=cardFaceFetch(faceN*${CARD_FACE_HEADER_TEXELS});
 cardMetricNow=cardFaceFetch(faceN*${CARD_FACE_HEADER_TEXELS}+1);
 vec4 displayInfo=cardFaceFetch(faceN*${CARD_FACE_HEADER_TEXELS}+2);
 cardFaceDepth=displayInfo.z;
 // Ray/plane intersection in facade metres. Representative bitmap dimensions
 // never determine the position or occlusion of this instance's live cells.
 vec3 cardDU=dFdx(vCardWorld),cardDV=dFdy(vCardWorld);
 vec2 cardSU=dFdx(vCardUV),cardSV=dFdy(vCardUV);
 float cardDet=cardSU.x*cardSV.y-cardSV.x*cardSU.y;
 if(abs(cardDet)<1e-8)cardDet=cardDet<0.0?-1e-8:1e-8;
 vec3 cardAxisU=normalize((cardDU*cardSV.y-cardDV*cardSU.y)/cardDet);
 vec3 cardAxisV=normalize((-cardDU*cardSV.x+cardDV*cardSU.x)/cardDet);
 vec3 cardRay=cameraPosition-vCardWorld;
 vec3 cardNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
 float cardFacing=dot(cardRay,cardNormal);
 if(abs(cardFacing)>.00001)cardRayUV=vec2(dot(cardRay,cardAxisU),dot(cardRay,cardAxisV))/cardMetricNow.xy/cardFacing;
 for(int patchN=0;patchN<${KIT_RENDER.cardFaceMaxPatches};patchN++){
  if(patchN>=int(face.w+.5))break;
  int at=int(face.z+.5)+patchN*5;
  vec4 rect=cardFaceFetch(at);
  if(cardCell(clamp(vCardUV,vec2(0.000001),vec2(.999999)),rect)){
   vec4 address=cardFaceFetch(at+1);
   cardPatchRect=rect;cardPatchRepeat=address.zw;
   cardBankNow=address.x;cardLayerNow=address.y;
   cardWetNow=cardFaceFetch(at+2);cardSurfaceNow=cardFaceFetch(at+3);
   cardLumNow=cardFaceFetch(at+4);
   cardUV0=fract((vCardUV-rect.xy)/rect.zw*cardPatchRepeat);
   cardSampleUV=cardUV0;
   cardMetricNow.xy*=rect.zw/cardPatchRepeat;
   break;
  }
 }
 cardCellRect=vec4(0.0);
 for(int cellN=0;cellN<${KIT_RENDER.cardFaceMaxWindows};cellN++){
  if(cellN>=int(face.y+.5))break;
  int at=int(face.x+.5)+cellN*6;
  vec4 rect=cardFaceFetch(at);
  vec4 cellTint=cardFaceFetch(at+4);
  vec2 hitUV=vCardUV+cardRayUV*(cellTint.w-cardFaceDepth);
  if(cardCell(hitUV,rect)&&cellTint.w>=cardCellDepth){
   vec4 glow=cardFaceFetch(at+3);
   if(glow.x>2.5)continue;
   vec4 identity=cardFaceFetch(at+1);
   cardCellSeed=identity.x;cardCellFB=identity.yz;
   cardCellNight=cardFaceFetch(at+2);cardCellGlow=glow;
   cardCellTint=cellTint.rgb;cardCellDepth=cellTint.w;cardCellFX=cardFaceFetch(at+5);
   vec2 patchUV=(vCardUV-cardPatchRect.xy)/cardPatchRect.zw*cardPatchRepeat;
   cardCellRect=vec4((rect.xy-cardPatchRect.xy)/cardPatchRect.zw*cardPatchRepeat-floor(patchUV),rect.zw/cardPatchRect.zw*cardPatchRepeat);
   cardActualRect=rect;cardHasCell=true;cardCellIndex=at;
   cardCellUV=(hitUV-rect.xy)/rect.zw;
  }
 }
 for(int displayN=0;displayN<${KIT_RENDER.cardFaceMaxWindows};displayN++){
  if(displayN>=int(displayInfo.y+.5))break;
  int at=int(displayInfo.x+.5)+displayN*6;
  vec4 rect=cardFaceFetch(at);
  vec4 cellTint=cardFaceFetch(at+4),glow=cardFaceFetch(at+3);
  vec2 hitUV=vCardUV+cardRayUV*(cellTint.w-cardFaceDepth);
  if(!cardCell(hitUV,rect))continue;
  if(cellTint.w<cardCellDepth||glow.x>2.5)continue;
  vec4 identity=cardFaceFetch(at+1);
  cardCellSeed=identity.x;cardCellFB=identity.yz;
  cardCellNight=cardFaceFetch(at+2);cardCellGlow=glow;
  cardCellTint=cellTint.rgb;cardCellDepth=cellTint.w;cardCellFX=cardFaceFetch(at+5);
  vec2 patchUV=(vCardUV-cardPatchRect.xy)/cardPatchRect.zw*cardPatchRepeat;
  cardCellRect=vec4((rect.xy-cardPatchRect.xy)/cardPatchRect.zw*cardPatchRepeat-floor(patchUV),rect.zw/cardPatchRect.zw*cardPatchRepeat);
  cardActualRect=rect;cardHasCell=true;cardCellIndex=at;
  cardCellUV=(hitUV-rect.xy)/rect.zw;
 }
 for(int materialN=0;materialN<${KIT_RENDER.cardFaceMaxMaterials};materialN++){
  if(materialN>=int(cardMetricNow.w+.5))break;
  int at=int(cardMetricNow.z+.5)+materialN*4;
  vec4 pbr=cardFaceFetch(at+3);
  if(!cardCell(vCardUV+cardRayUV*(pbr.w-cardFaceDepth),cardFaceFetch(at)))continue;
  if(pbr.w<cardMaterialPBR.w)continue;
  vec4 colour=cardFaceFetch(at+1);
  cardMaterialBase=colour.rgb;
  cardMaterialPBR=vec4(pbr.x,colour.a,pbr.z,pbr.w);
  cardMaterialWet=cardFaceFetch(at+2);
  cardMaterialPore=pbr.yz;
  cardHasMaterial=true;
 }
 cardHasMaterial=cardHasMaterial&&cardMaterialPBR.w>=cardCellDepth-.00001;
 if(cardHasMaterial)cardHasCell=false;
}
#endif
vec3 cardView=normalize(vViewPosition);
vec2 cardDx=dFdx(vCardUV)*cardPatchRepeat/cardPatchRect.zw,cardDy=dFdy(vCardUV)*cardPatchRepeat/cardPatchRect.zw;
vec3 cardQ0=dFdx(-vViewPosition),cardQ1=dFdy(-vViewPosition);vec2 cardSt0=dFdx(vCardUV),cardSt1=dFdy(vCardUV);
vec3 cardT=normalize(cardQ0*cardSt1.y-cardQ1*cardSt0.y),cardB=normalize(-cardQ0*cardSt1.x+cardQ1*cardSt0.x);
vec3 cardViewTS=vec3(dot(cardView,cardT),dot(cardView,cardB),dot(cardView,normalize(vNormal)));
#ifdef CARD_PARALLAX
 if(cardCell(cardUV0,cardCellRect)){
  vec2 direction=cardViewTS.xy/max(.1,abs(cardViewTS.z));
  float fade=1.0-smoothstep(cardNear,cardNear*${KIT_RENDER.cardParallaxFade},length(vViewPosition));
  vec2 shift=direction*cardSurfaceNow.z/max(cardMetricNow.xy,vec2(.01))*fade;
  vec2 prior=cardSampleUV;float depth=0.0;
  for(int stepN=0;stepN<${KIT_RENDER.cardParallaxSteps};stepN++){float height=cardNumericAt(cardSampleUV,cardDx,cardDy).b;if(depth>=height)break;prior=cardSampleUV;cardSampleUV=clamp(cardSampleUV-shift/${KIT_RENDER.cardParallaxSteps}.0,cardCellRect.xy,cardCellRect.xy+cardCellRect.zw);depth+=1.0/${KIT_RENDER.cardParallaxSteps}.0;}
  cardSampleUV=(cardSampleUV+prior)*.5;
 }
#endif
#ifdef CARD_LOD2
// Both outputs were overwritten below (base=tint, mask=1); no bitmap/normal
// or face lookup contributes to a far shell.
vec4 cardA=vec4(0.0);
vec4 cardN=vec4(.5,.5,0.0,0.0);
#else
vec4 cardA=cardColourAt(cardSampleUV,cardDx,cardDy);
#ifndef CARD_T0
vec4 cardN=cardNumericAt(cardSampleUV,cardDx,cardDy);
#else
vec4 cardN=vec4(.5,.5,0.0,0.0);
#endif
#endif
float cardCode=clamp(floor((cardA.a*255.0-${KIT_RENDER.cardAlphaBias}.0)/${KIT_RENDER.cardAlphaTint}.0+.5),0.0,7.0);
float cardTintMask=cardPacking>1.5?step(6.0,cardCode):mod(cardCode,2.0);
float cardMask=cardPacking>1.5?float(cardCode>=3.0&&cardCode<=5.0):floor(cardCode/2.0);
#ifdef CARD_LOD2
// Far boxes derive window rows from their geometry, without a card bitmap mask.
cardMask=1.0;
#endif
// The emitting planes belong to this instance; a representative bake must not move them.
if(cardHasFace)cardMask=cardHasCell?1.0:0.0;
vec3 cardBase=cardA.rgb*mix(vec3(1.0),vCardTint,cardTintMask);
if(cardLumNow.z>.5&&cardTintMask>.5){
 float lum=dot(cardBase,vec3(.2126,.7152,.0722)),cl=clamp(lum,cardLumNow.x,cardLumNow.y);
 cardBase=lum>.000001?cardBase*(cl/lum):vec3(cl);
}
if(cardHasMaterial){
 cardBase=cardMaterialBase;
 cardWetNow=cardMaterialWet;
 cardSurfaceNow=vec4(cardMaterialPore,0.0,cardMaterialPBR.x);
 cardN.xy=vec2(.5);
}
#ifdef CARD_INTERIOR
 if(cardMask==1.0&&cardCell(cardSampleUV,cardCellRect)){
  vec2 cellUV=(cardSampleUV-cardCellRect.xy)/cardCellRect.zw;
  float depth=mix(${KIT_RENDER.cardRoomDepth[0].toFixed(1)},${KIT_RENDER.cardRoomDepth[1].toFixed(1)},kitUnit(uint(cardCellSeed)^uint(cardCellFB.x+1.0)*9127u^uint(cardCellFB.y+1.0)*1777u));
  vec2 roomXY=max(vec2(.01),cardMetricNow.xy*cardCellRect.zw);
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
vec2 nightUV=cardUV0;float floorN=cardMetricNow.w+floor(vCardUV.y),bayN=floor((cardMetricNow.z+floor(vCardUV.x))/max(1.0,cardNightFetch(ivec2(0,int(cardCellNight.x+.5))).g));
#ifdef CARD_LOD2
 float floors=max(1.0,vCardMetric.y),bays=max(1.0,vCardMetric.x),metres=cardUV0.y*vCardMetric.w,ground=max(.01,vCardMetric.z),upper=max(.01,(vCardMetric.w-ground)/max(1.0,floors-1.0));
 float storey=metres<ground?metres/ground:1.0+(metres-ground)/upper;nightUV=fract(vec2(cardUV0.x*bays,storey));floorN=min(floors-1.0,floor(storey));bayN=min(bays-1.0,floor(cardUV0.x*bays));
 bayN=floor(bayN/max(1.0,cardNightFetch(ivec2(0,int(cardCellNight.x+.5))).g));
#endif
if(cardHasFace){
 if(cardHasCell&&cardMask==1.0){
  floorN=cardCellFB.x;bayN=cardCellFB.y;
  vec3 emission=cardNightColour(floorN,bayN);
  reflectedLight.directDiffuse=vec3(0.0);reflectedLight.indirectDiffuse=vec3(0.0);
  reflectedLight.directSpecular=vec3(0.0);reflectedLight.indirectSpecular=vec3(0.0);
  vec3 unlit=cardCellGlow.w>1.5?cardCellTint:cardInterior;
  totalEmissiveRadiance=unlit*(1.0-cardCellLit)+emission;
 }
}else if(cardCell(nightUV,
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
/** Face headers point at exact per-instance rectangles. IDs remain float32-safe uint24. */
export function createCardFaceTable(faces=[]){
 const texels=faces.length*CARD_FACE_HEADER_TEXELS+faces.reduce((n,f)=>n+f.cells.length*6+(f.patches?.length??0)*5+(f.materials?.length??0)*4+(f.displays?.length??0)*6,0),width=Math.min(1024,Math.max(1,texels));
 const data=new Float32Array(width*Math.max(1,Math.ceil(texels/width))*4);
 let offset=faces.length*CARD_FACE_HEADER_TEXELS;
 for(const [i,face]of faces.entries()){
  if(face.cells.length>KIT_RENDER.cardFaceMaxWindows)throw Error('Facade exceeds live window cell limit');
  const header=i*CARD_FACE_HEADER_TEXELS*4;
  data.set([offset,face.cells.length,offset+face.cells.length*6,face.patches?.length??0],header);
  const materialOffset=offset+face.cells.length*6+(face.patches?.length??0)*5;
  data.set([face.metric[0],face.metric[1],materialOffset,face.materials?.length??0],header+4);
  data.set([materialOffset+(face.materials?.length??0)*4,face.displays?.length??0,face.depth??0,0],header+8);
  for(const cell of face.cells){
   data.set(cell.fullRect??cell.rect,offset*4);
   data.set([cell.hash,cell.floor,cell.bay,cell.night[0]],(offset+1)*4);
   data.set(cell.night,(offset+2)*4);
   data.set(cell.glow,(offset+3)*4);
   data.set([...cell.tint,cell.depth??0],(offset+4)*4);
   data.set(cell.fx,(offset+5)*4);
   offset+=6;
  }
  if((face.patches?.length??0)>KIT_RENDER.cardFaceMaxPatches)throw Error('Facade exceeds card patch limit');
  for(const patch of face.patches??[]){
   data.set(patch.rect,offset*4);
   data.set([patch.bank,patch.layer,...patch.repeat],(offset+1)*4);
   data.set(patch.wet,(offset+2)*4);
   data.set(patch.surface,(offset+3)*4);
   data.set(patch.lum,(offset+4)*4);
   offset+=5;
  }
  if((face.materials?.length??0)>KIT_RENDER.cardFaceMaxMaterials)throw Error('Facade exceeds flat material rectangle limit');
  for(const material of face.materials??[]){
   data.set(material.fullRect??material.rect,offset*4);
   data.set([...material.albedo,material.metal],(offset+1)*4);
   data.set(material.wet,(offset+2)*4);
   data.set([material.rough,material.surface[0],material.surface[1],material.surface[3]],(offset+3)*4);
   offset+=4;
  }
  if((face.displays?.length??0)>KIT_RENDER.cardFaceMaxWindows)throw Error('Facade exceeds decorative emit rectangle limit');
  for(const cell of face.displays??[]){
   data.set(cell.fullRect??cell.rect,offset*4);
   data.set([cell.hash,cell.floor,cell.bay,cell.night[0]],(offset+1)*4);
   data.set(cell.night,(offset+2)*4);
   data.set(cell.glow,(offset+3)*4);
   data.set([...cell.tint,cell.depth??0],(offset+4)*4);
   data.set(cell.fx,(offset+5)*4);
   offset+=6;
  }
 }
 const texture=new DataTexture(data,width,Math.max(1,Math.ceil(texels/width)),RGBAFormat,FloatType);
 texture.minFilter=texture.magFilter=NearestFilter;
 texture.generateMipmaps=false;texture.needsUpdate=true;
 return texture;
}
function table(){
 const count=NIGHT_RULES.length,data=new Float32Array(48*count*5*4);
 for(let r=0;r<count;r++)for(let h=0;h<48;h++){
  const rule=NIGHT_RULES[r],group=(rule.family==='collective_old'&&rule.unit!=='stair'||rule.family==='highrise_new'&&!['office','hotel'].includes(rule.subtype))?2:1;
  data.set([nightProbability(h/2,rule),group,0,rule.altarShare??0],(r*48+h)*4);
  for(const [i,name]of ['warm','cool','tv','altar'].entries())data.set([...paintLinear(nightColourHex(h/2,rule,name)),1],((r+(i+1)*count)*48+h)*4);
 }
 const t=new DataTexture(data,48,count*5,RGBAFormat,FloatType);
 t.minFilter=t.magFilter=NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;
 return t;
}
function singletonArray(data,srgb=false){const t=new DataArrayTexture(new Uint8Array(data),1,1,1);t.minFilter=t.magFilter=LinearFilter;t.generateMipmaps=false;t.colorSpace=srgb?SRGBColorSpace:'';t.needsUpdate=true;return t;}
function replace(src,at,code){const marker='#include <'+at+'>';if(src.split(marker).length!==2)throw Error('Card shader include '+at+' must occur once');return src.replace(marker,code);}
export const CARD_DEPTH_VERTEX_PARS='attribute float kitBld;flat varying vec2 vCardDepthFade;'+KIT_FADE_VERTEX_GLSL;
export const CARD_DEPTH_FRAGMENT_PARS='flat varying vec2 vCardDepthFade;'+KIT_FADE_FRAGMENT_GLSL;
/** Attach as mesh.customDepthMaterial. Roofs use the same factory with their existing kitBld. */
export function createKitLodDepthMaterial({profile,level=1,fadeTexture,chunks=createChunks(),registerWarm}={}){
 const owned=!fadeTexture,fade=fadeTexture??new DataTexture(new Uint8Array([85*level]),1,1,RedFormat,UnsignedByteType);if(owned){fade.minFilter=fade.magFilter=NearestFilter;fade.generateMipmaps=false;fade.needsUpdate=true;}
 const uniforms={kitFade:{value:fade},kitFadeWidth:{value:fade.image?.width??1}},m=new MeshDepthMaterial({depthPacking:RGBADepthPacking});
 // The depth shader only consumes kitBld and the shared fade uniforms. Geometry
 // chunk hashes therefore create needless shadow programs; keep one fixed depth
 // family per profile, matching XB3's fixed-program policy.
 m.customProgramCacheKey=()=> 'gfx2:xb2:depth:v2:'+profile;
 m.userData={gfx2:true,uniforms};m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);shader.vertexShader=replace(shader.vertexShader,'common','#include <common>\n'+CARD_DEPTH_VERTEX_PARS);shader.vertexShader=replace(shader.vertexShader,'project_vertex','#include <project_vertex>\nvCardDepthFade=kitFadeAt(kitBld);');shader.fragmentShader=replace(shader.fragmentShader,'common','#include <common>\n'+CARD_DEPTH_FRAGMENT_PARS);shader.fragmentShader=replace(shader.fragmentShader,'clipping_planes_fragment','#include <clipping_planes_fragment>\nif(!kitFadeKeep(vCardDepthFade,gl_FragCoord.xy))discard;');};
 m.addEventListener('dispose',()=>{if(owned)fade.dispose();});registerWarm?.({id:m.customProgramCacheKey(),material:m,targets:['shadow'],profiles:[profile]});return m;
}
function create({profile,banks:bankLimit=KIT_RENDER.cardArrayBanks,cards,faces=[],chunks=createChunks(),wetUniform={value:0},hourUniform={value:12},timeUniform,fadeTexture,msaa=false,registerWarm},lod2){
 if(!['T3','T2','T2M','T1','T0'].includes(profile))throw Error('Card profile required');
 if(![4,2,1].includes(bankLimit))throw Error('Card bank limit must be 4, 2 or 1');
 const owned=[],own=t=>(owned.push(t),t);
 const fade=fadeTexture??own(new DataTexture(new Uint8Array([lod2?170:85]),1,1,RedFormat,UnsignedByteType));
 if(!fadeTexture){
  fade.minFilter=fade.magFilter=NearestFilter;
  fade.generateMipmaps=false;
  fade.needsUpdate=true;
 }
 const banks=cards?.banks??[cards??{}];
 if(banks.length>bankLimit)throw Error('Card arrays exceed selected sampler bank limit');
 const surface=surfaceTable(banks[0]?.albedoA?.userData?.cardLayers);
 const a=banks[0]?.albedoA??own(singletonArray([185,181,166,144],true));
 const n=banks[0]?.nrao??own(singletonArray([128,128,0,255])),night=table(),face=createCardFaceTable(faces);
 const tables=[night,surface,face],sizes=tables.map(t=>[t.image.width,t.image.height]),origins=[];let texels=0;
 for(const t of tables){origins.push(texels);texels+=t.image.data.length/4;}
 const metaWidth=Math.min(1024,Math.max(1,texels)),metaHeight=Math.ceil(texels/metaWidth),metaData=new Float32Array(metaWidth*metaHeight*4);
 for(let i=0;i<tables.length;i++)metaData.set(tables[i].image.data,origins[i]*4);
 // Reuse the night texture's identity/source as the combined table. This also
 // preserves the old factory's UUID/RNG allocation sequence during world boot.
 const meta=own(night);meta.image={data:metaData,width:metaWidth,height:metaHeight};
 meta.internalFormat='RGBA32F';meta.minFilter=meta.magFilter=NearestFilter;meta.generateMipmaps=false;meta.needsUpdate=true;
 const metaUniforms={cardMeta:{value:meta},cardMetaOrigins:{value:origins},cardNightSize:{value:sizes[0]},cardSurfaceSize:{value:sizes[1]},cardFaceSize:{value:sizes[2]}};
 tables.forEach(t=>{if(t!==meta)t.dispose();});
 const uniforms={
  ...metaUniforms,cardAlbedo:{value:a},cardNumeric:{value:n},
  cardAlbedo1:{value:banks[1]?.albedoA??a},cardNumeric1:{value:banks[1]?.nrao??n},
  cardAlbedo2:{value:banks[2]?.albedoA??a},cardNumeric2:{value:banks[2]?.nrao??n},
  cardAlbedo3:{value:banks[3]?.albedoA??a},cardNumeric3:{value:banks[3]?.nrao??n},
  cardHour:hourUniform,cardWet:wetUniform,
  cardPacking:{value:banks[0]?.albedoA?.userData?.cardPacking??1},
  cardTime:timeUniform??{get value(){return hourUniform.value*3600;}},
  cardInterior:{value:paintLinear(KIT_RENDER.interiorDark)},
  cardNear:{value:{T3:90,T2:70,T2M:40,T1:25,T0:0}[profile]},
  cardInset:{value:KIT_RENDER.cardInsetM},cardWetParams:{value:[.78,1.05,.35,0]},cardPorosity:{value:[.7,1]},
  cardWarm:{value:paintLinear(KIT_RENDER.nightColours.warm)},
  cardCool:{value:paintLinear(KIT_RENDER.nightColours.cool)},
  cardTV:{value:paintLinear(KIT_RENDER.nightColours.tv)},
  kitFade:{value:fade},kitFadeWidth:{value:fade.image?.width??1}
 };
 const defines={CARD_BANKS:bankLimit};
 if(lod2)defines.CARD_LOD2=1;
 else if(['T3','T2','T2M'].includes(profile))defines.CARD_NORMAL_MAP=1;
 if(!lod2&&['T3','T2'].includes(profile)){
  defines.CARD_PARALLAX=1;
  defines.CARD_INTERIOR=1;
 }
 if(profile==='T0')defines.CARD_T0=1;
 const m=new MeshStandardMaterial({
  name:'gfx_kit_'+(lod2?'l2':'card')+'_'+profile,color:0xffffff,vertexColors:true,
  roughness:.75,metalness:0,fog:true,side:FrontSide,defines
 });
 m.customProgramCacheKey=()=> 'gfx2:xb2:'+(lod2?'lod2':'card')+':v1:'+profile+':'+chunks.hash()+(bankLimit===4?'':':banks'+bankLimit);
 m.userData={
  gfx2:true,kitCard:!lod2,kitLod2:lod2,uniforms,chunks,msaa,
  depthMaterial:createKitLodDepthMaterial({profile,level:lod2?2:1,fadeTexture:fade,chunks,registerWarm})
 };
 m.onBeforeCompile=shader=>{
  chunks.lock();
  Object.assign(shader.uniforms,uniforms,chunks.uniforms());
  shader.vertexShader=replace(shader.vertexShader,'common','#include <common>\n'+CARD_VERTEX_PARS+'\n'+chunks.code('vertex_pars'));
  shader.vertexShader=replace(shader.vertexShader,'fog_vertex','#include <fog_vertex>\n'+CARD_VERTEX_END+'\n'+chunks.code('vertex_end'));
  shader.fragmentShader=replace(shader.fragmentShader,'common','#include <common>\n'+CARD_FRAGMENT_PARS+'\n'+chunks.code('frag_pars'));
  shader.fragmentShader=replace(shader.fragmentShader,'map_fragment',CARD_SAMPLE);
  shader.fragmentShader=replace(shader.fragmentShader,'metalnessmap_fragment','float metalnessFactor=cardHasMaterial?cardMaterialPBR.y:0.0;');
  shader.fragmentShader=replace(shader.fragmentShader,'normal_fragment_maps','#include <normal_fragment_maps>\n'+CARD_NORMAL);
  shader.fragmentShader=replace(shader.fragmentShader,'roughnessmap_fragment','#include <roughnessmap_fragment>\nfloat cardVertical=step(.5,1.0-abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y));\n#ifdef CARD_LOD2\ndiffuseColor.rgb*=1.0+(cardWetNow.x-1.0)*clamp(cardWet,0.0,1.0)*mix(1.0,.55,cardVertical)*mix(1.0,cardSurfaceNow.x,cardSurfaceNow.y);\n#else\nroughnessFactor=cardSurfaceNow.w;vec3 wetColour=diffuseColor.rgb;cardWetResponse(wetColour,roughnessFactor,cardVertical,cardWetNow,cardSurfaceNow.xy);diffuseColor.rgb=wetColour;\n#endif\n');
  shader.fragmentShader=replace(shader.fragmentShader,'lights_fragment_end','#include <lights_fragment_end>\n'+CARD_LIGHT_END+'\n'+chunks.code('light_end'));
  if(chunks.code('fog'))shader.fragmentShader=replace(shader.fragmentShader,'fog_fragment',chunks.code('fog'));
 };
 m.addEventListener('dispose',()=>{
  m.userData.depthMaterial.dispose();
  owned.forEach(t=>t.dispose());
 });
 registerWarm?.({id:m.customProgramCacheKey(),material:m,targets:['scene'],profiles:[profile]});
 return m;
}
export function createFacadeCardMaterial(options={}){return create(options,false);}
export function createLod2Material(options={}){return create(options,true);}

/** Prepacked arrays bypass loadArray (X0e rejects prepacked array layers). Same loader and byte rules.
 * The two card files differ by exactly one mip; T1/T0 drop one more LITE mip.
 */
export function createCardTextureAdapter({renderer,profile,transcoderPath=new URL('../../../lib/jsm/libs/basis/',import.meta.url).href}={}){
 const loader=new KTX2Loader().setTranscoderPath(transcoderPath).setWorkerLimit(1).detectSupport(renderer);
 const c=loader.workerConfig;
 const caps={astc:!!c.astcSupported,bptc:!!c.bptcSupported,s3tc:!!c.dxtSupported,etc2:!!c.etc2Supported,etc1:!!c.etc1Supported};
 const resident=new Set(),root=new URL('../../../',import.meta.url);
 let disposed=false;
 return {
  caps,
  createDataArrayTexture(data,w,h,d){
   const t=new DataArrayTexture(data,w,h,d);
   t.minFilter=t.magFilter=LinearFilter;
   t.generateMipmaps=false;
   t.needsUpdate=true;
   return t;
  },
  async load(row,map){
   if(disposed)throw Error('Card textures disposed');
   const file=['T3','T2'].includes(profile)?'full':'lite',entry=row.maps[map],url=new URL(entry[file],root);
   if(url.origin!==root.origin)throw Error('Card URL must be same-origin');
   let t=await loader.loadAsync(url.href);
   if(t.isCompressedTexture&&!t.isCompressedArrayTexture){
    const flat=t;
    t=new CompressedArrayTexture(flat.mipmaps,flat.image.width,flat.image.height,1,flat.format,flat.type);
    flat.dispose();
   }
   try{
    const kind=map==='albedo'?'albedoA':'nrao',target=predictFormat(kind,caps),skip=['T1','T0'].includes(profile)?1:0;
    t.mipmaps=t.mipmaps.slice(skip);
    if(!t.mipmaps.length||t.format!==target.format)throw Error('Card target/mip mismatch');
    const top=t.mipmaps[0];
    t.image.width=top.width;
    t.image.height=top.height;
    t.colorSpace=map==='albedo'?SRGBColorSpace:'';
    t.flipY=false;
    t.generateMipmaps=false;
    t.minFilter=t.mipmaps.length>1?LinearMipmapLinearFilter:LinearFilter;
    t.magFilter=LinearFilter;
    t.wrapS=t.wrapT=ClampToEdgeWrapping;
    t.needsUpdate=true;
    const actual=t.mipmaps.reduce((n,m)=>n+m.data.byteLength,0);
    const expected=chainBytes(top.width,top.height,t.mipmaps.length,target,t.image.depth??1);
    if(actual!==expected)throw Error('Card array allocated bytes mismatch');
    resident.add(t);
    t.addEventListener('dispose',()=>resident.delete(t));
    return t;
   }catch(e){
    t.dispose();
    throw e;
   }
  },
  dispose(){
   disposed=true;
   for(const t of resident)t.dispose();
   resident.clear();
   loader.dispose();
  }
 };
}
