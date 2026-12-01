await import('./net/register.mjs');
const { register } = await import('node:module');
register('./net/stubs/npc4_assets_loader.mjs', import.meta.url);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('../lib/three.module.js');
const { audit, pin, scanName, violation } = await import('../tools/qa/npclook1/audit.mjs');
const { clipYaw, swing, summarize, yawProbe } = await import('../tools/qa/npclook1/yaw.mjs');
const { crowdDispatch } = await import('../tools/qa/npclook1/crowd.mjs');
const { numericRig, pinnedAsset } = await import('../tools/npc/extract_n1_idle.mjs');
const { rigFromNumeric } = await import('../tools/npc/meshy_idle.mjs');
const variant = await import('../js/npc_idle_variant.js');
const { crowdStandingClips } = await import('../js/npc_standing.js');
const load = async file => rigFromNumeric(await numericRig(pinnedAsset(file, pin)));
const describe = m => Object.entries(m).map(([k,v]) => k+' '+v.range.toFixed(2)+'° / '+v.turns).join(', ');

test('a loop counts reversals at the seam, across signed 180°, and only above 6°', () => {
  assert.equal(swing([0, 6, 0, -0.001, 0]).turns, 2);
  assert.equal(swing([179, -175, 179]).turns, 0, 'exactly six');
  assert.equal(swing([179, -174, 179]).turns, 2, 'seven degrees, not 353');
  assert.equal(swing([12, 8, -3, 8, 12]).turns, 2);
  assert.equal(swing([12, 8, -3, -3], false).turns, 0, 'turn and hold');
  assert.equal(swing([12, 8, -3, 9], false).turns, 1, 'one return during a one-shot');
  assert.equal(swing([0, 90, 179, -90]).turns, 0, 'continuous rotation in one direction');
  for (const name of ['look_around', 'LookAround', 'Scan', 'Search Idle']) assert.ok(scanName.test(name));
});

test('parent and relative bearings detect an oscillating root, pelvis or neck independently', () => {
  const scene=new THREE.Group(), hips=new THREE.Bone(), neck=new THREE.Bone(), head=new THREE.Bone();
  scene.add(hips); hips.add(neck); neck.add(head);
  const measure=yawProbe(scene,{hips,neck,head}), samples=[];
  for(const angle of [0,.3,0,-.3,0]) {
    hips.rotation.y=angle; neck.rotation.y=-angle; samples.push(measure());
  }
  let m=summarize(samples);
  assert.equal(m.root.turns,0); assert.equal(m.hips.turns,2); assert.equal(m.neck.turns,2); assert.equal(m.head.turns,2);
  const facing=[];
  for(const angle of [0,.3,0,-.3,0]) {scene.rotation.y=angle; facing.push(measure());}
  m=summarize(facing);
  assert.equal(m.root.turns,2); assert.equal(m.hips.turns,2); assert.equal(m.neck.turns,0); assert.equal(m.head.turns,0);
});

test('catalogued standing playback on full and lite rigs stays within the city yaw rule', async () => {
  const mode = process.env.NPCLOOK1_BASE === '1' ? 'before' : 'after';
  const rows = await audit(mode, { players:false });
  const errors = rows.filter(row => row.gate && !row.safe);
  assert.deepEqual(errors.map(r=>r.file+' '+r.path+' '+r.name+' '+describe(r.m)).slice(0,8), [], errors.length+' standing failures');
  const catalog = JSON.parse(readFileSync(new URL('../content/npc4/expand.json',import.meta.url)));
  const files = Object.values(catalog.assets).flatMap(a=>a.variants.flatMap(v=>[v.full,v.lite]));
  assert.deepEqual(new Set(rows.filter(r=>r.path==='crowd').map(r=>r.file)), new Set(files));
  assert.ok(rows.some(r=>r.path==='GLB' && r.file===files[0] && r.tracks.includes('Head.quaternion')), 'inspect the source head tracks before standing substitution');
  for (const path of ['room','teacher','NPC80','workPose','activity','show','target','variant']) assert.ok(rows.some(r=>r.gate && r.path===path), path);
});

