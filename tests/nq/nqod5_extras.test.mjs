await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const T = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {attachNqExtras,nqExtrasGeometry,_disposeShared} = await import('../../js/nq/extras/regalia.js').catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===new URL('../../js/nq/extras/regalia.js',import.meta.url).href)return {};
  throw error;
});
const {NQ_LOOKS,nqLookExtras,nqCostumeKey,getNqExtrasFactory} = await import('../../js/shared/nq_looks.js');
const {makeN1Player,cloneN1} = await import('../../js/n1_character.js');
const {makeHumanoid} = await import('../../js/character.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {installAssetFixture} = await import('../../tools/qa/fixride_glb.mjs');
const {installNqMeshyFixture,NQ_MESHY_CLIPS,renameNqClips} = await import('../../tools/qa/nq/nqod5_meshy_fixture.mjs');

const dir = process.env.NQOD5_MESHY, skip = dir ? false : 'NQOD5_MESHY unset: staged Meshy bodies required';
let fixture;
if (dir) { installAssetFixture(); fixture = await installNqMeshyFixture(dir); }
const entries = fixture?.entries || [];
const count = group => { let n=0;group.traverse(()=>n++);return n; };
const sockets = group => { const list=[];group.traverse(o=>{if(/^nq-(cap|bow)-socket$/.test(o.name))list.push(o);});return list; };
function skin(mesh,i,p=new T.Vector3()) { p.fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,p);return mesh.localToWorld(p); }
function weight(mesh,i,pattern) {
  const a=mesh.geometry.attributes;let w=0;
  for(let k=0;k<4;k++)if(pattern.test(mesh.skeleton.bones[a.skinIndex.array[i*4+k]]?.name || ''))w+=a.skinWeight.array[i*4+k];
  return w;
}
function boardHalfSide(group) {
  // The first twelve triangles are the solid board. Read their actual corners
  // independently of the fitting constants and of the cord/crown bounds.
  const p=group.getObjectByName('nq-mortarboard').geometry.attributes.position;
  let half=0;for(let i=0;i<36;i++)half=Math.max(half,Math.abs(p.getX(i)),Math.abs(p.getZ(i)));
  return half;
}
function disposeSource(source) {
  const geometries=new Set(),materials=new Set(),skeletons=new Set();
  source.scene.traverse(m=>{if(m.isMesh){geometries.add(m.geometry);for(const mat of [].concat(m.material))materials.add(mat);if(m.skeleton)skeletons.add(m.skeleton);}});
  for(const item of [...geometries,...materials,...skeletons])item.dispose();
}
function standin(gender,cm) {
  const scene=new T.Group(),armature=new T.Group();armature.scale.setScalar(cm?.01:1);scene.add(armature);
  const names=['Hips','Spine02','neck','Head'],bones=names.map(name=>{const b=new T.Bone();b.name=name;return b;});
  const factor=cm?100:1,short=gender==='female'?.93:1;
  bones[0].position.y=.94*short*factor;armature.add(bones[0]);
  for(let i=1;i<4;i++){bones[i].position.y=[0,.22,.22,.08][i]*short*factor;bones[i-1].add(bones[i]);}
  scene.updateMatrixWorld(true);
  const headY=bones[3].getWorldPosition(new T.Vector3()).y,neckY=bones[2].getWorldPosition(new T.Vector3()).y;
  const head=new T.SphereGeometry(.09,12,8).scale(1,1.35,1).translate(0,headY+.10,0);
  const collar=new T.SphereGeometry(.065,12,8).scale(1,.7,1).translate(0,neckY-.025,0);
  const p=[],si=[],sw=[];
  for(const [g,index]of [[head,3],[collar,2]]){const flat=g.toNonIndexed();for(let i=0;i<flat.attributes.position.count;i++){p.push(flat.attributes.position.getX(i),flat.attributes.position.getY(i),flat.attributes.position.getZ(i));si.push(index,0,0,0);sw.push(1,0,0,0);}flat.dispose();g.dispose();}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));geometry.computeVertexNormals();
  const mesh=new T.SkinnedMesh(geometry,new T.MeshStandardMaterial());scene.add(mesh);mesh.bind(new T.Skeleton(bones));
  return {scene,animations:NQ_MESHY_CLIPS.map(name=>new T.AnimationClip(name,1,[]))};
}

