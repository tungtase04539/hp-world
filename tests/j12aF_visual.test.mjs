import test from 'node:test';
import assert from 'node:assert/strict';
await import('./net/register.mjs');
const T=await import('three'),sim=await import('../js/hobby/fish_sim.js');
const {createFishMeshes}=await import('../js/hobby/fish_mesh.js');
const {FISHING_SPOTS}=await import('../js/shared/fish_spots.js');
function fixture(reduced=false,tier=0){const scene=new T.Scene(),group=new T.Group(),camera=new T.PerspectiveCamera();scene.add(group);return {camera,m:createFishMeshes({scene,tier,camera,cam:{reduceMotion:reduced},world:{},player:{group,setHold(){},palmWorld:(s,v)=>v.set(0,2,0)}})};}
test('F1 float readability clamps at 1 and 3.5 and scales the persistent ring and dips',()=>{
 for(const [d,want] of [[0,1],[3,1],[7,1],[14,2],[24.5,3.5],[100,3.5]])assert.equal(sim.floatReadabilityScale?.(d),want);
 const {m,camera}=fixture();try{const spot=FISHING_SPOTS[0];m.start(spot);camera.position.set(spot.cx,spot.waterY,spot.cz+14);const s={active:true,phase:'floating',elapsed:3,progress:0,tension:0};m.update(s,0,0,false);assert.ok(Math.abs(m.bobber.scale.x-2)<.001);const y=m.bobber.position.y;
  const alpha=m.bobber.geometry.attributes.fishAlpha;assert.equal(alpha.array[m.bobber.userData.idleStart],Math.fround(.35));m.burst(true);s.phase='nibble';m.update(s,0,0,false);assert.ok(Math.abs(y-m.bobber.position.y-.06)<.001);assert.equal(alpha.array[m.bobber.userData.idleStart],.5);
 }finally{m.destroy();}
});
test('F2 all tiers have the optical additive sprite; F10 line colour changes only across day/night',()=>{
 for(const tier of [0,1,2,3]){const {m}=fixture(false,tier);try{m.start(FISHING_SPOTS[0]);const s={active:true,phase:'floating',elapsed:3,progress:0,tension:0};m.update(s,0,0,false);const glow=m.root.getObjectByName('hobby_fish_light');assert.equal(glow?.isSprite,true);assert.equal(glow.material.sizeAttenuation,false);assert.equal(glow.material.blending,T.AdditiveBlending);assert.equal(glow.material.toneMapped,false);assert.equal(glow.material.depthWrite,false);assert.equal(glow.scale.x,sim.floatGlowScale(m.bobber.scale.x));assert.deepEqual([glow.material.color.r,glow.material.color.g,glow.material.color.b],Array(3).fill(tier>=2?1.6:3));assert.equal(glow.visible,false);assert.equal(m.line.material.color.getHex(),0xd9d0ba);assert.equal(m.line.material.opacity,.45);
 let writes=0,value=glow.visible;Object.defineProperty(glow,'visible',{get:()=>value,set:v=>{value=v;writes++;},configurable:true});m.update(s,0,0,true);m.update(s,0,0,true);assert.equal(writes,1);assert.equal(value,true);assert.equal(m.line.material.color.getHex(),0x5a6577);assert.equal(m.line.material.opacity,.22);
 }finally{m.destroy();}}
});
test('F11 reduced motion uses the normal end pose of each phase, including floating and bent reeling',()=>{
 const {m}=fixture(true),normal=new sim.FishKinematics();try{m.start(FISHING_SPOTS[0]);for(const phase of ['ready','casting','floating','nibble','bite','hooked','reeling','result']){const s={active:true,phase,elapsed:.1,progress:0,tension:.7,caught:false};normal.step(phase,phase==='casting'?.55:1.2,.7,0);m.update(s,.016,1,false);assert.ok(Math.abs(m.kin.pitch-normal.pitch)<1e-9,phase+': '+m.kin.pitch+' != '+normal.pitch);}}finally{m.destroy();}
});

test('F10 fishing line has subdued day/night materials and no repeated colour writes within a phase',()=>{
 const {m}=fixture();try{m.start(FISHING_SPOTS[0]);const s={active:true,phase:'floating',elapsed:3,progress:0,tension:0};m.update(s,0,0,false);assert.equal(m.line.material.color.getHex(),0xd9d0ba);assert.equal(m.line.material.opacity,.45);let writes=0;const set=m.line.material.color.setHex;m.line.material.color.setHex=function(value){writes++;return set.call(this,value);};m.update(s,0,0,true);m.update(s,0,0,true);assert.equal(writes,1);assert.equal(m.line.material.color.getHex(),0x5a6577);assert.equal(m.line.material.opacity,.22);m.update(s,0,0,false);assert.equal(writes,2);assert.equal(m.line.material.opacity,.45);}finally{m.destroy();}
});
