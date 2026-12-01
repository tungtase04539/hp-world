import test from 'node:test';
import assert from 'node:assert/strict';
import {packLod1Entries,mergeLod1Cells,emptyChunk,appendQuad,finishChunk} from '../js/gfx/kits/lod1.js';

const chunk=sets=>({kind:'card',poolKey:'kitcard:'+sets.join('|'),cardSets:sets,uids:sets.map(s=>'KITCARD/'+s),positions:new Float32Array([1,2,3]),cardFaces:[{cells:[],patches:sets.map((key,bank)=>({key,bank,layer:bank+10}))}]});
test('XB2b cell packing shares four existing arrays and preserves addresses and buffers',()=>{
 const a=chunk(['a','b']),b=chunk(['b','c']),c=chunk(['d']),roof={kind:'opaque',poolKey:'roof'};
 const entries=[{rec:{cx:1,cz:1},chunks:[a,roof]},{rec:{cx:2,cz:1},chunks:[b,c]}],before=structuredClone(entries);
 const packed=packLod1Entries(entries),cards=packed.flatMap(e=>e.chunks).filter(c=>c.kind==='card');
 assert.deepEqual(entries,before);
 assert.equal(new Set(cards.map(c=>c.poolKey)).size,1);
 for(const [i,source]of [a,b,c].entries()){
  const actual=cards[i];
  assert.equal(actual.positions,source.positions);
  assert.ok(actual.cardSets.length<=4);
  for(const patch of actual.cardFaces[0].patches)assert.equal(actual.cardSets[patch.bank],patch.key);
  assert.deepEqual(actual.cardFaces[0].patches.map(p=>p.layer),source.cardFaces[0].patches.map(p=>p.layer));
 }
 assert.equal(packed[0].chunks[1],roof);
 assert.deepEqual(packLod1Entries(entries),packed);
});

test('XB2b cell packing keeps binding limits and cell boundaries, including negatives',()=>{
 const entries=[{rec:{cx:1,cz:1},chunks:[chunk(['a','b','c','d']),chunk(['a','e'])]},{rec:{cx:-1,cz:1},chunks:[chunk(['z'])]}];
 const packed=packLod1Entries(entries),first=packed[0].chunks;
 assert.notEqual(first[0].poolKey,first[1].poolKey);
 assert.deepEqual(packed[1].chunks[0].cardSets,['z']);
 assert.ok(packed.flatMap(e=>e.chunks).every(c=>c.cardSets.length<=4));
 assert.deepEqual(packLod1Entries(entries.map(e=>({...e,chunks:[...e.chunks].reverse()}))).map(e=>e.chunks.map(c=>c.poolKey).sort()),packed.map(e=>e.chunks.map(c=>c.poolKey).sort()));
});

test('XB2b merged LOD1 cell keeps window face addresses, building fade ids and material slots',()=>{
 const create=(set,encoded,x)=>{
  const c=emptyChunk('kitcard:'+set,'card');c.uids=['KITCARD/'+set];c.cardSets=[set];c.cardFaces=[{metric:[1,1,0,0],cells:[{key:'window:'+encoded}],patches:[{bank:0,layer:7}]}];
  appendQuad(c,[[x,0,0],[x+1,0,0],[x+1,1,0],[x,1,0]],[0,0,1],{encoded,metric:[-1,1,0,0]});return finishChunk(c);
 };
 const entries=[{id:'a',rec:{cx:1,cz:1},chunks:[create('a',5,0)]},{id:'b',rec:{cx:2,cz:1},chunks:[create('b',9,2)]}];
 const before=structuredClone(entries),merged=mergeLod1Cells(entries);
 assert.deepEqual(entries,before);
 assert.equal(merged.length,1);
 const c=merged[0].chunk;
 assert.equal(c.tris,4);
 assert.deepEqual([...new Set(c.kitBld)],[5,9]);
 assert.deepEqual(c.cardFaces.map(f=>f.cells[0].key),['window:5','window:9']);
 assert.equal(c.cardMetric[0],-1);assert.equal(c.cardMetric[16],-2);
 assert.ok(c.index.slice(6).every(i=>i>=4));
 for(const face of c.cardFaces)for(const p of face.patches)assert.equal(c.cardSets[p.bank],face.cells[0].key==='window:5'?'a':'b');
 assert.deepEqual(mergeLod1Cells(entries),merged);
 assert.equal(mergeLod1Cells([...entries,{id:'edge',rec:{cx:-1,cz:1},chunks:[create('a',13,-2)]}]).length,2);
});