test('NQOD5 regression: importing regalia registers the D1 factory and install adds exactly its one lazy import',()=>{
  assert.equal(typeof attachNqExtras,'function','regalia factory implementation exists');
  assert.equal(getNqExtrasFactory(),attachNqExtras);
  const file='js/nq/glue/install.js',line="import '../extras/regalia.js';\n";
  // Exact install.js bytes at pinned base bf22b9bdcdaa6a9458b83aba4751bc4c57de1f0e.
  // A committed byte digest keeps this check independent of host Git history.
  const beforeSha='72178435c5e5f5f7b14337cb7e4140ecf12b4d2d98de65f82db9b29d11a1c0dd';
  const after=fs.readFileSync(file,'utf8');assert.equal(after.split(line).length,2);
  assert.equal(createHash('sha256').update(after.replace(line,'')).digest('hex'),beforeSha);
  assert.ok(after.includes("import {createNqUniform} from '../role/uniform.js';\n"+line));
});

test('shared tier geometry, exact sRGB colours, material ownership and budgets',()=>{
  assert.equal(T.ColorManagement.enabled,true);
  for(const tier of [0,1,2,3]) {
    const g=nqExtrasGeometry(tier),low=tier<=1,tri=name=>g[name].attributes.position.count/3;
    assert.equal(nqExtrasGeometry(tier),g);
    assert.ok(low?tri('cap')<=20:tri('cap')>=26&&tri('cap')<=34);
    assert.ok(low?tri('tassel')<=6:tri('tassel')>=6&&tri('tassel')<=10);
    assert.ok(low?tri('bow')<=24:tri('bow')>=34&&tri('bow')<=44);
    assert.ok(tri('cap')+tri('tassel')<=80);assert.ok(tri('bow')<=80);
    assert.equal(g.material.type,low?'MeshLambertMaterial':'MeshStandardMaterial');assert.equal(g.material.vertexColors,true);
    for(const name of ['cap','tassel','bow']){
      const colours=new Set(),a=g[name].attributes.color;
      for(let i=0;i<a.count;i++)colours.add(new T.Color(a.getX(i),a.getY(i),a.getZ(i)).getHex());
      assert.deepEqual([...colours].sort((a,b)=>a-b),name==='tassel'?[0x7a1e2a]:name==='cap'?[0x1f2a55,0x7a1e2a]:[0x1f2a55]);
    }
    const female=nqExtrasGeometry(tier,true);
    assert.equal(nqExtrasGeometry(tier,true),female);
    for(const name of ['material','tassel','bow'])assert.equal(female[name],g[name],`${name} remains shared across head fits`);
    assert.equal(female.cap.attributes.position.count,g.cap.attributes.position.count);
    assert.equal(female.tassel.attributes.position.count,g.tassel.attributes.position.count);
    const malePositions=g.cap.attributes.position,femalePositions=female.cap.attributes.position;
    assert.ok(Math.abs(femalePositions.getX(0))<Math.abs(malePositions.getX(0)),'female board has less overhang');
    assert.ok(Math.abs(femalePositions.getX(0))>=.095,'board retains at least 1 cm overhang beyond the 8.5 cm crown radius');
    // The crown is the next geometry part; changing the board must not shrink it.
    for(let i=36;i<femalePositions.count-6;i++)for(const axis of ['getX','getY','getZ']){
      if(femalePositions.getY(i)<=0)assert.equal(femalePositions[axis](i),malePositions[axis](i),'crown size unchanged');
    }
  }
});

