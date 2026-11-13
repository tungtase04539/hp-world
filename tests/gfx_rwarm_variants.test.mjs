await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
let m;
try{m=await import('../tools/qa/gfx/ring_variants.mjs');}
catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===new URL('../tools/qa/gfx/ring_variants.mjs',import.meta.url).href)m={};else throw e;}
// Original procedural triangle fixture; no external or licensed inputs.
const fixture={
  "id":"synthetic",
  "key":"0,0",
  "lite":{
    "key":"0,0","x":0,"z":0,
    "meshes":{"roads":{"positions":{"type":"Float32Array","size":3,"data":"AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA"},"index":{"type":"Uint16Array","size":1,"data":"AAABAAIA"}}},
    "kit":{
      "lod1":{"profile":"T1","entries":[{"id":"synthetic-card","chunks":[{"kind":"card","positions":{"type":"Float32Array","size":3,"data":"AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA"},"normals":{"type":"Int8Array","size":3,"data":"AH8AAH8AAH8A"},"colors":{"type":"Uint8Array","size":3,"data":"////////////"},"index":{"type":"Uint16Array","size":1,"data":"AAABAAIA"},"cardSets":[],"cardFaces":[]}]}]},
      "lod2":{"profile":"T1","entries":[{"id":"synthetic-lod2","chunks":[{"kind":"lod2","positions":{"type":"Float32Array","size":3,"data":"AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA"},"index":{"type":"Uint16Array","size":1,"data":"AAABAAIA"}}]}]}
    }
  },
  "full":{"lod1":{"profile":"T3","entries":[{"id":"synthetic-full","chunks":[{"kind":"opaque","positions":{"type":"Float32Array","size":3,"data":"AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA"},"index":{"type":"Uint16Array","size":1,"data":"AAABAAIA"},"uids":["flat:metal"]}]}]}}
};

test('RWARM enumerate exists',()=>{
 assert.equal(typeof m.enumerate,'function','RWARM enumerate missing');
});
test('RWARM enumeration is deterministic across cell and attribute insertion order',()=>{
 assert.equal(typeof m.enumerate,'function','RWARM enumerate missing');
 const second={...structuredClone(fixture),id:'synthetic-2',key:'1,0'};
 const a=m.enumerate({cells:[fixture,second],profiles:['T3','T2']});
 const reverse=v=>Array.isArray(v)?v.map(reverse):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,reverse(x)])):v;
 assert.deepEqual(a,m.enumerate({cells:[reverse(second),reverse(fixture)],profiles:['T2','T3']}));
 assert.ok(a.census.length>0);assert.ok(a.rows.some(r=>r.family==='card'));
 assert.ok(a.rows.some(r=>r.family==='depth.card'));
 assert.ok(a.rows.every(r=>r.source&&r.parameters&&r.reachable));
 assert.ok(a.rows.filter(r=>r.family==='lod2'&&r.object==='InstancedMesh').every(r=>r.reachable==='pending-XB8b2'));
 assert.ok(a.rows.filter(r=>r.family==='cityx-ground-gfx2').every(r=>r.reachable==='pending-XB8b2'));
});
test('RWARM RS3 Uint8x4 colour creates a vertexAlphas key delta',()=>{
 assert.equal(typeof m.enumerate,'function','RWARM enumerate missing');
 const {rows}=m.enumerate({cells:[fixture]});
 const current=rows.find(r=>r.family==='card'&&r.layout==='current packed'&&r.object==='Mesh'&&r.profile==='T3');
 const packed=rows.find(r=>r.family==='card'&&r.layout==='RS3 pack'&&r.object==='Mesh'&&r.profile==='T3');
 assert.equal(current.parameters.vertexAlphas,false);assert.equal(packed.parameters.vertexAlphas,true);
 assert.notEqual(current.key,packed.key);
 assert.deepEqual(packed.attributes.find(a=>a.name==='color'),{name:'color',itemSize:4,type:'Uint8Array',normalized:true});
});
test('RWARM classify requires program evidence and preserves unresolved contracts',()=>{
 assert.equal(typeof m.classify,'function','RWARM classify missing');
 assert.equal(m.classify({key:'a',reachable:'yes'},{warmKeys:['a']}),'warmed');
 assert.equal(m.classify({key:'a',reachable:'yes'},{warmKeys:[],probedKeys:['a']}),'missing');
 assert.equal(m.classify({key:'a',reachable:'pending-XB8b2'},{}),'pending-XB8b2');
 assert.equal(m.classify({key:'a',reachable:'unreachable'},{}),'unreachable');
 assert.equal(m.classify({key:'a',reachable:'yes'},{harnessFaithful:false}),'harness-unfaithful');
 assert.equal(m.classify({key:'a',reachable:'yes'},{}),'harness-unfaithful');
 assert.equal(m.classify({key:'a',reachable:'yes',uniformProof:'live:equal-keys'},{uniformProofs:['live:equal-keys']}),'uniform-only');
});
test('RWARM proposed entries have unique stable ids and legal targets',()=>{
 assert.equal(typeof m.proposeEntries,'function','RWARM proposeEntries missing');
 const rows=m.enumerate({cells:[fixture]}).rows.filter(r=>r.layout==='current packed'&&r.object==='Mesh'&&r.env==='day-clear'&&r.fade==='settled').map(r=>({...r,status:'missing'}));
 const entries=m.proposeEntries([...rows,...rows]);
 assert.ok(entries.length>0);assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 assert.deepEqual(entries,m.proposeEntries([...rows].reverse()));
 assert.ok(entries.every(e=>e.id.startsWith('ring.rwarm.')&&e.targets.every(t=>['scene','post','screen'].includes(t))));
 assert.ok(entries.filter(e=>e.family.startsWith('depth.')).every(e=>e.tags.includes('needs-shadow-render')));
 assert.ok(entries.every(e=>e.object.attributes.length&&e.materialSource&&e.profiles.length===1));
 assert.deepEqual(m.proposeEntries(rows.map(r=>({...r,warmable:false}))),[]);
});
test('RWARM real facade depth registration reproduces the shadow-target throw',async()=>{
 const {registerWarm}=await import('../js/gfx/warmup.js');
 const {createFacadeCardMaterial,createLod2Material}=await import('../js/gfx/materials/facade_card.js');
 for(const create of [createFacadeCardMaterial,createLod2Material])assert.throws(()=>create({profile:'T3',registerWarm}),{message:'Unknown warm target'});
});
test('RWARM real per-chunk cards share a key and duplicate registration throws',async()=>{
 const {registerWarm}=await import('../js/gfx/warmup.js');
 const {createFacadeCardMaterial}=await import('../js/gfx/materials/facade_card.js');
 const a=createFacadeCardMaterial({profile:'T2'}),b=createFacadeCardMaterial({profile:'T2'});
 let remove;
 try{
  assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());
  remove=registerWarm({id:a.customProgramCacheKey(),material:a,targets:['scene'],profiles:['T2']});
  assert.throws(()=>registerWarm({id:b.customProgramCacheKey(),material:b,targets:['scene'],profiles:['T2']}),/Warm id already registered/);
 }finally{remove?.();a.dispose();b.dispose();}
});
