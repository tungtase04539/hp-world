await import('./net/register.mjs');
if(process.env.CAMKEYS2_BASE==='1')await import('../tools/qa/camkeys/camkeys2_base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const T=await import('three');
const {enclosedStairCamera}=await import('../js/cam_stairs.js');
test('CAMKEYS2 a held entry inherits its heading bound and keeps moving along the screen input',()=>{
  const ring=[[-3,-3],[3,-3],[3,3],[-3,3]],allowed=[[-3,-3],[3,-3],[3,.1],[-3,.1]];
  const hall={id:'entry',ring,allowed,transition:ring,y0:0,y1:2.4,faces:[]};
  const cam={yaw:0,pitch:.34,dist:4,cur:4,stairInput:{forward:1,right:0,yaw:0}},feet=new T.Vector3(),target=new T.Vector3(0,1.45,0),eye=new T.Vector3(0,2.5,4);
  const camera=new T.PerspectiveCamera(60,16/9,.3,100);
  assert.equal(enclosedStairCamera([{ring,stairCameras:[hall]}],cam,1/60,false,feet,target,eye,camera,()=>0),true);
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld(true);
  const yaw=cam.stairMove(1,0,feet,1/60),player={pos:feet.clone().add(new T.Vector3(-Math.sin(yaw)*.04,0,-Math.cos(yaw)*.04)),onGround:true,vy:0};
  cam.stairMove.finish?.(player);
  const before=feet.clone().project(camera),after=player.pos.clone().project(camera),x=(after.x-before.x)*camera.aspect,y=after.y-before.y,length=Math.hypot(x,y);
  const heading=Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)))*180/Math.PI,error=Math.acos(Math.max(-1,Math.min(1,y/length)))*180/Math.PI;
  console.log('CAMKEYS2_ENTRY '+JSON.stringify({heading,error,length}));
  assert.ok(heading<=80+1e-8,'the entry must inherit the held heading bound');
  assert.ok(length>1e-7,'a clear entry still permits movement');assert.ok(error<=30,'entry screen error must stay within 30 degrees');
});
if(process.env.CAMKEYS2_BASE!=='1')test('CAMKEYS2 the held-entry screen assertion fails on the pinned base in both modes',()=>{
  for(const preload of [false,true]){
    const env={...process.env,CAMKEYS2_BASE:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:30000});
    console.log('CAMKEYS2_ENTRY_NEGATIVE '+JSON.stringify({mode:preload?'preload':'plain',status:r.status,stdout:r.stdout,stderr:r.stderr}));
    assert.equal(r.status,1);assert.match(r.stdout,/entry screen error must stay within 30 degrees/);
  }
});
