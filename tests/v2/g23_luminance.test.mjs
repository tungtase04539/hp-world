// Numeric, render-free guard for the house light floor AND installed surface
// colours. The browser probe also samples rendered swatches (ACES, actual rig).
import test from 'node:test';import assert from 'node:assert/strict';
await import('../net/register.mjs');
const THREE=await import('three');
const {createNhahatScene,HALL_READABILITY:H}=await import('../../js/interior/special/nhahat.js');
const luminance=c=>.2126*c.r+.7152*c.g+.0722*c.b;
const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
test('hall navigation surfaces retain ≥3:1 linear luminance contrast and a bright light floor in every show state/tier',()=>{
 for(const tier of [0,1,2,3]){
  const v=createNhahatScene({tier,cell:'nhahat_khan_phong'});
  try{for(const state of ['idle','preshow','show','interval']){
   v.setShowState(state);v.update({player:{x:11,z:9.2,y:0},dt:3});
   const floor=v.scene.getObjectByName('special-floor');assert.ok(floor);
   const fabric=v.scene.getObjectByName('d3:b:fabric'),col=new THREE.Color(),found=new Set();
   for(let i=0;i<fabric.count;i++){fabric.getColorAt(i,col);for(const [kind,token] of [['seat',H.seat],['carpet',H.carpet]])if(['r','g','b'].every(k=>Math.abs(col[k]-new THREE.Color(token)[k])<1e-6)){
    found.add(kind);assert.ok(luminance(col)>=(kind==='seat'?.44:.12),`${kind} lightness floor`);assert.ok(luminance(floor.material.color)<=.009,'floor reflectance ceiling');assert.ok(contrast(luminance(col),luminance(floor.material.color))>=3,`${state} T${tier} ${kind}`);
   }}
   assert.deepEqual([...found].sort(),['carpet','seat']);
   // These independent minima deliberately do not follow the authored show dimmer.
   assert.ok(v.hemi.intensity>=1.3);assert.ok(v.scene.getObjectByName('special-player-key').intensity>=2.8);assert.ok(v.scene.getObjectByName('special-player-rim').intensity>=1.4);
   const rim=v.scene.getObjectByName('d3:b:emitSeat');assert.equal(rim.count,216);assert.equal(rim.material.toneMapped,false);
   const pools=v.scene.getObjectByName('special-stage-pools');assert.equal(pools.count,5);assert.ok(pools.material.opacity>=.06);
   if(tier>=2){const key=v.scene.getObjectByName('special-stage-key');assert.ok(key.isSpotLight);assert.ok(key.intensity>=48);assert.equal(key.castShadow,false);}
  }}finally{v.dispose();}
 }
});
