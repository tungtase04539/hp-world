/** Pure catalogue reader: no DOM, textures, Three or requests. */
import {wetParams} from './wet.js';
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export function srgbLinear(value){
 const rgb=typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255):value;
 if(!Array.isArray(rgb)||rgb.length!==3||rgb.some(v=>!Number.isFinite(v)||v<0||v>1))throw new TypeError('Expected sRGB hex or three channels in [0,1]');
 return rgb.map(linear);
}
export function clampLum(rgbLin,tok){
 const l=rgbLin[0]*.2126+rgbLin[1]*.7152+rgbLin[2]*.0722,{dark,light}=tok.albedo_lum_linear,target=Math.max(dark,Math.min(light,l));
 return l>1e-10?rgbLin.map(v=>Math.max(0,v)*target/l):[target,target,target];
}
export function createTokens(catalog){
 if(catalog?.schema!=='hp.gfx.materials/1'||!Array.isArray(catalog.tokens)||!Array.isArray(catalog.materials)||!Array.isArray(catalog.decals))throw new TypeError('Invalid hp.gfx.materials/1 catalogue');
 const tokens=new Map(),rows=new Map(),byId=new Map(),families=new Map();
 for(const t of catalog.tokens){if(tokens.has(t.id)||!t.roughness?.every(Number.isFinite)||!Number.isFinite(t.metalness)||!Number.isFinite(t.albedo_lum_linear?.dark)||t.albedo_lum_linear.dark>t.albedo_lum_linear.light)throw Error('Invalid/duplicate token '+t.id);srgbLinear(t.albedo_srgb.typ);tokens.set(t.id,t);}
 for(const r of [...catalog.materials,...catalog.decals]){if(rows.has(r.uid))throw Error('Duplicate uid '+r.uid);if(r.tok&&!tokens.has(r.tok))throw Error('Unknown token '+r.tok);rows.set(r.uid,r);if(byId.has(r.id))byId.set(r.id,null);else byId.set(r.id,r);if(r.variant){const list=families.get(r.family)??[];list.push(r);families.set(r.family,list);}}
 const token=id=>{const t=tokens.get(id);if(!t)throw Error('Unknown material token '+id);return t;};
 function resolve(id){if(typeof id==='object'&&id?.uid)return rows.get(id.uid)??id;const row=rows.get(id)??byId.get(id);if(row)return row;
  const key=id?.replace(/^flat[:/]/,'');if(tokens.has(key)){const t=token(key);return {id:key,uid:'flat/'+key,tok:key,class:key,renderClass:key.includes('glass')?'glass':'metal',kind:'mat',noTex:true,srcW:4,srcH:4,tileM:t.tileMetres??1,tiling:true,tint:true,detail:false,alphaMeaning:'none',hero:false,lite:4};}
  throw Error('Unknown or ambiguous material '+id);
 }
 function variantForAge(family,age){const list=(families.get(family)??[]).slice().sort((a,b)=>a.variant.localeCompare(b.variant));if(!list.length)throw Error('Unknown variant family '+family);const a=Math.max(0,Math.min(1,age));return list.length===2?list[a<.45?0:1]:list[Math.min(list.length-1,Math.floor(a*list.length))];}
 function tintFor(paint,row){row=resolve(row);if(!row.tint&&!row.noTex)return [0,0,0];const p=srgbLinear(paint);if(row.noTex)return p;const typ=srgbLinear(token(row.tok).albedo_srgb.typ);return p.map((v,i)=>v/Math.max(typ[i],1e-6));}
 function layerParams(row,profile){row=resolve(row);if(!['T3','T2','T2M','T1','T0'].includes(profile))throw Error('Unknown material profile '+profile);const t=token(row.tok??catalog.tokens[0].id),w=wetParams(t),tile=Array.isArray(row.tileM)?row.tileM:[row.tileM??t.tileMetres,row.tileM??t.tileMetres],a=new Float32Array(32),typ=srgbLinear(t.albedo_srgb.typ);
  a.set([tile[0]||1,tile[1]||tile[0]||1,(t.roughness[0]+t.roughness[1])/2,row.metalOverride??t.metalness],0);
  // X0e has already applied the XD1 normalStrength in the companion pixels.
  a.set([row.renderClass==='glass'?catalog.render.glassEnv.value:1,t.albedo_lum_linear.dark,t.albedo_lum_linear.light,1],4);
  a.set([w.albedoWetMul,w.satWetMul,w.roughWet,Number(w.puddle)],8);
  a.set([w.dryTimeMul,w.porosity,row.tiling===true?2:row.tiling==='u'?1:0,Number(!!row.noTex)],12);
  a.set([Number(row.alphaMeaning==='metalMask'),Number(row.renderClass==='cut'||row.alphaMeaning==='cutout'),Number(!!row.detail),Number(!!row.tint)],16);
  a.set([...typ,Number(w.source==='xd1')],20);return a;
 }
 return {catalog,token,resolve,variantForAge,tintFor,clampLum,layerParams};
}
