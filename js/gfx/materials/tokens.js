/** Metadata only: safe in workers, with no renderer, DOM or fetch dependency. */
import { wetParams } from './wet.js';
import { BUDGET } from '../budget.js';
import { pickVariant } from '../tex_formats.js';
const PROFILES=['T3','T2','T2M','T1','T0'];
export const srgbToLinear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
export const linearToSrgb=x=>x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055;
const lum=a=>a[0]*.2126+a[1]*.7152+a[2]*.0722;
export function paintLinear(hex){
 const a=Array.isArray(hex)?hex:typeof hex==='string'&&/^#[a-f0-9]{6}$/i.test(hex)?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255):null;
 if(!a||a.length!==3||a.some(x=>!Number.isFinite(x)||x<0||x>1))throw new TypeError('Paint must be #rrggbb or normalized sRGB triplet');
 return a.map(srgbToLinear);
}
export function clampLum(rgbLin,tok){
 const l=lum(rgbLin),{dark,light}=tok.albedo_lum_linear,wanted=Math.max(dark,Math.min(light,l));
 if(l<1e-10)return [wanted,wanted,wanted];return rgbLin.map(x=>Math.max(0,x*wanted/l));
}
export function createTokens(catalog){
 if(catalog?.schema!=='hp.gfx.materials/1'||!Array.isArray(catalog.tokens)||!Array.isArray(catalog.materials)||!Array.isArray(catalog.decals))throw new TypeError('Invalid material catalogue');
 const tokens=new Map(),uids=new Map(),ids=new Map(),families=new Map();
 for(const t of catalog.tokens){
  const range=t.roughness,l=t.albedo_lum_linear,w=t.wet;
  // XD1's plastic-stool swatches change hue: typ luminance exceeds light.
  // Preserve those authored values; only the clamp endpoints must be ordered.
  if(!t.id||tokens.has(t.id)||!Array.isArray(range)||range.length!==2||range.some(v=>!Number.isFinite(v)||v<0||v>1)||range[0]>range[1]||!Number.isFinite(t.metalness)||t.metalness<0||t.metalness>1||!Number.isFinite(t.normalStrength)||t.normalStrength<0||!l||![l.dark,l.typ,l.light].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||l.dark>l.light||!w||!['porosity','albedoWetMul','satWetMul','roughWet','dryTimeMul'].every(k=>Number.isFinite(w[k])&&w[k]>=0)||w.porosity>1||w.roughWet>1)throw Error('Invalid token '+t.id);
  for(const key of ['dark','typ','light'])paintLinear(t.albedo_srgb?.[key]);tokens.set(t.id,t);
 }
 for(const row of [...catalog.materials,...catalog.decals]){
  if(!row.id||!row.uid||uids.has(row.uid)||!tokens.has(row.tok)||![true,false,'u'].includes(row.tiling)||!['none','coverage','cutout','metalMask'].includes(row.alphaMeaning))throw Error('Invalid material '+row.uid);uids.set(row.uid,row);
  if(ids.has(row.id))ids.set(row.id,null);else ids.set(row.id,row);
  if(row.variant){const a=families.get(row.family)??[];a.push(row);families.set(row.family,a);}
 }
 for(const rows of families.values())rows.sort((a,b)=>a.variant.localeCompare(b.variant));
 function token(id){const t=tokens.get(id);if(!t)throw Error('Unknown token '+id);return t;}
 function resolve(id){if(typeof id==='object'&&uids.get(id.uid)===id)return id;const r=uids.get(id)??ids.get(id);if(!r)throw Error('Unknown or ambiguous material '+id);return r;}
 function variantForAge(family,age){const rows=families.get(family);if(!rows?.length||!Number.isFinite(age))throw Error('Invalid family/age '+family);const a=Math.max(0,Math.min(1,age));return rows.length===2?rows[a<.45?0:1]:rows[Math.min(rows.length-1,Math.floor(a*rows.length))];}
 function tintFor(paintHex,row){row=typeof row==='string'?resolve(row):row;const paint=paintLinear(paintHex);if(row.noTex)return paint;if(!row.tint)return [0,0,0];const typ=paintLinear(token(row.tok).albedo_srgb.typ);return paint.map((p,i)=>p/Math.max(1e-6,typ[i]));}
 function layerParams(row,profile){
  if(!PROFILES.includes(profile))throw Error('Unknown profile '+profile);row=typeof row==='string'?resolve(row):row;const t=token(row.tok);
  return {tileM:row.tileM??t.tileMetres,roughTyp:(t.roughness[0]+t.roughness[1])/2,metal:row.metalOverride??t.metalness,envMul:row.renderClass==='glass'?catalog.render.glassEnv:1,lumDark:t.albedo_lum_linear.dark,lumLight:t.albedo_lum_linear.light,normalStrength:t.normalStrength,wet:wetParams(t),tiling:row.tiling,noTex:!!row.noTex,metalMask:row.alphaMeaning==='metalMask',cutout:row.renderClass==='cut',detail:!!row.detail&&catalog.render.detail.profiles.includes(profile),tint:!!row.tint,noNrao:row.kind==='card',typ:paintLinear(t.albedo_srgb.typ)};
 }
 return {catalog,token,resolve,variantForAge,tintFor,clampLum,layerParams};
}

export function rowVariant(row,profile,catalog,extraMipSkip=0){
 if(!Number.isInteger(extraMipSkip)||extraMipSkip<0||profile==='T0'&&extraMipSkip!==0)throw Error('Invalid residency mip skip');
 const v=pickVariant(profile,{...row,w:row.srcW,h:row.srcH,kind:row.kind==='rgba'?'decal':row.kind},{profiles:BUDGET,rules:catalog.render.texturePolicy});if(!extraMipSkip)return v;
 const skip=Math.min(extraMipSkip,v.levels-1);
 return {...v,w:Math.max(1,Math.floor(v.w/2**skip)),h:Math.max(1,Math.floor(v.h/2**skip)),topSize:Math.max(1,Math.floor(v.topSize/2**skip)),levels:v.levels-skip,skipLevels:v.skipLevels+skip,extraMipSkip:skip};
}
export function poolPlan(row,profile,catalog,extraMipSkip=0){
 const v=rowVariant(row,profile,catalog,extraMipSkip),decal=row.renderClass==='decal',mask=row.kind==='mask',sourceKind=mask?'mask':row.alphaMeaning==='none'?'albedo':'albedoA';
 // ETC2 RGB posters and RGBA decals cannot inhabit one GPU array format.
 const mapKind=mask?'mask':decal?'decal':sourceKind,key=(decal?'decal:'+sourceKind:mapKind)+':'+v.w+'x'+v.h;
 return {key,mapKind,sourceKind,...v,nrao:!mask&&!decal&&profile!=='T0',nraoKey:'nrao:'+key};
}
