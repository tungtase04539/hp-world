import test from 'node:test';
import assert from 'node:assert/strict';
import {environment,synthetic,pinned,build,raster} from '../tools/qa/gfx/xb2aart_silhouette.mjs';
const env=await environment(process.env.XB2AART_ROOT??'.');

test('XB2aARTF tower_corner roof covers the footprint within 0.05 m on T3 through T1',()=>{
 for(const roof of ['hip','cross_gable'])for(const profile of ['T3','T2','T2M','T1']){
  const input=pinned(env,synthetic(env,'fr_villa',501),{plan:'tower_corner',roof}),b=build(env,input,profile),triangles=[];
  for(const c of b.built.chunks)for(let t=0;t<c.index.length;t+=3){
   const ids=Array.from(c.index.slice(t,t+3));
   if(ids.every(v=>c.normals[v*3+1]>.01)&&ids.every(v=>c.positions[v*3+1]>input.lay.eave-.01))
    triangles.push(ids.map(v=>Array.from(c.positions.slice(v*3,v*3+3))));
  }
  const r=raster(triangles,'top',{resolution:.025});let sampled=0;
  for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
   const px=(r.lo[0]+x+.5)*r.resolution,pz=(r.lo[1]+y+.5)*r.resolution;
   if(px<=.05||px>=17.95||pz<=.05||pz>=17.95)continue;
   sampled++;assert.ok(Number.isFinite(r.depth[y*r.width+x]),roof+'/'+profile+' hole at '+px+','+pz);
  }
  assert.ok(sampled>500000);
 }
});

test('XB2aARTF tower_corner street gable closes the visible roof edge with outward faces',()=>{
 for(const profile of ['T3','T2','T2M','T1']){
  const input=pinned(env,synthetic(env,'fr_villa',501),{plan:'tower_corner'}),b=build(env,input,profile),triangles=[];
  for(const c of b.built.chunks)for(let t=0;t<c.index.length;t+=3){
   const ids=Array.from(c.index.slice(t,t+3));
   if(ids.every(v=>c.normals[v*3+2]<-.9)&&ids.every(v=>Math.abs(c.positions[v*3+2])<.01))
    triangles.push(ids.map(v=>Array.from(c.positions.slice(v*3,v*3+3))));
  }
  const r=raster(triangles,'front',{resolution:.025}),rise=9*Math.tan(input.params.roofPitch*Math.PI/180);
  for(let x=3.1;x<17.9;x+=.05){
   const top=input.lay.eave+.08+rise*(1-Math.abs(x-9)/9);
   for(let y=input.lay.eave+.1;y<top-.05;y+=.05){
    const column=Math.floor(x/r.resolution)-r.lo[0],row=Math.floor(y/r.resolution)-r.lo[1];
    assert.ok(column>=0&&column<r.width&&row>=0&&row<r.height&&Number.isFinite(r.depth[row*r.width+column]),profile+' exposed sky at '+x+','+y);
   }
  }
 }
});