test('prefix renaming never mistakes Chair Sit Idle for Idle; locomotion holds Hips X/Z',()=>{
  const tracks=[new T.VectorKeyframeTrack('Hips.position',[0,1],[1,2,3,4,5,6])];
  const input=['Armature|walking_2|baselayer','Armature|Chair_Sit_Idle_F|baselayer','Armature|Idle|baselayer'].map(name=>new T.AnimationClip(name,1,tracks));
  const result=renameNqClips(input);assert.deepEqual(result.map(c=>c.name),['Walk','Sit','Idle']);
  assert.deepEqual([...result[0].tracks[0].values],[1,2,3,1,5,3]);assert.deepEqual([...input[0].tracks[0].values],[1,2,3,4,5,6]);
});

test('NQOD5FUFU regression: female mortarboard retains a broad square overhang around the unchanged crown',()=>{
  for(const tier of [1,3]) {
    const geometry=nqExtrasGeometry(tier,true).cap,cap=geometry.attributes.position,half=boardHalfSide({getObjectByName:()=>({geometry})});
    assert.ok(half*2>=.215-1e-8&&half*2<=.225+1e-8,`female board side ${half*200} cm must read as a mortarboard`);
    const corners=new Set();for(let i=0;i<36;i++){
      assert.ok(Math.abs(Math.abs(cap.getX(i))-half)<1e-8&&Math.abs(Math.abs(cap.getZ(i))-half)<1e-8,'all four board edges form a square');
      corners.add([cap.getX(i).toFixed(5),cap.getZ(i).toFixed(5)].join(','));
    }
    assert.equal(corners.size,4,'the board keeps all four square corners');
    const crown=nqExtrasGeometry(tier).cap.attributes.position;
    for(let i=36;i<cap.count-6;i++)if(cap.getY(i)<=0)for(const axis of ['getX','getY','getZ'])assert.equal(cap[axis](i),crown[axis](i),'the crown must not grow with the board');
  }
});

test('headless, unknown lists and procedural lower-case head dispose without side effects',()=>{
  const group=new T.Group(),ctl=attachNqExtras({group},['unknown']);assert.deepEqual(ctl.status(),{attached:false});ctl.update(.1);ctl.dispose();ctl.dispose();assert.equal(group.children.length,0);
  const body=makeHumanoid(),before=count(body.group),cap=attachNqExtras(body,['cap']);assert.equal(cap.status().attached,true);
  cap.update(.05);cap.dispose();assert.equal(count(body.group),before);body.disposeHelmet();body.mesh.skeleton.dispose();body.mesh.geometry.dispose();body.blob.geometry.dispose();body.blob.material.dispose();
});

test('tassel clears the board edge and hangs along world down with at most 15 degrees of swing',()=>{
  const source=standin('female',true),group=new T.Group();group.add(source.scene);
  const ctl=attachNqExtras({group,gender:'female'},['cap']),tassel=group.getObjectByName('nq-tassel'),q=new T.Quaternion();
  const half=boardHalfSide(group);
  assert.ok(tassel.position.x>half&&tassel.position.z>half,'the hanging cord must clear the solid board');
  const tier=+(process.env.HP_TIER||3);let max=0;
  for(let i=0;i<120;i++){
    group.rotation.set(.15*Math.sin(i*.1),i*.01,.1*Math.cos(i*.1));group.position.set(.1*Math.sin(i*.2),0,.1*Math.cos(i*.2));
    group.updateMatrixWorld(true);ctl.update(1/60);group.updateMatrixWorld(true);tassel.onBeforeRender();
    const down=new T.Vector3(0,-1,0).applyQuaternion(tassel.getWorldQuaternion(q));max=Math.max(max,down.angleTo(new T.Vector3(0,-1,0))*180/Math.PI);
  }
  assert.ok(max<=(tier<=1?.00001:15.00001),`tassel swing ${max} degrees at T${tier}`);ctl.dispose();disposeSource(source);
});

