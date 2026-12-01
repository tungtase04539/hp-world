import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./net/register.mjs');
const T=await import('three');
const {SK}=await import('../js/models_kit.js');
const {makeHumanoid}=await import('../js/character.js');
const {makeN1Player}=await import('../js/n1_character.js');
const {FishKinematics}=await import('../js/hobby/fish_sim.js');
const {installAssetFixture}=await import('../tools/qa/fixride_glb.mjs');
const {configureN1Assets}=await import('../js/n1_assets.js');
const spec={right:[-.2,1.15,.3],left:[.15,1.35,.35],grip:.8};
function check(r){const out=new T.Vector3(),target=new T.Vector3();r.group.updateMatrixWorld(true);for(const side of ['L','R']){
 assert.equal(r.palmWorld(side,out),out);r.group.localToWorld(target.fromArray(side==='L'?spec.left:spec.right));assert.ok(out.distanceTo(target)<.03,side+' palm error '+out.distanceTo(target));
}}
test('procedural hold reaches palm contacts, is reversible and riding wins',()=>{
 const r=makeHumanoid();r.group.position.set(2,3,-4);r.group.rotation.y=.7;r.setHold(spec);r.animate(.1,0,0);check(r);
 r.setHold(null);r.animate(.1,0,0);assert.ok(r.palmWorld('R',new T.Vector3()).distanceTo(r.group.localToWorld(new T.Vector3().fromArray(spec.right)))>.1);
 r.setHold(spec);r.ride(true);const before=r.palmWorld('R',new T.Vector3()).clone();r.setHold(null);assert.ok(before.distanceTo(r.palmWorld('R',new T.Vector3()))<1e-9);r.ride(false);
});
for(const quality of ['full','lite'])test('N1 '+quality+' male/female hold and release after clip update', {skip:!fs.existsSync((quality==='lite'?'assets_lite/':'assets/')+'N1_Nam.glb')},async()=>{
 installAssetFixture();const dir=quality==='lite'?'assets_lite/':'assets/';configureN1Assets({male:dir+'N1_Nam.glb',female:dir+'N1_Nu.glb'},s=>s,s=>s);
 let maxRodError=0;for(const gender of ['male','female']){
  const r=makeN1Player({gender});await r.ready;assert.equal(r.n1Status().error,null);
  r.group.position.set(3,2,-7);r.group.rotation.set(.03,1.1,-.04,'YXZ');r.setHold(spec);
  for(let i=0;i<12;i++){r.animate(.05,0,i*.05);r.tickN1(.05);}check(r);assert.equal(r.n1Status().compatibility,false);
  const kin=new FishKinematics();for(const phase of ['ready','casting','floating','reeling'])for(const time of [0,.2,.35,.45,.55,1]){kin.step(phase,time,.7);r.setHold(kin);r.animate(.05,0,time);r.tickN1(.05);for(const side of ['L','R']){const actual=r.palmWorld(side,new T.Vector3()),target=r.group.localToWorld(new T.Vector3().fromArray(side==='L'?kin.left:kin.right));maxRodError=Math.max(maxRodError,actual.distanceTo(target));assert.ok(actual.distanceTo(target)<.03,gender+'/'+phase+'/'+time+'/'+side+' rod grip error '+actual.distanceTo(target));}}
  // Explicit wrist mode skips the contact offset; both wrists now land on the supplied targets.
  const wrists={...spec,wrist:true};r.setHold(wrists);r.animate(.05,0,1);r.tickN1(.05);
  for(const side of ['L','R']){const hand=r.group.getObjectByName(side==='L'?'LeftHand':'RightHand'),actual=hand.getWorldPosition(new T.Vector3()),target=r.group.localToWorld(new T.Vector3().fromArray(side==='L'?spec.left:spec.right));assert.ok(actual.distanceTo(target)<.03,gender+' wrist '+side+': '+actual.distanceTo(target));assert.ok(r.palmWorld(side,new T.Vector3()).distanceTo(target)>.04);}
  r.setHold(null);r.tickN1(.1);assert.ok(r.palmWorld('R',new T.Vector3()).distanceTo(r.group.localToWorld(new T.Vector3().fromArray(spec.right)))>.1);
  r.disposeN1();
 }
 console.log('N1 '+quality+' max rod grip error (metres)',maxRodError);
});

test('F18 procedural wrist mode reaches the anatomical wrist while default still reaches the palm',()=>{
 const r=makeHumanoid();r.group.position.set(2,3,-4);r.group.rotation.y=.7;r.setHold({...spec,wrist:true});r.animate(.1,0,0);
 for(const side of ['L','R']){const wrist=new T.Vector3((side==='L'?1:-1)*(SK.wrX-SK.elX),SK.wrY-SK.elY,SK.wrZ-SK.elZ),actual=(side==='L'?r.foreL:r.foreR).localToWorld(wrist),target=r.group.localToWorld(new T.Vector3().fromArray(side==='L'?spec.left:spec.right));assert.ok(actual.distanceTo(target)<.005,side+' wrist '+actual.distanceTo(target));}
 r.setHold(spec);r.animate(.1,0,0);check(r);
});
