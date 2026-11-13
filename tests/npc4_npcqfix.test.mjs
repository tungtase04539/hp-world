await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const THREE = await import('../lib/three.module.js');
const { riderContacts } = await import('../js/models_kit.js');
const { attachHelmet } = await import('../js/helmet.js');
const policy = await import('../js/npc4_policy.js');

const source = fs.readFileSync(new URL('../js/npc4.js', import.meta.url), 'utf8');
function section(from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `production slice ${from}`);
  return source.slice(start, end);
}

// Real production cache, clone, skin, materials, rider and walker paths. Only
// delivery, DOM canvas and work props are fake; no renderer, network or GPU.
function harness(tier) {
  const loaded = [], decoder = { async loadAsync(url) { const value = asset(url); loaded.push(value); return value; } };
  const helmetBefore = new Map();
  const helmet = (group, ...args) => {
    // Helmet fitting has its own unchanged hair compression. Observe the
    // setModel distortion formulas immediately before that separate owner.
    helmetBefore.set(group.uuid, group.getObjectByProperty('isSkinnedMesh',true).geometry.clone());
    return attachHelmet(group, ...args);
  };
  const run = new Function('THREE', 'tier', 'decoder', 'riderContacts', 'attachHelmet', 'policy', `
    const actors=[],riderActors=new Map(),riderPassengers=new Map(),trafficWalkers=new Map();
    const templates=new Map(),failures=new Set(),memoryDeferred=new Set(),root=new THREE.Group();
    const stats={modelLoads:0,modelFailures:0,near:0,mid:0,far:0,total:0};
    const catalog={assets:Object.fromEntries(Array.from({length:8},(_,i)=>{const b='P'+(i+1);return [b,{lite:'L/'+b,full:'F/'+b}];}))};
    const roles=Array.from({length:8},(_,i)=>({base:'P'+(i+1),id:'01',loop:'commute',prop:null}));
    const document={createElement:()=>({})};
    ${section('  const atlasScale=', '  const cx=')}
    const riderCanvas={width:1024*atlasScale,height:1024*atlasScale};
    const assetURL=url=>url,SHIRTS=[0x647f86,0xba8470,0x8b778a,0x9b9d74];
    let fetching=false,dead=false,enabled=true,firstAssetAttempted=false,sessionFallback=false;
    const controller={setEnabled(value){enabled=value;}};
    const actorMaterial=m=>m,makeWorkProp=()=>null,alignSoles=()=>{};
    function ensureRig(){throw Error('unexpected legacy rig');}
    ${section('  const memoryLimits', '  let lastGlobalGreet')}
    ${section('function releaseActor(', 'function makeWorkProp(')}
    ${section('  const bikeNear=', '  function update(dt,')}
    const {chooseLOD}=policy,budget=policy.npc4Budget(tier,0),walkerReserve=8;
    const v=new THREE.Object3D(),riderFar={count:0,setMatrixAt(){},instanceMatrix:{}},riderCells={setXY(){}};
    return {actors,riderActors,riderPassengers,trafficWalkers,templates,stats,root,memoryDeferred,
      renderMeshyActor,requestBase,setModel,templateKey,releaseActor,prepareRiders,updateRiders,updateTrafficWalkers,resident,limits:memoryLimits,
      wantsLite:typeof npc4WantsLite==='function'?npc4WantsLite:null};
  `);
  return { ...run(THREE, tier, decoder, riderContacts, helmet, policy), loaded, decoder, helmetBefore };
}