for(const gender of ['male','female'])for(const cm of [false,true])test(`stand-in ${gender}/${cm?'cm':'metres'}: real D1 attach/tick/swap/dispose`,async t=>{
  const previous=GLTFLoader.prototype.loadAsync,source=standin(gender,cm),requests=[];
  GLTFLoader.prototype.loadAsync=async url=>{requests.push(url);if(url.includes('/n2s/'))throw Object.assign(new Error('optional split absent'),{status:404});return source;};
  configureN1Assets({male:`standin-${gender}-${cm}-male`,female:`standin-${gender}-${cm}-female`},s=>s,s=>s+'-lite');
  const {makeN1Player:make}=await import(`../../js/n1_character.js?nqod5-standin=${gender}-${cm}`);
  const r=make({gender,costumeOverride:'nq_cn'});await r.ready;t.after(()=>{r.disposeN1();GLTFLoader.prototype.loadAsync=previous;disposeSource(source);});
  assert.equal(r.n1Status().error,null);const before=count(r.group);
  assert.equal(r.setNqExtras(['cap']),true);assert.equal(sockets(r.group).length,1);
  const cap=r.group.getObjectByName('nq-cap-socket');r.ride(true);r.tickN1(.05);assert.equal(cap.visible,false);r.ride(false);r.tickN1(.05);assert.equal(cap.visible,true);
  const board=r.group.getObjectByName('nq-mortarboard'),sharedGeometry=board.geometry;let disposed=0;sharedGeometry.addEventListener('dispose',()=>disposed++);
  r.tickN1(.05,40);await r.ready;r.tickN1(.05,40);r.setNqExtras(['cap']);
  assert.equal(r.group.getObjectByName('nq-mortarboard').castShadow,false,'late far-distance attachment follows the body shadow state');
  r.tickN1(.05,0);await r.ready;r.tickN1(.05,0);
  assert.equal(r.group.getObjectByName('nq-mortarboard').castShadow,+(process.env.HP_TIER||3)>=2);
  assert.equal(r.group.getObjectByName('nq-tassel').castShadow,false,'shadow flip never enables the tassel');
  assert.equal(r.setNqExtras(['bow']),true);r.tickN1(.05);assert.equal(sockets(r.group).length,1);assert.ok(r.group.getObjectByName('nq-bow'));
  assert.equal(r.group.getObjectByName('nq-bow').castShadow,false);
  r.setCostumeOverride('nq_hs');await r.ready;r.tickN1(.05);assert.equal(sockets(r.group).length,1);
  r.setGender(gender==='male'?'female':'male');await r.ready;r.tickN1(.05);assert.equal(sockets(r.group).length,1);
  assert.equal(r.setNqExtras([]),true);assert.equal(sockets(r.group).length,0);assert.equal(count(r.group),before);assert.equal(disposed,0);
  r.setNqExtras(['cap']);r.disposeN1();assert.equal(sockets(r.group).length,0);assert.equal(disposed,0);
});

test('placement cache survives root rebuilds and never scans a helmet-compressed head',()=>{
  const source=standin('female',true),group=new T.Group();let root=cloneN1(source.scene);group.add(root);let on=true;
  const rig={group,gender:'female',helmetStatus:()=>({on})},mesh=source.scene.getObjectsByProperty('isSkinnedMesh',true)[0];
  const ctl=attachNqExtras(rig,['cap']);assert.equal(ctl.status().attached,false);assert.equal(ctl.status().deferred,true);
  on=false;ctl.update(.05);assert.equal(ctl.status().attached,true);
  const original=mesh.geometry.attributes.position.getX;mesh.geometry.attributes.position.getX=()=>{throw new Error('cached placement re-scanned geometry');};
  root.removeFromParent();root=cloneN1(source.scene);group.add(root);ctl.update(.05);assert.equal(ctl.status().reattachments,2);
  for(let i=0;i<20;i++)ctl.update(.05);assert.equal(ctl.status().reattachments,2);
  mesh.geometry.attributes.position.getX=original;ctl.dispose();disposeSource(source);
});

