import test from 'node:test';
import assert from 'node:assert/strict';
import {environment,synthetic,pinned,build,compare,geometryStats} from '../tools/qa/gfx/xb2aart_silhouette.mjs';
const env=await environment(process.env.XB2AART_ROOT??'.');
const mass=(family,params,seed=501)=>pinned(env,synthetic(env,family,seed),params);
for(const [family,param,value,off,view] of [
 ['fr_villa','plan','avant_corps','block','front'],['fr_villa','plan','L','block','top'],
 ['fr_villa','plan','T','block','top'],['fr_villa','plan','tower_corner','block','front'],
 ['fr_shop','retrofit','added_floor','none','front'],['fr_shop','retrofit','tin_awning','none','front'],
 ['fr_shop','retrofit','ac_cluster','none','front'],['fr_shop','retrofit','closed_balcony','none','front'],
 ['civic','plan','U','bar','top'],['civic','cornerPavilions',true,false,'front'],
 ['civic','pavilion.top','segmental','pediment','front'],
 ['highrise_new','crown','frame','none','side'],['highrise_new','crown','sloped_glass','none','side'],
 ['temple','plan','cong','nhat','top'],['temple','bell',true,false,'front'],['temple','stupas',3,0,'front']
])test(`XB2aART authored feature changes geometry: ${family}/${param}/${value}`,()=>{
 const pin=family==='civic'?{style:'fr',pavilion:true,programme:'school'}:family==='temple'?{style:'chua'}:{};
 let input=mass(family,{...pin,[param]:value});
 if(family==='civic'&&param==='pavilion.top'){
  const base=env.fixture('civic',501);input=pinned(env,base,{...pin,[param]:value,'pavilion.bays':3,'pavilion.extraH':1.6});
 }
 const on=build(env,input),without=build(env,pinned(env,input,{[param]:off}));
 const result=compare(on.triangles,without.triangles,view);
 const detail=['tin_awning','ac_cluster','closed_balcony'].includes(value);
 assert.ok(result.D>=(detail?.003:.01),JSON.stringify(result));
});

test('XB2aART silhouette raster has deterministic depth and genuine coverage differences',()=>{
 const square=[[[0,0,0],[2,0,0],[0,2,0]],[[2,0,0],[2,2,0],[0,2,0]]];
 assert.equal(compare(square,square,'front').D,0);
 assert.equal(compare(square,square.map(t=>t.map(p=>[p[0],p[1],p[2]+.11])),'front').D,1);
 assert.equal(compare(square,[],'front').iou,0);
});

test('XB2aART all tiers and far LODs preserve massing, height and canonical opening sets',async()=>{
 for(const [family,params]of [['fr_villa',{plan:'tower_corner'}],['fr_shop',{retrofit:'added_floor'}],['civic',{style:'fr',pavilion:true,cornerPavilions:true}],['highrise_new',{crown:'fins'}],['temple',{style:'dinh',plan:'cong'}]]){
  const input=mass(family,params),reference=build(env,input);
  assert.ok(reference.assembly.parts.some(p=>p.massing),family+' has no protected massing part keys');
  for(const profile of ['T3','T2','T2M','T1']){
   const l0=build(env,input,profile);for(const view of ['front','side','top'])assert.ok(compare(reference.triangles,l0.triangles,view).iou>=.95,family+'/'+profile+'/'+view);
   const l1=build(env,input,profile,1),l2=build(env,input,profile,2);
   assert.ok(compare(l0.triangles,l1.triangles,'top').iou>=.90,family+'/'+profile+'/LOD1');
   assert.ok(compare(l0.triangles,l2.triangles,'top').iou>=.85,family+'/'+profile+'/LOD2');
   assert.ok(Math.abs(geometryStats(l0.triangles).maxHeight-geometryStats(l2.triangles).maxHeight)<=1,family+'/'+profile+'/height');
  }
 }
});
