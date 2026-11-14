await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../js/n1_assets.js');
const {makeN1Player} = await import('../js/n1_character.js');
const bench = await import('../js/ui/bench.js');
const {BENCHES} = await import('../js/shared/benches.js');
const {skeletonAsset, measureSeat} = await import('./fixtures/linhseat/rig.mjs');
const fixtures = JSON.parse(fs.readFileSync(new URL('./fixtures/linhseat/n1_skeletons.json', import.meta.url)));
const opera = BENCHES.findIndex(b=>b.id==='opera-tea');
const npcFixtures = JSON.parse(fs.readFileSync(new URL('./fixtures/npcseat/skeletons.json', import.meta.url)));
const originalLoad = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async url => {
  if (/npc4_P2/.test(url)) return skeletonAsset(npcFixtures.models.find(f=>f.asset==='P2'&&f.source===fixtures.assets&&
    (url.startsWith('assets_lite/')?f.tier!=='full':f.tier==='full')),true);
  const [gender, tier] = url.split('/');
  const f = fixtures.models.find(f=>f.asset===gender && f.tier===tier);
  assert.ok(f, 'known hermetic N1 fixture '+url); return skeletonAsset(f);
};
configureN1Assets({male:'male',female:'female'},s=>s+'/full',s=>s+'/lite');
test.after(()=>{GLTFLoader.prototype.loadAsync=originalLoad;});
const tick = (rig,n=600) => {for(let i=0;i<n;i++)rig.tickN1(1/30);};

test('LINHSEAT N1 male tea seat hips', async()=>{
  const rig=makeN1Player({gender:'male'});
  try {
    await rig.ready; assert.equal(rig.n1Ready,true,JSON.stringify(rig.n1Status()));
    const p=bench.seatPose(opera,0,3), seat=bench.seatFromPose?.({...p,sit:true},3) ?? {seatTop:.42};
    rig.group.position.set(p.x,p.y,p.z); rig.group.rotation.y=p.yaw;
    rig.sit(true,seat);tick(rig);
    assert.equal(rig.n1Status().clip,'Sit');
    const hipsY=rig.group.getObjectByName('Hips').getWorldPosition(new THREE.Vector3()).y;
    assert.ok(Math.abs(hipsY-3.50)<.05,'LINHSEAT hipsY='+hipsY.toFixed(3));
  } finally {rig.disposeN1();}
});

function checkPose(m, seat, ground, tea=false) {
  assert.ok(Math.abs(m.hips.y-ground-seat.seatTop-.08)<.05,`hips ${m.hips.y-ground}`);
  assert.ok(m.seatDist<=.10,`seat distance ${m.seatDist}`);
  assert.ok(Math.abs(m.lowestFoot-ground)<.05,`foot ${m.lowestFoot-ground}`);
  assert.ok(m.lowestBone>=ground-.02,`bone ${m.lowestBone-ground}`);
  assert.ok(m.head.y>=m.hips.y+.35,'head above hips');
  for (const knee of m.knees) {
    assert.ok(m.local(knee).z>.15,`knee forward ${m.local(knee).z}`);
    if(tea)assert.ok(knee.y+.07<=ground+.50+1e-6,`knee ceiling ${knee.y-ground}`);
  }
  if(tea)assert.ok(m.minLegBoxDist>=.07,`leg box clearance ${m.minLegBoxDist}`);
}

