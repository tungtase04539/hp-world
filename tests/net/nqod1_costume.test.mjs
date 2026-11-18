await import('./register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { configureN1Assets } = await import('../../js/n1_assets.js');
const { outfitById } = await import('../../js/shared/roleplay.js');

const keys = ['nq_hs', 'nq_hsw', 'nq_cn', 'nq_le'];
const names = ['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase',
  'Spine02','Spine01','Spine','LeftShoulder','LeftArm','LeftForeArm','LeftHand','neck','Head','head_end','headfront',
  'RightShoulder','RightArm','RightForeArm','RightHand'];
const clipNames = ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'];
const flush = () => new Promise(resolve => setImmediate(resolve));
let serial = 0;
function fixture(t) {
  const scene = new THREE.Group(), bones = new Map(names.map(name => { const b = new THREE.Bone(); b.name = name; return [name,b]; }));
  const link = (name, parent, x, y, z = 0) => { const b = bones.get(name); b.position.set(x,y,z); (bones.get(parent) || scene).add(b); };
  link('Hips',null,0,.94); link('Spine02','Hips',0,.14); link('Spine01','Spine02',0,.14); link('Spine','Spine01',0,.14);
  link('neck','Spine',0,.12); link('Head','neck',0,.08); link('head_end','Head',0,.12); link('headfront','Head',0,.05,.08);
  for (const [side,sign] of [['Left',1],['Right',-1]]) {
    link(side+'Shoulder','Spine',sign*.10,0); link(side+'Arm',side+'Shoulder',sign*.09,0);
    link(side+'ForeArm',side+'Arm',sign*.25,-.02); link(side+'Hand',side+'ForeArm',sign*.23,-.02);
    link(side+'UpLeg','Hips',sign*.10,-.04); link(side+'Leg',side+'UpLeg',0,-.42);
    link(side+'Foot',side+'Leg',0,-.40); link(side+'ToeBase',side+'Foot',0,-.04,.12);
  }
  scene.updateMatrixWorld(true);
  const positions = [], indices = [], weights = [], joints = [];
  for (let i=0;i<names.length;i++) {
    const p = bones.get(names[i]).getWorldPosition(new THREE.Vector3());
    for (const [x,y,z] of [[-.07,0,0],[.07,0,0],[0,.10,.07],[0,-.04,-.07]]) {
      positions.push(p.x+x,p.y+y,p.z+z); joints.push(i,0,0,0); weights.push(1,0,0,0);
    }
    const k=i*4; indices.push(k,k+1,k+2,k,k+3,k+1,k,k+2,k+3,k+1,k+3,k+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3)); geometry.setIndex(indices);
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4)); geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial()); scene.add(mesh);
  mesh.bind(new THREE.Skeleton(names.map(n=>bones.get(n))));
  t.after(()=>{ mesh.skeleton.dispose(); geometry.dispose(); mesh.material.dispose(); });
  return { scene, animations:clipNames.map(name=>new THREE.AnimationClip(name,.3,[
    new THREE.NumberKeyframeTrack('Hips.position[y]',[0,.3],name === 'Sit' ? [.71,.71] : [.94,.945]),
  ])) };
}
async function setup(t, options = {}) {
  const original = GLTFLoader.prototype.loadAsync, requests = [];
  configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>s,s=>s.replace('assets/','assets_lite/'));
  GLTFLoader.prototype.loadAsync = async url => {
    requests.push(url);
    const error = options.fail?.(url);
    if (error) throw error;
    if (url.includes('/n2s/')) throw Object.assign(new Error('404 optional split fixture'),{status:404});
    return fixture(t);
  };
  t.after(()=>{ GLTFLoader.prototype.loadAsync = original; });
  const api = await import(`../../js/n1_character.js?nqod1=${++serial}`);
  const rigs = [];
  function make(scheme={}) { const rig=api.makeN1Player(scheme); rigs.push(rig); return rig; }
  t.after(()=>rigs.forEach(r=>r.disposeN1()));
  const rig = make(options.scheme);
  // This call is deliberately the failing-first regression on the pinned base.
  rig.setCostumeOverride(options.scheme?.costumeOverride ?? null);
  await rig.ready;
  return {...api, rig, make, requests};
}
const root = rig => rig.group.getObjectByName('N1_'+rig.gender);
function frames(rig,count=12,dt=.1,distance=0) { for(let i=0;i<count;i++)rig.tickN1(dt,distance); }

