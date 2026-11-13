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

const shotTarget = new URL('../tools/qa/gfx/ring_cards_shot.mjs', import.meta.url);
const shot = await import(shotTarget.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === shotTarget.href) return {};
  throw error;
});
test('RCARDF skips overflowing faces, dedupes, and takes the next candidate in the same class',async()=>{
  assert.equal(typeof shot.selectShotPairs,'function','RCARDF candidate selection missing');
  const bad={key:'5,-4',projectedChangedPixels:900,faceCapViolations:[{cell:'5,-4',chunk:1,face:10,materials:306}]};
  const a={key:'a',projectedChangedPixels:800},b={key:'b',projectedChangedPixels:700},calls=[];
  const classes=[{reason:'largest-visible-changed-area-1',candidates:[bad,a,b]},{reason:'most-lod1-buildings',candidates:[bad,a,b]}];
  const result=await shot.selectShotPairs(classes,async c=>{calls.push(c.key);return {diff:{changedPixels:8,changedShare:.008,meanAbsDiff:.04}};});
  assert.deepEqual(calls,['a','b']);assert.deepEqual(result.pairs.map(p=>[p.key,p.reason]),[['a',classes[0].reason],['b',classes[1].reason]]);
  assert.equal(result.skippedCandidates.length,1);assert.equal(result.skippedCandidates[0].reason,'FACE_TABLE_LIMIT');
  assert.equal(result.skippedCandidates[0].cell,'5,-4');assert.equal(result.skippedCandidates[0].rects,306);
  assert.deepEqual(result.missingClasses,[]);
});
test('RCARDF rejects measured zero change, including the most-buildings class, before accepting a pair',async()=>{
  assert.equal(typeof shot.selectShotPairs,'function','RCARDF candidate selection missing');
  const noPatch={key:'boxes',projectedChangedPixels:0},hidden={key:'hidden',projectedChangedPixels:100},visible={key:'visible',projectedChangedPixels:20},calls=[];
  const result=await shot.selectShotPairs([{reason:'most-lod1-buildings',candidates:[noPatch,hidden,visible]}],async c=>{
    calls.push(c.key);return {diff:{changedPixels:c===hidden?0:2,changedShare:c===hidden?0:.002,meanAbsDiff:c===hidden?0:.01}};
  });
  assert.deepEqual(calls,['hidden','visible']);assert.equal(result.pairs.length,1);assert.equal(result.pairs[0].key,'visible');
  assert.deepEqual(result.skippedCandidates.map(c=>c.reason),['ZERO_PROJECTED_CHANGE','ZERO_CHANGE']);
  assert.equal(result.skippedCandidates[1].diff.changedShare,0);
  const exhausted=await shot.selectShotPairs([{reason:'most-lod1-buildings',candidates:[noPatch]}],()=>assert.fail('must not render unchanging boxes'));
  assert.equal(exhausted.pairs.length,0);assert.deepEqual(exhausted.missingClasses,['most-lod1-buildings']);
});
test('RCARDF ranks projected changed patches and preserves tiny differences in the sheet heatmap',()=>{
  assert.equal(typeof shot.rankShotCandidates,'function','RCARDF projected ranking missing');
  const a={key:'large-source-area',visibleChangedAreaM2:1000,projectedChangedPixels:20,lod1Buildings:2};
  const b={key:'large-projection',visibleChangedAreaM2:100,projectedChangedPixels:200,lod1Buildings:3};
  assert.equal(shot.rankShotCandidates([a,b])[0].candidates[0],b);
  const before={width:2,height:2,data:Buffer.from([0,0,0,255,0,0,0,255,0,0,0,255,0,0,0,255])};
  const after={...before,data:Buffer.from(before.data)};after.data[12]=4;
  const sheet=shot.contactSheet([[before,after]]),decoded=shot.decodeShotPng(sheet);
  assert.equal(decoded.width,3);assert.equal(decoded.height,1);
  assert.ok(decoded.data[8]>=96,'a changed pixel outside the nearest-neighbour sample must survive max pooling');
  assert.ok(decoded.data[8]>decoded.data[10],'heatmap is warm, not an unchanged dark pixel');
});
test('RCARDF aims at a remapped face and excludes the larger unchanged front',()=>{
  assert.equal(typeof shot.changedFaceView,'function','RCARDF changed-face camera missing');
  const focus={id:'building',groundY:0},quad=(x0,z0,x1,z1)=>[x0,0,z0,x1,0,z1,x1,10,z1,x0,10,z0];
  const chunk={kind:'card',positions:new Float32Array([...quad(0,0,100,0),...quad(0,10,0,0)]),
    normals:new Float32Array([...Array(4).fill([0,0,1]).flat(),...Array(4).fill([-1,0,0]).flat()]),
    cardUV:new Float32Array([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1]),
    cardMetric:new Float32Array([...Array(4).fill([-1,10,0,0]).flat(),...Array(4).fill([-2,10,0,0]).flat()]),kitBld:new Float32Array(8).fill(5),
    cardFaces:[{patches:[{rect:[0,0,1,1]}]},{patches:[{rect:[0,0,1,1]}]}]};
  const row={key:'cell',focus,buildings:[focus],patchKeys:[[['same'],['changed']]]},cell={kit:{plan:[{id:'building',fadeIndex:1}],lod1:{entries:[{chunks:[chunk]}]}}};
  const mapping=new Map([['same',{groupChanged:false}],['changed',{groupChanged:true}]]),view=shot.changedFaceView(row,cell,mapping);
  assert.equal(view.focusFace.face,1);assert.deepEqual(view.camera.faceNormal,[-1,0,0]);assert.equal(view.camera.position[0],-45);
  assert.equal(view.focusFace.changedPatches,1);assert.ok(view.projectedChangedPixels>0);
  mapping.get('changed').groupChanged=false;assert.equal(shot.changedFaceView(row,cell,mapping),null);
});
