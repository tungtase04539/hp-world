// BOARDWRITE1 (19/11/2026, chủ dự án: "động tác viết bảng cũng có vấn đề"): writing at the classroom blackboard.
// Real rigs (procedural + N1 two-bone hold solver on male/female/tall skeletons, scale .94–1.06) run the real gesture:
// the chalk tip stays on the board plane (≤2 cm, never through) inside the writable rectangle while writing,
// the palm stays in front of the board, and the hold is released after an eased blend-out.
await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const THREE=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets}=await import('../../js/n1_assets.js');
const {makeN1Player}=await import('../../js/n1_character.js');
const {makeHumanoid}=await import('../../js/character.js');
const W=await import('../../js/nq/interior/write_gesture.js');
const CELL=JSON.parse(fs.readFileSync(new URL('../../content/nq/rooms/lop_hoc.json',import.meta.url),'utf8'));

function n1Scene({shoulderY,upper,fore}) {
  const scene=new THREE.Group(),hips=new THREE.Bone();hips.name='Hips';scene.add(hips);
  for(const side of ['Left','Right']){
    const arm=new THREE.Bone(),f=new THREE.Bone(),hand=new THREE.Bone();arm.name=side+'Arm';f.name=side+'ForeArm';hand.name=side+'Hand';
    arm.position.set(side==='Left'?.182:-.182,shoulderY,-.015);f.position.y=-upper;hand.position.y=-fore;hips.add(arm);arm.add(f);f.add(hand);
  }
  return scene;
}
const BODIES=[{id:'thu_tuc',scale:1},{id:'thu_tuc_094',scale:.94},{id:'thu_tuc_106',scale:1.06},
  {id:'n1_nam',bones:{shoulderY:1.42,upper:.29,fore:.26},scale:1},{id:'n1_nu',bones:{shoulderY:1.33,upper:.27,fore:.24},scale:1},
  {id:'n1_nu_094',bones:{shoulderY:1.33,upper:.27,fore:.24},scale:.94},{id:'n1_nam_cao_106',bones:{shoulderY:1.48,upper:.31,fore:.27},scale:1.06}];

test('BOARDWRITE1 board rectangle and writing spot from the classroom transform',()=>{
  const b=W.boardRect(CELL),point=CELL.pointsOut.find(p=>p.id==='write_board');
  assert.ok(b&&b.x1-b.x0>3&&b.y1-b.y0>1);assert.ok(Math.abs(b.z-.13)<1e-9,'chalk face plane');
  const spot=W.writingSpot(b,point);assert.ok(spot.z-b.z>=.45,'body (0.2 m radius) clear of the board and its 0.2 m chalk tray');
  assert.ok(Math.abs(Math.sin(spot.yaw))<1e-9&&Math.cos(spot.yaw)<0,'square to the board, facing it');
  for(let t=0;t<6;t+=.01){const tip=W.chalkTip(b,spot,t);assert.ok(tip[0]>=b.x0&&tip[0]<=b.x1&&tip[1]>=b.y0&&tip[1]<=b.y1);assert.ok(tip[2]-b.z>=0&&tip[2]-b.z<=.0201);}
});

for(const body of BODIES)test(`BOARDWRITE1 ${body.id}: chalk on the board plane through the gesture`,async t=>{
  let rig;
  if(!body.bones)rig=makeHumanoid({hat:null});
  else{
    const load=GLTFLoader.prototype.loadAsync,scene=n1Scene(body.bones);
    configureN1Assets({male:'boardwrite1-'+body.id,female:'boardwrite1-'+body.id+'-f'},s=>s,s=>s);
    GLTFLoader.prototype.loadAsync=async()=>({scene,animations:[new THREE.AnimationClip('Idle',1,[])]});
    rig=makeN1Player();t.after(()=>{rig.disposeN1?.();GLTFLoader.prototype.loadAsync=load;});await rig.ready;
  }
  const world=new THREE.Scene();world.add(rig.group);
  const board=W.boardRect(CELL),spot=W.writingSpot(board,CELL.pointsOut.find(p=>p.id==='write_board'));
  rig.group.position.set(spot.x,0,spot.z);rig.group.rotation.y=spot.yaw;rig.group.scale.setScalar(body.scale);rig.tickN1?.(.1);
  const g=W.createWriteGesture({THREE,rig,board,spot,floorY:0,scene:world});
  let off=-1,worst=0,through=0,outside=0,frames=0,minPalm=Infinity,xs=[],ys=[];
  for(let i=0;i<300;i++){
    const active=i<240;if(off>=0)continue;if(!g.tick(1/60,active)){off=i;continue;}
    const s=g.state();if(i>=240||s.weight<1||!s.tip)continue;frames++;
    const tip=s.tip,target=s.target,lifted=target[2]-board.z>1e-6;
    worst=Math.max(worst,Math.hypot(...tip.map((v,k)=>v-target[k])));
    if(!lifted){through=Math.max(through,board.z-tip[2]);worst=Math.max(worst,Math.abs(tip[2]-board.z));xs.push(tip[0]);ys.push(tip[1]);}
    if(tip[0]<board.x0||tip[0]>board.x1||tip[1]<board.y0||tip[1]>board.y1)outside++;
    minPalm=Math.min(minPalm,s.palm[2]-board.z);
  }
  console.log(`BOARDWRITE1 ${body.id}: frames ${frames}, chalk tip error max ${(worst*100).toFixed(2)} cm, through ${(through*100).toFixed(2)} cm, x span ${((Math.max(...xs)-Math.min(...xs))*100).toFixed(0)} cm, lines y ${[...new Set(ys.map(y=>y.toFixed(1)))].join('/')}`);
  assert.ok(off>=251&&off<=254,'eased 0.2 s blend-out, then the hold is released: '+off);assert.ok(frames>150);assert.ok(worst<=.02,'chalk tip within 2 cm of its point on the board: '+worst);
  assert.ok(through<=.005,'never through the board: '+through);assert.equal(outside,0,'inside the writable rectangle');
  assert.ok(minPalm>.03,'the hand stays in front of the board surface');
  assert.ok(Math.max(...xs)-Math.min(...xs)>.3,'strokes run along a text line');
  assert.equal(g.chalk(),null,'chalk prop removed after the blend-out');
});