test('standing work, greetings and breaks crossfade without scanning; carrying on foot uses the authored gait', async () => {
  const source = readFileSync(new URL('../js/npc4.js',import.meta.url),'utf8');
  const dispatch = crowdDispatch(source,variant,crowdStandingClips);
  for (const [base, loop] of [['P1','pour'],['P2','deliver'],['P3','carry'],['P6','guitar'],['P7','exercise']]) {
    const g = await load('assets/npc4_'+base+'_l0_f0.glb');
    const actor = {role:{id:'17',base,loop},state:'WORK',walking:false,preset:{identitySeed:4}};
    await dispatch.prepare(g,actor); actor.maleIdleClip = g.maleIdleClip;
    const probe = yawProbe(g.scene); dispatch.bind(actor,g,g.scene);
    const authored = g.animations.find(c=>c.name===actor.clip.name);
    assert.ok(authored);
    const arms = authored.tracks.filter(t=>/^(Left|Right)(Arm|ForeArm|Hand)\./.test(t.name));
    assert.ok(arms.length && arms.every(t=>actor.clip.tracks.includes(t)), base+' retains the work gesture');
    const values = [];
    for (let i=0;i<720;i++) {
      actor.state=['WORK','GREET','BREAK'][Math.floor(i/80)%3];
      dispatch.playWorkClip(actor); actor.mixer.update(1/60); values.push(probe());
    }
    assert.ok(!violation(summarize(values)), base+' standing transitions '+describe(summarize(values)));
    if(base==='P3') {
      actor.state='WORK'; actor.walking=true; actor.role.prop='parcel'; dispatch.playWorkClip(actor);
      assert.equal(actor.clip,authored);
    }
    actor.mixer.stopAllAction(); actor.mixer.uncacheRoot(g.scene);
  }
});

test('shop and mall residents hand a measured calm clip to the actual room mixer', async () => {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { createRoomScene } = await import('../js/interior/scene.js');
  const originalLoad=GLTFLoader.prototype.loadAsync, originalAction=THREE.AnimationMixer.prototype.clipAction;
  const bound=new Map(), loaded=new Map();
  GLTFLoader.prototype.loadAsync=async file=>{
    const g=await load(file); g.scene.userData.npclookFile=file;
    g.scene.add(new THREE.Mesh(new THREE.BoxGeometry(.3,1.6,.3),new THREE.MeshBasicMaterial()));
    loaded.set(file,g);return g;
  };
  THREE.AnimationMixer.prototype.clipAction=function(clip,...args){
    const file=this.getRoot().userData.npclookFile;
    if(file)bound.set(file,clip);
    return originalAction.call(this,clip,...args);
  };
  try {
    for (const [tier,kind] of [[1,'shop'],[3,'mall']]) {
      const room=createRoomScene({kind,label:'QA'},tier);
      try {
        room.update({cell:0});
        const folder=tier===1?'assets_lite':'assets';
        const files=['P15','P10','P9'].map(base=>folder+'/npc4_'+base+'_l0_f0.glb');
        const deadline=Date.now()+10000;
        while(!files.every(f=>bound.has(f)) && Date.now()<deadline) await new Promise(r=>setTimeout(r,10));
        for(const file of files) {
          const clip=bound.get(file);assert.ok(clip,file+' room did not bind');
          assert.ok(clip.tracks.length>0,file+' posed idle');
          const m=clipYaw(loaded.get(file).scene,clip);
          assert.ok(!violation(m),file+' '+describe(m));
        }
      } finally {room.dispose();}
    }
  } finally {GLTFLoader.prototype.loadAsync=originalLoad;THREE.AnimationMixer.prototype.clipAction=originalAction;}
});