for(const gender of ['male','female'])for(const tier of ['full','lite']) {
  test(`N1 ${gender}/${tier}: all tea stools, stone, low seat and life pose`,async()=>{
    const rig=makeN1Player({gender});
    try {
      await rig.ready;
      const distance=tier==='lite'?40:0;
      if(distance){rig.tickN1(1/30,distance);await rig.ready;}
      assert.equal(rig.n1Status().lod,tier);
      const seats=[...Array.from({length:4},(_,k)=>bench.teaSeat(opera,k,3)),
        {x:2,z:4,yaw:1.8,seatTop:.50},{x:3,z:7,yaw:-.8,seatTop:.28},
        {...bench.seatFromPose({x:3,z:7,y:3+.50-.86,sit:true},3),x:3,z:7,yaw:.2}];
      for(const seat of seats){
        rig.group.position.set(seat.x,3+seat.seatTop-.86,seat.z);rig.group.rotation.y=seat.yaw;rig.sit(true,seat);
        for(let i=0;i<200;i++)rig.tickN1(1/30,distance);
        checkPose(measureSeat(rig.group,seat,3),seat,3,!!seat.feetAvoid);
        if(seat.feetAvoid){const table=BENCHES[opera],desired=Math.atan2(table.x-seat.x,table.z-seat.z);assert.ok(Math.abs(Math.atan2(Math.sin(seat.yaw-desired),Math.cos(seat.yaw-desired)))<Math.PI/18);}
      }
    } finally{rig.disposeN1();}
  });
  test(`N1 ${gender}/${tier}: lowered provider skips unsafe SitDown and keeps feet/hips stable at 30fps`,async()=>{
    const rig=makeN1Player({gender});
    try{
      await rig.ready;const distance=tier==='lite'?40:0;if(distance){rig.tickN1(1/30,distance);await rig.ready;}
      const seat=bench.teaSeat(opera,0,3);rig.group.position.set(seat.x,2.56,seat.z);rig.group.rotation.y=seat.yaw;rig.sit(true,seat);
      let previous=null;
      for(let i=0;i<180;i++){
        rig.sit(true,{...seat});rig.tickN1(1/30,distance);
        // Lite distance cadence may defer its first evaluation by two frames.
        if(i<3)continue;
        const m=measureSeat(rig.group,seat,3);
        assert.ok(m.lowestFoot>=2.97,`frame ${i}: foot ${m.lowestFoot}`);
        if(previous!==null)assert.ok(Math.abs(m.hips.y-previous)<=.10,`frame ${i}: hip step`);
        previous=m.hips.y;assert.equal(rig.n1Status().clip,'Sit');
      }
    }finally{rig.disposeN1();}
  });
}

test('teaFeetAvoid transforms all four table legs into each seat frame',()=>{
  for(let k=0;k<4;k++){
    const boxes=bench.teaFeetAvoid(opera,k);assert.equal(boxes.length,4);
    const nearest=boxes.map(b=>({x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2})).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0];
    assert.ok(Math.abs(nearest.z-.36)<.005);assert.ok(Math.abs(Math.abs(nearest.x)-.12)<.005);
    for(const b of boxes){assert.ok(Math.abs(b.x1-b.x0-.08)<1e-8);assert.ok(Math.abs(b.z1-b.z0-.08)<1e-8);}
    const p=bench.seatPose(opera,k,3),s=bench.teaSeat(opera,k,3);assert.deepEqual([s.x,s.z,s.yaw],[p.x,p.z,p.yaw]);assert.equal(s.seatTop,.42);assert.equal(s.kneeMax,.43);
  }
  assert.equal(bench.teaSeat(-1,0,0),null);assert.deepEqual(bench.teaFeetAvoid(0,0),[]);
});

test('seatFromPose: tea/stone/chess/v2/no y/riding/range',()=>{
  for(const top of [.42,.50,.28,.44,.2,.6]){
    assert.ok(Math.abs(bench.seatFromPose({sit:true,y:3+top-.86},3).seatTop-top)<1e-12);
  }
  assert.equal(bench.seatFromPose({sit:true},3),null);
  assert.deepEqual(bench.seatFromPose({sit:true,seatTop:.42},3),{seatTop:.42});
  for(const p of [{sit:true,seatTop:.19},{sit:true,seatTop:.61},{sit:false,seatTop:.42},{sit:true,riding:true,seatTop:.42},null])assert.equal(bench.seatFromPose(p,3),null);
  const boxes=[{x0:0,x1:1,z0:0,z1:1}];assert.deepEqual(bench.seatFromPose({sit:true,seatTop:.42,feetAvoid:boxes,kneeMax:.43},0),{seatTop:.42,feetAvoid:boxes,kneeMax:.43});
});

test('fallback player uses stool hips at group-local .94; omitted seat clears options',async()=>{
  const rig=makeN1Player();try{
    await rig.ready;rig.useN1Fallback();rig.group.position.y=2.56;
    rig.sit(true,{seatTop:.42});rig.tickN1(1/30);
    const hip=rig.mesh.skeleton.bones.find(b=>b.name==='hips');rig.group.updateMatrixWorld(true);
    assert.ok(Math.abs(hip.getWorldPosition(new THREE.Vector3()).y-3.5)<.05);
    assert.ok(Math.abs(hip.position.y-.94)<.05);
    rig.sit(true);assert.equal(hip.position.y,.93);
  }finally{rig.disposeN1();}
});

