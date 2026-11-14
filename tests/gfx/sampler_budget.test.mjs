await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import '../fixtures/gsamp/probe_criterion.test.mjs';
import {publishedCellCaps,publishedCellProfiles,publicationCases,publishedCellFixture} from '../fixtures/gsamp/published_cells.mjs';
import {nearStreetFixture,frontCoverageFixtures} from '../fixtures/gsamp/near_street.mjs';
import {splitMetadataFixture,splitRayWitness,cellContains} from '../fixtures/gsamp/split_metadata.mjs';
const {buildProgram,computedBudget,disposeSystems,profiles,countStages,worker,lod1,createFacadeCardMaterial,buildLod2Chunks,fixture,families,kitCatalog,cardCatalog,createStreetPageArray,syncStreetPageArray,THREE,GFX2_NAMES}=await import('../fixtures/gsamp/sampler_programs.mjs');
const caps=await import('../../js/gfx/caps.js').catch(error=>{if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===new URL('../../js/gfx/caps.js',import.meta.url).href)return {};throw error;});
const {register}=await import('node:module');register('../fixtures/gsamp/runtime_loader.mjs',import.meta.url);
const budgetUrl=new URL('../../docs/gfx/sampler_budget.json',import.meta.url);
const oracle=JSON.parse(fs.readFileSync(new URL('../fixtures/gsamp/base_oracle.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const packetHash=value=>hash(JSON.stringify(value,(_,v)=>ArrayBuffer.isView(v)?{type:v.constructor.name,length:v.length,sha256:hash(Buffer.from(v.buffer,v.byteOffset,v.byteLength))}:v));
test('GSAMP card_T3 fragment samplers fit 16',()=>{
 const B=typeof caps.pickKitBanks==='function'?caps.pickKitBanks({frag:16,vert:16,combined:32},'T3',true):4;
 const count=buildProgram('card','T3',{banks:B||4}).counts;
 assert.ok(count.fragment <= 14, 'GSAMP card_T3 fragment ' + count.fragment + ' > 14');
});
test('GSAMP pickKitBanks exists',()=>assert.equal(typeof caps.pickKitBanks,'function'));
for(const [family,profile]of [['lod2','T3'],['card','T2'],['card','T1'],['street_lettering','T3']])test('GSAMP '+family+'_'+profile+' budget',()=>{
 const B=typeof caps.pickKitBanks==='function'?caps.pickKitBanks({frag:16,vert:16,combined:32},profile,true):4;
 const count=buildProgram(family,profile,{banks:B||4}).counts;assert.ok(count.fragment<=14,family+'_'+profile+' fragment '+count.fragment+' > 14');
});
test('GSAMP budget json matches real factories',()=>{
 const budget=computedBudget();if(process.argv.includes('--write'))fs.writeFileSync(budgetUrl,JSON.stringify(budget,null,2)+'\n');
 assert.deepEqual(JSON.parse(fs.readFileSync(budgetUrl)),budget);
 for(const profile of profiles){const B=caps.pickKitBanks({frag:16,vert:16,combined:32},profile,true);assert.ok([4,2,1].includes(B));for(const [family,rows]of Object.entries(budget.programs)){const c=rows[profile][B],exception=budget.fragmentExceptions[family]?.[profile],limit=exception?.limit??14;assert.ok(c.fragment<=limit,family+' '+profile+' fragment '+c.fragment+' > '+limit+(exception?' ('+exception.id+')':''));assert.ok(c.vertex<=16);assert.ok(c.combined<=32);}}
});
test('GSAMP named library exception is cap-exact and does not relax card headroom',()=>{
 const budget=JSON.parse(fs.readFileSync(budgetUrl));
 assert.deepEqual(Object.keys(budget.fragmentExceptions).sort(),['city_pbr','xb3_cut','xb3_opaque']);
 for(const family of ['xb3_opaque','xb3_cut','city_pbr'])for(const [profile,limit]of [['T3',16],['T2',15]]){
  assert.equal(budget.fragmentExceptions[family][profile].limit,limit);
  assert.equal(buildProgram(family,profile,{banks:1}).counts.fragment,limit,family+'/'+profile);
 }
 for(const family of ['card','lod2','street_lettering'])assert.equal(budget.fragmentExceptions[family],undefined);
});
test('GSAMP counter follows active branches and main call graph',()=>{
 assert.deepEqual(countStages({vertex:'void main(){}',fragment:'#define BANKS 1\nuniform sampler2D a;\nuniform sampler2D unused;\nvec4 dead(){return texture(unused,vec2(0));}\nvoid main(){\n#if BANKS > 1\nvec4 b=texture(unused,vec2(0));\n#else\nvec4 b=texture(a,vec2(0));\n#endif\n}'}),{vertex:0,fragment:1,combined:1});
 assert.equal(countStages('uniform sampler2D live;uniform sampler2D dead;vec4 a(){return texture(live,vec2(0));}vec4 b(){return texture(dead,vec2(0));}void main(){vec4 c=(0 == 0 ? a() : b());}'),1);
 assert.equal(countStages('uniform highp sampler2D a,b[2],dead;void main(){vec4 c=texture(a,vec2(0))+texture(b[1],vec2(0));}'),3);
});
test('GSAMP SwiftShader SPIR-V uses real translated image bindings in both counters',async()=>{
 const {stageSamplers}=await import('../../tools/qa/sampler_probe.mjs');
 // Exact Chrome 157 SwiftShader compile-time CubemapToCubeUV fragment dump.
 const source=fs.readFileSync(new URL('../fixtures/gsamp/swiftshader-cubemap.fragment.translated',import.meta.url),'utf8');
 assert.match(source,/0x07230203/);assert.equal(countStages(source),1);
 const sampled=stageSamplers(source);assert.equal(sampled.length,1);assert.equal(sampled[0].size,1);
 assert.equal(sampled[0].binding,0);assert.equal(sampled[0].descriptorSet,0);
 const gl={getExtension:()=>({getTranslatedShaderSource:s=>s}),getShaderSource:()=>{throw Error('translated source fallback');}};
 const runtime=caps.programSamplerStages(gl,{vertexShader:source,fragmentShader:source});
 assert.deepEqual([runtime.vertex,runtime.fragment,runtime.combined],[1,1,2]);
 assert.deepEqual(runtime.uniforms.fragment,sampled);
});
test('GSAMP SwiftShader SPIR-V counts descriptor arrays and names, excluding storage images and separate samplers',async()=>{
 const {stageSamplers}=await import('../../tools/qa/sampler_probe.mjs');
 const instruction=(op,...args)=>[(args.length+1)*65536+op,...args];
 // Resource-only SPIR-V type graph: three combined images, one sampled image,
 // an alias of the first binding, one storage image and one separate sampler.
 const words=[0x07230203,0x00010400,0,32,0,
  ...instruction(21,1,32,0),...instruction(43,1,2,3),
  ...instruction(25,3,1,1,0,0,0,1,0),...instruction(27,4,3),
  ...instruction(28,5,4,2),...instruction(32,6,0,5),...instruction(59,6,7,0),
  ...instruction(5,7,0x72614375,0x72724164,0x00007961),
  ...instruction(71,7,33,2),...instruction(71,7,34,1),
  ...instruction(32,8,0,3),...instruction(59,8,9,0),...instruction(71,9,33,3),...instruction(71,9,34,1),
  ...instruction(25,10,1,1,0,0,0,2,0),...instruction(32,11,0,10),...instruction(59,11,12,0),
  ...instruction(26,13),...instruction(32,14,0,13),...instruction(59,14,15,0),
  ...instruction(59,6,16,0),...instruction(71,16,33,2),...instruction(71,16,34,1)];
 const dump=values=>values.map(n=>'0x'+n.toString(16).padStart(8,'0')).join(',');
 const source=dump(words),sampled=stageSamplers(source);
 assert.equal(countStages(source),4);assert.deepEqual(sampled.map(row=>[row.name,row.size,row.descriptorSet,row.binding]),[['uCardArray',3,1,2],['spirv:9',1,1,3]]);
 const gl={getExtension:()=>null,getShaderSource:s=>s};
 assert.equal(caps.programSamplerStages(gl,{vertexShader:source,fragmentShader:source}).combined,8);
 const runtimeArray=dump([...words,...instruction(29,17,4),...instruction(32,18,0,17),...instruction(59,18,19,0)]);
 assert.throws(()=>countStages(runtimeArray),/Unbounded SPIR-V descriptor array/);
 assert.throws(()=>countStages(dump(words.slice(0,-1))),/Invalid SPIR-V instruction/);
 assert.throws(()=>countStages('0x07230203'),/Invalid SPIR-V header/);
});
test('GSAMP B=4 key identity and reduced-bank key separation',()=>{
 for(const profile of profiles)for(const family of ['card','lod2','kit_depth','kit_emit'])assert.equal(buildProgram(family,profile,{patches:false,banks:4}).key,oracle.keys[family+'_'+profile]);
 for(const family of ['card','lod2'])assert.notEqual(buildProgram(family,'T3',{patches:false,banks:2}).key,buildProgram(family,'T3',{patches:false,banks:4}).key);
});
test('GSAMP B=4 packets are byte-identical to pinned base for every kit, profile and LOD',()=>{
 for(const family of families)for(const profile of profiles)for(const op of ['lod0','lod1','lod2']){
  const input=fixture(family),request={op,profile,cell:'0,0',buildings:[input],catalog:kitCatalog,cards:cardCatalog,hour:12};
  assert.equal(packetHash(worker.buildKitRequest({...request,kitBanks:4})),oracle.packets[family+'/'+profile+'/'+op],family+'/'+profile+'/'+op);
 }
 const packet=worker.buildKitRequest({op:'lod1',profile:'T3',cell:'0,0',buildings:[fixture('tube_old')],catalog:kitCatalog,cards:cardCatalog,hour:12,kitBanks:2});assert.equal(packet.kitBanks,2);
});
test('GSAMP reduced banks bound both individual faces and packed cell unions',()=>{
 for(const banks of [2,1]){
  const entries=families.map(family=>{const input=fixture(family);const built=lod1.buildLod1Chunks(input,{profile:'T3',catalog:kitCatalog,cards:cardCatalog,banks});for(const c of built.chunks.filter(c=>c.kind==='card'))assert.ok(c.cardSets.length<=banks,family);return {rec:input.rec,chunks:built.chunks};});
  for(const g of lod1.mergeLod1Cells(entries,{banks}))if(g.kind==='card'){assert.ok(g.chunk.cardSets.length<=banks);assert.ok(g.chunk.poolKey.endsWith(':banks'+banks));}
 }
});
test('GSAMP split faces retain depth-projected windows, materials and displays across bank boundaries',()=>{
 let witnesses=0,maxMaterials=0;
 for(const profile of ['T3','T2M','T1']){
  const pairs=splitMetadataFixture(lod1,fixture('fr_shop'),{profile,catalog:kitCatalog,cards:cardCatalog});assert.ok(pairs.length>0,profile+' real one-bank face splits');
  for(const pair of pairs){
   const witness=splitRayWitness(pair);
   if(witness){
    witnesses++;const {cell,sample,depth,rayUV}=witness,hit=sample.map((v,i)=>v+rayUV[i]*depth);
    assert.equal(cellContains(cell,sample),false,'unprojected fragment lies outside the neighboring window');
    assert.equal(cellContains(cell,hit),true,'depth-projected ray reaches the neighboring window');
    assert.ok(pair.face.cells.some(candidate=>candidate.key===cell.key),profile+' retains projected neighboring window '+cell.key);
   }
   for(const kind of ['cells','materials','displays'])assert.deepEqual(pair.face[kind],pair.original[kind],profile+' original-domain '+kind);
   maxMaterials=Math.max(maxMaterials,pair.face.materials.length);assert.ok(pair.face.materials.length<=256,'authored material bound is unchanged');
  }
 }
 assert.ok(witnesses>0,'real nonzero-depth seam witnesses');assert.ok(maxMaterials>0,'real flat material candidates');
});
test('GSAMP HIGH1 published T2M/T1 card layers fit the retained banks',async()=>{
 const {fallbackPixels,cardAddress}=await import('../../js/gfx/kits/cards.js');
 const fallback=cardCatalog.published===false?fallbackPixels(cardCatalog):null;
 const address=key=>fallback?fallback.addresses.get(key):cardAddress(cardCatalog,key);
 for(const profile of publishedCellProfiles){
  const banks=caps.pickKitBanks(publishedCellCaps,profile,true);assert.equal(banks,2,profile+' retains its admitted profile and banks');
  let checked=0;
  for(const family of families){
   const packet=worker.buildKitRequest({op:'lod1',profile,kitBanks:banks,cell:'0,0',buildings:[fixture(family)],catalog:kitCatalog,cards:cardCatalog,hour:12});
   for(const {chunk}of packet.groups)if(chunk.kind==='card'){
    assert.ok(chunk.cardSets.length<=banks,profile+'/'+family+' retained bank count');
    for(const face of chunk.cardFaces)for(const patch of face.patches){
     const label=profile+'/'+family+'/'+patch.key,a=address(patch.key),set=chunk.cardSets[patch.bank];
     assert.ok(Number.isInteger(patch.bank)&&patch.bank>=0&&patch.bank<banks,label+' retained bank');
     assert.equal(set,a?.set,label+' exact source array');assert.equal(patch.layer,a?.layer,label+' exact source layer');
     const depth=fallback?fallback.sets[set]?.albedoA.depth:cardCatalog.sets.find(row=>row.id===set)?.layers.length;
     assert.ok(Number.isInteger(patch.layer)&&patch.layer>=0&&patch.layer<depth,label+' resident layer');checked++;
    }
   }
  }
  assert.ok(checked>0,profile+' exercised published card patches');
 }
});
test('GSAMP HIGH1 a previously published coarse cell retains pre-kit until nearby detail is available',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test');
 try{
  for(const profile of publishedCellProfiles)for(const row of publicationCases){
   const {entry,state}=publishedCellFixture(row),label=profile+'/'+row.name;state.profile=profile;state.kitBanks=caps.pickKitBanks(publishedCellCaps,profile,true);
   runtime.gsampSession(state);runtime.gsampStartFade(entry);
   if(row.expected===null){
    assert.equal(runtime.kitsSkip(entry.index),false,label+' keeps the pre-kit facade');
    assert.equal(state.coverageBytes[entry.index+1],0,label+' restores legacy coverage');
    assert.equal(runtime.gsampVisibleAt(entry,2),false,label+' hides the coarse shell');
    entry.available.add(row.desired);runtime.gsampStartFade(entry);
    assert.equal(runtime.kitsSkip(entry.index),true,label+' resumes replacement when detail arrives');
    assert.equal(state.coverageBytes[entry.index+1],255,label+' covers legacy only after detail arrives');
    assert.equal(entry.level,row.desired,label+' initializes the requested detail');
    assert.equal(runtime.gsampVisibleAt(entry,row.desired),true,label+' makes arriving detail visible');
   }else{
    assert.equal(runtime.kitsSkip(entry.index),true,label+' publishes available detail');
    assert.equal(state.coverageBytes[entry.index+1],255,label+' covers legacy once detail exists');
    assert.equal(entry.level,row.expected,label+' crosses a missing intermediate LOD safely');
    assert.equal(runtime.gsampVisibleAt(entry,2),false,label+' does not strand the coarse shell');
    assert.equal(runtime.gsampVisibleAt(entry,row.expected),true,label+' shows the retained detail');
   }
   assert.equal(state.profile,profile,label+' preserves profile');assert.equal(state.kitBanks,2,label+' preserves bank admission');
  }
 }finally{runtime.gsampSession(undefined);}
});
test('GSAMPFFUF two-bank near-street replacement preserves shell height and shopfront until complete publication',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test');
 try{
  for(const profile of publishedCellProfiles)for(const failure of ['lower shell','lower authored eave','lower facade below detached roof','card bank not published','unreferenced facade','missing street front','missing front bay']){
   const {entry,state,legacy}=nearStreetFixture({worker,fixture,catalog:kitCatalog,cards:cardCatalog,profile,failure});
   assert.equal(entry.rec.floors,3);assert.ok(legacy.height>10);assert.equal(legacy.shopfront,true,'fixture retains its pre-kit shopfront');
   runtime.gsampSession(state);runtime.gsampStartFade(entry);
   assert.equal(runtime.kitsSkip(entry.index),false,profile+'/'+failure+' retains full-height pre-kit shopfront');
   assert.equal(state.coverageBytes[entry.index+1],0,profile+'/'+failure+' leaves legacy coverage visible');
   assert.equal(runtime.gsampVisibleAt(entry,1),false,profile+'/'+failure+' does not draw an incomplete replacement');
   assert.equal(state.profile,profile);assert.equal(state.kitBanks,2);
  }
 }finally{runtime.gsampSession(undefined);}
});
test('GSAMPFFUF complete published one-bank and four-bank near-street facades still replace legacy',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test');
 try{
  for(const profile of ['T3','T2','T2M','T1'])for(const banks of [1,4]){
   const {entry,state}=nearStreetFixture({worker,fixture,catalog:kitCatalog,cards:cardCatalog,profile,banks});
   runtime.gsampSession(state);runtime.gsampStartFade(entry);
   assert.equal(runtime.kitsSkip(entry.index),true,profile+'/'+banks+' retains a complete published facade');
   assert.equal(state.coverageBytes[entry.index+1],255);assert.equal(runtime.gsampVisibleAt(entry,1),true);
   assert.equal(state.profile,profile);assert.equal(state.kitBanks,banks);
  }
 }finally{runtime.gsampSession(undefined);}
});

