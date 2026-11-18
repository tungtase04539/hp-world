await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const G=await import('../../js/lm/night_glow.js');

test('NQMISC2 #1 all landmark bulbs fade through dawn/dusk without the old 3 percent visibility step',()=>{
 const scene=new THREE.Scene(),night={value:0},data=G.collectPlaceBulbs({ground:()=>2});
 const lights=G.createPlaceLights({scene,nightU:night,data});
 try{assert.ok(data.n>0);assert.equal(lights.mesh.material.uniforms.uNight,night);
  for(const n of [0,.0001,.001,.01,.0299,.03,.0301,.1,.5,1,.03,.001,0]){
   night.value=n;lights.update(n);assert.equal(lights.mesh.visible,n>0,'night '+n);
  }
  assert.match(G.BULB_FS,/gl_FragColor\.rgb \*= max\( shape, 0\.0 \) \* vBulb\.a/);
  assert.doesNotMatch(G.BULB_VS,/vBulb\.a < 0\.004/,'no early shader cut-off either');
  assert.match(G.BULB_VS,/vBulb = vec4\( aColor, uNight \* fade \* k \* k \)/);
 }finally{lights.mesh.geometry.dispose();lights.mesh.material.dispose();scene.clear();}
});

test('NQMISC2 #1 facade emission remains exactly zero by day and unchanged at full night for other landmarks',()=>{
 const old={strength:.80,floor:.34,base:2,height:19,warm:[1,.80,.52],up:.24,soffit:1.25};
 for(const place of ['lmp_nhahat_stucco','lmp_postoffice_stucco','lmp_ga_stucco','lm_market','lmp_thptnq_stucco']){
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial());mesh.name=place;
  assert.equal(G.wantsPlaceGlow(mesh),true);
  for(const y of [2,6,19,40])for(const ny of [-1,0,1]){
   assert.equal(G.placeGlowLevel(0,y,ny),0);
   assert.equal(G.placeGlowLevel(1,y,ny),G.placeGlowLevel(1,y,ny,old));
  }
  mesh.geometry.dispose();mesh.material.dispose();
 }
});