register('./net/stubs/npc4_assets_loader.mjs',import.meta.url);
const {createNpc4}=await import('../js/npc4.js');
const {makeHumanoid}=await import('../js/character.js');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function linhController(tier, ground=3, footGround=ground) {
  const rig=makeHumanoid();rig.group.position.set(20.1,3,68.57);rig.group.rotation.y=.7;
  const n={data:{id:'linh_sang',x:20.1,z:68.57,storyAnchor:{x:20.1,z:68.57},lines:[],name:{vi:'',en:''}},rig,sprite:new THREE.Sprite(),baseFace:.7};
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async()=>({ok:true,json:async()=>({roles:[{id:'31',base:'P2',anchors:[],loop:'point',schedule:[[0,24]]}],presets:[],storyRole:{linh_sang:'31'},assets:{P2:{full:'assets/npc4_P2_l0_f0.glb',lite:'assets_lite/npc4_P2_l0_f0.glb'}}})});
  try{
    const c=await createNpc4({scene:new THREE.Scene(),world:{groundHeight:()=>ground,footSurfaceY:()=>footGround,resolveCollisions(){}},footprints:{blocked:()=>false},points:{},named:[n],tier,radius:1588});
    return {c,n,close(){c.dispose();rig.mesh.skeleton.dispose();rig.mesh.geometry.dispose();rig.mesh.material.dispose();}};
  }finally{globalThis.fetch=oldFetch;}
}
for(const tier of [3,1])test(`Linh P2 tier ${tier}: named seat, 200 frames, anchor restoration and disabled legacy`,async()=>{
  const h=await linhController(tier),seat=bench.teaSeat(opera,3,3),player=bench.seatPose(opera,0,3),camera={x:seat.x+2,z:seat.z+2};
  try{
    assert.equal(h.c.seatNamed('unknown',seat),false);
    for(const bad of [{...seat,x:NaN},{...seat,yaw:Infinity},{...seat,seatTop:.24},{...seat,seatTop:.51},undefined])assert.throws(()=>h.c.seatNamed('linh_sang',bad),TypeError);
    assert.equal(h.c.seatNamed('linh_sang',seat),true);assert.notEqual(h.n.data.storySeat,seat);assert.notEqual(h.n.data.storySeat.feetAvoid,seat.feetAvoid);
    for(let i=0;i<200;i++){h.c.update(1/30,10+i/30,player,8,camera);await flush();}
    const a=h.c.actors.find(a=>a.id==='linh_sang');assert.ok(a.model,'P2 model loaded');
    assert.ok(Math.hypot(a.x-seat.x,a.z-seat.z)<.01);assert.equal(a.yaw,seat.yaw);assert.equal(a.sit,true);
    checkPose(measureSeat(a.model,seat,3),seat,3,true);
    for(const k of [0,1,2]){
      const other=bench.teaSeat(opera,k,3);h.c.seatNamed('linh_sang',other);
      for(let i=0;i<200;i++){h.c.update(1/30,17+k*10+i/30,player,8,camera);await flush();}
      assert.ok(Math.hypot(a.x-other.x,a.z-other.z)<.01);assert.equal(a.yaw,other.yaw);
      assert.deepEqual(h.n.sprite.position.toArray(),[a.x,a.y+1.7,a.z],'seated label follows actor rather than staging anchor');
      checkPose(measureSeat(a.model,other,3),other,3,true);
    }
    h.c.seatNamed('linh_sang',null);h.c.update(.1,50,player,8,camera);
    assert.deepEqual([a.x,a.z,a.sit],[20.1,68.57,false]);assert.equal(Object.hasOwn(h.n.data,'storySeat'),false);
    assert.deepEqual(h.n.sprite.position.toArray(),[a.x,a.y+2.2,a.z],'standing label returns to staging anchor');
    h.c.setEnabled(false);const position=h.n.rig.group.position.clone(),rotation=h.n.rig.group.quaternion.clone();
    h.c.seatNamed('linh_sang',seat);h.n.rig.group.updateMatrixWorld(true);
    const hip=h.n.rig.mesh.skeleton.bones.find(b=>b.name==='hips');assert.ok(Math.abs(hip.getWorldPosition(new THREE.Vector3()).y-3.50)<.05);
    h.c.seatNamed('linh_sang',{...seat,x:seat.x+.01});h.c.seatNamed('linh_sang',null);
    assert.deepEqual(h.n.rig.group.position.toArray(),position.toArray());assert.deepEqual(h.n.rig.group.quaternion.toArray(),rotation.toArray());
  }finally{h.close();}
});