test('NQOD1 regression: override is independent of 120 per-frame wardrobe calls',async t=>{
  const {rig,requests} = await setup(t,{scheme:{gender:'female',costumeOverride:'nq_hs'}});
  assert.deepEqual(requests,['assets/n2/nq_hs_female.glb']);
  const ready=rig.ready, body=root(rig);
  for(let i=0;i<120;i++) {
    assert.equal(rig.setOutfit(i%2 ? 1 : 32),true); assert.equal(rig.setCostumeOverride('nq_hs'),true);
    rig.tickN1(1/60); assert.equal(root(rig),body); assert.equal(body.visible,true);
  }
  await flush(); assert.equal(requests.length,1); assert.equal(rig.ready,ready);
  assert.equal(rig.costumeOverride(),'nq_hs'); assert.deepEqual(rig.n1Status().override,{key:'nq_hs',active:true,error:null});
  assert.equal(rig.setCostumeOverride('cong_so'),false); assert.equal(rig.setCostumeOverride(undefined),false);
  assert.equal(rig.costumeOverride(),'nq_hs'); assert.equal(rig.ready,ready);
});

test('NQOD1 every key and gender uses the full/lite whole actor without split probes',async t=>{
  const {rig,requests} = await setup(t,{scheme:{costumeOverride:'nq_hs'}});
  for(const gender of ['male','female']) {
    rig.setGender(gender); await rig.ready;
    for(const key of keys) {
      rig.setCostumeOverride(key); await rig.ready;
      for(const [lite,distance] of [[false,0],[true,40],[false,0]]) {
        rig.tickN1(.1,distance); await rig.ready;
        // NQOE3FFU Task 1: changing this sole user's look releases its old slot.
        const selectedLite=lite;
        assert.equal(rig.n1Status().lod,selectedLite?'lite':'full'); assert.equal(rig.n1Status().override.active,true);
        assert.ok(requests.includes(`${selectedLite?'assets_lite':'assets'}/n2/${key}_${gender}.glb`));
      }
    }
  }
  assert.equal(new Set(requests.filter(url=>url.startsWith('assets/n2/nq_'))).size,8);
  assert.equal(requests.some(url=>url.includes('/n2s/')),false);
});

test('NQOD1 procedural compatibility and clear restore the latest split wardrobe',async t=>{
  const {rig,requests} = await setup(t,{scheme:{costumeOverride:'nq_hs'}});
  rig.setOutfit(1); rig.tickN1(.1);
  assert.equal(rig.n1Status().compatibility,false); assert.equal(rig.mesh.visible,false); assert.equal(root(rig).visible,true);
  rig.setProp(1); rig.tickN1(.1); assert.equal(rig.n1Status().compatibility,true); assert.equal(rig.mesh.visible,true);
  rig.setProp(0);
  for(const id of [2,3,6]) { rig.playEmote(id); rig.tickN1(.1); assert.equal(rig.n1Status().compatibility,id!==3,'NQSYNC1 item 1: clap retains the uniform'); rig.stopEmote(); }
  rig.setOutfit(32); rig.setCostumeOverride(null); await rig.ready; rig.tickN1(.1);
  const costume=outfitById(32).n2;
  assert.ok(requests.includes(`assets/n2s/${costume}_male.glb`)); assert.ok(requests.includes(`assets/n2/${costume}_male.glb`));
  assert.deepEqual(rig.n1Status().override,{key:null,active:false,error:null});
  rig.setOutfit(1); await rig.ready; rig.tickN1(.1); assert.equal(rig.mesh.visible,true);
});

for(const code of ['404','ENOENT','transient']) test(`NQOD1 ${code} failure drops once to Meshy without a session fallback`,async t=>{
  const failure=Object.assign(new Error(code==='transient'?'offline':'missing '+code),code==='404'?{status:404}:code==='ENOENT'?{code}:{});
  const {rig,make,requests} = await setup(t,{scheme:{gender:'female',costumeOverride:'nq_le'},fail:url=>url.includes('/nq_le_')?failure:null});
  assert.equal(rig.n1Ready,true); assert.equal(rig.n1Fallback,false); assert.equal(root(rig).visible,true);
  assert.equal(rig.n1Status().override.active,false); assert.match(rig.n1Status().override.error,/missing|offline/);
  const count=requests.length, ready=rig.ready;
  for(let i=0;i<300;i++){rig.setOutfit(0);rig.setCostumeOverride('nq_le');rig.tickN1(1/60);}
  await flush(); assert.equal(requests.length,count); assert.equal(rig.ready,ready);
  const second=make({gender:'female',costumeOverride:'nq_le'}); await second.ready;
  assert.equal(second.n1Fallback,false); assert.equal(second.n1Ready,true);
  assert.equal(requests.filter(url=>url==='assets/n2/nq_le_female.glb').length,code==='transient'?2:1);
  rig.setCostumeOverride('nq_cn'); await rig.ready; assert.equal(rig.n1Status().override.error,null);
  rig.setOutfit(32); const before=requests.length;
  rig.setCostumeOverride('nq_le'); await rig.ready;
  assert.equal(rig.n1Status().override.active,false); assert.ok(root(rig).visible);
  assert.ok(requests.slice(before).some(url=>url.includes('/n2/'+outfitById(32).n2+'_female.glb')));
  assert.equal(rig.n1Fallback,false);
});

