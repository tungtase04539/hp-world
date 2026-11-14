import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { configureN1Assets } from '../../js/n1_assets.js';
import { cloneN1, makeN1Player } from '../../js/n1_character.js';
import { NQ_COSTUME_KEYS } from '../../js/shared/nq_looks.js';

const fixtureRoot = process.env.NQOD1_STANDIN;
const clips = ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'];
const bones = ['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase',
  'Spine02','Spine01','Spine','LeftShoulder','LeftArm','LeftForeArm','LeftHand','neck','Head','head_end','headfront',
  'RightShoulder','RightArm','RightForeArm','RightHand'];
const dt = 1/30, point = new THREE.Vector3();
function geometryOnly(file) {
  const data=fs.readFileSync(file), len=data.readUInt32LE(12), json=JSON.parse(data.subarray(20,20+len));
  // CPU skinning uses the pinned geometry, joints and clips verbatim. Textures
  // cannot affect these measurements and would require a browser image decoder.
  delete json.images; delete json.textures;
  for(const material of json.materials||[]) {
    delete material.normalTexture; delete material.occlusionTexture; delete material.emissiveTexture;
    if(material.pbrMetallicRoughness) { delete material.pbrMetallicRoughness.baseColorTexture; delete material.pbrMetallicRoughness.metallicRoughnessTexture; }
  }
  const text=JSON.stringify(json), j=Buffer.from(text.padEnd(Math.ceil(text.length/4)*4,' ')), bin=data.subarray(20+len);
  const out=Buffer.alloc(20+j.length+bin.length);data.copy(out,0,0,12);out.writeUInt32LE(out.length,8);
  out.writeUInt32LE(j.length,12);out.writeUInt32LE(0x4e4f534a,16);j.copy(out,20);bin.copy(out,20+j.length);
  return out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
}
const actualRoot = rig => rig.group.getObjectByName('N1_'+rig.gender);
function tick(rig,count=36,distance=0) { for(let i=0;i<count;i++)rig.tickN1(dt,distance);rig.group.updateMatrixWorld(true); }
function lowestSole(root) {
  root.updateMatrixWorld(true); let y=Infinity;
  root.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)<.35) {
      point.fromBufferAttribute(p,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);y=Math.min(y,point.y);
    }
  });
  return y;
}
function clipSample(source,name) {
  const root=cloneN1(source.scene), mixer=new THREE.AnimationMixer(root), clip=THREE.AnimationClip.findByName(source.animations,name);
  assert.ok(clip,`authored ${name} clip`); mixer.clipAction(clip).play();
  const hips=root.getObjectByName('Hips'), leg=root.getObjectByName('LeftUpLeg'), origin=new THREE.Vector3(), first=new THREE.Quaternion();
  let motion=0,rotation=0,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<=36;i++) {
    mixer.update(i?dt:0); root.updateMatrixWorld(true); hips.getWorldPosition(point);
    if(i===0){origin.copy(point);first.copy(leg.quaternion);}
    motion=Math.max(motion,Math.hypot(point.x-origin.x,point.z-origin.z));
    rotation=Math.max(rotation,first.angleTo(leg.quaternion)*180/Math.PI); minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
  }
  const result={clip:name,hipY:point.y,hipMinY:minY,hipMaxY:maxY,hipXZ:motion,legDegrees:rotation};
  mixer.stopAllAction();mixer.uncacheRoot(root);
  const skeletons=new Set();root.traverse(m=>{if(m.skeleton)skeletons.add(m.skeleton);});for(const s of skeletons)s.dispose();
  return result;
}

