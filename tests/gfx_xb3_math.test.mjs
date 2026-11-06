import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createTokens,clampLum} from '../js/gfx/materials/tokens.js';
import {wetApply,wetParams} from '../js/gfx/materials/wet.js';
import {stripUV,remapGeometryV} from '../js/gfx/materials/trim.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
const tokens=createTokens(catalog),eps=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('XB3 token selection, tint ratios and luminance limits',()=>{
 assert.equal(tokens.variantForAge('wall_plaster_white',0).variant,'a');assert.equal(tokens.variantForAge('wall_plaster_white',.25).variant,'b');assert.equal(tokens.variantForAge('wall_plaster_white',1).variant,'d');
 assert.equal(tokens.variantForAge('wall_brick_red',.449).variant,'a');assert.equal(tokens.variantForAge('wall_brick_red',.45).variant,'b');
 const row=tokens.resolve('wall_plaster_white_a'),tok=tokens.token(row.tok);assert.equal(tokens.resolve(row.uid),row);
 tokens.tintFor(tok.albedo_srgb.typ,row).forEach(x=>eps(x,1));
 for(const rgb of [[0,0,0],[10,.2,.1],[.1,.2,.3]]){const c=clampLum(rgb,tok),l=c[0]*.2126+c[1]*.7152+c[2]*.0722;assert.ok(l>=tok.albedo_lum_linear.dark-1e-6&&l<=tok.albedo_lum_linear.light+1e-6);}
 assert.throws(()=>tokens.resolve('missing'));assert.throws(()=>createTokens({...catalog,schema:'bad'}));
});
test('XB3 XD6 wet mirror: saturation, exposure, vertical and sheltered surfaces',()=>{
 for(const [id,dark,sat,rough] of [['ground.asphalt_new',.55,1.07,.22],['wall.ceramic_tile',.95,1.01,.05],['wall.plaster_paint',.72,1.07,.55]]){
  const p=wetParams(tokens.token(id));assert.equal(p.albedoWetMul,dark);assert.equal(p.roughWet,rough);
  for(const w of [0,.5,1])for(const shelter of [0,.8])for(const vertical of [false,true]){
   const rgb=[.2,.3,.4],t=w*(1-shelter)*(vertical?.55:1),a=rgb.map(v=>v*(1+(dark-1)*t)),l=a[0]*.2126+a[1]*.7152+a[2]*.0722;
   const actual=wetApply({albedoLin:rgb,rough:.85},w,shelter,vertical,p);
   actual.albedoLin.forEach((v,i)=>eps(v,l+(a[i]-l)*(1+(sat-1)*t)));eps(actual.rough,.85+(rough-.85)*t);
  }
 }
});
test('XB3 trim: measured bounds win and inset scales with loaded size',()=>{
 const row={srcH:2048,loadedH:512,strips:[{v0:.2,v1:.4}],measuredStrips:[{v0:.21,v1:.39}]};
 eps(stripUV(row,0,0),.21+6/2048);eps(stripUV(row,0,1),.39-6/2048);
 const uv={array:new Float32Array([0,0,1,1]),itemSize:2,count:2,getY(i){return this.array[2*i+1];},setY(i,v){this.array[2*i+1]=v;}};remapGeometryV({getAttribute:()=>uv},row,0);eps(uv.array[1],stripUV(row,0,0));assert.equal(uv.needsUpdate,true);assert.throws(()=>stripUV(row,2,.5));
});
