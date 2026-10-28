import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {makeN1Player} from '../../js/n1_character.js';
import {riderContacts} from '../../js/models_kit.js';
import {installAssetFixture} from '../../tools/qa/fixride_glb.mjs';
import {PAID_OUTFITS, OUTFITS} from '../../js/shared/roleplay.js';
import {makeHumanoid} from '../../js/character.js';
import {SK} from '../../js/models_kit.js';

test('real N1 full/lite male/female: palms within 3 cm; hip heading within 5 degrees, including steering and lean',
 {skip: !fs.existsSync('assets/N1_Nam.glb')&&!fs.existsSync('C:/Users/Admin/hp-world-work/rel/dist-solo/assets/N1_Nam.glb')}, async () => {
  installAssetFixture();
  let maxHand = 0, maxHip = 0;
  for (const gender of ['male','female']) for (const lite of [false,true]) {
    const r = makeN1Player({gender}); await r.ready;
    if (lite) { r.tickN1(.05,40); await r.ready; }
    assert.equal(r.n1Status().error,null);
    for (const type of ['scooter','underbone','bigscooter','bike']) for (const steer of [0,-.35,.35,-.62,.62]) {
      const c=riderContacts(type,false,steer);
      r.group.rotation.set(.08,1.1,-.15,'YXZ'); r.group.position.set(3,2,-7);
      r.sit(true); r.ride(true,{type,steer});
      for(let i=0;i<12;i++) r.tickN1(.05,lite?40:0);
      r.group.updateMatrixWorld(true);
      const root=r.group.getObjectByName('N1_'+gender);
      for(const [name,side] of [['LeftHand',1],['RightHand',-1]]) {
        const h=root.getObjectByName(name), scale=h.getWorldScale(new T.Vector3());
        const palm=h.localToWorld(new T.Vector3(0,.065/scale.y,.025/scale.z));
        const grip=new T.Vector3(side*c.grip[0],c.grip[1],c.grip[2]-c.pivot).applyAxisAngle(new T.Vector3(0,1,0),steer);
        grip.z+=c.pivot; grip.y+=.86-c.seat[1];grip.z-=c.seat[2];r.group.localToWorld(grip);
        const error=palm.distanceTo(grip);maxHand=Math.max(maxHand,error);
        assert.ok(error<=.03,`${gender}/${lite}/${type}/${steer}/${name}: ${error} m`);
      }
      const l=r.group.worldToLocal(root.getObjectByName('LeftUpLeg').getWorldPosition(new T.Vector3()));
      const rr=r.group.worldToLocal(root.getObjectByName('RightUpLeg').getWorldPosition(new T.Vector3()));
      const angle=Math.abs(Math.atan2(l.z-rr.z,l.x-rr.x))*180/Math.PI;maxHip=Math.max(maxHip,angle);
      assert.ok(angle<=5,`hip ${angle} degrees`);
    }
    r.ride(false);r.sit(false);r.tickN1(.25,lite?40:0);
    r.disposeN1();
  }
  console.log('FIXRIDE measured maxima', {handCm:maxHand*100,hipDegrees:maxHip});
});

test('every available N2 outfit retains the same grip constraints and independent grip morph',
 {skip: !fs.existsSync('assets/n2/phuong_do_female.glb')}, async () => {
  installAssetFixture();
  for(const gender of ['male','female']) for(const lite of [false,true]) for(const outfit of PAID_OUTFITS){
    const r=makeN1Player({gender});await r.ready;r.setOutfit(outfit.id);await r.ready;
    if(lite){r.tickN1(.05,40);await r.ready;}
    assert.equal(r.n1Status().error,null,`${gender}/${outfit.n2}`);
    r.sit(true);r.ride(true);r.tickN1(.1,lite?40:0);r.group.updateMatrixWorld(true);
    assert.equal(r.n1Status().compatibility,false);
    const root=r.group.getObjectByName('N1_'+gender),c=riderContacts();
    for(const [name,side] of [['LeftHand',1],['RightHand',-1]]){
      const h=root.getObjectByName(name),s=h.getWorldScale(new T.Vector3());
      const p=h.localToWorld(new T.Vector3(0,.065/s.y,.025/s.z));
      const target=r.group.localToWorld(new T.Vector3(side*c.grip[0],c.grip[1]-.91+.86,c.grip[2]+.05));
      assert.ok(p.distanceTo(target)<=.03,`${gender}/${lite}/${outfit.n2}/${name}`);
    }
    r.ride(false);root.traverse(m=>{if(m.userData.rideGripMorph!==undefined)assert.equal(m.morphTargetInfluences[m.userData.rideGripMorph],0);});
    r.disposeN1();
  }
});

test('legacy wardrobe grips follow steering and dismount restores every bind translation', () => {
 const r=makeHumanoid();r.setOutfit(1);
 const before=r.mesh.skeleton.bones.map(b=>b.position.clone());
 for(const outfit of OUTFITS)for(const steer of [0,-.35,.35]){
  r.setOutfit(outfit.id);
  r.sit(true);r.ride(true,{steer});r.group.updateMatrixWorld(true);
  const c=riderContacts('scooter',false,steer);
  for(const [name,side]of [['foreL',1],['foreR',-1]]){
   const dir=new T.Vector3(side*(SK.wrX-SK.elX),SK.wrY-SK.elY,SK.wrZ-SK.elZ);
   const p=r[name].localToWorld(dir.clone().addScaledVector(dir.clone().normalize(),.06));
   const grip=new T.Vector3(side*c.grip[0],c.grip[1],c.grip[2]-c.pivot).applyAxisAngle(new T.Vector3(0,1,0),steer);grip.z+=c.pivot;
   grip.y+=.86-c.seat[1];grip.z-=c.seat[2];
   assert.ok(p.distanceTo(grip)<=.03,`${name}/${steer}: ${p.distanceTo(grip)} m`);
  }
 }
 r.ride(false);r.sit(false);
 r.mesh.skeleton.bones.forEach((b,i)=>assert.ok(b.position.distanceTo(before[i])<1e-9));
 r.mesh.geometry.dispose();r.mesh.skeleton.dispose();
});
