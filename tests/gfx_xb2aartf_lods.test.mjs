import test from 'node:test';
import assert from 'node:assert/strict';
import {environment,synthetic,pinned,build,compare} from '../tools/qa/gfx/xb2aart_silhouette.mjs';
const env=await environment(process.env.XB2AART_ROOT??'.');

test('XB2aARTF distant masses use one chunk per existing pool and preserve coverage',()=>{
 for(const [family,params] of [['fr_shop',{retrofit:'added_floor'}],['fr_villa',{plan:'tower_corner'}],
  ['civic',{plan:'U',style:'fr',pavilion:true}],['highrise_new',{crown:'frame',corner:'solid'}],
  ['temple',{style:'chua',plan:'cong',stupas:3}]]){
  const input=pinned(env,synthetic(env,family,501),params);
  for(const profile of ['T3','T2M','T1','T0']){
   const source=build(env,input,profile==='T0'?'T1':profile);
   for(const lod of [1,2]){
    const reduced=build(env,input,profile,lod),chunks=reduced.built.chunks;
    assert.equal(new Set(chunks.map(c=>c.poolKey+'/'+c.kind)).size,chunks.length,family+'/'+profile+'/'+lod);
    assert.equal(reduced.built.tris,chunks.reduce((n,c)=>n+c.index.length/3,0));
    assert.ok(compare(source.triangles,reduced.triangles,'top').iou>=(lod===1?.9:.85),family+'/'+profile+'/'+lod);
    for(const c of chunks){assert.ok(c.positions.every(Number.isFinite));assert.ok(c.index.every(v=>v<c.positions.length/3));}
   }
  }
 }
});

test('XB2aARTF shared material chunks retain every facade patch and live window identity',()=>{
 const input=pinned(env,synthetic(env,'fr_shop',501),{retrofit:'added_floor'}),source=build(env,input),far=build(env,input,'T3',1);
 const cells=far.built.chunks.flatMap(c=>c.cardFaces??[]).flatMap(f=>f.cells),key=c=>[c.hash,c.floor,c.bay,...c.night,...c.glow].join(':');
 assert.deepEqual([...new Set(cells.map(key))].sort(),[...new Set(env.cardWindowCells(input,{profile:'T3',catalog:env.catalog,assembly:source.assembly}).map(key))].sort());
 for(const c of far.built.chunks.filter(c=>c.kind==='card'))for(let v=0;v<c.positions.length/3;v++){
  const face=-c.cardMetric[v*4]-1;assert.ok(Number.isInteger(face)&&face>=0&&face<c.cardFaces.length);
  for(const p of c.cardFaces[face].patches)assert.ok(p.bank>=0&&p.bank<c.cardSets.length);
 }
});
