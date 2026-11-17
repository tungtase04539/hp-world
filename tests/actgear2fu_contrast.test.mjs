await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gitHas} from './helpers/env_gate.mjs';
const T=await import('three'),{mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
const base='ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b';
// This immutable dispatch is an offline geometry oracle, required rather than skipped.
assert.ok(gitHas(base+':js/hobby/rod_looks.js'),'ACTGEAR2FU requires its pinned dispatch Git object');
const read=ref=>ref?execFileSync('git',['show',ref+':js/hobby/rod_looks.js'],{encoding:'utf8',timeout:10000}):fs.readFileSync(new URL('../js/hobby/rod_looks.js',import.meta.url),'utf8');
const api=ref=>Function(read(ref).replace(/\bexport /g,'')+';return {paintRodLook,rodFittings,ROD_IDS};')();
const live=api(process.env.ACTGEAR2FU_SOURCE_REF),old=api(base);
function trace(paint,id){
 const fills=[],ops=[];let path=[];
 const c=new Proxy({
  createLinearGradient(){const stops=[];return {stops,addColorStop:(...v)=>stops.push(v)};},
  beginPath(){path=[];},moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},
  fill(){fills.push({color:c.fillStyle,path:path.slice()});},
  fillRect(x,y,w,h){fills.push({color:c.fillStyle,rect:[x,y,w,h]});},
 },{get:(o,k)=>o[k]??((...v)=>ops.push([k,...v])),set:(o,k,v)=>{ops.push([k,v]);o[k]=v;return true;}});
 paint(c,64,256,id);return JSON.parse(JSON.stringify({fills,ops}));
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const light=hex=>rgb(hex).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const rows=(fills,accept)=>new Set(fills.filter(f=>f.rect&&f.rect[0]===0&&f.rect[2]===64&&accept(f.color)).flatMap(f=>Array.from({length:f.rect[3]},(_,i)=>f.rect[1]+i))).size;
const area=p=>Math.abs(p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+a[0]*b[1]-b[0]*a[1];},0))/2;

test('ACTGEAR2FU lacquer and gold bands occupy enough shaft height to survive held-distance sampling',()=>{
 const red=trace(live.paintRodLook,'life2_rod_son').fills;
 assert.ok(rows(red,c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)&&rgb(c)[0]>rgb(c)[1]*1.8)>=112,'red bands cover at least 44% of the texture height');
 for(const id of ['life2_rod_mun','life2_rod_xacu'])assert.ok(rows(trace(live.paintRodLook,id).fills,c=>c==='#E3BE5A')>=24,id+' has broad bright gold bands');
});
test('ACTGEAR2FU pearl inlay covers the shaft with a high-value pattern and the cork grip is light',()=>{
 const pearl=trace(live.paintRodLook,'life2_rod_xacu').fills.filter(f=>f.path&&typeof f.color==='string'&&light(f.color)>.75);
 assert.ok(pearl.reduce((sum,f)=>sum+area(f.path),0)>=64*256*.25,'pearl area exceeds a quarter of the UV surface');
 const heights=pearl.flatMap(f=>f.path.map(p=>p[1]));assert.ok(Math.min(...heights)<=8&&Math.max(...heights)>=235,'inlay reaches both ends of the exposed shaft');
 const grip=trace(live.paintRodLook,'life2_rod_mun').fills.find(f=>f.rect&&f.rect[0]===0&&f.rect[1]===231&&f.rect[2]===64&&f.rect[3]===25);
 assert.ok(light(grip.color)>.55,'cork stays light against ebony');
});
test('ACTGEAR2FU brighter guide/reel metal retains fitting topology, axial placement and UVs at all tiers',()=>{
 for(const tier of [0,1,2,3])for(const id of live.ROD_IDS){
  const a=live.rodFittings(T,mergeGeometries,id,tier),b=old.rodFittings(T,mergeGeometries,id,tier);
  try{
   assert.equal(!!a,!!b);if(!a)continue;
   for(const key of ['uv'])assert.deepEqual(a.attributes[key].array,b.attributes[key].array,id+' '+key);
   const p=a.attributes.position,q=b.attributes.position;assert.equal(p.count,q.count);
   for(let i=0;i<p.count;i++)assert.equal(p.getY(i),q.getY(i),id+' fitting height');
   for(let i=0;i<a.attributes.normal.array.length;i++)assert.ok(Math.abs(a.attributes.normal.array[i]-b.attributes.normal.array[i])<1e-6,id+' normal');
   if(id==='life2_rod_soi')assert.deepEqual(p.array,q.array,id+' guide/reel geometry');
   assert.deepEqual(a.index?.array,b.index?.array);
   if(id==='life2_rod_soi'){
    const c=a.attributes.color.array,values=[];for(let i=0;i<c.length;i+=3)values.push(c[i]*.2126+c[i+1]*.7152+c[i+2]*.0722);
    assert.ok(Math.max(...values)>.8,'guide and reel metal has a bright silver value');
   }
  }finally{a?.dispose();b?.dispose();}
 }
});
test('ACTGEAR2FU default and unknown rod painters keep the pinned base operations without text',()=>{
 for(const id of ['life2_rod',undefined,'unknown'])assert.deepEqual(trace(live.paintRodLook,id),trace(old.paintRodLook,id));
 for(const id of live.ROD_IDS)assert.ok(!trace(live.paintRodLook,id).ops.some(op=>/Text|Image/.test(op[0])));
});
test('ACTGEAR2FU beacon softens grazing faces with an alpha floor without adding geometry, textures or draws',()=>{
 const beacon=ref=>{
  const source=ref?execFileSync('git',['show',ref+':js/map2/route_beacon.js'],{encoding:'utf8',timeout:10000}):fs.readFileSync(new URL('../js/map2/route_beacon.js',import.meta.url),'utf8');
  return Function('THREE',source.replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'')+';return createRouteBeacon;')(T);
 };
 for(const tier of [0,1,2,3]){
  const a=beacon(process.env.ACTGEAR2FU_SOURCE_REF)(new T.Scene(),{tier}),b=beacon(base)(new T.Scene(),{tier});
  try{
   for(const key of ['position','normal','uv'])assert.deepEqual(a.mesh.geometry.attributes[key].array,b.mesh.geometry.attributes[key].array);
   assert.deepEqual(a.mesh.geometry.index.array,b.mesh.geometry.index.array);
   assert.equal(a.mesh.material.alphaMap.image.width,b.mesh.material.alphaMap.image.width);
   assert.equal(a.mesh.material.alphaMap.image.height,b.mesh.material.alphaMap.image.height);
   assert.equal(a.mesh.material.forceSinglePass,true);assert.equal(a.mesh.material.depthWrite,false);
   const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <alphamap_fragment>'};a.mesh.material.onBeforeCompile(shader);
   assert.match(shader.vertexShader,/normalMatrix\*normal/);assert.match(shader.fragmentShader,/diffuseColor.a\*=mix\(0.35,1.0,pow\(vBeaconFacing,3.0\)\)/);
  }finally{a.destroy();b.destroy();}
 }
});
