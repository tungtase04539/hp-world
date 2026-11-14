import test from 'node:test';
import assert from 'node:assert/strict';
const moduleUrl=new URL('../../../tools/qa/sampler_probe.mjs',import.meta.url);
const {samplerBackendPass,kitPublicationReady,runSamplerProbe,kitQueueIdle,compareProgramKeys}=await import(moduleUrl).catch(error=>{
 if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===moduleUrl.href)return {};
 throw error;
});

test('GSAMPFFUF a street PNG requires an idle, error-free kit queue and completed fades',()=>{
 const kits={on:true,ready:true,queue:0,error:null,buildings:{fading:0}};
 assert.equal(kitQueueIdle(kits),true);
 for(const pending of [{queue:1},{ready:false},{error:'linked program missing'},{buildings:{fading:1}},{contextLost:true},{contextRestoring:true}])assert.equal(kitQueueIdle({...kits,...pending}),false);
 assert.equal(kitQueueIdle({on:false}),true);
});

test('GSAMPFFUF program parity compares key sets despite duplicate cache entries or equal counts',()=>{
 const base=[{cacheKey:'a'},{cacheKey:'a'},{cacheKey:'b'}],same=[{cacheKey:'b'},{cacheKey:'a'}];
 const equal=compareProgramKeys(base,same);assert.deepEqual(equal.added,[]);assert.deepEqual(equal.removed,[]);
 const changed=compareProgramKeys(same,[{cacheKey:'b'},{cacheKey:'c'}]);
 assert.equal(changed.added.length,1);assert.equal(changed.removed.length,1);assert.notDeepEqual(changed.base,changed.current);
});
test('GSAMP probe rejects empty and unknown profile requests before opening a browser',async()=>{
 assert.equal(typeof runSamplerProbe,'function');
 for(const profiles of [[],['unknown'],null])await assert.rejects(runSamplerProbe({out:'unused-profile-validation',profiles}),/At least one supported profile required/);
});
test('GSAMP D3D11 accepts linked HLSL register inventory beyond WebGL sampler cap',()=>{
 assert.equal(typeof samplerBackendPass,'function');
 const input={gpu:'d3d11',renderer:'ANGLE NVIDIA GeForce RTX 4060 Laptop Direct3D11',caps:{frag:16,vert:16,combined:32},kitsError:null,programs:[{linked:true,counts:{vertex:4,fragment:28,combined:32}}]};
 assert.equal(samplerBackendPass(input),true);
 assert.equal(samplerBackendPass({...input,programs:[{linked:true,translationCountError:'unsupported translated diagnostic'}]}),true);
 assert.equal(samplerBackendPass({...input,gpu:'metal',renderer:'ANGLE D3D11'}),true);
 assert.equal(samplerBackendPass({...input,kitsError:'kit program is not runnable'}),false);
 assert.equal(samplerBackendPass({...input,programs:[{linked:false,counts:{vertex:0,fragment:0,combined:0}}]}),false);
 assert.equal(samplerBackendPass({...input,programs:[]}),false);
});
test('GSAMP Metal criterion retains finite stage counts and every hardware limit',()=>{
 assert.equal(typeof samplerBackendPass,'function');
 const input={gpu:'metal',renderer:'ANGLE Metal Apple',caps:{frag:16,vert:16,combined:32},kitsError:null,programs:[{linked:true,counts:{vertex:4,fragment:14,combined:18}}]};
 assert.equal(samplerBackendPass(input),true);
 for(const counts of [{vertex:4,fragment:28,combined:32},{vertex:17,fragment:14,combined:31},{vertex:16,fragment:16,combined:33},{vertex:NaN,fragment:14,combined:18},{vertex:-1,fragment:14,combined:13},{vertex:1.5,fragment:14,combined:15.5},undefined])assert.equal(samplerBackendPass({...input,programs:[{linked:true,counts}]}),false);
 assert.equal(samplerBackendPass({...input,kitsError:'failed'}),false);
 assert.equal(samplerBackendPass({...input,programs:[{linked:false,counts:{vertex:4,fragment:14,combined:18}}]}),false);
});
test('GSAMP requested kits require real published cells and buildings',()=>{
 assert.equal(typeof kitPublicationReady,'function');
 const kits={on:true,ready:true,error:null,cells:{lod0:0,lod1:1,lod2:0},buildings:{lod0:0,lod1:5,lod2:0}};
 assert.equal(kitPublicationReady(kits),true);
 for(const value of [undefined,{...kits,on:false},{...kits,ready:false},{...kits,error:'kit program is not runnable'},{...kits,cells:{lod0:0,lod1:0,lod2:0}},{...kits,buildings:{lod0:0,lod1:0,lod2:0}}])assert.equal(kitPublicationReady(value),false);
});
