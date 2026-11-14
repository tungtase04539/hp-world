await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {createFog2Pass}=await import('../js/gfx/weather/fog2.js');
// No models are decoded in this lighting fixture. Keep the browser asset
// module's eager worker pool outside this Node-only test's boundary.
const {MeshoptDecoder}=await import('../lib/jsm/libs/meshopt_decoder.module.js');
const useWorkers=MeshoptDecoder.useWorkers;MeshoptDecoder.useWorkers=()=>{};
const {createDayNight}=await import('../js/daynight.js');MeshoptDecoder.useWorkers=useWorkers;
const {sunDirectionAt}=await import('../js/gfx/sky/tod.js');

test('GFX2FIXb city fog subtracts the actual guarded daynight FogExp2 depth, including key and near-view factors',()=>{
  for(const profile of ['T3','T1']){
    const scene=new T.Scene(),dayNight=createDayNight(scene,{}),fog=createFog2Pass({profile}),envMaterial=new T.ShaderMaterial();
    try {
      fog.update({hours:5.75,sunEl:-1,clearAirFogDensity:.00075,weather:{state:'fog'}});
      const weatherFx={fog2Pass:profile==='T1'?null:fog,patches:profile==='T1'?[fog.riverFogVertexPatch]:[]};
      dayNight.setXb4({sky:{sky2:{envMaterial}},weatherFx,bindLegacySky(){},sunDirection:(hours,out)=>sunDirectionAt(hours,278,out),weatherLight:()=>({sun:1,skyDesat:0,skyMul:1,ambMul:1}),ambient(){},fogMul:()=>1.5921344836046744*9,exposureMul:()=>1,syncSky(){}});
      for(const nearView of [false,true,false]){
        dayNight.setNearView(nearView);
        const tau=(scene.fog.density*120)**2+fog.uniforms.gfx4d_cityCore.value*120;
        const expected=Math.max(Math.log(50),(scene.fog.density*120)**2);
        assert.ok(Math.abs(tau-expected)<1e-9,JSON.stringify({profile,nearView,density:scene.fog.density,cityCore:fog.uniforms.gfx4d_cityCore.value,tau,expected}));
      }
    } finally {fog.dispose();envMaterial.dispose();scene.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat())m?.dispose();});}
  }
});
test('GFX2FIXb clear/drizzle/fog transitions blend height fog before reaching the destination state',()=>{
  const fog=createFog2Pass({profile:'T1'});
  try {
    const city=(Math.log(50)-(.00075*9*120)**2)/120;
    for(const t of [0,.25,.5,.75,1]){
      fog.update({hours:12,sunEl:60,weather:{state:'fog',from:'drizzle',transitionT:t}});
      for(const [name,expected]of [['gfx4d_fogAmount',t],['gfx4d_fogCore',.035+(.06-.035)*t],['gfx4d_coreTop',9-5*t],['gfx4d_inlandZero',70+90*t],['gfx4d_cityCore',city*t]])assert.ok(Math.abs(fog.uniforms[name].value-expected)<1e-9,JSON.stringify({t,name,actual:fog.uniforms[name].value,expected}));
    }
    fog.update({hours:12,sunEl:60,weather:{state:'clear',from:'fog',transitionT:0}});assert.equal(fog.uniforms.gfx4d_fogAmount.value,1);
    fog.update({hours:12,sunEl:60,weather:{state:'clear',from:'fog',transitionT:1}});assert.equal(fog.uniforms.gfx4d_fogAmount.value,0);assert.equal(fog.uniforms.gfx4d_cityCore.value,0);
  } finally {fog.dispose();}
});