function asset(url) {
  const scene = new THREE.Group(), hips = new THREE.Bone(); hips.name = 'Hips'; scene.add(hips);
  const bones = [hips];
  const bone = (name, parent, position) => { const b = new THREE.Bone(); b.name = name; b.position.set(...position); parent.add(b); bones.push(b); return b; };
  const spine = bone('Spine', hips, [0, .8, 0]);
  bone('Head', spine, [0, .7, 0]);
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1;
    const arm = bone(side + 'Arm', spine, [sign * .2, .4, 0]);
    const fore = bone(side + 'ForeArm', arm, [sign * .25, 0, 0]);
    bone(side + 'Hand', fore, [sign * .25, 0, 0]);
    const leg = bone(side + 'UpLeg', hips, [sign * .12, .5, 0]);
    const shin = bone(side + 'Leg', leg, [0, -.25, 0]);
    bone(side + 'Foot', shin, [0, -.25, .05]);
  }
  // Bounding anchors, graded cloth, graded hair at identical coordinates,
  // and vertices straddling each vertical/lateral cloth feather band.
  const rows = [
    [-.5, 0, -.2, 0], [.5, 2, .2, 1],
    ...[.4,.45,.5,.55,.6,.65,.7,.75,.8].map(w => [0,1,0,1-w]),
    ...[.5,.69,.71,.9,1].map(w => [.1,1.95,.1,w]),
    ...[.065,.075,.085,.095,.105,.675,.685,.695,.705,.715].map(y => [0,2*y,0,.1]),
    ...[.205,.215,.225,.235,.245].map(x => [x,1,0,.1]),
  ];
  const positions = [], indices = [], weights = [];
  for (const [x,y,z,head] of rows) { positions.push(x,y,z); indices.push(2,1,0,0); weights.push(head,1-head,0,0); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(rows.flatMap(()=>[0,0,1]),3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flatMap(()=>[.5,.5]),2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights,4));
  geometry.setIndex(Array.from({length:rows.length-2},(_,i)=>[0,i+1,i+2]).flat());
  const size = url.startsWith('F/') ? 1024 : 512;
  const material = new THREE.MeshStandardMaterial({map:new THREE.Texture({width:size,height:size}),
    normalMap:new THREE.Texture({width:size/2,height:size/2}),roughnessMap:new THREE.Texture({width:size/2,height:size/2})});
  const mesh = new THREE.SkinnedMesh(geometry, material); scene.add(mesh); scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  return { scene, animations:[], url, rows };
}
const actor = (base='P6', extra={}) => ({ id:base,role:{base,id:'01',loop:'commute',prop:null},preset:{look:0,face:0,identitySeed:42,outfit:2,hair:1},scale:1,tick:0,x:0,y:0,z:0,yaw:0,lod:'near',...extra });
async function ready(h,a,lod='near') {
  h.actors.push(a);
  for(let i=0;i<8 && !a.model;i++){h.renderMeshyActor(a,lod,.04,1);await Promise.resolve();}
  assert.ok(a.model,'fixture model arrived');
}
const meshOf = a => a.model.getObjectByProperty('isSkinnedMesh',true);
const smooth = (lo,hi,x) => { const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t); };

