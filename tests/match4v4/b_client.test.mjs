await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {default:mode,penaltyPose}=await import('../../js/match4v4/modes/penalty.js');
const {createPitchGoals,penaltyWorld}=await import('../../js/match4v4/pitch_goals.js');
const {PK,packAim,unpackPenalty}=await import('../../js/shared/match4v4/penalty.js');
const {PENALTY,FIELD,toField}=await import('../../js/shared/match4v4/field.js');
const {M4_IN:I}=await import('../../js/shared/match4v4/consts.js');
const {emit}=await import('../../js/gamehooks.js');
function snapshot(overrides={}){const s={phase:1,turn:0,first:0,team:0,kicker:0,keeper:4,turnStartLo32:10000,turnEndLo32:20000,...overrides};return PK.snapshot.map(key=>s[key]??0);}
function fixture(seat=0){let now=11000;const sent=[],match={serverNow:()=>now,send:(...args)=>(sent.push(args),true)},env={match};const start={mySeat:seat,slot:0,seed:71,netIds:[1,2,0,0,3,4,0,0],npcMask:204,matchRef:1};
 const instance=mode.create(env,start);instance.tick(snapshot(),now);return {instance,sent,start,env,clock:t=>now=t};}
test('kicker uses packed aim, stamps the original event, gold is a single declaration and locks once',()=>{
 const f=fixture(),e={type:'keydown',code:'KeyQ',timeStamp:12345};assert.equal(f.instance.key(e),true);assert.deepEqual(f.sent[0],[I.GOLD,0,0,e]);assert.equal(f.instance.key(e),false);
 assert.equal(f.instance.input('aim',e,{ax:612,ay:830}),true);assert.equal(f.instance.key({...e,code:'Space'}),true);assert.equal(f.sent[1][1],packAim(612,830));assert.equal(f.sent[1][3].timeStamp,12345);
 assert.equal(f.instance.key({...e,code:'Space'}),false);f.instance.dispose();assert.equal(f.instance.key(e),false);
});
test('keypad 7/8/9 4/5/6 1/2/3 mapping, keeper locks once and waiting guesses never send SHOT/DIVE',()=>{
 for(const n of [1,2,3,4,5,6,7,8,9]){const f=fixture(4),e={type:'keydown',code:'Digit'+n,timeStamp:123};assert.equal(f.instance.key(e),true);assert.deepEqual(f.sent[0],[I.DIVE,n-1,0,e]);assert.equal(f.instance.key(e),false);f.instance.dispose();}
 const f=fixture(2);assert.equal(f.instance.key({type:'keydown',code:'Digit8'}),true);assert.equal(f.sent[0][0],I.GUESS);assert.equal(f.instance.key({type:'keydown',code:'Space'}),false);f.instance.dispose();
});
test('spectator cannot send; new turn resets locks; server lock bits suppress duplicated sends',()=>{
 const f=fixture(-1);assert.equal(f.instance.input('gold'),false);assert.equal(f.instance.key({type:'keydown',code:'Space'}),false);assert.equal(f.sent.length,0);f.instance.dispose();
 const k=fixture();k.instance.tick(snapshot({locked:1}),11000);assert.equal(k.instance.input('shot'),false);k.instance.tick(snapshot({turn:2,locked:0}),11000);assert.equal(k.instance.input('shot'),true);assert.equal(k.sent[0][2],2);k.instance.dispose();
});
test('touch guidance follows the current device input mode when the viewport changes',()=>{
 let touch=true;const f=fixture();f.env.ctx={isTouch:()=>touch};f.env.isTouch=false;
 f.instance.frame(.016,11000);assert.equal(f.instance.hud().statusKey,'pk.shoot.touch');
 touch=false;f.instance.frame(.016,11016);assert.equal(f.instance.hud().statusKey,'pk.shoot');f.instance.dispose();
});
test('early notice follows the outcome during REVEAL while the mode HUD is still visible',()=>{
 const f=fixture();f.clock(12000);
 f.instance.event([PK.event.REVEAL,0,PK.outcome.GOAL,2000,1200,0,0,11500,11350,0,1,4,0,12000,550]);
 f.instance.event([PK.event.EARLY,0]);f.instance.frame(.016,12400);assert.equal(f.instance.hud().popup,'pk.goal');
 f.clock(13600);f.instance.frame(.016,13600);assert.equal(f.instance.hud().popup,'pk.early');f.instance.dispose();
});
test('REVEAL keeps the current pair number after the second team has completed its kick',()=>{
 const f=fixture();
 for(const [turn,kicks,n]of [[1,1,1],[3,2,2],[9,5,5]]){
  f.instance.tick(snapshot({phase:PK.phase.REVEAL,turn,kicksR:kicks,kicksB:kicks}),12000);
  assert.equal(f.instance.hud().vars.n,n,'the score update must not advance the replay label');
 }
 f.instance.dispose();
});
test('revealed box drives a closed-form keeper arc, role positions use the approved waiting points',()=>{
 const start={slot:0},s=unpackPenalty(snapshot()),kick={box:8,at:10000,points:1};
 const before=penaltyPose(start,s,4,null,10000),after=penaltyPose(start,s,4,kick,10760);
 assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>1.7);assert.ok(after.y>before.y);assert.equal(after.roll,-.85);
 assert.deepEqual(penaltyPose(start,s,4,kick,10760),after);assert.deepEqual(penaltyPose(start,s,1,null,10000),{x:PENALTY[0].waiting[0].x,y:2,z:PENALTY[0].waiting[0].z,yaw:FIELD.th-Math.PI/2,sit:false});
 for(const slot of [0,1]){const p=penaltyWorld(slot,{x:0,y:0,z:11}),local=toField(p.x,p.z);assert.ok(Math.abs(local.u-PENALTY[slot].mark.u)<1e-8);assert.equal(p.y,2);}
});
test('camera B replays the same closed-form kick before the end-of-turn celebration',()=>{
 const start={slot:0},s=unpackPenalty(snapshot()),kick={box:8,at:10000,points:1};
 const first=penaltyPose(start,s,4,kick,10650),replay=penaltyPose(start,s,4,kick,11900);
 assert.deepEqual(replay,first,'the W-stand replay must repeat the dive, not show only its aftermath');
 let now=10000;const scene=new THREE.Scene(),env={scene,penalty:true,match:{serverNow:()=>now,send:()=>true}};
 mode.install(env);const instance=mode.create(env,{...start,mySeat:-1,npcMask:0});instance.tick(snapshot({phase:PK.phase.REVEAL}),now);
 instance.event([PK.event.REVEAL,0,PK.outcome.GOAL,2000,1200,0,8,9500,9350,0,1,1,0,10000,550]);
 const balls=scene.getObjectByName('m4-generic-balls'),a=new THREE.Matrix4(),b=new THREE.Matrix4();
 now=10650;instance.frame(.016,now);balls.getMatrixAt(0,a);now=11900;instance.frame(.016,now);balls.getMatrixAt(0,b);
 assert.deepEqual(b.elements,a.elements,'the ball repeats the same revealed flight in camera B');instance.dispose();mode.uninstall();assert.equal(scene.children.length,0);
});
test('waiting NPCs cheer or console after the replay, and their baked pose resources dispose',()=>{
 let now=12000;const scene=new THREE.Scene(),env={scene,match:{serverNow:()=>now,send:()=>true}};
 const instance=mode.create(env,{slot:0,mySeat:-1,npcMask:255,netIds:Array(8).fill(0)});
 instance.tick(snapshot({phase:PK.phase.REVEAL}),now);
 instance.event([PK.event.REVEAL,0,PK.outcome.GOAL,2000,1200,0,8,11500,11350,0,1,1,0,12000,550]);
 now=14600;instance.frame(.016,now);
 const cheer=scene.getObjectByName('m4-penalty-waiting-cheer'),consolePose=scene.getObjectByName('m4-penalty-waiting-console');
 assert.ok(cheer&&consolePose,'both teams need an explicit celebration pose');
 assert.equal(cheer.count,3);assert.equal(consolePose.count,3);
 assert.notDeepEqual(cheer.geometry.attributes.position.array,consolePose.geometry.attributes.position.array);
 const owned=[cheer.geometry,consolePose.geometry];let disposed=0;for(const geometry of owned)geometry.addEventListener('dispose',()=>disposed++);
 instance.dispose();assert.equal(disposed,2);assert.equal(scene.children.length,0);
});
test('four-tier furniture has <=6 draws, a single solid full-marking mesh and one cutout net material; all owned resources dispose once',()=>{
 for(let tier=0;tier<4;tier++){
  const scene=new THREE.Scene();assert.equal(createPitchGoals({scene,tier}),null);assert.equal(scene.children.length,0);
  const goals=createPitchGoals({scene,tier,penalty:true}),stats=goals.stats();assert.ok(stats.calls<=6);assert.equal(stats.goals,2);assert.equal(stats.markings,'full-solid');assert.equal(stats.textureBytes,tier<2?16384:65536);
  const nets=goals.root.getObjectByName('m4-goal-nets');assert.ok(nets.material.alphaTest>0);assert.ok(!Array.isArray(nets.material));assert.equal(goals.root.children.filter(o=>o.name==='m4-full-solid-markings').length,1);
  const resources=new Set(),disposed=new Map();goals.root.traverse(o=>{if(o.isInstancedMesh)resources.add(o);if(o.geometry)resources.add(o.geometry);if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}});
  for(const r of resources)r.addEventListener('dispose',()=>disposed.set(r,(disposed.get(r)||0)+1));
  goals.ball(0,{x:2,y:1.2,z:0});goals.impact(0,{x:2,y:1.2},.1);assert.ok([...nets.geometry.attributes.position.array].every(Number.isFinite));
  goals.dispose();goals.dispose();assert.equal(scene.children.length,0);for(const r of resources)assert.equal(disposed.get(r),1,r.type);
 }
});
test('install alone owns furniture; stage release/rebuild and instance dispose free actors and camera hooks',()=>{
 let now=12000;const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),env={scene,camera,penalty:true,tier:1,match:{serverNow:()=>now,send(){return true;}}};
 const binding=mode.install(env),start={slot:0,mySeat:0,seed:71,npcMask:255,netIds:Array(8).fill(0)},instance=mode.create(env,start);
 instance.tick(snapshot(),11000);instance.frame(.016,12000);assert.ok(binding.participant(start,0,instance));emit('camera',camera);assert.ok(camera.position.y>3.7&&camera.position.y<3.9);
 instance.event([PK.event.REVEAL,0,1,2100,1200,0,8,11500,11350,1,2,2,0,12000,550]);now=14000;instance.frame(.016,now);assert.equal(instance.stats().camera,'B');
 instance.dispose();mode.uninstall();assert.equal(scene.children.length,0);camera.position.set(1,2,3);emit('camera',camera);assert.deepEqual(camera.position.toArray(),[1,2,3]);
 mode.install(env);assert.equal(scene.children.length,1);mode.uninstall();assert.equal(scene.children.length,0);
});
test('focused cameras hide the public name-tag mesh and restore it on dispose, without hiding avatars',()=>{
 const tags=new THREE.Mesh(),body=new THREE.Mesh(),camera=new THREE.PerspectiveCamera();tags.visible=body.visible=true;
 const env={camera,ctx:{net:{ra:()=>({tags:{mesh:tags},meshes:[body]})}},match:{serverNow:()=>12000,send:()=>true}};
 const instance=mode.create(env,{mySeat:4,slot:0,npcMask:0});instance.tick(snapshot(),12000);instance.frame(.016,12000);emit('camera',camera);
 assert.equal(tags.visible,false,'a close remote name tag must not cover the goal');assert.equal(body.visible,true);
 tags.visible=true;instance.frame(.016,12016);assert.equal(tags.visible,false,'frame suppresses tags rebuilt after the camera hook');assert.equal(body.visible,true);
 instance.dispose();assert.equal(tags.visible,true);emit('camera',camera);assert.equal(tags.visible,true);
});