test('NQOD1 locomotion, seat transitions, riding, hold and helmet survive override/gender swaps',async t=>{
  const {rig}=await setup(t,{scheme:{costumeOverride:'nq_hs'}});
  for(const [speed,clip] of [[0,'Idle'],[1.5,'Walk'],[5,'Run']]) { rig.animate(.1,0,0,speed); frames(rig,3); assert.equal(rig.n1Status().clip,clip); }
  rig.animate(.1,0,0,0); rig.playEmote(1); rig.tickN1(.1); assert.equal(rig.n1Status().clip,'Wave'); rig.stopEmote();
  rig.setPhone(true); frames(rig,3); assert.equal(rig.n1Status().clip,'Phone'); rig.setPhone(false);
  rig.sit(true); rig.tickN1(.1); assert.equal(rig.n1Status().clip,'SitDown'); frames(rig); assert.equal(rig.n1Status().clip,'Sit');
  rig.setCostumeOverride('nq_hsw'); await rig.ready; frames(rig); assert.equal(rig.n1Status().clip,'Sit');
  rig.sit(false); rig.tickN1(.1); assert.equal(rig.n1Status().clip,'Stand'); frames(rig); assert.equal(rig.n1Status().clip,'Idle');
  rig.ride(true,{type:'scooter'}); frames(rig); assert.equal(rig.n1Status().clip,'Idle');
  assert.ok(rig.palmWorld('L',new THREE.Vector3())); assert.equal(rig.helmetStatus().on,true);
  for(const gender of ['female','male']) {
    rig.setGender(gender); await rig.ready; frames(rig);
    rig.setCostumeOverride(gender==='female'?'nq_cn':'nq_le'); await rig.ready; frames(rig);
    assert.equal(rig.n1Status().clip,'Idle'); assert.equal(rig.helmetStatus().on,true);
    assert.equal(root(rig).getObjectByName('traffic-helmet-socket').parent.name,'Head');
    root(rig).traverse(m=>{if(m.userData.rideGripMorph!==undefined)assert.equal(m.morphTargetInfluences[m.userData.rideGripMorph],1);});
  }
  rig.ride(false); rig.sit(false); frames(rig);
  const spec={left:[.35,1.15,.3],right:[-.35,1.15,.3],grip:1}; rig.setHold(spec); frames(rig);
  const before=rig.palmWorld('L',new THREE.Vector3());
  rig.setCostumeOverride('nq_hs'); await rig.ready; frames(rig);
  assert.ok(before.distanceTo(rig.palmWorld('L',new THREE.Vector3()))<.03);
  const held={left:[.3,1.4,.3],right:[-.3,1.4,.3],plantFeet:true,grip:1}; rig.setHold(held); frames(rig);
  rig.setCostumeOverride('nq_cn'); await rig.ready; frames(rig); assert.ok(rig.palmWorld('R',new THREE.Vector3())); rig.setHold(null);
});

test('NQOD1 preload override shares one template and never requests saved wardrobe',async t=>{
  const {preloadN1,make,requests}=await setup(t);
  const before=requests.length;
  await preloadN1({gender:'female',lite:false,costume:'cong_so',override:'nq_hsw'});
  const rig=make({gender:'female',costumeOverride:'nq_hsw'}); await rig.ready;
  assert.deepEqual(requests.slice(before),['assets/n2/nq_hsw_female.glb'],'preload plus first rig fetch only once');
  await preloadN1({gender:'female',lite:true,costume:'cong_so',override:'nq_hsw'});
  rig.tickN1(.1,40); await rig.ready;
  assert.equal(requests.filter(url=>url==='assets/n2/nq_hsw_female.glb').length,1);
  assert.equal(requests.filter(url=>url==='assets_lite/n2/nq_hsw_female.glb').length,1);
  assert.equal(requests.slice(before).some(url=>url.includes('/n2s/')||url.includes('cong_so')),false);
});