test('cached placement attaches while a helmet is on, preserving bow through a compressed-geometry swap',()=>{
  const source=standin('female',true),group=new T.Group();let root=cloneN1(source.scene);group.add(root);let on=false;
  const rig={group,gender:'female',helmetStatus:()=>({on})};const warm=attachNqExtras(rig,['cap','bow']);assert.equal(warm.status().bow,true);warm.dispose();
  root.removeFromParent();root=cloneN1(source.scene);group.add(root);
  const body=root.getObjectsByProperty('isSkinnedMesh',true)[0];body.geometry=body.geometry.clone();body.geometry.setAttribute('skinIndex',source.scene.getObjectsByProperty('isSkinnedMesh',true)[0].geometry.attributes.skinIndex);
  on=true;const ctl=attachNqExtras(rig,['cap','bow']);assert.equal(ctl.status().cap,true);assert.equal(ctl.status().capVisible,false);assert.equal(ctl.status().bow,true);assert.equal(ctl.status().deferred,false);
  ctl.dispose();body.geometry.dispose();disposeSource(source);
});

test('an uncached gender rebuild under a helmet defers once and does not re-traverse the unchanged root',()=>{
  const female=standin('female',true),male=standin('male',true),group=new T.Group();group.add(female.scene);let on=false;
  const rig={group,gender:'female',helmetStatus:()=>({on})},ctl=attachNqExtras(rig,['cap']);
  female.scene.removeFromParent();group.add(male.scene);rig.gender='male';on=true;ctl.update(.05);
  assert.equal(ctl.status().deferred,true);assert.equal(ctl.status().attached,false);
  const lookup=group.getObjectByName;group.getObjectByName=()=>{throw Error('unchanged deferred root traversed again');};
  for(let i=0;i<20;i++)ctl.update(.05);group.getObjectByName=lookup;
  on=false;ctl.update(.05);assert.equal(ctl.status().attached,true);ctl.dispose();disposeSource(female);disposeSource(male);
});

test('all NQ_LOOKS × genders use the authoritative list through the real D1 rig; hsw has no sockets',{skip},async()=>{
  installAssetFixture();configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace('assets/','assets_lite/'));
  await installNqMeshyFixture(dir);
  let combinations=0,expectedSockets=0,actualSockets=0;
  for(const gender of ['male','female'])for(const look of NQ_LOOKS){
    const key=nqCostumeKey(look,gender)||'nq_hs',r=makeN1Player({gender,costumeOverride:key});await r.ready;
    assert.equal(r.n1Status().error,null);const before=count(r.group),extras=nqLookExtras(look,gender);
    assert.equal(r.setNqExtras(extras),true);r.tickN1(.05);assert.equal(sockets(r.group).length,extras.length,`${look}/${gender}`);
    if(look==='hsw')assert.equal(sockets(r.group).length,0);
    actualSockets+=sockets(r.group).length;expectedSockets+=extras.length;combinations++;
    r.setNqExtras([]);assert.equal(count(r.group),before);r.disposeN1();assert.equal(sockets(r.group).length,0);
  }
  assert.equal(combinations,NQ_LOOKS.length*2);assert.equal(actualSockets,expectedSockets);console.log('NQOD5_LOOKS '+JSON.stringify({combinations,actualSockets,expectedSockets}));
});

