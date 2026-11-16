await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const {KITE_DESIGNS}=await import('../js/hobby/kite_design.js');
const {paintKiteSkin}=await import('../js/hobby/kite_paint.js');
const {createKiteMesh,animateKiteTail}=await import('../js/hobby/kite_mesh.js');
const ids=['giay','dk04','dk05','dk06','dk07','dk08'].map(s=>'life2_kite_'+s);
function paintTrace(size,d){const ops=[],c=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>ops.push([k,...args])),set:(o,k,v)=>{ops.push(['set',k,v]);o[k]=v;return true;}});paintKiteSkin(c,size,d);return ops;}
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const PAINT_HASHES={
  "life2_kite_giay/0": "d7270d8a9d8dc4f84f3b713b0b1a4ff09990717ce83ec4150fefae133a5d3bc8",
  "life2_kite_giay/1": "d7270d8a9d8dc4f84f3b713b0b1a4ff09990717ce83ec4150fefae133a5d3bc8",
  "life2_kite_giay/2": "d20db02652f51dca5e4ccc87032d79adbb0a10465ed8c379580538440a040539",
  "life2_kite_giay/3": "d20db02652f51dca5e4ccc87032d79adbb0a10465ed8c379580538440a040539",
  "life2_kite_dk04/0": "7fad7ca24b5630ece59d53b57a6c78cce6ef5efcf8a25e1828020cb200c11882",
  "life2_kite_dk04/1": "7fad7ca24b5630ece59d53b57a6c78cce6ef5efcf8a25e1828020cb200c11882",
  "life2_kite_dk04/2": "81d20e26ca18deadb1b35d7ac0b2646361e5f5358856563239833e938885d7ad",
  "life2_kite_dk04/3": "81d20e26ca18deadb1b35d7ac0b2646361e5f5358856563239833e938885d7ad",
  "life2_kite_dk05/0": "50d9988a45537418d39f4729b9946a372b683821b76557c7dd154f7aad5c120e",
  "life2_kite_dk05/1": "50d9988a45537418d39f4729b9946a372b683821b76557c7dd154f7aad5c120e",
  "life2_kite_dk05/2": "196aa69ba1bab8cf5a4b16e77dc67f5ff8cfe720180e73e27a1e477508f16cb3",
  "life2_kite_dk05/3": "196aa69ba1bab8cf5a4b16e77dc67f5ff8cfe720180e73e27a1e477508f16cb3",
  "life2_kite_dk06/0": "c24f1b39723cbce5a1a4d760d27a1b29923a08608472566d2a69c319f0022a73",
  "life2_kite_dk06/1": "c24f1b39723cbce5a1a4d760d27a1b29923a08608472566d2a69c319f0022a73",
  "life2_kite_dk06/2": "504aa68f390428ead1757c3c21ed8f99c72f985c6e7217259fd254fe66924fb5",
  "life2_kite_dk06/3": "504aa68f390428ead1757c3c21ed8f99c72f985c6e7217259fd254fe66924fb5",
  "life2_kite_dk07/0": "cbbfd0ab29a11efdfaf886f9b4d896dcb6b0c17b02a941436b77969bbda8634a",
  "life2_kite_dk07/1": "cbbfd0ab29a11efdfaf886f9b4d896dcb6b0c17b02a941436b77969bbda8634a",
  "life2_kite_dk07/2": "b3e54f504d59ff1d5299ff3aaa3af87faf1bb6711145fab3be87fe1379a4854d",
  "life2_kite_dk07/3": "b3e54f504d59ff1d5299ff3aaa3af87faf1bb6711145fab3be87fe1379a4854d",
  "life2_kite_dk08/0": "f423f2b00cecdcf3f5e85b9dea13f20df1caae7bd313e6874bd7833267a5241c",
  "life2_kite_dk08/1": "f423f2b00cecdcf3f5e85b9dea13f20df1caae7bd313e6874bd7833267a5241c",
  "life2_kite_dk08/2": "402300c6cec90797af4bb9e8996eee6130fd6fad2f9aaef1f98ab0d64044d70c",
  "life2_kite_dk08/3": "402300c6cec90797af4bb9e8996eee6130fd6fad2f9aaef1f98ab0d64044d70c"
};
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

test('ACTGEAR2 all new kite outlines are closed, clockwise, simple, sufficiently large UV polygons',()=>{
 for(const id of ids){const d=KITE_DESIGNS[id],p=d.outline;assert.ok(p.length>=24,id);assert.deepEqual(p[0],p.at(-1));assert.ok(p.every(v=>v.every(n=>Number.isFinite(n)&&n>=0&&n<=512)));
  let area=0;for(let i=0;i<p.length-1;i++)area+=p[i][0]*p[i+1][1]-p[i+1][0]*p[i][1];assert.ok(area/2>=512*512*.15,id+' area '+area/2);
  for(let i=0;i<p.length-1;i++)for(let j=i+2;j<p.length-1;j++){if(i===0&&j===p.length-2)continue;assert.ok(!(cross(p[i],p[i+1],p[j])*cross(p[i],p[i+1],p[j+1])<0&&cross(p[j],p[j+1],p[i])*cross(p[j],p[j+1],p[i+1])<0),id+' crossing '+i+'/'+j);}
 }
});
test('ACTGEAR2 procedural skins have pinned deterministic operations per id and tier with no writing or images',()=>{
 for(const id of ids)for(const tier of [0,1,2,3]){const size=tier>=2?512:256,ops=paintTrace(size,KITE_DESIGNS[id]);assert.equal(hash(ops),hash(paintTrace(size,KITE_DESIGNS[id])));assert.equal(hash(ops),PAINT_HASHES[id+'/'+tier]);assert.ok(!ops.some(op=>/Text|drawImage|Image/.test(op[0])));}
 const src=fs.readFileSync(new URL('../js/hobby/kite_paint.js',import.meta.url),'utf8');assert.doesNotMatch(src,/Math\.random|fillText|strokeText|drawImage|new Image/);
});
test('ACTGEAR2 six painted kites triangulate, animate paired short tails and dispose cleanly at every tier',async()=>{
 for(const id of ids)for(const tier of [0,1,2,3]){const k=await createKiteMesh(id,tier),g=k.geometry;
  try{assert.ok(g.index.count>0);assert.ok(g.attributes.position.array.every(Number.isFinite));assert.equal(k.map.image.width,tier>=2?512:256);assert.equal(k.tailIndices.length,id.endsWith('dk07')?68:34);
   const before=g.attributes.position.array.slice();animateKiteTail(k,1,4,false,12);assert.ok(g.attributes.position.array.every(Number.isFinite));assert.notDeepEqual(g.attributes.position.array,before);
   if(id.endsWith('dk07')){assert.equal(k.tailOffsets.length,68);assert.ok(k.tailOffsets[0]<0);assert.ok(k.tailOffsets[34]>0);assert.equal(k.tailU[0],k.tailU[34]);}
  }finally{g.dispose();k.material.dispose();k.map.dispose();}
 }
});
test('ACTGEAR2 new sail/tail colour contract and remote tint preserve the three originals',()=>{
 assert.deepEqual(KITE_DESIGNS.life2_kite_giay.colors,['#F4E9CF','#C8321E']);
 const s=fs.readFileSync(new URL('../js/hobby/kite_world.js',import.meta.url),'utf8');assert.match(s,/KITE_DESIGNS\[r.kite_id\]\?\.remote\?\?GEAR.kites.find/);
 for(const id of ['life2_kite_phuong','life2_kite_song','life2_kite_sao'])assert.equal(KITE_DESIGNS[id].remote,undefined);
});
