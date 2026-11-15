await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFile}=await import('node:fs/promises');
const {createHash}=await import('node:crypto');
const clouds=await import('../js/gfx/sky/clouds.js');

// Execute the existing test callbacks and assertions. Replace only their test
// registration and browser boundary; numeric cloud decoding stays production.
async function replay(file,{nativeProbe,createClouds=clouds.createClouds,native=false,only}={}){
 const source=await readFile(new URL(file,import.meta.url),'utf8'),cases=[],hooks=[],cleanup=[];
 const body=source.replace(/^await import\('\.\/net\/register\.mjs'\);\r?$/m,'')
  .replace(/^import [^\n]+;\r?$/gm,'')
  .replace(/^const \{[^\n]+\}=await import\('[^'\n]+'\);\r?$/gm,'');
 const bindings={...clouds,createClouds,createHash,assert,nativeProbe,
  test:(name,options,fn)=>cases.push({name,fn:typeof options==='function'?options:fn}),before:fn=>hooks.push(fn)};
 const saved=process.env.GFX2FIXB_NATIVE;
 try{
  if(native)process.env.GFX2FIXB_NATIVE='1';else delete process.env.GFX2FIXB_NATIVE;
  const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
  await new AsyncFunction(...Object.keys(bindings),body)(...Object.values(bindings));
  for(const hook of hooks)await hook();
  let executed=0;
  for(const row of cases)if(!only||row.name.includes(only)){executed++;await row.fn({after:fn=>cleanup.push(fn)});}
  assert.ok(executed>0,'Execute the existing assertions, without skipping cases');
  return executed;
 }finally{
  for(const fn of cleanup.reverse())await fn();
  if(saved===undefined)delete process.env.GFX2FIXB_NATIVE;else process.env.GFX2FIXB_NATIVE=saved;
 }
}

const fallbackRows=()=>['T3','T1'].flatMap(profile=>['C1','C2','C6','C7'].map(id=>({profile,id,smallBright:0,components:[{width:20,height:20}]})));
function regionalRows(){
 // Horizontal ray: the integral is exactly density * distance, independently
 // of the test's 40,000 midpoint samples.
 const h=3-1.1,t=(h-1.6)/9.4,density=.035*(1-t*t*(3-2*t));
 return ['T3','T1'].map(profile=>({profile,eye:[0,3,0],world:[10,3,0],core:.035,coreTop:4,fadeTop:11,expectedDatum:1.1,shaderDatum:1.1,factor:1-Math.exp(-density*10)}));
}
function browserBoundary(kind,{native=false,mutate,checkBackend=true}={}){
 const calls=[];
 const nativeProbe=async options=>{
  if(checkBackend)assert.equal(options.native,native,'CI must explicitly request software; hardware acceptance must opt in');
  assert.equal(typeof options.visit,'function','Keep the production fixture visit');
  const renderer=native?'ANGLE (Apple, Metal)':'ANGLE (Google, SwiftShader driver)',rows=kind==='fallback'?fallbackRows():regionalRows();
  mutate?.(rows);
  const result=await options.visit({page:{evaluate:async fn=>{
   assert.match(fn.toString(),kind==='fallback'?/fallbackProbe/:/regionalProbe/);
   calls.push(kind);return rows;
  }}});
  return {backend:native?'native':'swiftshader',identity:{renderer},result,errors:[]};
 };
 return {nativeProbe,calls};
}

for(const kind of ['fallback','regional'])for(const native of [false,true])test(`CIFIX106 ${kind} executes every original assertion in ${native?'native opt-in':'GPU-free CI'}`,async()=>{
 const boundary=browserBoundary(kind,{native}),count=await replay(`./gfx_gfx2fixb_${kind}.test.mjs`,{...boundary,native});
 assert.equal(count,kind==='fallback'?8:1);assert.deepEqual(boundary.calls,[kind]);
});

for(const [label,mutate,message]of [
 ['bright fleck',rows=>{rows[0].smallBright=1;},/smallBright/],
 ['missing mass',rows=>{rows[0].components=[{width:9,height:9}];},/Retain resolved cloud shapes/],
])test(`CIFIX106 fallback still rejects ${label}`,async()=>{
 await assert.rejects(replay('./gfx_gfx2fixb_fallback.test.mjs',browserBoundary('fallback',{mutate,checkBackend:false})),message);
});
for(const [label,mutate]of [
 ['wrong regional datum',rows=>{rows[0].shaderDatum+=.01;}],
 ['wrong density integral',rows=>{rows[0].factor+=.0001;}],
])test(`CIFIX106 regional still rejects ${label}`,async()=>{
 await assert.rejects(replay('./gfx_gfx2fixb_regional.test.mjs',browserBoundary('regional',{mutate,checkBackend:false})),/shaderDatum/);
});

const nx289={only:'published-two-state updates'};
test('CIFIX106 NX289 accepts the approved coherent fallback while retaining decoded-mask pins',async()=>{
 assert.equal(await replay('./gfx_nx289_cloud_decode_atomic.test.mjs',nx289),1);
});
for(const mutation of ['authored byte','fallback byte','pair mip','seed'])test(`CIFIX106 NX289 still rejects altered ${mutation}`,async()=>{
 const createClouds=options=>{
  const c=clouds.createClouds(mutation==='seed'?{...options,seed:20}:options);
  if(options.textures&&mutation!=='seed'){
   const publish=c.setDecodedLayers;
   c.setDecodedLayers=(...args)=>{
    publish(...args);
    if(args[0].length!==2)return;
    if(mutation==='pair mip')c.uniforms.gfx4a_cloudPair.value.mipmaps[0].data[0]^=1;
    else c.uniforms.gfx4a_cloudArray.value.image.data[mutation==='authored byte'?0:256*256]^=1;
   };
  }
  return c;
 };
 await assert.rejects(replay('./gfx_nx289_cloud_decode_atomic.test.mjs',{...nx289,createClouds}),{code:'ERR_ASSERTION'});
});