const legacy=JSON.parse(fs.readFileSync(new URL('./fixtures/linhseat/legacy_poses.json',import.meta.url)));
for(const expected of legacy.records)test(`BASE bones retained: ${expected.gender}/${expected.tier}/${expected.mode}`,async()=>{
  const rig=makeN1Player({gender:expected.gender});
  try{
    await rig.ready;const distance=expected.tier==='lite'?40:0;if(distance){rig.tickN1(1/30,distance);await rig.ready;}
    rig.group.position.set(2,2.56,4);rig.group.rotation.y=1.2;
    rig.sit(true,expected.mode==='mounted'?{seatTop:.42,feetAvoid:[{x0:.08,x1:.16,z0:.32,z1:.40}],kneeMax:.43}:undefined);
    if(expected.mode==='mounted')rig.ride(true,{type:'scooter',stopped:true});
    for(let i=0;i<600;i++)rig.tickN1(1/30,distance);
    rig.group.updateMatrixWorld(true);
    for(const [name,rest] of Object.entries(expected.bones)){
      const bone=rig.group.getObjectByName(name);assert.ok(bone);
      const position=bone.getWorldPosition(new THREE.Vector3()).toArray(),quaternion=bone.getWorldQuaternion(new THREE.Quaternion()).toArray();
      for(let i=0;i<3;i++)assert.ok(Math.abs(position[i]-rest.position[i])<1e-6,`${name} position[${i}]`);
      for(let i=0;i<4;i++)assert.ok(Math.abs(quaternion[i]-rest.quaternion[i])<1e-6,`${name} quaternion[${i}]`);
    }
  }finally{rig.disposeN1();}
});

test('applyPose measures the ground before overwriting player state and passes seat parameters',()=>{
  const source=fs.readFileSync(new URL('../js/main.js',import.meta.url),'utf8'),from=source.indexOf('function applyPose(p) {'),to=source.indexOf('\nfunction clearPose()',from);
  assert.ok(from>=0&&to>from);
  const calls=[],pState={pos:new THREE.Vector3(8,9,10)},player={group:new THREE.Group(),sit:(...args)=>calls.push(args),ride(){}};
  const run=new Function('footSurfaceY','pState','player','seatFromPose',`let _poseOwnY=false,_poseActive=false;${source.slice(from,to)};return applyPose;`)(
    (x,z,y)=>{assert.deepEqual(pState.pos.toArray(),[8,9,10]);assert.ok(Math.abs(y-3.42)<1e-8);return 3;},pState,player,bench.seatFromPose);
  run({...bench.seatPose(opera,0,3),sit:true});assert.deepEqual(calls,[[true,{seatTop:.42}]]);
});

const hooks=await import('../js/gamehooks.js');
const {serveTourTea}=await import('../js/ui/tour_tea.js');
const {breakfast}=await import('../js/ui/story30_breakfast.js');
function sceneContext(){
  const p=bench.seatPose(opera,0,3),calls=[],group=new THREE.Group();group.position.set(20.1,3,68.57);
  return {calls,scene:new THREE.Scene(),pState:{pos:new THREE.Vector3(p.x,p.y,p.z),sit:true},surfaceY:()=>3,
    npcs:[{data:{id:'linh_sang'},rig:{group,sit(){assert.fail('scene wrote legacy Linh rig');}}}],
    npc4:{seatNamed(id,seat){calls.push({id,seat});return true;}},tourQuest:'story.6.3',ui:{toast(){}}};
}
test('tour tea seats Linh once diagonally opposite, clears on standing/dispose, props rest on top',()=>{
  const ctx=sceneContext(),before=ctx.npcs[0].rig.group.position.toArray();serveTourTea(ctx);
  hooks.emit('frame',1/30);hooks.emit('frame',1/30);
  assert.equal(ctx.calls.length,1);assert.deepEqual(ctx.calls[0],{id:'linh_sang',seat:bench.teaSeat(opera,3,3)});
  const cups=ctx.scene.children[0].children.filter(m=>m.geometry.parameters.height===.13);assert.equal(cups.length,2);for(const cup of cups)assert.equal(cup.position.y,3.665);
  ctx.pState.sit=false;hooks.emit('frame',1/30);assert.equal(ctx.calls.at(-1).seat,null);
  ctx.pState.sit=true;hooks.emit('frame',1/30);ctx.tourTea.dispose();assert.equal(ctx.calls.at(-1).seat,null);assert.equal(ctx.scene.children.length,0);
  const count=ctx.calls.length;hooks.emit('frame',1/30);assert.equal(ctx.calls.length,count);assert.deepEqual(ctx.npcs[0].rig.group.position.toArray(),before);
  const absent=sceneContext();absent.npc4=null;serveTourTea(absent);hooks.emit('frame',1/30);absent.tourTea.dispose();assert.equal(absent.calls.length,0);
});

