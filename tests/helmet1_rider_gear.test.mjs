await import('./net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const THREE = await import('three');
const {makeHumanoid} = await import('../js/character.js');
const {attachHelmet,helmetGeometry} = await import('../js/helmet.js');
const {helmetColor,RIDER_HELMET_COLORS,wearsHelmet} = await import('../js/shared/helmets.js');
const {autoRegisterInstances,updateInstanceCull} = await import('../js/instcull.js');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../js/n1_assets.js');
const {makeN1Player} = await import('../js/n1_character.js');
const {createRemoteAvatars} = await import('../js/net/remote_avatars.js');
const {MODE} = await import('../js/shared/constants.js');

function draw(scene,camera=new THREE.PerspectiveCamera()) {
  scene.updateMatrixWorld(true);scene.onBeforeRender(null,scene,camera,null);
  return scene.children.filter(o=>o.name==='rider-gear-batch'&&o.visible);
}
function clock(t) {
  const prior=globalThis.performance;let now=10000;
  globalThis.performance={now:()=>now};t.after(()=>{globalThis.performance=prior;});
  return ()=>{now+=1000;};
}
test('HELMET1 moving local/NPC sockets survive the real static instance culler far from the origin',t=>{
  const advance=clock(t),scene=new THREE.Scene(),rigs=[];
  for(const npc of [false,true]) {
    const rig=makeHumanoid({longHair:true});rigs.push(rig);scene.add(rig.group);
    rig.group.name=npc?'rider:42:mesh':'local';rig.group.position.set(-1146,2,270);
    const h=attachHelmet(rig.group,rig.head,{ownedGeometry:npc,seed:42});t.after(()=>h.dispose());
    h.set({mounted:true,type:'scooter',role:npc?'passenger':'driver'});
    autoRegisterInstances(scene);advance();updateInstanceCull(-1146,270);draw(scene);
    assert.equal(h.mesh.visible,true,'static culler must never hide a moving helmet');
    assert.equal(h.mesh.count,1,'head-local identity must not be culled as world origin');
    assert.equal(h.socket.visible,true);h.set({mounted:false,type:'scooter'});assert.equal(h.socket.visible,false);
  }
});

test('HELMET1 60 riders add one shared draw, with <=180/80 triangles each, and release the batch',()=>{
  for(const tier of [3,1]) {
    const scene=new THREE.Scene(),rows=[];
    for(let i=0;i<60;i++) {
      const rig=makeHumanoid();scene.add(rig.group);rig.group.position.set(900+i,2,600);
      const h=attachHelmet(rig.group,rig.head,{tier,seed:i,ownedGeometry:true});
      h.set({mounted:true,type:'motorbike'});rows.push({rig,h});
    }
    const tris=helmetGeometry(tier).index.count/3;
    assert.ok(tris<=(tier===3?180:80),`${tier}: ${tris} triangles`);
    const batches=draw(scene);assert.equal(batches.length,1);assert.equal(batches[0].count,60);
    assert.equal(batches[0].material,rows[0].h.mesh.material);
    assert.ok(rows.every(({h})=>h.mesh.layers.mask===0),'no individual helmet draw calls');
    const m=new THREE.Matrix4();batches[0].getMatrixAt(59,m);
    assert.ok(Math.abs(m.elements[12]-959)<.2,'batch uses the actual world-space socket');
    rows[0].rig.group.visible=false;assert.equal(draw(scene)[0].count,59);
    for(const {h} of rows)h.dispose();assert.equal(scene.getObjectByName('rider-gear-batch'),undefined);
  }
});

test('HELMET1 four stable default colours respect existing equipped helmets; the seated rule is unchanged',()=>{
  assert.equal(RIDER_HELMET_COLORS?.length,4);
  assert.deepEqual(new Set(Array.from({length:256},(_,i)=>helmetColor(null,i))),new Set(RIDER_HELMET_COLORS));
  for(let i=0;i<256;i++)assert.equal(helmetColor(null,i),helmetColor(null,i+256));
  assert.equal(helmetColor({equipped:{helmet:{id:'mu-co-ban',color:0xd27aa0}}},51),0xd27aa0);
  for(const type of ['motorbike','scooter','underbone','bigscooter','electric','ebike','e-bike'])
    for(const role of ['driver','passenger']) {assert.equal(wearsHelmet({mounted:true,type,role}),true);assert.equal(wearsHelmet({mounted:false,type,role}),false);}
  for(const type of ['car','boat','cyclo'])assert.equal(wearsHelmet({mounted:true,type}),false);
});

function actor(normalized=true) {
  const scene=new THREE.Group(),hips=new THREE.Bone(),head=new THREE.Bone();hips.name='Hips';head.name='Head';head.position.y=1.5;hips.add(head);scene.add(hips);
  const g=new THREE.SphereGeometry(.13,12,8).translate(0,1.6,0),n=g.attributes.position.count,ix=new Uint16Array(n*4),weights=normalized?new Uint8Array(n*4):new Float32Array(n*4);
  for(let i=0;i<n;i++){ix[i*4]=1;weights[i*4]=normalized?255:1;}
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ix,4));g.setAttribute('skinWeight',normalized?new THREE.Uint8BufferAttribute(weights,4,true):new THREE.Float32BufferAttribute(weights,4));
  const mesh=new THREE.SkinnedMesh(g,new THREE.MeshStandardMaterial());scene.add(mesh);scene.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton([hips,head]));
  return {scene,animations:[]};
}
test('HELMET1 head fit reads normalized skin weights instead of counting a tiny neck influence as the head',()=>{
  const a=actor(),b=actor(false),mesh=a.scene.children.find(o=>o.isMesh),g=mesh.geometry;
  // A neck vertex with 1/255 head influence is not a head vertex.
  g.attributes.position.setXYZ(0,.8,.8,.8);g.attributes.skinWeight.setX(0,1/255);
  const other=b.scene.children.find(o=>o.isMesh);other.geometry.attributes.position.setXYZ(0,.8,.8,.8);other.geometry.attributes.skinWeight.setX(0,1/255);
  const ha=attachHelmet(a.scene,a.scene.getObjectByName('Head')),hb=attachHelmet(b.scene,b.scene.getObjectByName('Head'));
  assert.ok(ha.fit.radius.distanceTo(hb.fit.radius)<1e-7,'quantized/full weights give the same head fit');ha.dispose();hb.dispose();
});

