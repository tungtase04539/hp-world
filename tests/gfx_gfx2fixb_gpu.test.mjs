await import('./net/register.mjs');
const {default:test,before}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {nativeProbe}=await import('./fixtures/gfx2fixb/native.mjs');
// CI runs the same shader assertions on software; GPU acceptance opts in explicitly.
const native=process.env.GFX2FIXB_NATIVE==='1';

// Independent midpoint integration of the specified density in world metres.
function reference(h0,h1,distance,core){let sum=0;const n=20000;for(let i=0;i<n;i++){const h=h0+(h1-h0)*(i+.5)/n,t=Math.max(0,Math.min(1,(h-1.6)/9.4));sum+=h<0?0:core*(1-t*t*(3-2*t));}return sum*distance/n;}
let probe;
before(async()=>{probe=await nativeProbe({native});console.log('GFX2FIXb shader backend='+probe.backend+' renderer='+probe.identity.renderer);},{timeout:1320000});
test('GFX2FIXb real fog GLSL retains optical depth on grazing rays',()=>{
  for(const r of probe.result.integrals){const expected=reference(r.h0,r.h1,r.distance,r.core);assert.ok(Number.isFinite(r.tau)&&Math.abs(r.tau-expected)<=Math.max(2e-5,expected*.002),JSON.stringify({...r,expected}));}
});
for(const offset of [false,true])test(offset?'GFX2FIXb orthographic fog uses a parallel per-pixel ray origin':'GFX2FIXb production fog reconstructs metre rays at real depth viewport scales and blends scene linear colour',()=>{
  for(const r of probe.result.fog.filter(r=>(r.kind==='orthographic-offset')===offset)){const origin=r.origin??r.eye,tau=reference(origin[1],r.end[1],Math.hypot(...r.end.map((v,i)=>v-origin[i])),r.core),factor=1-Math.exp(-tau);for(let c=0;c<3;c++){const expected=r.source[c]+(r.fogColor[c]-r.source[c])*factor;assert.ok(Number.isFinite(r.output[c])&&Math.abs(r.output[c]-expected)<.002,JSON.stringify({...r,tau,expected,channel:c}));}assert.ok(Math.abs(r.output[3]-.75)<1e-6);}
});
test('GFX2FIXb T3/T1 sky minification integrates a numeric mask rather than aliasing it',()=>{
  // R8's mip average of byte endpoints 0/255 is byte 128, before coverage.
  const t=(128/255-.3)/.4,expected=t*t*(3-2*t);
  for(const r of probe.result.clouds.filter(r=>r.fov===100)){assert.ok(Math.abs(r.mean-expected)<.002&&r.variance<.00002,JSON.stringify({...r,expected}));}
  for(const r of probe.result.clouds.filter(r=>r.fov===10))assert.ok(r.variance>.02,'Magnification must retain resolved detail: '+JSON.stringify(r));
  for(const r of probe.result.clouds)assert.ok(r.motionMeanAbsMax<(r.fov===100?.002:.1),'Continuous camera motion: '+JSON.stringify(r));
});
test('GFX2FIXb production shaders compile without GL/page errors on the requested renderer',()=>{
  assert.deepEqual(probe.errors,[]);assert.equal(probe.result.glError,0);assert.ok(probe.identity.floatColor);assert.equal(probe.backend,native?'native':'swiftshader');
  if(native)assert.doesNotMatch(probe.identity.renderer,/swiftshader|llvmpipe|software/i);else assert.match(probe.identity.renderer,/swiftshader/i);
  assert.ok(probe.result.vertexFog.every(Number.isFinite));assert.ok(probe.result.vertexFog.slice(0,3).every(c=>c>0));
});
test('GFX2FIXb decoded numeric arrays survive reload and fallback sampling survives context restore',()=>{
  for(const r of probe.result.decodedReload){assert.equal(r.fallback,false);assert.equal(r.cpuReady,true);for(let layer=0;layer<9;layer++)assert.ok(Math.abs(r.values[layer]-(30+20*layer)/255)<1e-6,JSON.stringify(r));}
  assert.deepEqual(probe.result.restoredClouds,probe.result.clouds);
});
test('GFX2FIXb owned sky/fog resources fit unchanged shared allocations in all five profiles',()=>{
  assert.deepEqual(probe.result.inventory.map(r=>r.profile),['T0','T1','T2M','T2','T3']);
  for(const r of probe.result.inventory){assert.equal(r.nativeTextureDelta,r.textureCount);assert.equal(r.nativeTexturesAfterDispose,0);assert.ok(r.mainCallsMax<=r.allocation.calls);assert.ok(r.trianglesMax<=r.allocation.triangles);assert.ok(r.textureBytes<=r.allocation.textureBytesConservative);assert.equal(r.ownedRenderTargetBytes,0);if(r.profile!=='T0')assert.equal(r.share,.10);}
});