const measurements=[];
for(const entry of entries)test(`Meshy ${entry.key}/${entry.gender}: cap crown, bun, collar and eight authored clips`,{skip},async()=>{
  const source=await fixture.load(entry),root=cloneN1(source.scene),group=new T.Group();group.add(root);
  const withBow=nqLookExtras('hs_bow',entry.gender).includes('bow')&&entry.key==='nq_hs';
  let currentClip='Idle';
  const before=count(group),rig={group,gender:entry.gender,n1Status:()=>({clip:currentClip})},ctl=attachNqExtras(rig,withBow?['cap','bow']:['cap']),status=ctl.status();
  const cap=group.getObjectByName('nq-cap-socket'),bow=group.getObjectByName('nq-bow-socket');assert.ok(cap);if(withBow)assert.ok(bow);
  const half=boardHalfSide(group);
  if(entry.gender==='female'){assert.ok(status.femaleForwardM>=.015&&status.femaleForwardM<=.03);assert.ok(status.pitchDegrees>=6&&status.pitchDegrees<=10);assert.ok(status.autoRaiseM<=.02);}
  const meshes=[];root.traverse(m=>{if(m.isSkinnedMesh)meshes.push(m);});
  const samples=meshes.map(mesh=>{
    const head=[],body=[],hands=[];const neck=group.worldToLocal(root.getObjectByName('neck').getWorldPosition(new T.Vector3()));
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      if(weight(mesh,i,/^Head$/)>=.5)head.push(i);
      if(weight(mesh,i,/^(Left|Right)(ForeArm|Hand)$/)>=.5)hands.push(i);
      const p=group.worldToLocal(skin(mesh,i));if(Math.abs(p.x-neck.x)<.14&&Math.abs(p.y-neck.y)<.14)body.push(i);
    }return {mesh,head,body,hands};
  });
  const row={key:entry.key,gender:entry.gender,penetrationPercent:0,idleLevelDegrees:0,bowSinkMm:0,bowFloatMm:0,handClearanceCm:Infinity,clearanceFlags:[],clips:[],byClip:{},...status};
  const mixer=new T.AnimationMixer(root),p=new T.Vector3(),inverse=new T.Matrix4(),normal=new T.Vector3(),nearest=new T.Vector3();
  for(const name of NQ_MESHY_CLIPS){
    currentClip=name;const stats={penetrationPercent:0,bowSinkMm:0,bowFloatMm:0};row.byClip[name]=stats;
    mixer.stopAllAction();const clip=T.AnimationClip.findByName(source.animations,name);assert.ok(clip);mixer.clipAction(clip).play();
    const clearanceGate=['nq_cn','nq_hs'].includes(entry.key)&&entry.gender==='female'&&(name==='Wave'||name==='Phone');
    // The summer Wave minimum falls at 40.3%, between the former 0.5% steps.
    const fractions=clearanceGate?Array.from({length:1001},(_,i)=>i/1000):[0,.2,.4,.6,.8,.99];
    for(const fraction of fractions){
      mixer.setTime(clip.duration*fraction);group.updateMatrixWorld(true);ctl.update(1/30);group.updateMatrixWorld(true);
      inverse.copy(cap.matrixWorld).invert();let inside=0,above=0;
      for(const {mesh,head}of samples)for(const i of head){skin(mesh,i,p).applyMatrix4(inverse);if(Math.abs(p.x)<=half&&Math.abs(p.z)<=half){inside++;if(p.y>1e-5)above++;}}
      row.penetrationPercent=Math.max(row.penetrationPercent,inside?100*above/inside:0);
      stats.penetrationPercent=Math.max(stats.penetrationPercent,inside?100*above/inside:0);
      if(name==='Idle'){normal.set(0,1,0).transformDirection(cap.matrixWorld);row.idleLevelDegrees=Math.max(row.idleLevelDegrees,normal.angleTo(new T.Vector3(0,1,0))*180/Math.PI);}
      if(bow){const worldBody=[];for(const {mesh,body}of samples)for(const i of body)worldBody.push(skin(mesh,i));
      normal.set(0,0,1).transformDirection(bow.matrixWorld);
      // Knot, loops and tails: signed separation from the nearest actual
      // skinned body vertex, sampled independently of the controller's anchor.
      const bowPositions=group.getObjectByName('nq-bow').geometry.attributes.position;
      const surfacePoints=new Map();for(let i=0;i<bowPositions.count;i++){const local=[bowPositions.getX(i),bowPositions.getY(i),bowPositions.getZ(i)];surfacePoints.set(local.join(','),local);}
      for(const local of surfacePoints.values()){
        const point=bow.localToWorld(new T.Vector3(...local));let distance=Infinity;
        for(const bodyPoint of worldBody){const d=point.distanceToSquared(bodyPoint);if(d<distance){distance=d;nearest.copy(bodyPoint);}}
        const separation=point.sub(nearest).dot(normal)*1000;row.bowSinkMm=Math.max(row.bowSinkMm,-separation);row.bowFloatMm=Math.max(row.bowFloatMm,separation);
        if(-separation>stats.bowSinkMm){stats.bowSinkMm=-separation;stats.sinkPoint={fraction,local};}if(separation>stats.bowFloatMm){stats.bowFloatMm=separation;stats.floatPoint={fraction,local};}
      }}
      if(name==='Wave'||name==='Phone'){
        let min=Infinity;
        for(const {mesh,hands}of samples)for(const i of hands){skin(mesh,i,p).applyMatrix4(inverse);const d=Math.hypot(Math.max(0,Math.abs(p.x)-half),Math.max(0,-p.y,p.y-.012),Math.max(0,Math.abs(p.z)-half));min=Math.min(min,d);}
        if(min*100<(stats.handClearanceCm??Infinity)){stats.handClearanceCm=min*100;stats.clearanceFraction=fraction;}
        row.handClearanceCm=Math.min(row.handClearanceCm,min*100);if(min<.01)row.clearanceFlags.push({clip:name,fraction,cm:min*100});
      }
    }row.clips.push(name);
  }
  Object.assign(row,{bowParent:ctl.status().bowParent,maxNeckDriftM:ctl.status().maxNeckDriftM,autoRaiseM:ctl.status().autoRaiseM});
  measurements.push(row);console.log('NQOD5_EXTRAS '+JSON.stringify(row));
  if(process.env.OUT)fs.writeFileSync(`${process.env.OUT}/extras-${process.env.HP_TIER||3}.json`,JSON.stringify(measurements,null,2)+'\n');
  ctl.dispose();assert.equal(count(group),before);mixer.stopAllAction();mixer.uncacheRoot(root);disposeSource(source);
  assert.ok(row.penetrationPercent<=1,`cap penetration ${row.penetrationPercent}%`);assert.ok(row.idleLevelDegrees<=12,`Idle cap tilt ${row.idleLevelDegrees} degrees`);
  assert.ok(row.bowSinkMm<=6,`bow sink ${row.bowSinkMm} mm`);assert.ok(row.bowFloatMm<=12,`bow float ${row.bowFloatMm} mm`);
  if(['nq_cn','nq_hs'].includes(entry.key)&&entry.gender==='female')for(const name of ['Wave','Phone'])assert.ok(row.byClip[name].handClearanceCm>=1,`${name} cap clearance ${row.byClip[name].handClearanceCm} cm`);
});