test('HELMET1 stows hats attached before or after mount and restores their original visibility',()=>{
  const rig=makeHumanoid(),hat=new THREE.Group(),hidden=new THREE.Group();hat.name='nq-cap-socket';hidden.name='hat';hidden.visible=false;rig.head.add(hat,hidden);
  const h=attachHelmet(rig.group,rig.head);h.set({mounted:true,type:'motorbike'});assert.equal(hat.visible,false);
  const late=new THREE.Group();late.name='cap';rig.head.add(late);assert.equal(late.visible,false);
  h.set({mounted:false});assert.equal(hat.visible,true);assert.equal(late.visible,true);assert.equal(hidden.visible,false);
  h.set({mounted:true,type:'motorbike'});h.dispose();assert.equal(hat.visible,true);assert.equal(hidden.visible,false);
});

test('HELMET1 a session actor keeps its hashed colour across head replacement and repeated mount',()=>{
  const rig=makeHumanoid();rig.group.uuid='helmet1-session';
  const a=attachHelmet(rig.group,rig.head),color=a.mesh.instanceColor.array.slice();a.dispose();
  const b=attachHelmet(rig.group,rig.head);for(let i=0;i<10;i++){b.set({mounted:true,type:'scooter'});assert.deepEqual(b.mesh.instanceColor.array,color);b.set({mounted:false});}b.dispose();
  const colors=new Set();for(let i=0;i<40;i++){rig.group.uuid='helmet1-session-'+i;const h=attachHelmet(rig.group,rig.head);colors.add([...h.mesh.instanceColor.array].join(','));h.dispose();}assert.equal(colors.size,4);
});

test('HELMET1 async N1 load, outfit/gender/LOD rebuilds and remount retain visible gear without touching N1',async t=>{
  const prior=GLTFLoader.prototype.loadAsync;GLTFLoader.prototype.loadAsync=async()=>actor();t.after(()=>{GLTFLoader.prototype.loadAsync=prior;});
  configureN1Assets({male:'helmet1-male',female:'helmet1-female'},s=>s+'/full',s=>s+'/lite');
  const scene=new THREE.Scene(),rig=makeN1Player({helmetSeed:15});scene.add(rig.group);t.after(()=>rig.disposeN1());
  rig.ride(true,{type:'scooter'});await rig.ready;
  for(const change of [()=>{},()=>rig.setOutfit(1),()=>rig.setOutfit(0),()=>rig.setGender('female'),()=>rig.tickN1(.016,80),()=>rig.tickN1(.016,0)]) {
    change();await rig.ready;rig.tickN1(.016);
    assert.equal(rig.helmetStatus().on,true);assert.equal(draw(scene).reduce((n,o)=>n+o.count,0),1);
    rig.ride(false);assert.equal(draw(scene).length,0);rig.ride(true,{type:'scooter',passenger:true});assert.equal(draw(scene)[0].count,1);
  }
});

test('HELMET1 remote passengers use the existing seated mode through re-entry and dismount',async t=>{
  const prior=GLTFLoader.prototype.loadAsync;GLTFLoader.prototype.loadAsync=async()=>actor();t.after(()=>{GLTFLoader.prototype.loadAsync=prior;});
  configureN1Assets({male:'helmet1-remote',female:'helmet1-remote-f'},s=>s,s=>s+'-lite');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,500);camera.position.set(900,4,8);camera.lookAt(900,1,0);camera.updateMatrixWorld();
  const ra=createRemoteAvatars({scene,camera,tier:3});t.after(()=>ra.dispose());ra.setLocalCarrier({kind:'motorbike',x:900,y:2,z:0,yaw:0});
  for(let reconnect=0;reconnect<2;reconnect++) {
    ra.enter(1,{x:900,y:2,z:0,yaw:0,spd:0,state:MODE.PILLION},null,1000);
    for(let i=0;i<10;i++){ra.frame(.016,1120+i*17,camera.position);await new Promise(r=>setImmediate(r));}
    assert.equal(draw(scene,camera).reduce((n,o)=>n+o.count,0),1,'remote passenger receives a batched helmet');
    ra.update(1,{x:900,y:2,z:0,yaw:0,spd:0,state:MODE.WALK},1400);
    for(let i=0;i<10;i++)ra.frame(.016,1520+i*17,camera.position);
    assert.equal(draw(scene,camera).length,0);ra.leave(1);
  }
});

test('HELMET1 leaves protocol and N1 source bytes at the approved hotfix base',()=>{
  const sha=s=>createHash('sha256').update(s).digest('hex');
  assert.equal(sha(readFileSync(new URL('../js/n1_character.js',import.meta.url))),'7fcb0e5cea068dc721b9b55caf8df3784ec22ff71980d53d0ce155c64ad3e485');
  const wire=readFileSync(new URL('../js/shared/protocol.js',import.meta.url),'utf8');
  assert.doesNotMatch(wire,/helmet|riderGear/i);
});
