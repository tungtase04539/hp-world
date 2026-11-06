import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { convertLandmarkBuffers } from '../js/gfx/lm/convert.js';
const frame={ox:10,oz:20,th:0,y0:2};
const bucket=(key='kit:stucco',bk='core',f=frame)=>({key,mk:key.split(':')[1],bk,frame:f,nearR:200,
 p:[0,0,0,2,0,0,0,2,0],n:[0,0,1,0,0,1,0,0,1],c:[.2,.3,.4,.4,.5,.6,.6,.7,.8],u:[0,0,.5,0,0,.5],i:[0,1,2]});
const desc={v:1,profile:'T3',catalogSha:'test',rows:{'kit:stucco':{row:'XD5/wall_plaster_white_c',pool:'albedo:512x512',kind:'opaque',layer:7,typLin:[.5,.25,.2],tile:4}}};
const triangles=bufs=>bufs.flatMap(b=>Array.from({length:b.i.length/3},(_,t)=>Array.from(b.i.slice(t*3,t*3+3)).map(i=>Array.from(b.p.slice(i*3,i*3+3))).flat().join(','))).sort();
test('XB9 conversion preserves triangles, paint/AO tint and metres with explicit aux',()=>{
 const src=[bucket(),bucket('kit:flat')],r=convertLandmarkBuffers(src,desc);
 assert.equal(r.buffers[0],src[1]);assert.equal(r.gfx.length,1);const g=r.gfx[0];
 assert.deepEqual(triangles([...r.buffers,...r.gfx]),triangles(src));
 assert.deepEqual(Array.from(g.u),[0,0,2,0,0,2]);assert.equal(g.l[0],7);
 assert.ok(Math.abs(g.t[0]-.4)<1e-6);assert.ok(Math.abs(g.t[1]-1.2)<1e-6);assert.ok(Math.abs(g.t[2]-2)<1e-6);
 assert.deepEqual(Array.from(g.a.slice(0,4)),[0,2,0,0]);assert.equal(g.bk,'core');
 assert.equal(r.converted.tris,1);assert.equal(r.converted.verts,3);assert.ok(r.addedBytes>0);
 assert.deepEqual(src[0].c,bucket().c,'does not mutate source colours');
});
test('XB9 groups share pools/programs and preserve near farHide tuples',()=>{
 const src=[bucket(),bucket(),bucket('kit:stucco','near'),bucket('kit:stucco','near'),bucket('kit:stucco','near',{...frame,ox:99})];
 const r=convertLandmarkBuffers(src,desc);assert.equal(r.gfx.length,3);assert.ok(r.gfx.length<=src.length);
 assert.deepEqual(triangles(r.gfx),triangles(src));assert.equal(r.gfx.filter(g=>g.bk==='near').length,2);
 assert.equal(r.gfx.find(g=>g.bk==='core').i[3],3,'indices rebased');
});
test('XB9 disabled conversion returns the original buffers and no extra attributes',()=>{
 const src=[bucket()];const r=convertLandmarkBuffers(src,null);assert.equal(r.buffers,src);assert.deepEqual(r.gfx,[]);
});
test('XB9 rejects descriptors with unresolved slots and invalid tint denominators',()=>{
 for(const change of [{layer:null},{layer:-1},{typLin:[0,.2,.3]},{tile:0}])assert.throws(()=>convertLandmarkBuffers([bucket()],{...desc,rows:{'kit:stucco':{...desc.rows['kit:stucco'],...change}}}));
});
test('XB9 local fallback removes only selected buckets before legacy flush and uses the same converter',async()=>{
 const {Builder,materialTile}=await import('../js/lm/kit.js');
 const THREE=await import('../lib/three.module.js');
 const B=new Builder(frame);B.mat('stucco').color(0xe6c97e).box(0,0,0,2,3,1);B.mat('flat').box(2,0,0,1,1,1);
 const original=[...B.bufs.values()].map(b=>({...b,key:'kit:'+b.mk,frame:B.f,nearR:B.nearR})),tris=B.tris;
 const raw=[];for(const [key,b] of B.bufs)if(b.mk==='stucco'){raw.push({...b,key:'kit:stucco',frame:B.f,nearR:B.nearR});B.bufs.delete(key);}
 const descriptor={...desc,rows:{'kit:stucco':{...desc.rows['kit:stucco'],tile:materialTile('stucco')}}};
 const converted=convertLandmarkBuffers(raw,descriptor),legacy=B.flush(new THREE.Group(),'lmp_local');
 assert.equal(legacy.tris,tris,'builder triangle accounting retains the converted buckets');
 const remaining=legacy.meshes.map(m=>({p:m.geometry.attributes.position.array,i:m.geometry.index.array}));
 assert.deepEqual(triangles([...remaining,...converted.gfx]),triangles(original));
 assert.deepEqual(legacy.calls,['flat|core']);
});
