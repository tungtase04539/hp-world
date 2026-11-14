await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const T = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {makeN1Player,n1LiteFor} = await import('../../js/n1_character.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {riderContacts} = await import('../../js/models_kit.js');
const {nqLookExtras,NQ_COSTUME_KEYS} = await import('../../js/shared/nq_looks.js');
await import('../../js/nq/extras/regalia.js');
const {installAssetFixture} = await import('../../tools/qa/fixride_glb.mjs');
const {installNqMeshyFixture} = await import('../../tools/qa/nq/nqod5_meshy_fixture.mjs');

const dir = process.env.NQOD5_MESHY;
let fixture;
if (dir) { installAssetFixture(); fixture = await installNqMeshyFixture(dir); }
const entries = fixture?.entries || NQ_COSTUME_KEYS.flatMap(key => ['male','female'].map(gender=>({key,gender})));
const rows = [];

for (const [entryIndex,entry] of entries.entries()) test(`NQOD5 ride ${entry.key}/${entry.gender}: selected near/lite contacts and regalia`,
  {skip:dir?false:'NQOD5_MESHY unset: staged Meshy bodies required'},async t => {
    const r = makeN1Player({gender:entry.gender,costumeOverride:entry.key});
    t.after(()=>r.disposeN1()); await r.ready;
    const maxima = {key:entry.key,gender:entry.gender,palmCm:0,driverGripCm:0,passengerTargetCm:0,
      passengerGripCm:0,scooterDriverGripCm:{Left:0,Right:0},hipDegrees:0,footCm:0,kneeMinDegrees:180,kneeMaxDegrees:0,kneeSideMin:Infinity,cases:0};
    const failures = [];
    for (const lite of [false,true]) {
      const distance = lite ? 40 : 0;
      r.ride(false); r.sit(false); r.tickN1(.05,distance); await r.ready;
      assert.equal(r.n1Status().error,null); assert.equal(r.n1Status().override.active,true);
      // NQOE3F TASK2 bounds the shared full cache to the first four templates.
      assert.equal(r.n1Status().lod,lite||n1LiteFor(entry.key)||entryIndex>=4?'lite':'full');
      const extras = nqLookExtras(entry.key==='nq_cn'?'cn':entry.key==='nq_hs'?'hs_bow':'hsw',entry.gender);
      assert.equal(r.setNqExtras(extras),true);
      for (const type of ['scooter','underbone','bigscooter','bike']) for (const passenger of [false,true]) for (const steer of [0,-.35,.35,-.62,.62]) {
        const c = riderContacts(type,passenger,steer);
        r.group.rotation.set(.08,1.1,-.15,'YXZ'); r.group.position.set(3,2,-7);
        r.sit(true); r.ride(true,{type,steer,passenger});
        for (let i=0;i<12;i++) r.tickN1(.05,distance);
        r.group.updateMatrixWorld(true);
        const root = r.group.getObjectByName('N1_'+entry.gender);
        const label = `${lite?'lite':'full'}/${type}/${passenger?'passenger':'driver'}/${steer}`;
        for (const [side,sign] of [['Left',1],['Right',-1]]) {
          const h = root.getObjectByName(side+'Hand'), scale = h.getWorldScale(new T.Vector3());
          const palm = h.localToWorld(new T.Vector3(0,.065/scale.y,.025/scale.z));
          const grip = new T.Vector3(sign*c.grip[0],c.grip[1],c.grip[2]-c.pivot).applyAxisAngle(new T.Vector3(0,1,0),steer);
          grip.z += c.pivot; grip.y += .86-c.seat[1]; grip.z -= c.seat[2];
          const gripCm = palm.distanceTo(r.group.localToWorld(grip))*100;
          if (passenger) maxima.passengerGripCm = Math.max(maxima.passengerGripCm,gripCm);
          else {
            maxima.driverGripCm = Math.max(maxima.driverGripCm,gripCm);
            if (type==='scooter' && steer===0) maxima.scooterDriverGripCm[side] = Math.max(maxima.scooterDriverGripCm[side],gripCm);
          }
          let target;
          if (passenger) {
            // poseRider passenger wrist=(side*.15,.86-.08,.14).
            // R_y(steer)*R_x(pi/2)*(0,.065,.025) is the palm offset:
            // (.065*sin(steer),-.025,.065*cos(steer)).
            target = new T.Vector3(sign*.15+.065*Math.sin(steer),.755,.14+.065*Math.cos(steer));
          } else {
            target = new T.Vector3(sign*c.grip[0],c.grip[1],c.grip[2]-c.pivot).applyAxisAngle(new T.Vector3(0,1,0),steer);
            target.z += c.pivot; target.y += .86-c.seat[1]; target.z -= c.seat[2];
          }
          const palmCm = palm.distanceTo(r.group.localToWorld(target))*100;
          if (passenger) maxima.passengerTargetCm = Math.max(maxima.passengerTargetCm,palmCm);
          maxima.palmCm = Math.max(maxima.palmCm,palmCm);
          if (palmCm > 3) failures.push(`${label}/${side} palm ${palmCm.toFixed(3)} cm`);
          const hip = r.group.worldToLocal(root.getObjectByName(side+'UpLeg').getWorldPosition(new T.Vector3()));
          const knee = r.group.worldToLocal(root.getObjectByName(side+'Leg').getWorldPosition(new T.Vector3()));
          const foot = r.group.worldToLocal(root.getObjectByName(side+'Foot').getWorldPosition(new T.Vector3()));
          const goal = new T.Vector3(sign*c.foot[0],c.foot[1]-c.seat[1]+.86,c.foot[2]-c.seat[2]);
          const footCm = foot.distanceTo(goal)*100;
          maxima.footCm = Math.max(maxima.footCm,footCm);
          if (footCm > 4) failures.push(`${label}/${side} foot ${footCm.toFixed(3)} cm`);
          const bend = knee.clone().sub(hip).angleTo(foot.clone().sub(knee))*180/Math.PI;
          maxima.kneeMinDegrees = Math.min(maxima.kneeMinDegrees,bend); maxima.kneeMaxDegrees = Math.max(maxima.kneeMaxDegrees,bend);
          const line = foot.clone().sub(hip).normalize(), out = knee.clone().sub(hip);out.addScaledVector(line,-out.dot(line));
          const kneeSide = out.dot(new T.Vector3(sign*.3,0,1));maxima.kneeSideMin=Math.min(maxima.kneeSideMin,kneeSide);
          if (bend < 8 || bend > 175 || kneeSide < -1e-6) failures.push(`${label}/${side} knee ${bend.toFixed(3)} degrees, signed ${kneeSide}`);
        }
        const l = r.group.worldToLocal(root.getObjectByName('LeftUpLeg').getWorldPosition(new T.Vector3()));
        const rr = r.group.worldToLocal(root.getObjectByName('RightUpLeg').getWorldPosition(new T.Vector3()));
        const angle = Math.abs(Math.atan2(l.z-rr.z,l.x-rr.x))*180/Math.PI;
        maxima.hipDegrees=Math.max(maxima.hipDegrees,angle);if(angle>5)failures.push(`${label} hip ${angle}`);
        if (extras.includes('cap')) {
          assert.equal(r.helmetStatus().on,true);assert.equal(root.getObjectByName('nq-cap-socket')?.visible,false,'helmet hides cap');
        }
        if (extras.includes('bow')) assert.ok(root.getObjectByName('nq-bow-socket'),'bow remains attached while riding');
        maxima.cases++;
      }
      r.ride(false);r.sit(false);r.tickN1(.05,distance);
      if (extras.includes('cap')) assert.equal(rootOf(r).getObjectByName('nq-cap-socket')?.visible,true);
    }
    maxima.failures=failures; rows.push(maxima);console.log('NQOD5_RIDE maxima '+JSON.stringify(maxima));
    if (process.env.OUT) fs.writeFileSync(`${process.env.OUT}/ride.json`,JSON.stringify(rows,null,2)+'\n');
    assert.equal(failures.length,0,failures.slice(0,12).join('\n'));
  });
function rootOf(r) { return r.group.getObjectByName('N1_'+r.gender); }

function rideControl(t) {
  const scene = new T.Group(), bones = [];
  const bone = (name,parent,x,y,z=0) => {
    const b = new T.Bone(); b.name = name; b.position.set(x,y,z);
    parent.add(b); bones.push(b); return b;
  };
  const hips = bone('Hips',scene,0,.94);
  const spine02 = bone('Spine02',hips,0,.14);
  const spine01 = bone('Spine01',spine02,0,.14);
  const spine = bone('Spine',spine01,0,.12);
  const neck = bone('neck',spine,0,.12);
  const head = bone('Head',neck,0,.08);
  bone('head_end',head,0,.08); bone('headfront',head,0,.03,.08);
  for (const [side,sign] of [['Left',1],['Right',-1]]) {
    const shoulder = bone(side+'Shoulder',spine,sign*.10,.04);
    const arm = bone(side+'Arm',shoulder,sign*.08,0);
    const fore = bone(side+'ForeArm',arm,sign*.25,-.12);
    bone(side+'Hand',fore,sign*.22,-.12);
    const thigh = bone(side+'UpLeg',hips,sign*.09,-.04);
    const shin = bone(side+'Leg',thigh,0,-.43);
    const foot = bone(side+'Foot',shin,0,-.42);
    bone(side+'ToeBase',foot,0,-.05,.12);
  }
  const geometry = new T.BoxGeometry(.4,1.75,.24).translate(0,.875,0), material = new T.MeshStandardMaterial();
  const count = geometry.attributes.position.count, weights = new Float32Array(count*4);
  for (let i=0;i<count;i++) weights[i*4] = 1;
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(count*4),4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const mesh = new T.SkinnedMesh(geometry,material); scene.add(mesh); scene.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  t.after(()=>{ geometry.dispose(); material.dispose(); mesh.skeleton.dispose(); });
  return {scene,animations:['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'].map(name=>new T.AnimationClip(name,1,[]))};
}

test('NQOD5FU regression: short overrides gain reach; adult and cleared overrides retain the complete original ride pose',
  async t => {
    const previous = GLTFLoader.prototype.loadAsync;
    t.after(()=>{
      GLTFLoader.prototype.loadAsync = previous;
      configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace('assets/','assets_lite/'));
    });
    // Identity/scale checks need no external asset. Keep the real skeleton when
    // staged; otherwise exercise every IK chain with a skinned 24-bone control.
    // Neither scaled control is an adult-asset or real-body contact claim.
    const entry = entries.find(e=>e.key==='nq_hs' && e.gender==='female');
    for (const height of [1.55,1.58,1.75,1.80,1.90]) {
      const source = fixture ? await fixture.load(entry) : rideControl(t);
      const originalHeight = new T.Box3().setFromObject(source.scene).getSize(new T.Vector3()).y;
      source.scene.scale.multiplyScalar(height/originalHeight);
      GLTFLoader.prototype.loadAsync = async url => {
        if (String(url).includes('/n2s/')) throw Object.assign(new Error('optional split absent'),{status:404});
        return source;
      };
      configureN1Assets({male:`height-${height}-male`,female:`height-${height}-female`},s=>s,s=>s+'-lite');
      const {makeN1Player:make} = await import(`../../js/n1_character.js?nqod5fu-height=${height}`);
      const r = make({gender:'female'}); t.after(()=>r.disposeN1()); await r.ready;
      r.group.rotation.set(.08,1.1,-.15,'YXZ'); r.group.position.set(3,2,-7);
      const pose = () => {
        r.sit(true); r.ride(true,{type:'scooter',steer:.35});
        for (let i=0;i<12;i++) r.tickN1(.05);
        assert.equal(r.n1Status().error,null);
        r.group.updateMatrixWorld(true);
        const root = rootOf(r), bones = [];
        root.traverse(b=>{if(b.isBone)bones.push(...b.matrixWorld.elements);});
        return {hip:r.group.worldToLocal(root.getObjectByName('Hips').getWorldPosition(new T.Vector3())).y,bones};
      };
      const control = pose();
      assert.ok(Math.abs(control.hip-.86)<1e-10,'no override keeps the 86 cm pelvis even on a short control');
      const samePose = (actual,label) => {
        assert.ok(Math.abs(actual.hip-control.hip)<1e-10,label+' pelvis');
        assert.equal(actual.bones.length,control.bones.length);
        // Rebuilt mixers can differ at sub-micrometre precision after fading.
        const delta = Math.max(...actual.bones.map((n,i)=>Math.abs(n-control.bones[i])));
        assert.ok(delta<1e-6,`${label}: maximum bone-matrix delta ${delta}`);
        return delta;
      };
      r.setCostumeOverride('nq_cn'); await r.ready;
      assert.equal(r.n1Status().override.active,true);
      const overridden = pose();
      assert.ok(overridden.hip<=control.hip+1e-10,'height ratio clamps to one: tall overrides never raise the pelvis');
      if (height<1.75) {
        assert.ok(overridden.hip<control.hip-.08,'short override lowers the pelvis enough to recover hand reach');
        assert.ok(overridden.hip>.75,'reach correction keeps the pelvis near the seat');
      } else samePose(overridden,'adult override retains every bone matrix');
      r.setCostumeOverride(null); await r.ready;
      assert.equal(r.n1Status().override.active,false);
      const clearedDelta = samePose(pose(),'clearing the override restores every bone matrix');
      console.log('NQOD5FU_HEIGHT '+JSON.stringify({heightM:height,controlHipM:control.hip,overrideHipM:overridden.hip,clearedMatrixDelta:clearedDelta}));
      r.disposeN1();
    }
  });