test('NQOD1 shared vocabulary, storage normalization, extras and factory registry',async t=>{
  await setup(t);
  const m=await import('../../js/shared/nq_looks.js');
  assert.deepEqual(m.NQ_LOOKS,['none','hs','hs_bow','hsw','cn','le']); assert.ok(Object.isFrozen(m.NQ_LOOKS));
  assert.deepEqual(m.NQ_COSTUME_KEYS,keys); assert.ok(Object.isFrozen(m.NQ_COSTUME_KEYS));
  assert.equal(m.NQ_LOOK_STORAGE,'hp3d.nq.uniform.v1');
  const costumes=[null,'nq_hs','nq_hs','nq_hsw','nq_cn','nq_le'];
  for(const gender of ['male','female']) for(let i=0;i<m.NQ_LOOKS.length;i++) {
    const look=m.NQ_LOOKS[i]; assert.equal(m.nqCostumeKey(look,gender),costumes[i]);
    const extras=m.nqLookExtras(look,gender);
    assert.deepEqual(extras,look==='cn'?['cap']:look==='hs_bow'&&gender==='female'?['bow']:[]);
    assert.ok(Object.isFrozen(extras)); assert.equal(extras,m.nqLookExtras(look,gender));
  }
  for(const look of [undefined,null,'bad',{},42]) { assert.equal(m.nqCostumeKey(look,'male'),null); assert.deepEqual(m.nqLookExtras(look,'female'),[]); }
  const read=value=>m.readSavedNqLook({getItem:key=>{assert.equal(key,m.NQ_LOOK_STORAGE);return value;}});
  for(const look of m.NQ_LOOKS) for(const on of [true,false]) assert.deepEqual(read(JSON.stringify({on,look,bow:true,other:'ignored'})),{on,look});
  for(const value of [null,'null','true','[]','42','"hs"','{','{"look":"bad","on":1}']) assert.deepEqual(read(value),{on:true,look:'none'});
  assert.deepEqual(read('{"look":"hsw","on":"false"}'),{on:true,look:'hsw'});
  assert.deepEqual(m.readSavedNqLook({getItem(){throw new Error('denied');}}),{on:true,look:'none'});
  assert.deepEqual(m.readSavedNqLook(null),{on:true,look:'none'});
  const desc=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>'{"on":false,"look":"hsw"}'}});
    assert.deepEqual(m.readSavedNqLook(),{on:false,look:'hsw'}); assert.deepEqual(m.readSavedNqLook(undefined),{on:false,look:'hsw'});
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('denied getter');}}); assert.deepEqual(m.readSavedNqLook(),{on:true,look:'none'});
  }
  finally { if(desc)Object.defineProperty(globalThis,'localStorage',desc);else delete globalThis.localStorage; }
  const fn=()=>{}; m.setNqExtrasFactory(fn); assert.equal(m.getNqExtrasFactory(),fn); m.setNqExtrasFactory(null); assert.equal(m.getNqExtrasFactory(),null);
  const source=fs.readFileSync(new URL('../../js/shared/nq_looks.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/^\s*import\s/m); assert.doesNotMatch(source,/['"`][^'"`\n]*\.glb['"`]/);
});

test('NQOD1 boot preload honors the flag and saved on/look independently of corrupt wardrobe storage',async t=>{
  await setup(t);
  const {readSavedNqLook,nqCostumeKey}=await import('../../js/shared/nq_looks.js'),{nqEnabled,NQ_DEFAULT}=await import('../../js/nq/flag.js');
  const source=fs.readFileSync(new URL('../../js/main.js',import.meta.url),'utf8');
  const block=source.slice(source.indexOf('let _preloadWardrobe ='),source.indexOf('// ============ Multiplayer'));
  const OFF = [
    ['',true,'hs','null',null],['?nq2011=0',true,'le','null',null],['?nq2011=1',false,'cn','null',null],
    ['?nq2011=1',true,'hsw','null','nq_hsw'],['?nq2011=1',true,'hs_bow','{','nq_hs'],
    ['?nq2011sync=1',true,'hs','null',null],['?nq2011=yes',true,'hs','null',null],
    ['?nq2011=1&nq2011=0',true,'hs','null',null],
  ];
  const ON = [
    ['',true,'hs','null','nq_hs'],['?nq2011=0',true,'le','null',null],['?nq2011=1',false,'cn','null',null],
    ['?nq2011=1',true,'hsw','null','nq_hsw'],['?nq2011=1',true,'hs_bow','{','nq_hs'],
    ['?nq2011sync=1',true,'hs','null','nq_hs'],['?nq2011=yes',true,'hs','null','nq_hs'],
    ['?nq2011=1&nq2011=0',true,'hs','null','nq_hs'],
  ];
  for(const [search,on,look,wardrobe,expected] of NQ_DEFAULT ? ON : OFF) {
    let call;
    const context={readSavedNqLook,nqCostumeKey,nqEnabled,outfitById,appearance:{gender:'female'},TIER:3,location:{search},console,
      localStorage:{getItem:key=>key==='hp3d.rp'?wardrobe:JSON.stringify({on,look})},preloadN1:opts=>{call=opts;return Promise.resolve(true);}};
    await vm.runInNewContext(block+'\n_n1Preload',context);assert.equal(call.override,expected,`${search}/${on}/${look}`);
  }
});