for(const gender of ['male','female'])for(const lite of [false,true]) test(`NQOD1 stand-in ${gender}/${lite?'lite':'full'}: clips, soles, seated hips and rider palms`,
  {skip:!fixtureRoot},async t=>{
    const requests=[];
    const remap=url=>url.replace(/\/n2\/nq_(?:hs|hsw|cn|le)_(male|female)\.glb$/,'/n2/cong_so_$1.glb');
    configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace('assets/','assets_lite/'),async url=>{
      requests.push(url); return geometryOnly(path.join(fixtureRoot,remap(url)));
    });
    const distance=lite?40:0, prefix=lite?'assets_lite':'assets', loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const source=await loader.parseAsync(geometryOnly(path.join(fixtureRoot,prefix,'n2',`cong_so_${gender}.glb`)),'');
    const baseline=await loader.parseAsync(geometryOnly(path.join(fixtureRoot,prefix,gender==='male'?'N1_Nam.glb':'N1_Nu.glb')),'');
    const joints=[];source.scene.traverse(mesh=>{if(mesh.isSkinnedMesh)joints.push(...mesh.skeleton.bones.map(b=>b.name));});
    assert.deepEqual([...new Set(joints)].sort(),[...bones].sort(),'24 N1 joints resolved by name');
    const rows=clips.map(name=>clipSample(source,name)), baseRows=clips.map(name=>clipSample(baseline,name));
    for(const row of rows.filter(r=>r.clip==='Walk'||r.clip==='Run')) {
      assert.ok(row.hipXZ<.02,`${row.clip}: hips X/Z ${row.hipXZ} m`);
      assert.ok(row.legDegrees>10,`${row.clip}: thigh motion ${row.legDegrees} degrees`);
    }
    const drop=rows[0].hipY-rows.find(r=>r.clip==='Sit').hipY, baseDrop=baseRows[0].hipY-baseRows.find(r=>r.clip==='Sit').hipY;
    assert.ok(drop>=.18,`Sit drop ${drop} m`); assert.ok(Math.abs(drop-baseDrop)<.03,`Sit vs N1 ${Math.abs(drop-baseDrop)} m`);
    const base=makeN1Player({gender}), rig=makeN1Player({gender,costumeOverride:'nq_hs'});
    t.after(()=>{base.disposeN1();rig.disposeN1();});
    await Promise.all([base.ready,rig.ready]);
    for(const actor of [base,rig]){actor.tickN1(dt,distance);await actor.ready;tick(actor,36,distance);}
    const sole=lowestSole(actualRoot(rig)); assert.ok(Math.abs(sole)<.02,`Idle soles ${sole} m`);
    let triangles=0;source.scene.traverse(mesh=>{if(mesh.isMesh)triangles+=(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3;});
    assert.ok(triangles<=29900,`${triangles} triangles`);
    const palms=[];
    for(const type of ['scooter','bike']) {
      for(const actor of [base,rig]){actor.sit(true);actor.ride(true,{type});tick(actor,36,distance);}
      assert.equal(rig.n1Status().clip,'Idle');assert.equal(rig.helmetStatus().on,true);
      assert.equal(actualRoot(rig).getObjectByName('traffic-helmet-socket').parent.name,'Head');
      for(const side of ['L','R']) {
        const a=rig.palmWorld(side,new THREE.Vector3()), b=base.palmWorld(side,new THREE.Vector3()), error=a.distanceTo(b);
        palms.push({type,side,error});assert.ok(error<.03,`${type}/${side}: ${error} m vs N1`);
      }
      actualRoot(rig).traverse(mesh=>{if(mesh.userData.rideGripMorph!==undefined)assert.equal(mesh.morphTargetInfluences[mesh.userData.rideGripMorph],1);});
    }
    for(const key of NQ_COSTUME_KEYS) {
      rig.setCostumeOverride(key);await rig.ready;tick(rig,36,distance);
      assert.equal(rig.n1Status().override.active,true);assert.equal(rig.helmetStatus().on,true);
    }
    assert.equal(requests.filter(url=>/\/n2s\/nq_/.test(url)).length,0);
    console.log('NQOD1_STANDIN '+JSON.stringify({gender,lite,triangles,sole,drop,baseDrop,palms,clips:rows,requests}));
    const resources=new Set();for(const gltf of [source,baseline])gltf.scene.traverse(mesh=>{if(mesh.isMesh){resources.add(mesh.geometry);resources.add(mesh.material);if(mesh.skeleton)resources.add(mesh.skeleton);}});
    for(const resource of resources)resource.dispose();
  });