test('GSAMPFFUF invalid intermediate publication cannot strand or retain a stale fade target',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test');
 try{
  for(const {level,target,desired}of [{level:2,target:2,desired:0},{level:.25,target:1,desired:1}]){
   const {entry,state,input}=nearStreetFixture({worker,fixture,catalog:kitCatalog,cards:cardCatalog,profile:'T3',banks:1,failure:'card bank not published'});
   const packet=worker.buildKitRequest({op:'lod0',profile:'T3',kitBanks:1,cell:'0,0',buildings:[input],catalog:kitCatalog,cards:cardCatalog,hour:10});
   state.loaded.set('lod0:0,0',{lod:0,packet,indices:[entry.index]});
   Object.assign(entry,{initial:true,level,target,desired,available:new Set([0,1,2])});state.fades.add(entry.index);
   runtime.gsampSession(state);runtime.gsampStartFade(entry);
   assert.equal(entry.level,0,'valid detail bypasses the invalid intermediate publication');
   assert.equal(entry.target,0);assert.equal(state.fades.has(entry.index),false);
   assert.equal(runtime.kitsSkip(entry.index),true);assert.equal(runtime.gsampVisibleAt(entry,0),true);
   assert.equal(runtime.gsampVisibleAt(entry,1),false);
  }
 }finally{runtime.gsampSession(undefined);}
});