test('staged rig swaps restore cap after helmet; shared resources survive wearer disposal',{skip},async()=>{
  const r=makeN1Player({gender:'female',costumeOverride:'nq_cn'});await r.ready;r.setNqExtras(['cap']);r.tickN1(.05);
  for(const [key,gender]of [['nq_hs','female'],['nq_le','male'],['nq_cn','female']]){
    r.setCostumeOverride(key);await r.ready;r.setGender(gender);await r.ready;r.tickN1(.05);assert.equal(sockets(r.group).length,1);
    r.ride(true);r.tickN1(.05);assert.equal(r.group.getObjectByName('nq-cap-socket').visible,false);
    r.ride(false);r.tickN1(.05);assert.equal(r.group.getObjectByName('nq-cap-socket').visible,true);
  }
  const mesh=r.group.getObjectByName('nq-mortarboard');let disposed=0;mesh.geometry.addEventListener('dispose',()=>disposed++);
  r.disposeN1();assert.equal(sockets(r.group).length,0);assert.equal(disposed,0);
});

test('test-only shared disposal releases the cache',()=>{const g=nqExtrasGeometry();let disposed=0;g.cap.addEventListener('dispose',()=>disposed++);_disposeShared();assert.equal(disposed,1);assert.notEqual(nqExtrasGeometry(),g);});
