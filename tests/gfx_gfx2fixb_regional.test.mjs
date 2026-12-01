await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {nativeProbe}=await import('./fixtures/gfx2fixb/native.mjs');
// CI checks the same GLSL on software; native acceptance opts in.
const native=process.env.GFX2FIXB_NATIVE==='1';

test('GFX2FIXbR C3 fog uses terrain regional water surface in T3 and T1 GLSL',{timeout:1320000},async()=>{
 const probe=await nativeProbe({native,visit:async({page})=>page.evaluate(async()=>{
  const {regionalProbe}=await import('/tests/fixtures/gfx2fixb/regional_probe.js');return regionalProbe(gfx2fixb.renderer);
 })});
 console.log('GFX2FIXbR regional backend='+probe.backend+' renderer='+probe.identity.renderer);
 assert.equal(probe.backend,native?'native':'swiftshader');
 assert.deepEqual(probe.errors,[]);
 for(const r of probe.result){
  assert.ok(Math.abs(r.shaderDatum-r.expectedDatum)<.005,JSON.stringify(r));
  let sum=0;const n=40000,datum=r.expectedDatum,distance=Math.hypot(...r.world.map((x,i)=>x-r.eye[i]));
  for(let i=0;i<n;i++){const h=r.eye[1]+(r.world[1]-r.eye[1])*(i+.5)/n-datum,t=Math.max(0,Math.min(1,(h-r.coreTop*.4)/(r.fadeTop-r.coreTop*.4)));sum+=h<0?0:r.core*(1-t*t*(3-2*t));}
  assert.ok(Math.abs(r.factor-(1-Math.exp(-sum*distance/n)))<.00002,JSON.stringify(r));
 }
 assert.equal(probe.result[0].expectedDatum,1.1);
});
