await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {yawTrace,checkBeat}=await import('../tools/promo/hen/check_yaw.mjs');
const {sampleYaw}=await import('../tools/promo/hen/yaw.mjs');
const {bodyIntersection}=await import('../tools/promo/hen/contact.mjs');
const {streetWalkers}=await import('../tools/promo/hen/blocking.mjs');

test('cộng dồn góc qua ±180°, chỉ đếm khi đổi hướng quá 6°',()=>{
  assert.deepEqual(yawTrace([175,178,-179,-173,-172,-172]),{span:13,reversals:0});
  assert.equal(yawTrace([0,2,4,6,8,10,8,6,4,6,8,10]).reversals,0);
  assert.deepEqual(yawTrace([0,3,8,4,0,-4,0,4]),{span:12,reversals:2});
  assert.equal(yawTrace([2,2,2]).span,0);
});

const check=(key,angles)=>{
  const shot={key,start:100,end:100+angles.length,cast:['hen']};
  const record={beat:key,start:shot.start,end:shot.end,yaw:angles.map((a,i)=>({frame:100+i,actors:{hen:a}}))};
  return checkBeat(shot,record)[0];
};
test('giữ ánh mắt, ngoái một lần, quay cả người và dao động của idle',()=>{
  assert.ok(check('13b',[[0,0,0],[20,8,8],[32,13,13],[32,13,13]]).pass);
  assert.equal(check('13b',[0,12,-8,12].map(yaw=>[yaw,0,0])).pass,false);
  assert.equal(check('6',[0,12,-8,12].map(yaw=>[yaw,yaw,yaw])).pass,false);
  assert.equal(check('7',[[0,0,0],[0,0,9],[0,0,1]]).pass,false);
  assert.ok(check('7',[[0,0,0],[0,0,8],[0,0,1]]).pass);
  const shot={key:'2',start:0,end:6,cast:[]};
  const yaw=[0,30,null,0,7,0].map((angle,frame)=>({frame,actors:angle===null?{}:{walker:[angle,0,0]}}));
  assert.ok(checkBeat(shot,{...shot,beat:'2',yaw})[0].pass);
});

test('đọc xương cuối cùng trong cảnh, cùng đi qua góc ±180°',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),root=new T.Group();
  const bone=name=>Object.assign(new T.Bone(),{name});
  const hips=bone('Hips'),chest=bone('Spine02'),head=bone('Head');
  scene.add(root);root.add(hips);hips.add(chest);chest.add(head);
  hips.rotation.y=.1;chest.rotation.y=.2;head.rotation.y=.3;
  const bearings=[0,2.9,3.1,-3.0].map(heading=>{
    root.rotation.y=heading;
    return sampleYaw({hen:{head}},scene,camera).hen;
  });
  const {hips:relative,torso}=check('13b',bearings);
  assert.ok(relative.span<1e-10&&torso.span<1e-10);
  assert.ok(Math.abs(bearings[0][0]-bearings[0][1]-T.MathUtils.radToDeg(.5))<1e-10);
  assert.ok(Math.abs(bearings[0][0]-bearings[0][2]-T.MathUtils.radToDeg(.3))<1e-10);
});

test('mỗi hình phải có đúng mốc và đủ diễn viên phân vai',()=>{
  const shot={key:'7',start:10,end:11,cast:['hen','mother']};
  const record={beat:'7',start:10,end:11};
  assert.throws(()=>checkBeat(shot,{...record,yaw:[]}),/missing frames/);
  assert.throws(()=>checkBeat(shot,{...record,yaw:[{frame:10,actors:{hen:[0,0,0]}}]}),/incomplete/);
  assert.throws(()=>checkBeat(shot,{...record,yaw:[{frame:11,actors:{hen:[0,0,0],mother:[0,0,0]}}]}),/incomplete/);
});

function skin(points,bones){
  const g=new T.BufferGeometry(),count=points.length/3;
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(count*4),4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from({length:count*4},(_,i)=>i%4===0?1:0),4));
  const m=new T.SkinnedMesh(g,new T.MeshBasicMaterial());
  m.add(bones[0]);m.bind(new T.Skeleton(bones));
  return m;
}
test('kiểm hậu cảnh trên rig hiển thị và phục hồi dáng đi sau khung đo',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.1,50);
  const crowd=new T.Group(),walker=new T.Group();crowd.name='npc4_local';walker.name='traffic:42:mesh';
  const [hips,chest,head]=['Hips','Spine02','Head'].map(name=>Object.assign(new T.Bone(),{name}));
  hips.add(chest);chest.add(head);walker.add(skin([0,0,0, .1,0,0, 0,.1,0],[hips,chest,head]));
  scene.add(crowd);crowd.add(walker);walker.position.z=-4;
  hips.rotation.y=.25;chest.rotation.y=.30;head.rotation.y=-.60;
  const read=()=>sampleYaw({},scene,camera)['bg/traffic:42'],initial=read();
  const pass=streetWalkers(scene,camera);
  pass.pose();assert.ok(read().every(d=>Math.abs(d)<1.251));
  pass.restore();assert.deepEqual(read(),initial);
  walker.position.z=4;assert.equal(read(),undefined);
});
test('mặt da nắm tay được kiểm bằng tam giác trong tư thế thực',()=>{
  const mother=skin([-1,0,0, 1,0,0, 0,1,0],[new T.Bone()]);
  const child=skin([0,.25,-1, 0,.25,1, .5,.5,.5],[new T.Bone()]);
  const crosses=bodyIntersection(mother,child,new T.Vector3(1,0,0));
  assert.equal(crosses(),true);
  child.position.y=2;child.updateMatrixWorld(true);assert.equal(crosses(),false);
  child.position.set(4,0,0);child.updateMatrixWorld(true);assert.equal(crosses(),false);
});