test('NQOD1 club materials pause under an override and reapply on clear',async t=>{
  const {rig}=await setup(t,{fail:url=>url.includes('/nq_le_')?Object.assign(new Error('404 optional NQ'),{status:404}):null});
  const previous=globalThis.Image;globalThis.Image=class{async decode(){}};t.after(()=>{if(previous)globalThis.Image=previous;else delete globalThis.Image;});
  const material=()=>{let result;root(rig).traverse(m=>{if(m.isSkinnedMesh)result=m.material;});return result;};
  const original=material();await rig.setClubUniform({part:'flower',color:'#e2aa46'});
  assert.notEqual(material(),original);assert.match(material().customProgramCacheKey(),/-club-v2/);
  rig.setCostumeOverride('nq_hs');await rig.ready;
  assert.doesNotMatch(material().customProgramCacheKey(),/-club-v2/);
  await rig.setClubUniform({part:'anchor',color:'#e2aa46'});assert.doesNotMatch(material().customProgramCacheKey(),/-club-v2/);
  rig.setCostumeOverride(null);await rig.ready;assert.match(material().customProgramCacheKey(),/-club-v2/);
  rig.setCostumeOverride('nq_le');await rig.ready;assert.equal(rig.n1Status().override.active,false);
  assert.match(material().customProgramCacheKey(),/-club-v2/,'failed optional override restores the club badge');
  rig.setCostumeOverride(null);await rig.ready;assert.match(material().customProgramCacheKey(),/-club-v2/,'clearing an already failed override keeps the restored badge');
});

test('NQOD1 extras controller lifecycle, failed factory and root swaps',async t=>{
  const {rig}=await setup(t,{scheme:{costumeOverride:'nq_hs'}});
  const {setNqExtrasFactory}=await import('../../js/shared/nq_looks.js'); t.after(()=>setNqExtrasFactory(null));
  assert.equal(rig.setNqExtras(['cap']),false);
  const calls=[],ctls=[]; const list=['cap'];
  setNqExtrasFactory((actor,value)=>{calls.push([actor,value,root(actor)]);const ctl={updates:[],disposed:0,update(dt){this.updates.push(dt);},dispose(){this.disposed++;}};ctls.push(ctl);return ctl;});
  assert.equal(rig.setNqExtras(list),true); assert.equal(calls[0][0],rig); assert.equal(calls[0][1],list);
  frames(rig,4,.01,20); assert.equal(ctls[0].updates.length,4,'extras update even between mixer intervals');
  assert.equal(rig.setNqExtras(list),true); assert.equal(ctls[0].disposed,1);
  rig.setCostumeOverride('nq_cn'); await rig.ready; assert.equal(ctls[1].disposed,1); assert.equal(calls.at(-1)[1],list);
  assert.equal(calls.at(-1)[2],root(rig));
  rig.setGender('female'); await rig.ready; assert.equal(ctls[2].disposed,1); assert.equal(calls.at(-1)[1],list);
  rig.tickN1(.1,40); await rig.ready; assert.equal(ctls[3].disposed,1); assert.equal(calls.at(-1)[1],list);
  setNqExtrasFactory(()=>{throw new Error('extras unavailable');}); assert.equal(rig.setNqExtras(['bow']),false); assert.equal(ctls[4].disposed,1);
  setNqExtrasFactory((actor,value)=>{const ctl={update(){},disposed:0,dispose(){this.disposed++;}};ctls.push(ctl);return ctl;});
  assert.equal(rig.setNqExtras(list),true); const ctl=ctls.at(-1); rig.disposeN1(); assert.equal(ctl.disposed,1);
});
