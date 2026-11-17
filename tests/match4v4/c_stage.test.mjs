await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {createStage,nearestSpectators}=await import('../../js/match4v4/stage.js');
const {FIELD}=await import('../../js/shared/match4v4/field.js');
const {M4_EV:E}=await import('../../js/shared/match4v4/consts.js');
const {content}=await import('../../js/match4v4/content.js');
test('remote occupied seats hide their cushion and captain rim without changing free or local seats; release restores them',()=>{
 const scene=new THREE.Scene(),stage=createStage({ctx:{scene},content,tier:1}),rows=Array.from({length:8},(_,i)=>({netId:i===0?17:18+i,occupied:i<3}));
 try{
  stage.lobby(rows,17);stage.frame(FIELD,10000);
  const mesh=stage.root.children.find(n=>n.isInstancedMesh),m=new THREE.Matrix4();
  const height=i=>(mesh.getMatrixAt(i,m),m.elements[5]);
  assert.ok(height(0)>0,'local cushion stays visible');assert.equal(height(2),0);assert.equal(height(3),0);assert.ok(height(4)>0,'free cushion stays visible');
  stage.lobby(rows.map(r=>({...r,occupied:false})),17);assert.ok(height(2)>0);assert.ok(height(3)>0);
  rows[0].netId=99;stage.lobby(rows,17);assert.equal(height(0),0);assert.equal(height(1),0,'remote captain rim also disappears');
  stage.frame({x:FIELD.x+261,z:FIELD.z},11000);stage.frame(FIELD,12000);assert.equal(height(0),0,'old mesh was released');
  const fresh=stage.root.children.find(n=>n.isInstancedMesh);fresh.getMatrixAt(0,m);assert.equal(m.elements[5],0,'rebuild retains authoritative occupancy');
 }finally{stage.dispose();}
});
test('all tiers: lazy radius/hysteresis, budgets with two matches, finite matrices, resources dispose exactly once',()=>{
 for(let tier=0;tier<4;tier++){
  const scene=new THREE.Scene(),stage=createStage({ctx:{scene},content,tier});stage.frame({x:FIELD.x+221,z:FIELD.z},10000);assert.equal(scene.children.length,0);
  stage.frame(FIELD,10000);assert.equal(stage.stats().built,true);assert.ok(stage.stats().calls<=3);
  // Existing low-tier dugout bench top is 2.61 m (high-tier pans 2.58 m).
  // A coloured cushion hidden inside that bench is not usable furniture.
  const cushions=stage.root.children.find(n=>n.isInstancedMesh),matrix=new THREE.Matrix4();
  for(const index of [0,2,3,4,5,7,8,9]){cushions.getMatrixAt(index,matrix);assert.ok(matrix.elements[13]-.04>2.61,'cushion must clear the existing chair pan');}
  const objects=new Set();stage.root.traverse(n=>{if(n.geometry)objects.add(n.geometry);if(n.material){objects.add(n.material);if(n.material.map)objects.add(n.material.map);}});
  for(let slot=0;slot<2;slot++){
   stage.start({mode:1,slot,seed:171,mySeat:-1,npcMask:255,matchRef:slot+1,startAt:10000});stage.tick(slot+1,[1,0,0,1400,85000,1,1,-1,-1,0,0,10000,10000,0,0,-1,0,0,4],10000);
   stage.frame(FIELD,10100);assert.ok(stage.stats().calls<=(slot===0?8:13));
  }
  stage.root.traverse(n=>{if(n.geometry)objects.add(n.geometry);if(n.material)objects.add(n.material);if(n.isInstancedMesh)assert.ok([...n.instanceMatrix.array].every(Number.isFinite));});
  const instances=[];stage.root.traverse(n=>{if(n.isInstancedMesh)instances.push(n);});
  const disposed=new Map();for(const obj of [...objects,...instances])obj.addEventListener('dispose',()=>disposed.set(obj,(disposed.get(obj)||0)+1));
  stage.frame({x:FIELD.x+250,z:FIELD.z},11000);assert.equal(stage.stats().built,true);stage.frame({x:FIELD.x+261,z:FIELD.z},11100);
  assert.equal(scene.children.length,0);assert.equal(stage.stats().textures,0);assert.equal(stage.stats().geometries,0);assert.ok([...objects].every(o=>disposed.get(o)===1));assert.ok(instances.every(o=>disposed.get(o)===1),'release must also free the GPU instance buffers');stage.dispose();
 }
});
test('T0/T1 spectator selection caps 50 nearby spectators at sixteen and excludes eight participants',()=>{
 const rows=Array.from({length:58},(_,i)=>({x:i,z:0,participant:i<8}));for(const tier of [0,1]){
 const result=nearestSpectators(rows,{x:0,z:0},tier);assert.equal(result.length,16);assert.deepEqual(result.map(r=>r.x),Array.from({length:16},(_,i)=>i+8));}
 assert.equal(nearestSpectators(rows,{x:0,z:0},3).length,50);
});
test('MATE_LOST adds a proxy body immediately and MATE_BACK restores the original NPC mask',()=>{
 const scene=new THREE.Scene(),stage=createStage({ctx:{scene},content,tier:1});stage.frame(FIELD,10000);
 const start={mode:1,slot:0,seed:171,mySeat:-1,npcMask:127,matchRef:43,startAt:10000};stage.start(start);
 const bodies=()=>stage.root.children.find(n=>n.isGroup).children.find(n=>n.isInstancedMesh&&n.geometry.attributes.skinIndex);
 assert.equal(bodies().count,7);assert.equal(typeof stage.event,'function','mate events must reach the stage');
 stage.event(43,[E.MATE_LOST,7]);assert.equal(bodies().count,8);assert.ok(stage.stats().calls<=8);
 stage.event(43,[E.MATE_LOST,7]);assert.equal(bodies().count,8,'repeated lost notices cannot duplicate a proxy');
 stage.event(43,[E.MATE_BACK,7]);assert.equal(bodies().count,7);assert.equal(start.npcMask,127,'original human/NPC identity stays immutable for results');
 stage.event(43,[E.MATE_BACK,0]);assert.equal(bodies().count,7,'an original NPC remains visible');stage.dispose();
});
