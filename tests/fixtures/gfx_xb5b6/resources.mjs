import fs from 'node:fs';
import {CompressedTexture} from 'three';
import {createTokens,rowVariant,poolPlan} from '../../../js/gfx/materials/tokens.js';
import {predictFormat,levelBytes} from '../../../js/gfx/tex_formats.js';
import {createMaterialLibrary} from '../../../js/gfx/materials/library.js';
const root=new URL('../../../',import.meta.url);
export const catalog=JSON.parse(fs.readFileSync(new URL('content/gfx/materials.json',root)));
export const manifest=JSON.parse(fs.readFileSync(new URL('content/gfx/textures.json',root)));

// A tiny test-only catalogue exercises the actual XB3 pool and decal factories.
// Its procedural bytes are API evidence only; no runtime XD3 art is invented.
export function materialInputs(profile='T3',syntheticXD3=false){
 const oil=catalog.decals.find(r=>r.uid==='XD5/dec_ground_oil1');
 const names=['xd3_d_oil_drips','xd3_d_quan_spill','xd3_d_food_grease','xd3_d_wet_wash','xd3_d_market_litter','xd3_d_pole_base'];
 const rows=syntheticXD3?names.map(uid=>({...oil,id:uid,uid})):[oil];
 const small={...catalog,materials:catalog.materials.filter(r=>r.id==='wall_plaster_white_a'),decals:rows};
 const source=manifest.rows.find(r=>r.uid===oil.uid),texManifest={...manifest,rows:rows.map(row=>({...source,uid:row.uid}))};
 const textures={ready:Promise.resolve(),info:()=>({caps:{bptc:true}}),async load(input){
  const row=rows.find(r=>r.uid===input.uid)??small.materials[0],v=rowVariant(row,profile,small),format=predictFormat(row.alphaMeaning==='none'?'albedo':'albedoA',{bptc:true});
  return new CompressedTexture(Array.from({length:v.levels},(_,i)=>{const width=Math.max(1,v.w>>i),height=Math.max(1,v.h>>i);return {width,height,data:new Uint8Array(levelBytes(width,height,format))};}),v.w,v.h,format.format);
 }};
 const pools=[...new Set([...small.materials,...rows].map(r=>poolPlan(r,profile,small).key))].map(key=>({key,capacity:Math.max(2,rows.length)}));
 const residency={profiles:{[profile]:{desktop:{pools},phone:{pools}}}};
 return {profile,catalog:small,residency,texManifest,textures,wetUniform:{value:0},rows:[]};
}
export async function resources(renderer,profile='T3',syntheticXD3=false){
 const input=materialInputs(profile,syntheticXD3),library=createMaterialLibrary({...input,renderer}),tokens=createTokens(input.catalog);
 await library.ready;return {library,tokens,texManifest:input.texManifest};
}
