import test from 'node:test';
import assert from 'node:assert/strict';
const target = new URL('../tools/gfx/ring_cards.mjs', import.meta.url);
const m = await import(target.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === target.href) return {};
  throw error;
});
const key = x => JSON.stringify(['family','style','wall','window','bayKind','storey','closure','age'].map(f => x[f]));
const layer = (overrides = {}) => {
  const x = {family:'tube',style:'plain',wall:'paint',window:'one',bayKind:'window',storey:'ground',closure:'',age:'',wallClass:'plaster',albedo:[.8,.7,.6],windowRects:[[.2,.2,.6,.6]],tint:false,wet:{id:'dry'},rough:.8,insetScaleM:.5,bayWidthM:3,storeyHeightM:3,...overrides};
  return {...x,key:key(x)};
};
const catalog = (...layers) => ({sets:layers.map((l,i)=>({id:'set'+i,widthM:l.bayWidthM,heightM:l.storeyHeightM,layers:[{...l,layer:0}]}))});

test('RS5 nearest is exact for a core key', () => {
  assert.equal(typeof m.nearestCoreKey,'function','RS5 nearestCoreKey missing');
  const l=layer(),r=m.nearestCoreKey(l,m.coreIndex(catalog(l)));
  assert.equal(r.to,l.key);assert.equal(r.exact,true);assert.equal(r.cost[0],0);
});
test('RS5 nearest requires a family and reports no-family',()=>{
  assert.equal(typeof m.nearestCoreKey,'function','RS5 nearestCoreKey missing');
  assert.deepEqual(m.nearestCoreKey(layer({family:'absent'}),m.coreIndex(catalog(layer()))),{to:null,reason:'no-family'});
});
test('RS5 semantic weights precede group, aspect and colour',()=>{
  const source=layer({style:'ring'}),a=layer({style:'a'}),b=layer({wall:'other',style:'ring',bayWidthM:3});
  const r=m.nearestCoreKey(source,m.coreIndex(catalog(b,a)));
  assert.equal(r.to,a.key);assert.equal(r.cost[0],2);assert.equal(r.fields.style.same,false);
});
test('RS5 ties use fallback group, rounded aspect, rounded DeltaE, then key',()=>{
  assert.equal(typeof m.nearestCoreKey,'function','RS5 nearestCoreKey missing');
  const s=layer({style:'ring'}),a=layer({style:'a'}),b=layer({style:'b',tint:true});
  assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(b,a))).to,a.key);
  const c=layer({style:'c',bayWidthM:6});assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(c,a))).to,a.key);
  const near=layer({style:'b',albedo:[.79,.7,.6]}),far=layer({style:'a',albedo:[.3,.2,.1]});
  assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(far,near))).to,near.key);
  const z=layer({style:'z'});assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(z,a))).to,a.key);
  const tiny=layer({style:'0',bayWidthM:3.0001});assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(a,tiny))).to,tiny.key);
});
test('RS5 shop window decomposes plugin and the six other subfields with cap four',()=>{
  const shop=values=>layer({bayKind:'shop',window:JSON.stringify(values)}),s=shop(['p','c','a','s','k',0,false]);
  const a=shop(['p','c','a','s','k',1,false]),b=shop(['q','c','a','s','k',0,false]);
  assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(a,b))).to,a.key);
  assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(a))).cost[0],1);
  assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(b))).cost[0],2);
  const all=shop(['q','x','x','x','x',1,true]);assert.equal(m.nearestCoreKey(s,m.coreIndex(catalog(all))).cost[0],4);
});
test('RS5 weights are frozen with the agreed values',()=>{
  assert.ok(Object.isFrozen(m.NEAREST_WEIGHTS));assert.deepEqual(m.NEAREST_WEIGHTS,{wall:8,bayKind:4,window:4,storey:2,closure:2,style:2,age:1});
  assert.throws(()=>{m.NEAREST_WEIGHTS.wall=0;},TypeError);
});
test('RS5 histogram reconciles unique keys, wall area and buildings',()=>{
  const a=layer(),b=layer({style:'ring',areaM2:30,buildings:['b','c']}),idx=m.coreIndex(catalog(a));
  const rows=m.mapRingCards({layers:[{...a,areaM2:10,buildings:['a','b']},b],index:idx});
  const h=m.fieldHistogram(rows);
  assert.equal(rows.length,2);assert.equal(h.style.same.keys,1);assert.equal(h.style.different.keys,1);
  assert.equal(h.style.same.wallM2+h.style.different.wallM2,40);
  assert.equal(h.style.same.buildings+h.style.different.buildings,3);
  assert.equal(h.style.different.buildings,2);
  const withNoCards=m.fieldHistogram(rows,{buildings:['a','b','c','no-card-building']});
  assert.equal(withNoCards.style.same.buildings,2);assert.equal(withNoCards.style.different.buildings,2);
  assert.equal(h.wall.same.keys,2);assert.equal(h.family.different.keys,0);
  assert.equal(h.style.pairs[0].keys,1);assert.equal(h.deltaE.buckets.reduce((s,b)=>s+b.keys,0),2);
  for(const f of ['family','style','wall','window','bayKind','storey','closure','age','wallClass','deltaE','windowRects','tint','wet','rough','insetScaleM','aspect'])assert.equal(h[f].same.keys+h[f].different.keys,2,f);
});
test('RS5 remapChunk rewrites local banks without touching its input',()=>{
  const input={kind:'card',cardSets:['ring0'],cardFaces:[{patches:[{key:'a',bank:0,layer:9},{key:'b',bank:0,layer:2}]}],cardLayer:new Float32Array([9,2])};
  const original=structuredClone(input),mapping=new Map([['a',{to:'core-a'}],['b',{to:'core-b'}]]),addr=new Map([['core-a',{set:'core1',layer:3}],['core-b',{set:'core0',layer:4}]]);
  const r=m.remapChunk(input,mapping,addr);
  assert.deepEqual(input,original);assert.equal(r.overflow,false);assert.equal(r.banks,2);
  assert.deepEqual(r.chunk.cardSets,['core0','core1']);assert.deepEqual(r.chunk.cardFaces[0].patches.map(p=>[p.bank,p.layer]),[[1,3],[0,4]]);
  assert.deepEqual(m.remapChunk(input,[{key:'a',to:'core-a'},{key:'b',to:'core-b'}],addr),r);
});
test('RS5 remapChunk flags more than four banks and retains no-family addresses',()=>{
  assert.equal(typeof m.remapChunk,'function','RS5 remapChunk missing');
  const input={kind:'card',cardSets:['ring0'],cardFaces:[{patches:Array.from({length:5},(_,i)=>({key:'k'+i,bank:0,layer:i}))}]};
  const mapping=new Map(Array.from({length:5},(_,i)=>['k'+i,{to:'c'+i}])),addr=new Map(Array.from({length:5},(_,i)=>['c'+i,{set:'s'+i,layer:0}]));
  const original=structuredClone(input),r=m.remapChunk(input,mapping,addr);assert.equal(r.banks,5);assert.equal(r.overflow,true);assert.deepEqual(input,original);
  const missing=m.remapChunk(input,new Map(),addr);assert.deepEqual(missing.chunk.cardFaces,input.cardFaces);assert.deepEqual(missing.chunk.cardSets,input.cardSets);
  const shared=m.remapChunk(input,new Map(),new Map(Array.from({length:5},(_,i)=>['k'+i,{set:'residual-shared',layer:0}])));
  assert.equal(shared.banks,1);assert.equal(shared.overflow,false);assert.deepEqual(shared.chunk.cardSets,['residual-shared']);
});
test('RS5 mapping and histograms are deterministic under input reordering',()=>{
  const a=layer(),b=layer({style:'ring',areaM2:5}),c=layer({style:'z'});
  const one=m.mapRingCards({layers:[a,b],index:m.coreIndex(catalog(a,c))});
  const two=m.mapRingCards({layers:[b,a],index:m.coreIndex(catalog(c,a))});
  assert.deepEqual(one,two);assert.deepEqual(m.fieldHistogram(one),m.fieldHistogram(two));
  const duplicate={...b,areaM2:2,dimensions:{maxW:4,maxH:3}};
  assert.deepEqual(m.mapRingCards({layers:[b,duplicate],index:m.coreIndex(catalog(a))}),m.mapRingCards({layers:[duplicate,b],index:m.coreIndex(catalog(a))}));
});
