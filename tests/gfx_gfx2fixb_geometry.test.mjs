await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createClouds}=await import('../js/gfx/sky/clouds.js');
const {createSky2,skyColorJS}=await import('../js/gfx/sky/sky2.js');
const {fogIntegral,createFog2Pass}=await import('../js/gfx/weather/fog2.js');
const {Vector2}=await import('three');

test('GFX2FIXb cloud rays intersect an absolute world altitude at ground and high cameras',()=>{
  const clouds=createClouds({profile:'T1',seed:314159}),sky=createSky2({profile:'T1',clouds,registerWarm:()=>()=>{}});
  try {
    const n=clouds.settings.resolution,layer=Uint8Array.from({length:n*n},(_,i)=>Math.round(128+110*Math.sin((i%n+.5)/n*Math.PI*8)));
    clouds.setDecodedLayers(clouds.states.map(()=>layer),n,n);clouds.update({weather:{state:'cloudy'}});sky.update({hours:15.5,doy:278});
    const direction=[.3,.8,-.4],frame={uniforms:sky.uniforms,clouds};
    // Both rays hit the same point on the horizontal layer. The second eye is
    // 800 m higher and 800*(dx, dz)/dy further along that very same ray.
    const ground=skyColorJS(direction,{...frame,cameraPosition:[0,0,0]}),high=skyColorJS(direction,{...frame,cameraPosition:[300,800,-400]});
    for(let c=0;c<3;c++)assert.ok(Math.abs(ground[c]-high[c])<1e-9,JSON.stringify({ground,high,channel:c}));
  } finally {sky.dispose();clouds.dispose();}
});
test('GFX2FIXb world-metre fog integration stays finite, reversible and empty above/below its layer',()=>{
  for(const [a,b,d]of [[5,5.000001,120],[9,9.00001,120],[-2,14,80],[65,0,500],[-5,-2,100],[12,65,1000]]){
    const options={core:.06,coreTop:4,fadeTop:11},value=fogIntegral(a,b,d,options),reverse=fogIntegral(b,a,d,options);
    assert.ok(Number.isFinite(value)&&value>=0);assert.ok(Math.abs(value-reverse)<1e-10);
    let sum=0;const n=20000;for(let i=0;i<n;i++){const h=a+(b-a)*(i+.5)/n,t=Math.max(0,Math.min(1,(h-1.6)/9.4));sum+=h<0?0:.06*(1-t*t*(3-2*t));}
    assert.ok(Math.abs(value-sum*d/n)<.0002,JSON.stringify({a,b,d,value,expected:sum*d/n}));
  }
});
test('GFX2FIXb repeated fog draws retain the resolved depth viewport and its current scale',()=>{
  const uvScale=new Vector2(.67,.67),fog=createFog2Pass({profile:'T3',uvScale});
  try {
    fog.setSceneInputs({depthTexture:{image:{width:139,height:139}}});
    const renderer={setRenderTarget(){},render(){}},draw=()=>fog.render(renderer,{}, {texture:{}});
    for(let i=0;i<20;i++){draw();assert.equal(Math.round(fog.uniforms.gfx4d_depthScale.value.x*139),93,'Quantizing a valid rectangle must not eat a pixel on later frames');}
    uvScale.set(.5,.5);draw();assert.equal(Math.round(fog.uniforms.gfx4d_depthScale.value.x*139),69,'Render uses the latest resolved viewport, without a stale update frame');
  } finally {fog.dispose();}
});