test('breakfast seats Linh opposite after successful sitAt; stand/cleanup and .60 props',async()=>{
  const previous=globalThis.document,ids=new Map();
  class Element{
    constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};}
    set id(id){this._id=id;ids.set(id,this);}get id(){return this._id;}
    append(...nodes){this.children.push(...nodes);}setAttribute(){}remove(){ids.delete(this.id);}
  }
  globalThis.document={createElement:tag=>new Element(tag),getElementById:id=>ids.get(id)??null,body:new Element('body'),addEventListener(){},removeEventListener(){}};
  const ctx=sceneContext(),before=ctx.npcs[0].rig.group.position.toArray();let closed=0,cleanup;
  try{
    bench.init(ctx);ctx.pState.sit=false;cleanup=breakfast(ctx,()=>closed++);
    const panel=ids.get('story30-breakfast');assert.ok(panel);assert.equal(ctx.scene.children[0].position.y,3.60);
    await panel.children.find(e=>e.dataset.storyMeal==='sit').onclick();
    assert.deepEqual(ctx.calls[0],{id:'linh_sang',seat:bench.teaSeat(opera,3,3)});
    const pose=hooks.pose(ctx);assert.equal(pose.seatTop,.42);assert.equal(pose.kneeMax,.43);assert.deepEqual(pose.feetAvoid,bench.teaFeetAvoid(opera,0));
    ctx.pState.sit=true;panel.children.find(e=>/Stand up|Đứng dậy/.test(e.textContent??'')).onclick();assert.equal(ctx.calls.at(-1).seat,null);assert.equal(hooks.pose(ctx),null);
    cleanup();cleanup=null;assert.equal(ctx.calls.at(-1).seat,null);assert.equal(closed,1);assert.equal(ctx.scene.children.length,0);assert.deepEqual(ctx.npcs[0].rig.group.position.toArray(),before);
  }finally{cleanup?.();bench.standUp(ctx);globalThis.document=previous;}
});

test('fixture provenance has four pinned real GLB hashes and all requested clip samples',()=>{
  assert.equal(fixtures.models.length,4);assert.match(fixtures.assets,/^[a-f0-9]{40}$/);
  for(const f of fixtures.models){assert.equal(f.source,fixtures.assets);assert.match(f.sha256,/^[a-f0-9]{64}$/);
    assert.deepEqual(f.clips.map(c=>c.name).sort(),['Idle','Sit','SitDown','Stand']);
    for(const c of f.clips)assert.deepEqual(c.samples.map(s=>s.time),[0,.05,c.duration/2,c.duration]);
  }
});

// Native opera contact: props and poses share the rendered pavement height.
const contact=JSON.parse(fs.readFileSync(new URL('./fixtures/linhseat/opera_contact.json',import.meta.url)));
test('LINHSEAT real opera pavement: N1 soles meet the visible surface',async()=>{
  const rig=makeN1Player();try{
    await rig.ready;const seat=bench.teaSeat(opera,0,contact.tableGround),p=bench.seatPose(opera,0,contact.tableGround);
    rig.group.position.set(p.x,p.y,p.z);rig.group.rotation.y=p.yaw;rig.sit(true,seat);tick(rig);
    const m=measureSeat(rig.group,seat,contact.tableGround);
    assert.ok(Math.abs(m.lowestFoot-contact.playerFootSurface)<.05,`LINHSEAT visible pavement: N1 foot=${m.lowestFoot.toFixed(3)}, surface=${contact.playerFootSurface.toFixed(3)}`);
  }finally{rig.disposeN1();}
});
test('LINHSEAT real opera pavement: Linh hips meet the rendered stool',async()=>{
  const h=await linhController(3,contact.tableGround,contact.linhFootSurface),seat=bench.teaSeat(opera,3,contact.tableGround),player=bench.seatPose(opera,0,contact.tableGround);
  try{
    h.c.seatNamed('linh_sang',seat);for(let i=0;i<200;i++){h.c.update(1/30,10+i/30,player,8,{x:seat.x+2,z:seat.z+2});await flush();}
    const a=h.c.actors.find(a=>a.id==='linh_sang');assert.ok(a.model);
    const hips=a.model.getObjectByName('Hips').getWorldPosition(new THREE.Vector3()).y;
    assert.ok(Math.abs(hips-contact.linhStoolTop-.08)<.05,`LINHSEAT rendered stool: Linh hips=${hips.toFixed(3)}, stool=${contact.linhStoolTop.toFixed(3)}`);
  }finally{h.close();}
});