test('NPCQFIX unnamed T3 crowd NPC resolves full',async()=>{
  const h=harness(3);await ready(h,actor());
  assert.equal(h.loaded[0].url,'F/P6','NPCQFIX T3 unnamed url='+h.loaded[0].url);
});
test('NPCQFIX unnamed T2 crowd NPC resolves full',async()=>{
  const h=harness(2);await ready(h,actor());
  assert.equal(h.loaded[0].url,'F/P6','NPCQFIX T2 unnamed url='+h.loaded[0].url);
});
async function rider(tier) {
  const h=harness(tier),agent={type:'bike',x:3,z:0,y:0,h:0,far:true,kind:'scooter',opt:0,audioId:1,audioRole:'V08',v:0};
  h.prepareRiders([agent],{x:0,z:0});
  for(let i=0;i<12;i++){h.updateRiders([agent],{x:0,z:0},.016,{x:0,z:0});await Promise.resolve();}
  const a=h.riderActors.get(agent);assert.ok(a?.model?.visible,'rider posed on real skeleton');return {h,a};
}
test('NPCQFIX T3 near rider resolves full',async()=>{
  for(const tier of [3,2]){const {h}=await rider(tier);assert.match(h.loaded[0].url,/^F\//);}
});
test('NPCQFIX T3 traffic walker resolves full',async()=>{
  const h=harness(3),agent={type:'walk',audioId:2,x:3,y:0,z:0,h:0,v:0};
  for(let i=0;i<8;i++){h.updateTrafficWalkers([agent],{x:0,z:0},.04,1,{x:0,z:0});await Promise.resolve();}
  assert.ok(h.trafficWalkers.get(agent)?.model);assert.equal(h.loaded[0].url,'F/P3');
});
test('NPCQFIX unnamed full head stays uniform, bounded and deterministic on every restore',async()=>{
  for(const tier of [2,3])for(const face of [0,1])for(const identitySeed of [0,42,0xffffffff]){
    const h=harness(tier),a=actor('P6',{useLite:false,preset:{face,identitySeed,hair:1}});
    h.actors.push(a);await h.requestBase(a);h.setModel(a);assert.ok(a.model);
    const check=()=>{const {x,y,z}=a.modelBones.head.scale;assert.equal(x,y);assert.equal(y,z);assert.ok(Math.abs(x-1)<=.02);return x;};
    const initial=check();a.modelBones.head.scale.set(3,2,4);h.renderMeshyActor(a,'near',.04,2);assert.equal(check(),initial);
    const b=actor('P6',{useLite:false,preset:{face,identitySeed,hair:1}});await ready(h,b);assert.equal(b.modelBones.head.scale.x,initial);
  }
});
test('NPCQFIX full cloth mask is continuous in skin weights and soft spatial bands',async()=>{
  const h=harness(3),a=actor('P6',{useLite:false});await ready(h,a);
  const g=meshOf(a).geometry,mask=g.attributes.aNpcCloth,sw=g.attributes.skinWeight,pos=h.loaded[0].scene.getObjectByProperty('isSkinnedMesh',true).geometry.attributes.position;
  assert.ok([...mask.array].some(w=>w>0&&w<1),'fractional cloth coverage');
  for(let i=2;i<=10;i++){
    assert.ok(Math.abs(mask.getX(i)-smooth(.4,.8,sw.getY(i)))<1e-6);
    if(i>2)assert.ok(Math.abs(mask.getX(i)-mask.getX(i-1))<=.35,'adjacent .05 skin weights');
  }
  for(let i=16;i<pos.count;i++){
    const relY=pos.getY(i)/2,x=Math.abs(pos.getX(i));
    const band=smooth(.07,.10,relY)*(1-smooth(.68,.71,relY))*(1-smooth(.21,.24,x));
    assert.ok(Math.abs(mask.getX(i)-smooth(.4,.8,sw.getY(i))*band)<1e-6,'soft band vertex '+i);
  }
});
test('NPCQFIX full hair displacement is continuous across Head .69/.71 with the same maximum',async()=>{
  const h=harness(3),a=actor('P6',{useLite:false});await ready(h,a);
  const pos=meshOf(a).geometry.attributes.position,original=h.loaded[0].scene.getObjectByProperty('isSkinnedMesh',true).geometry;
  const before=original.attributes.position,weights=original.attributes.skinWeight;
  const deltas=[];
  for(let i=11;i<=15;i++){
    const t=Math.min(1,(before.getY(i)/2-.9)/.1),w=smooth(.5,.9,weights.getX(i));
    const expected=[before.getX(i)*(1+.05*t*w),before.getY(i)+2*.015*t*t*w,before.getZ(i)-2*.008*t*t*w];
    const actual=[pos.getX(i),pos.getY(i),pos.getZ(i)];
    actual.forEach((v,k)=>assert.ok(Math.abs(v-expected[k])<2e-7,'hair vertex '+i));
    deltas.push(new THREE.Vector3(...actual).sub(new THREE.Vector3(before.getX(i),before.getY(i),before.getZ(i))));
  }
  assert.ok(deltas[1].distanceTo(deltas[2])<=.1*deltas[4].length()+1e-7);
});

function checkBaseDistortion(h,a) {
  const f=a.namedRef?1.035+((a.preset?.identitySeed??0)%13)*.005:a.preset?.face?.97:1.03;
  assert.deepEqual(a.modelBones.head.scale.toArray(),[f,1,2-f]);
  const g=h.helmetBefore.get(a.model.uuid)??meshOf(a).geometry,original=h.templates.get(a.modelSourceKey).scene.getObjectByProperty('isSkinnedMesh',true).geometry;
  const p=original.attributes.position,sw=original.attributes.skinWeight,actual=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/2,head=sw.getX(i),weight=sw.getY(i),t=Math.min(1,(y-.9)/.1);
    const expected=[p.getX(i),p.getY(i),p.getZ(i)];
    if(a.preset?.hair&&y>.9&&head>.7){expected[0]*=1+.05*t;expected[1]+=2*.015*t*t;expected[2]-=2*.008*t*t;}
    expected.forEach((v,k)=>assert.equal(actual.array[i*3+k],Math.fround(v),'BASE hair vertex '+i));
    const mask=y<.07||y>.71||Math.abs(expected[0])>.24?0:weight>.6?1:0;
    assert.equal(g.attributes.aNpcCloth.getX(i),mask,'BASE cloth vertex '+i);
  }
  a.modelBones.head.scale.set(3,4,5);h.renderMeshyActor(a,'near',.04,2);assert.deepEqual(a.modelBones.head.scale.toArray(),[f,1,2-f]);
}
test('NPCQFIX T0/T1 unnamed and riders keep lite and exact BASE head, cloth and hair formulas',async()=>{
  for(const tier of [0,1])for(const face of [0,1]){
    const h=harness(tier),a=actor();a.preset.face=face;await ready(h,a);assert.equal(h.loaded[0].url,'L/P6');checkBaseDistortion(h,a);
    const {h:rh,a:ra}=await rider(tier);assert.ok(rh.loaded.every(g=>g.url.startsWith('L/')));checkBaseDistortion(rh,ra);
  }
});
test('NPCQFIX named T3 keeps full with exact BASE anisotropic head and binary cloth/hair',async()=>{
  const h=harness(3),a=actor('P6',{namedRef:{}});await ready(h,a);assert.equal(h.loaded[0].url,'F/P6');checkBaseDistortion(h,a);
});
test('NPCQFIX explicit lite on T3 keeps exact BASE distortion and source geometry stays immutable',async()=>{
  const h=harness(3),a=actor('P6',{useLite:true});h.actors.push(a);await h.requestBase(a);h.setModel(a);assert.equal(h.loaded[0].url,'L/P6');checkBaseDistortion(h,a);
  assert.equal(h.loaded[0].scene.getObjectByProperty('isSkinnedMesh',true).geometry.attributes.aNpcCloth,undefined);
});

test('NPCQFIX Mode N keeps a visible model through delayed lite → full → lite swaps',async()=>{
  const h=harness(3),a=actor('P6',{useLite:true,lod:'mid'});h.actors.push(a);await h.requestBase(a);h.setModel(a);
  const first=a.model,key=a.modelSourceKey,preset={...a.preset};let finish;
  h.decoder.loadAsync=url=>new Promise(resolve=>{finish=()=>resolve(asset(url));});
  a.lod='near';h.renderMeshyActor(a,'near',.04,10);assert.equal(a.model,first);assert.equal(a.modelSourceKey,key);assert.ok(finish);
  for(let i=0;i<6;i++){h.renderMeshyActor(a,'near',.04,10);assert.equal(a.model,first);assert.equal(a.model.visible,true);}
  finish();await Promise.resolve();await Promise.resolve();h.renderMeshyActor(a,'near',.04,10);
  assert.ok(a.model?.visible);assert.notEqual(a.model,first);assert.match(a.modelSourceKey,/:0$/);assert.deepEqual(a.preset,preset);
  a.lod='mid';h.renderMeshyActor(a,'mid',.04,10);assert.ok(a.model?.visible);assert.match(a.modelSourceKey,/:1$/);assert.deepEqual(a.preset,preset);
});

test('NPCQFIX Mode N rider swaps retain identity and rebuild the seated pose on each skin',async()=>{
  const {h,a}=await rider(3),agent=[...h.riderActors.keys()][0],preset={...a.preset};
  assert.match(a.modelSourceKey,/:0$/);const full=a.model,rest=a.rideRest;
  agent.x=40;h.updateRiders([agent],{x:0,z:0},.016,{x:0,z:0});
  assert.ok(a.model?.visible);assert.match(a.modelSourceKey,/:1$/);assert.notEqual(a.model,full);assert.notEqual(a.rideRest,rest);
  assert.equal(a.ridePoseState,'seated');assert.deepEqual(a.preset,preset);const lite=a.model;
  agent.x=3;h.updateRiders([agent],{x:0,z:0},.016,{x:0,z:0});
  assert.ok(a.model?.visible);assert.match(a.modelSourceKey,/:0$/);assert.notEqual(a.model,lite);assert.equal(a.ridePoseState,'seated');assert.deepEqual(a.preset,preset);
});

test('NPCQFIX Mode N protects all baseline bodies when full upgrades exhaust texture headroom',async()=>{
  const h=harness(2),people=[];
  for(let i=1;i<=7;i++){const a=actor('P'+i,{lod:'mid'});people.push(a);await ready(h,a,'mid');}
  for(const a of people.slice(0,3)){
    a.lod='near';for(let frame=0;frame<8;frame++){h.renderMeshyActor(a,'near',.04,10);await Promise.resolve();}
  }
  assert.ok(people.some(a=>a.modelSourceKey.endsWith(':0')),'a near actor did upgrade');
  assert.ok(people.every(a=>a.model?.visible));assert.ok(h.resident().texture<=h.limits[2]);assert.equal(h.stats.memoryDeferred??0,0);
  assert.ok(people.filter(a=>a.modelSourceKey.endsWith(':0')).length<=5);
});