test('GSAMPFFUF coverage rejects an interior gap between triangle interval crossings',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test');
 assert.equal(runtime.gsampCompleteStreetFront(frontCoverageFixtures.full,0,10),true);
 assert.equal(runtime.gsampCompleteStreetFront(frontCoverageFixtures.diamondGap,0,10),false);
});

test('GSAMPFFUF complete LOD0 opening planes preserve valid one-bank and four-bank publication',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test');
 try{
  for(const profile of ['T3','T2M','T1'])for(const banks of [1,4]){
   const {entry,state,input}=nearStreetFixture({worker,fixture,catalog:kitCatalog,cards:cardCatalog,profile,banks});
   const packet=worker.buildKitRequest({op:'lod0',profile,kitBanks:banks,cell:'0,0',buildings:[input],catalog:kitCatalog,cards:cardCatalog,hour:10});
   state.loaded=new Map([['lod0:0,0',{lod:0,packet,indices:[entry.index]}]]);
   Object.assign(entry,{available:new Set([0]),desired:0});
   runtime.gsampSession(state);runtime.gsampStartFade(entry);
   assert.equal(runtime.kitsSkip(entry.index),true,profile+'/'+banks+' publishes complete opening geometry');
  }
 }finally{runtime.gsampSession(undefined);}
});
test('GSAMP metadata concatenation preserves float texels and disposes the owned table once',()=>{
 for(const profile of profiles){
  const m=createFacadeCardMaterial({profile}),u=m.userData.uniforms,meta=u.cardMeta.value;assert.equal(meta.internalFormat,'RGBA32F');
  for(const [i,name]of ['cardNightTable','cardSurfaceTable','cardFaceTable'].entries()){const expected=oracle.tables[profile][name],offset=u.cardMetaOrigins.value[i]*4,size=expected.size[0]*expected.size[1]*4;const bytes=meta.image.data.subarray(offset,offset+size);assert.equal(hash(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)),expected.sha256,name);}
  assert.equal(u.cardNightTable,undefined);assert.equal(u.cardSurfaceTable,undefined);assert.equal(u.cardFaceTable,undefined);let disposed=0;meta.addEventListener('dispose',()=>disposed++);m.dispose();assert.equal(disposed,1);
 }
});
test('GSAMP cardMeta preserves cardMiB and releases only its owned tables',async()=>{
 const {loadCardCatalog}=await import('../../js/gfx/kits/cards.js');
 const {textureBytes}=await import('../../js/gfx/stats.js');
 for(const profile of profiles){
  const cards=loadCardCatalog({catalog:cardCatalog,profile,textures:{createDataArrayTexture:(d,w,h,l)=>new THREE.DataArrayTexture(d,w,h,l)}}),arrays=await cards.arrays;
  const textures=[...new Set(Object.values(arrays).flatMap(Object.values))],before=cards.stats();
  assert.equal(before.bytes,textures.reduce((n,t)=>n+textureBytes(t),0));
  const chunk=lod1.buildLod1Chunks(fixture('tube_old'),{profile,cards,catalog:kitCatalog,banks:4}).chunks.find(c=>c.kind==='card');
  assert.ok(chunk?.cardFaces.length>0,'real card face table');
  const fade=new THREE.DataTexture(new Uint8Array([85]),1,1,THREE.RedFormat,THREE.UnsignedByteType);
  let fadeDisposes=0,bankDisposes=0,metaDisposes=0,depthDisposes=0;
  fade.addEventListener('dispose',()=>fadeDisposes++);textures.forEach(t=>t.addEventListener('dispose',()=>bankDisposes++));
  const original=THREE.Texture.prototype.dispose,disposed=new Map();let material;
  THREE.Texture.prototype.dispose=function(){disposed.set(this,(disposed.get(this)??0)+1);return original.call(this);};
  try{
   material=createFacadeCardMaterial({profile,cards:{banks:chunk.cardSets.map(id=>arrays[id])},faces:chunk.cardFaces,fadeTexture:fade});
   const u=material.userData.uniforms,meta=u.cardMeta.value;
   meta.addEventListener('dispose',()=>metaDisposes++);material.userData.depthMaterial.addEventListener('dispose',()=>depthDisposes++);
   assert.equal(disposed.size,2,'surface and face staging textures released');
   const sourceTexels=u.cardMetaOrigins.value[2]+u.cardFaceSize.value[0]*u.cardFaceSize.value[1];
   assert.ok(meta.image.data.length/4>=sourceTexels);assert.ok(meta.image.data.length/4-sourceTexels<meta.image.width,'only final-row padding');
   assert.deepEqual(cards.stats(),before,'card array memory is independent of packed material metadata');
   material.dispose();
   assert.equal(disposed.size,3,'old three-table ownership is preserved');
   assert.ok([...disposed.values()].every(n=>n===1),'each table released exactly once');
   assert.deepEqual([metaDisposes,depthDisposes,fadeDisposes,bankDisposes],[1,1,0,0]);
   assert.equal(cards.stats().MiB,before.MiB);
  }finally{
   THREE.Texture.prototype.dispose=original;fade.dispose();textures.forEach(t=>t.dispose());
  }
  assert.equal(bankDisposes,textures.length);assert.equal(fadeDisposes,1);
 }
});
test('GSAMP LOD2 samples no bank, face or normal map and walls retain positive bay metrics',()=>{
 const p=buildProgram('lod2','T3');assert.ok(!p.samplers.fragment.some(u=>/^card(?:Albedo|Numeric|Face)/.test(u.name)));
 const source=fs.readFileSync(new URL('../../js/gfx/materials/facade_card.js',import.meta.url),'utf8');assert.match(source,/cardBase=vCardTint;/);assert.match(source,/cardMask=1\.0;/);
 const b=buildLod2Chunks({id:'positive',footprint:[[0,0],[8,0],[8,8],[0,8]],eave:12,floors:3,baysPerFace:[2,2,2,2],seed:1,index:1,colours:{wall:'#888888',roof:'#888888'}},{profile:'T3',catalog:kitCatalog});
 let positive=0;for(let i=0;i<b.chunks[0].cardMetric.length;i+=4)if(b.chunks[0].cardMetric[i+1]>0){assert.ok(b.chunks[0].cardMetric[i]>0);positive++;}assert.ok(positive>0);
});
test('GSAMP fade samplers move to vertex while fragment Bayer remains screen-space',()=>{
 for(const family of ['card','lod2','kit_depth','xb3_opaque']){
  const p=buildProgram(family,'T3');assert.ok(!p.samplers.fragment.some(u=>u.name==='kitFade'),family);assert.ok(p.samplers.vertex.some(u=>u.name==='kitFade'),family);assert.match(p.fragment,/gl_FragCoord\.xy/);
 }
});
test('GSAMP capabilities are cached, preserve four banks where safe, and fail closed',()=>{
 assert.equal(typeof caps.readSamplerCaps,'function');assert.equal(typeof caps.samplerNeed,'function');
 let reads=0;const gl={MAX_TEXTURE_IMAGE_UNITS:1,MAX_VERTEX_TEXTURE_IMAGE_UNITS:2,MAX_COMBINED_TEXTURE_IMAGE_UNITS:3,getParameter:n=>(reads++,({1:16,2:16,3:32})[n])};const c=caps.readSamplerCaps(gl);assert.equal(c,caps.readSamplerCaps(gl));assert.equal(reads,3);
 for(const profile of profiles){assert.equal(caps.pickKitBanks({frag:32,vert:16,combined:32},profile,true),4);assert.equal(caps.pickKitBanks(c,profile,false),4);assert.equal(caps.pickKitBanks({frag:1,vert:16,combined:32},profile,true),0);}
 assert.throws(()=>buildProgram('new_unbudgeted_family','T3'),/Unbudgeted/);assert.throws(()=>caps.samplerNeed('new_unbudgeted_family','T3'),/Unbudgeted/);
});
test('GSAMP runtime diagnostics and counter agree for real expanded shaders',()=>{
 for(const family of ['card','lod2','xb3_opaque','kit_depth','kit_emit']){const p=buildProgram(family,'T3',{banks:2});const fake={getShaderSource:s=>s,getExtension:()=>null};const d=caps.programSamplerStages(fake,{vertexShader:p.vertex,fragmentShader:p.fragment});assert.deepEqual({vertex:d.vertex,fragment:d.fragment,combined:d.combined},p.counts,family);}
});
test('GSAMP stage diagnostics survive Three shader deletion',()=>{
 const vertex={},fragment={},sources=new Map([[vertex,'uniform sampler2D fade;void main(){vec4 f=texture(fade,vec2(0));}'],[fragment,'uniform sampler2D colour;void main(){vec4 c=texture(colour,vec2(0));}']]);
 const gl={MAX_TEXTURE_IMAGE_UNITS:1,MAX_VERTEX_TEXTURE_IMAGE_UNITS:2,MAX_COMBINED_TEXTURE_IMAGE_UNITS:3,getParameter:n=>n===3?32:16,getExtension:()=>null,getShaderSource:s=>sources.get(s)||'',deleteShader:s=>sources.delete(s)};
 caps.readSamplerCaps(gl);gl.deleteShader(vertex);gl.deleteShader(fragment);assert.equal(sources.size,0);
 const d=caps.programSamplerStages(gl,{vertexShader:vertex,fragmentShader:fragment});assert.deepEqual([d.vertex,d.fragment,d.combined],[1,1,2]);
});
test('GSAMP preparation captures shared shaders before the first capability read',()=>{
 const prior=globalThis.WebGL2RenderingContext;
 class Context{
  constructor(){this.sources=new Map();this.deleted=new Set();this.MAX_TEXTURE_IMAGE_UNITS=1;this.MAX_VERTEX_TEXTURE_IMAGE_UNITS=2;this.MAX_COMBINED_TEXTURE_IMAGE_UNITS=3;this.DELETE_STATUS=4;}
  getParameter(n){return n===3?32:16;}getExtension(){return null;}isShader(){return true;}
  getShaderParameter(s){return this.deleted.has(s);}getShaderSource(s){assert.ok(!this.deleted.has(s),'queried a deleted shader');return this.sources.get(s);}
  deleteShader(s){this.deleted.add(s);}
 }
 globalThis.WebGL2RenderingContext=Context;
 try{caps.trackSamplerShaders();caps.trackSamplerShaders();const gl=new Context(),v={},f={};gl.sources.set(v,'void main(){}');gl.sources.set(f,'uniform sampler2D ink;void main(){vec4 c=texture(ink,vec2(0));}');gl.deleteShader(v);gl.deleteShader(f);caps.readSamplerCaps(gl);const d=caps.programSamplerStages(gl,{vertexShader:v,fragmentShader:f});assert.deepEqual([d.vertex,d.fragment,d.combined],[0,1,1]);}
 finally{if(prior===undefined)delete globalThis.WebGL2RenderingContext;else globalThis.WebGL2RenderingContext=prior;}
});
test('GSAMP sun replacement leaves no native directional sampler reference',()=>{
 for(const profile of ['T3','T2'])for(const family of ['card','lod2','xb3_opaque','xb3_cut','street_lettering','city_pbr'])assert.ok(!buildProgram(family,profile).samplers.fragment.some(s=>s.name==='directionalShadowMap'),family+'/'+profile);
});
test('GSAMP activation with no fitting bank resolves OFF and retains legacy for the session',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test'),oldWindow=globalThis.window;
 let terminated=0,resolved;
 const gl={MAX_TEXTURE_IMAGE_UNITS:1,MAX_VERTEX_TEXTURE_IMAGE_UNITS:2,MAX_COMBINED_TEXTURE_IMAGE_UNITS:3,getParameter:n=>({1:1,2:16,3:32})[n]};
 const state={on:true,qa:true,ctx:{search:'?qa=1&gfx2=sky,light,weather,kits'},caps,batch:{multiDrawSupported:()=>false},device:{TIER:3},loaded:new Map(),records:new Map(),selected:new Set(),runnable:new Set(),fallback:new Map(),fades:new Set(),requested:new Set(),slice:[],ticks:[],radius:[90,450],worker:{terminate(){terminated++;}},resolveReady:value=>{resolved=value;}};
 globalThis.window={__hp:{gfx:{profile:'T3'},renderer:{getContext:()=>gl},pState:{pos:{x:0,z:0}}}};
 try{
  runtime.gsampSession(state);await runtime.gsampActivate();
  assert.equal(runtime.kitsState().on,false);assert.match(runtime.kitsState().source,/^sampler-cap:\d+\/1$/);
  assert.equal(resolved.on,false);assert.equal(terminated,1);assert.equal(runtime.kitsSkip(123),false);
  await runtime.gsampActivate();assert.equal(terminated,1);assert.equal(window.__hp.gfx.samplerCaps.frag,1);
 }finally{globalThis.window=oldWindow;}
});
test('GSAMPFFUF two-bank activation retains legacy buildings and publishes the admitted profile diagnostics',async()=>{
 const runtime=await import('../../js/gfx/kits/runtime.js?gsamp-test'),oldWindow=globalThis.window;
 try{
  for(const profile of ['T3','T2','T2M','T1']){
   let terminated=0;
   const gl={MAX_TEXTURE_IMAGE_UNITS:1,MAX_VERTEX_TEXTURE_IMAGE_UNITS:2,MAX_COMBINED_TEXTURE_IMAGE_UNITS:3,getParameter:n=>({1:32,2:16,3:48})[n]};
   const state={on:true,qa:true,ctx:{search:'?qa=1&gfx2=kits&qaKitBanks=2'},caps,batch:{multiDrawSupported:()=>false},worker:{terminate(){terminated++;}}};
   globalThis.window={__hp:{gfx:{profile},renderer:{getContext:()=>gl},pState:{pos:{x:0,z:0}}}};
   runtime.gsampSession(state);await runtime.gsampActivate();
   const diagnostic=runtime.kitsState();
   assert.equal(diagnostic.on,false);assert.equal(diagnostic.source,'two-bank-legacy');
   assert.equal(diagnostic.profile,profile);assert.equal(diagnostic.kitBanks,2);assert.equal(diagnostic.samplerCaps.frag,32);
   assert.equal(diagnostic.legacyBuildings,true);assert.equal(diagnostic.ready,true);
   assert.equal(runtime.kitsSkip(3),false);assert.equal(await runtime.kitsReady(),false);assert.equal(terminated,1);
  }
 }finally{globalThis.window=oldWindow;runtime.gsampSession(undefined);}
});
test('GSAMP touching a split boundary emits no degenerate polygon',async()=>{
 const {gsampClip}=await import('../../js/gfx/kits/lod1.js?gsamp-test');assert.equal(typeof gsampClip,'function');
 assert.deepEqual(gsampClip([[0,0],[1,1],[2,0]],{x0:1,x1:2,y0:1,y1:2}),[]);
 assert.deepEqual(gsampClip([[0,0],[1,0],[1,1],[0,1]],{x0:1,x1:2,y0:0,y1:1}),[]);
 assert.ok(gsampClip([[0,0],[1,1],[2,0]],{x0:.5,x1:1.5,y0:0,y1:1}).length>=3);
});
test('GSAMP new material factories and installer patch owners require an explicit inventory update',()=>{
 assert.deepEqual([...GFX2_NAMES],['core','grade','kits','materials','light','sky','weather','street','veg','water','surfaces','actors','lod','diet']);
 const factories=fs.readdirSync(new URL('../../js/gfx/materials/',import.meta.url)).filter(p=>p.endsWith('.js')).sort();
 assert.deepEqual(factories,['chunks.js','city_pbr.js','decal.js','facade_card.js','kit_emit.js','library.js','pool.js','shared.js','tokens.js','trim.js','wet.js']);
 const installer=fs.readFileSync(new URL('../../js/gfx/xb4_install.js',import.meta.url),'utf8'),composition=installer.match(/const patches=\[([^\n]+)\];/)[1];
 const owners=[...composition.matchAll(/\.\.\.\((\w+)\?\.patches/g)].map(m=>m[1]);assert.deepEqual(owners,['shadows','sky','light','weatherFx']);
});
test('GSAMP lettering array keeps exact RGBA pixels, row orientation and layer updates',()=>{
 const a=new THREE.DataTexture(new Uint8Array([1,2,3,4,5,6,7,8]),1,2),b=new THREE.DataTexture(new Uint8Array([11,12,13,14,15,16,17,18]),1,2);a.flipY=true;
 const array=createStreetPageArray([a,b]);assert.deepEqual([...array.image.data],[5,6,7,8,1,2,3,4,11,12,13,14,15,16,17,18]);assert.equal(array.generateMipmaps,false);array.clearLayerUpdates();array.onUpdate();assert.equal(array.image.data,null);
 b.image.data[0]=99;b.needsUpdate=true;syncStreetPageArray(array);assert.deepEqual([...array.layerUpdates],[1]);assert.equal(array.image.data[8],99);
 array.clearLayerUpdates();array.onUpdate();syncStreetPageArray(array,{properties:{get:()=>({})}});assert.deepEqual([...array.layerUpdates],[0,1]);assert.equal(array.image.data[0],5);assert.equal(array.image.data[8],99);
 assert.throws(()=>createStreetPageArray([a,new THREE.DataTexture(new Uint8Array(16),2,2)]),/share RGBA8/);array.dispose();a.dispose();b.dispose();
});
test.after(()=>disposeSystems());
