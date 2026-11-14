await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createFog2Pass}=await import('../js/gfx/weather/fog2.js');
const {createClouds}=await import('../js/gfx/sky/clouds.js');

test('GFX2FIXbR frozen visual time stops fog drift and evolution, then resumes without catch-up',()=>{
 for(const profile of ['T3','T1']){
  const fog=createFog2Pass({profile}),weather={state:'fog',wind:.6,season:'autumn'};
  try{
   fog.update({realDt:2,weather});const before=fog.uniforms.gfx4d_fogDrift.value.toArray();
   for(const realDt of [1,10,60]){fog.update({realDt,timefreeze:true,weather});assert.deepEqual(fog.uniforms.gfx4d_fogDrift.value.toArray(),before,profile);}
   fog.update({realDt:1,timefreeze:false,weather});const after=fog.uniforms.gfx4d_fogDrift.value;
   assert.ok(Math.abs(after.x-before[0]+.44)<1e-9);assert.ok(Math.abs(after.z-before[2]-.02)<1e-9);
  }finally{fog.dispose();}
 }
});
test('GFX2FIXbR forced cloud crossfade uses the frozen visual clock',()=>{
 const clouds=createClouds({profile:'T1'});
 try{
  clouds.update({weather:{state:'clear'}});clouds.update({weather:{state:'cloudy'}});
  const before=clouds.info();
  for(const dt of [1,10,60]){clouds.update({dt,gameDt:dt,timefreeze:true,weather:{state:'cloudy'}});assert.equal(clouds.info().transition,before.transition);assert.deepEqual(clouds.info().offsetM,before.offsetM);}
  clouds.update({dt:30,weather:{state:'cloudy'}});assert.equal(clouds.info().transition,.5);
 }finally{clouds.dispose();}
});
