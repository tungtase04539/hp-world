import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createTokens } from '../js/gfx/materials/tokens.js';
import { wetParams, wetApply } from '../js/gfx/materials/wet.js';
import { stripUV, remapGeometryV } from '../js/gfx/materials/trim.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url))), tokens=createTokens(catalog);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('XB3 wet XD6 equation: exposed, sheltered and vertical at 0, half, full',()=>{
 for(const [id,dark,sat,rough] of [['ground.asphalt_new',.55,1.07,.22],['wall.ceramic_tile',.95,1.01,.05],['wall.plaster_paint',.72,1.07,.55]]){
  const p=wetParams(tokens.token(id));assert.equal(p.albedoWetMul,dark);assert.equal(p.satWetMul,sat);assert.equal(p.roughWet,rough);
  for(const w of [0,.5,1])for(const shelter of [0,.8])for(const vertical of [false,true]){
   const a=[.15,.3,.6],f=w*(1-shelter)*(vertical?.55:1),mult=1+(dark-1)*f,s=1+(sat-1)*f,l=(a[0]*.2126+a[1]*.7152+a[2]*.0722)*mult;
   const result=wetApply({albedoLin:a,rough:.8},w,shelter,vertical,p);result.albedoLin.forEach((x,i)=>close(x,l+(a[i]*mult-l)*s));close(result.rough,.8+(rough-.8)*f);
  }
 }
});
test('XB3 paint, luminance clamp, age boundaries and layer params',()=>{
 const row=tokens.resolve('wall_plaster_white_a'),tok=tokens.token(row.tok);
 assert.equal(tokens.resolve(row.uid),row);tokens.tintFor(tok.albedo_srgb.typ,row).forEach(v=>close(v,1));
 for(const a of [[4,1,.5],[.001,.002,.001],[0,0,0]]){const b=tokens.clampLum(a,tok),l=b[0]*.2126+b[1]*.7152+b[2]*.0722;assert.ok(l>=tok.albedo_lum_linear.dark-1e-6&&l<=tok.albedo_lum_linear.light+1e-6);}
 for(const [age,v]of [[0,'a'],[.25,'b'],[.5,'c'],[.75,'d'],[1,'d']])assert.equal(tokens.variantForAge('wall_plaster_white',age).variant,v);
 assert.equal(tokens.variantForAge('road_asphalt',.449).variant,'a');assert.equal(tokens.variantForAge('road_asphalt',.45).variant,'b');
 const p=tokens.layerParams(row,'T3');assert.equal(p.tileM,2);assert.equal(p.roughTyp,(tok.roughness[0]+tok.roughness[1])/2);assert.equal(p.metal,tok.metalness);
});
test('XB3 trims use measured boundaries or nominal bounds with scale invariant inset',()=>{
 const row={srcH:2048,strips:[{v0:0,v1:.2},{v0:.2,v1:.4}],loadedH:512};close(stripUV(row,1,0),.2+6/2048);close(stripUV(row,1,1),.4-6/2048);
 const measured={...row,measuredStrips:[{v0:.01,v1:.18},{v0:.22,v1:.39}]};close(stripUV(measured,1,0),.22+6/2048);
 const attr={count:2,array:new Float32Array([0,0,1,1]),getY(i){return this.array[i*2+1];},setY(i,v){this.array[i*2+1]=v;}};remapGeometryV({getAttribute:()=>attr},row,1);assert.ok(attr.needsUpdate);close(attr.getY(0),stripUV(row,1,0));
});
test('XB3 catalogue validation refuses malformed PBR, wet and row contracts',()=>{
 for(const change of [c=>c.tokens[0].roughness=[.9,.1],c=>c.tokens[0].metalness=2,c=>c.tokens[0].wet.porosity=-1,c=>c.tokens[0].albedo_srgb.typ='invalid',c=>c.materials[0].alphaMeaning='opacity',c=>c.materials[0].tiling='both',c=>c.materials[0].tok='unknown']){
  const bad=structuredClone(catalog);change(bad);assert.throws(()=>createTokens(bad));
 }
});
