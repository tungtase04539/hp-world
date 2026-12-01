await import('./net/register.mjs');
if(process.env.CAMKEYS2_BASE==='1')await import('../tools/qa/camkeys/camkeys2_base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const T=await import('three');
const {enclosedStairCamera}=await import('../js/cam_stairs.js');
test('CAMKEYS2 empty worker face lists use published campus geometry',()=>{
  const ring=[[-5,-5],[5,-5],[5,5],[-5,5]],hall={id:'worker',ring,allowed:ring,transition:ring,y0:0,y1:8,faces:[]};
  const scene=new T.Scene(),wall=new T.Mesh(new T.BoxGeometry(10,4,.2),new T.MeshBasicMaterial({side:T.DoubleSide}));
  wall.name='lmp_thptnq_test_wall';wall.position.set(0,2,.8);scene.add(wall);scene.updateMatrixWorld(true);
  const cam={yaw:0,pitch:.34,dist:4,cur:4,stairScene:scene},feet=new T.Vector3(),target=new T.Vector3(0,1.45,0),eye=new T.Vector3(0,2.5,4);
  assert.equal(enclosedStairCamera([{stairCameras:[hall]}],cam,1/60,true,feet,target,eye,{near:.3,fov:60,aspect:16/9},()=>0),true);
  const chest=new T.Vector3(0,1.2,0),ray=new T.Raycaster(eye,chest.clone().sub(eye).normalize(),.05,eye.distanceTo(chest)-.15);
  assert.equal(ray.intersectObject(wall).length,0,'the rendered wall must not hide the avatar');
  assert.ok(cam.stair.dist>=1.1);assert.ok(cam.stair.pitch<Math.PI/2);
  assert.deepEqual(hall.faces,[],'metadata remains immutable');
  wall.geometry.dispose();wall.material.dispose();
});
test('CAMKEYS2 a border cannot hand off to an ordinary camera behind a wall',()=>{
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]],allowed=ring.map(([x,z])=>[x*5,z*5]),transition=ring.map(([x,z])=>[x*1.1,z*1.1]);
  const faces=[[-5,0,2,5,0,2,5,4,2],[-5,0,2,5,4,2,-5,4,2]],hall={id:'border',ring,allowed,transition,y0:0,y1:8,faces};
  const terraces=[{ring:allowed,stairCameras:[hall]}],cam={yaw:0,pitch:.34,dist:4,cur:4},feet=new T.Vector3(),target=new T.Vector3(0,1.45,0),eye=new T.Vector3(0,2.5,4),view={near:.3,fov:60,aspect:16/9};
  assert.equal(enclosedStairCamera(terraces,cam,1/60,true,feet,target,eye,view,()=>0),true);
  feet.x=1.2;target.set(1.2,1.45,0);eye.set(1.2,2.5,4);
  assert.equal(enclosedStairCamera(terraces,cam,1/60,false,feet,target,eye,view,()=>0),true,'keep the authored safety envelope until the ordinary view is clear');
  assert.ok(eye.z<1.9,'camera stays on the avatar side of the wall');
});
test('CAMKEYS2 a held step stops before an opaque shell without a player collider',()=>{
  const ring=[[-5,-5],[5,-5],[5,5],[-5,5]],faces=[[-5,0,-.4,5,0,-.4,5,4,-.4],[-5,0,-.4,5,4,-.4,-5,4,-.4]];
  const hall={id:'shell',ring,allowed:ring,transition:ring,y0:0,y1:8,faces},terraces=[{ring,stairCameras:[hall]}];
  const cam={yaw:0,pitch:.34,dist:4,cur:4},feet=new T.Vector3(),target=new T.Vector3(0,1.45,0),eye=new T.Vector3(0,2.5,4);
  assert.equal(enclosedStairCamera(terraces,cam,1/60,true,feet,target,eye,{near:.3,fov:60,aspect:16/9},()=>0),true);
  cam.stairMove(1,0,feet,1/60);
  const player={pos:new T.Vector3(0,0,-.6),onGround:true,vy:0};cam.stairMove.finish?.(player);
  assert.deepEqual(player.pos.toArray(),feet.toArray(),'opaque shell must stop the step before the safe eye is lost');
});
test('CAMKEYS2 an unsafe incoming transition gets a safe eye before the core ring',()=>{
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]],transition=ring.map(([x,z])=>[x*2,z*2]),allowed=ring.map(([x,z])=>[x*3,z*3]);
  const hall={id:'incoming',ring,transition,allowed,y0:0,y1:8,faces:[]},feet=new T.Vector3(1.2,0,0),target=new T.Vector3(1.2,1.45,0),eye=new T.Vector3(1.2,1.45,.4);
  const cam={yaw:0,pitch:.34,dist:4,cur:.4,stairInput:{forward:1,right:0,yaw:0}},view={near:.3,fov:60,aspect:16/9};
  assert.equal(enclosedStairCamera([{ring:allowed,stairCameras:[hall]}],cam,1/60,false,feet,target,eye,view,()=>0),true,'incoming transition must not leave the ordinary hidden-avatar view active');
  assert.ok(eye.distanceTo(target)>=1.1);assert.ok(cam.cur>.72);
});
test('CAMKEYS2 a visible incoming view keeps the ordinary pier visibility policy',()=>{
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]],transition=ring.map(([x,z])=>[x*2,z*2]),allowed=ring.map(([x,z])=>[x*3,z*3]);
  const faces=[[-3,0,2,3,0,2,3,4,2],[-3,0,2,3,4,2,-3,4,2]],hall={id:'pier-policy',ring,transition,allowed,y0:0,y1:8,faces};
  for(const boom of [.72,.8,13]){
    const cam={yaw:0,pitch:.34,dist:13,cur:boom},feet=new T.Vector3(1.2,0,0),target=new T.Vector3(1.2,1.45,0),eye=new T.Vector3(1.2,1.45,boom),before=eye.toArray();
    assert.equal(enclosedStairCamera([{ring:allowed,stairCameras:[hall]}],cam,1/60,false,feet,target,eye,{near:.3,fov:60,aspect:16/9},()=>0),false,'raw pier triangles cannot activate an early camera cut');
    assert.deepEqual(eye.toArray(),before);assert.equal(cam.cur,boom);
  }
});
if(process.env.CAMKEYS2_BASE!=='1')test('CAMKEYS2 the worker geometry witness fails on the pinned base in both modes',()=>{
  for(const preload of [false,true]){
    const env={...process.env,CAMKEYS2_BASE:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:30000});
    console.log('CAMKEYS2_GEOMETRY_NEGATIVE '+JSON.stringify({mode:preload?'preload':'plain',status:r.status,stdout:r.stdout,stderr:r.stderr}));
    assert.equal(r.status,1);assert.match(r.stdout,/rendered wall must not hide the avatar/);
  }
});
