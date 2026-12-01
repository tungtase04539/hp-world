import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {fixture,families,catalog} from './fixtures/gfx_xb2a/inputs.mjs';
import {buildBuildingChunks} from '../js/gfx/kits/lod0.js';
import {kitCost} from '../tools/gfx/kit_cost.mjs';
test('XB2b LOD builders deterministic, complete and roof materials follow LOD0',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs'),{buildLod1Chunks}=await import('../js/gfx/kits/lod1.js'),{buildLod2Chunks}=await import('../js/gfx/kits/lod2.js');const inputs=families.map(f=>fixture(f)),cards=await planCards({inputs,materials:catalog});
 for(const input of inputs){const l0=buildBuildingChunks(input,{profile:'T3',catalog});for(const [build,level]of [[buildLod1Chunks,1],[buildLod2Chunks,2]]){const a=build(input,{profile:'T3',cards,catalog}),b=build(input,{profile:'T3',cards,catalog});assert.deepEqual(a,b);assert.ok(a.tris>0);for(const c of a.chunks){const n=c.positions.length/3;assert.equal(c.normals.length,n*3);assert.equal(c.colors.length,n*3);assert.equal(c.gfxTint.length,n*3);assert.equal(c.gfxAux.length,n*4);assert.equal(c.gfxMat.length,n);assert.equal(c.kitBld.length,n);assert.ok([...c.kitBld].every(k=>k===4*(input.rec.index+1)+level));assert.equal(c.tris,c.index.length/3);if(level===1&&c.kind==='opaque'&&c.kitSurface!=='silhouette')for(const id of c.uids)assert.ok(l0.chunks.some(ch=>ch.uids.includes(id)),input.kitRaw.family+'/'+id);}}
 }
});
test('XB2b party wall clipped to touching neighbour eave',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs'),{buildLod1Chunks}=await import('../js/gfx/kits/lod1.js');const input=fixture('tube_old');input.rec.edgeRoles[1]='party';input.lay.edges[1].role='party';input.lay.edges[1].bays=[];input.rec.partyEaves={1:input.lay.eave};const cards=await planCards({inputs:[input],materials:catalog});const a=buildLod1Chunks(input,{profile:'T3',cards,catalog});assert.equal(a.walls.filter(w=>w.edge===1).length,0);input.rec.partyEaves[1]=5;const b=buildLod1Chunks(input,{profile:'T3',cards,catalog});assert.ok(b.walls.some(w=>w.edge===1&&w.bottom===5));
});
test('XB2b worker-thread equality',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs'),{buildLod1Chunks}=await import('../js/gfx/kits/lod1.js');const input=fixture('fr_shop'),cards=await planCards({inputs:[input],materials:catalog}),options={profile:'T2',cards,catalog};const actual=await new Promise((resolve,reject)=>{const w=new Worker(new URL('./fixtures/gfx_xb2b/worker.mjs',import.meta.url),{workerData:{input,options}});w.once('message',resolve);w.once('error',reject);});assert.deepEqual(actual,buildLod1Chunks(input,options));
});
test('XB2b cost extension preserves the explicit LOD0 path',async()=>{
 const entries=[{cx:10,cz:0,cell:[0,0],chunks:[{poolKey:'p',kind:'opaque',tris:10,bytes:100}]}],views=[{id:'test',x:0,z:0}];const a=await kitCost({profile:'T1',entries,views}),b=await kitCost({profile:'T1',entries,views,includeLods:true,lodEntries:[]});assert.deepEqual(a.views,b.lod0.views);assert.equal(b.views[0].trisTotal,a.views[0].trisTotal);
});
test('XB2b T0 combined cost enforces total-scene limits and retains radius options',async()=>{
 const chunk={poolKey:'plain',kind:'opaque',tris:500001,bytes:1};
 const lod={tris:chunk.tris,bytes:1,chunks:[chunk]};
 const entry={id:'cost-limit',family:'tube_old',cx:1000,cz:0,bbox:{min:[999,0,-1],max:[1001,10,1]},lods:[lod,lod]};
 const result=await kitCost({profile:'T0',entries:[],views:[{id:'test',x:0,z:0}],includeLods:true,lodEntries:[entry]});
 assert.equal(result.limits.share,null);
 assert.ok(result.worstTris.trisTotal>result.limits.tris);
 assert.equal(result.ok,false);
 assert.ok(result.fitOption.ownerOptions.some(option=>'lod1RadiusM' in option));
 assert.ok(result.fitOption.ownerOptions.filter(option=>'fits' in option).every(option=>option.fits===false));
});

test('XB2b missing party measurement and explicit override follow the LOD0 contract',async()=>{
 const {cardSurfaces}=await import('../js/gfx/kits/cards.js');const input=fixture('tube_old');input.lay.edges[1].role='party';input.lay.edges[1].bays=[];delete input.rec.partyEaves;
 assert.ok(cardSurfaces(input,{catalog}).some(s=>s.edge===1&&s.y0===0));input.neighbours={1:{eave:input.lay.eave+1}};assert.ok(!cardSurfaces(input,{catalog}).some(s=>s.edge===1));
});
test('XB2b CITYX colour-only LOD2 record preserves roof colour and global fade identity',async()=>{
 const {buildLod2Chunks}=await import('../js/gfx/kits/lod2.js'),{paintLinear}=await import('../js/gfx/materials/tokens.js');const rec={footprint:[[0,0],[4,0],[4,10],[0,10]],eave:10,floors:3,baysPerFace:[1,0,0,0],roofForm:'flat',colours:{wall:'#c0b8a0',roof:'#7a6050'},seed:123,index:50001};
 const a=buildLod2Chunks(rec,{profile:'T1'});assert.ok(a.tris<=12);assert.ok(a.chunks[0].kitBld.every(v=>v===4*(rec.index+1)+2));const roof=paintLinear(rec.colours.roof);assert.ok(Array.from(a.chunks[0].gfxTint).some((v,i,all)=>i%3===0&&roof.every((x,j)=>Math.abs(x-all[i+j])<1e-6)));assert.deepEqual(a,buildLod2Chunks(rec,{profile:'T1'}));
 assert.throws(()=>buildLod2Chunks({...rec,index:undefined},{profile:'T1'}),/global index/);
});
