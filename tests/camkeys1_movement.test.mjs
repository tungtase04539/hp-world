await import('./net/register.mjs');
if(process.env.CAMKEYS1_BASE==='1'){const {register}=await import('node:module');register('../tools/qa/camkeys/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {execFileSync}=await import('node:child_process');
const {setup,cameraHost}=await import('../tools/qa/staircam/audit.mjs');
const {movementHost}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {movementPoses}=await import('../tools/qa/camkeys/poses.mjs');
const {stairMovementYaw}=await import('../js/cam_stairs.js');
const BASE='64498e7c743af6537978c7196cd4a4b5567064bb';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),degrees=a=>Math.abs(wrap(a))*180/Math.PI;
const ctx=await setup();
const inputs=[['W',1,0],['A',0,-1],['S',-1,0],['D',0,1],...Array.from({length:8},(_,i)=>['joy'+i,Math.cos(i*Math.PI/4)*.7,Math.sin(i*Math.PI/4)*.7])];

test('CAMKEYS1 every volume, entry orbit, travel direction and keyboard/joystick input uses the displayed yaw',()=>{
  let samples=0,hidden=0,max=0;const failures=[];
  for(const pose of movementPoses(ctx))for(const orbit of [0,90,180,270])for(const [name,f,r]of inputs){
    const H=cameraHost(ctx),M=movementHost(ctx);
    H.pState.pos.set(pose.x,pose.y,pose.z);M.pState.pos=H.pState.pos;
    Object.assign(H.cam,{yaw:orbit*Math.PI/180,pitch:.34,dist:4,cur:4,snap:true});H.update(1/60);
    const yaw=Math.atan2(H.camera.position.x-H.tgt.x,H.camera.position.z-H.tgt.z);
    M.cam.yaw=H.cam.yaw;
    M.cam.stairMove=H.cam.stairMove;
    Object.assign(M.input,{forward:f,right:r});
    // Read the production requested displacement before collision sliding. A wall
    // can remove a component of velocity and must not redefine the input basis.
    const attempts=[];
    const original=ctx.world.landmarkCollision;
    ctx.world.landmarkCollision={...original,rescue:()=>false,canStep:(p,x,z)=>{attempts.push([x-p.x,z-p.z]);return original?.canStep?original.canStep(p,x,z,ctx.surfaceY(x,z,p.y)):true;}};
    M.update(1/60,0);ctx.world.landmarkCollision=original;
    const [dx,dz]=attempts[0]||[M.pState.pos.x-pose.x,M.pState.pos.z-pose.z];
    const expected=Math.atan2(-Math.sin(yaw)*f+Math.cos(yaw)*r,-Math.cos(yaw)*f-Math.sin(yaw)*r);
    const error=degrees(Math.atan2(dx,dz)-expected);samples++;max=Math.max(max,error);hidden+=!!H.cam.hid;
    if(error>30)failures.push({id:pose.id,orbit,name,error});
  }
  console.log('CAMKEYS1_MATRIX '+JSON.stringify({samples,hidden,max,failures:failures.slice(0,12)}));
  assert.equal(samples,1152); // 1056 + 96: NQPASS1 (20/11) adds the NQPASS1_Y5_S2 corridor camera volume beside the WC passage; it passes the same matrix.assert.equal(hidden,0);assert.deepEqual(failures,[]);
});

test('CAMKEYS2 held direction retains a small deadband, then follows the displayed view',()=>{
  assert.equal(typeof stairMovementYaw,'function');
  const cam={yaw:0,stair:{yaw:Math.PI}};
  assert.equal(stairMovementYaw(cam,1,0),Math.PI);
  for(const yaw of [2.9,2.5,2,1,0,-1]){cam.stair.yaw=yaw;assert.ok(degrees(stairMovementYaw(cam,.7,.01)-yaw)<=20+1e-8,'CAMKEYS2 owner decision: a held latch cannot oppose the displayed view');}
  assert.equal(stairMovementYaw(cam,0,0),-1);
  assert.equal(stairMovementYaw(cam,1,0),-1);
  cam.stair.yaw=1.5;assert.equal(stairMovementYaw(cam,.7,.7),1.5);
  cam.stair=null;cam.yaw=1.6;assert.equal(stairMovementYaw(cam,.7,.7),1.5,'no exit jump under a held thumb');
  stairMovementYaw(cam,0,0);assert.equal(stairMovementYaw(cam,1,0),1.6);
  for(const yaw of [0,.4,2,-2]){cam.yaw=yaw;assert.equal(stairMovementYaw(cam,1,0),yaw,'ordinary orbit outside remains immediate');}
  cam.stair={yaw:.2};stairMovementYaw(cam,1,0);cam.stair=null;cam.yaw=.3;
  assert.equal(stairMovementYaw(cam,0,1),.3,'a deliberate turn outside ends the exit latch');
  cam.yaw=1.2;assert.equal(stairMovementYaw(cam,0,1),1.2,'outdoor orbit immediately follows the camera again');
});

test('CAMKEYS1 real orbit input biases the visible search, and exit adopts the displayed heading',async()=>{
  const {enclosedStairCamera}=await import('../js/cam_stairs.js'),T=ctx.THREE;
  const ring=[[-5,-5],[5,-5],[5,5],[-5,5]],transition=[[-7,-7],[7,-7],[7,7],[-7,7]];
  const terraces=[{stairCameras:[{id:'test',ring,transition,allowed:transition,y0:0,y1:10,faces:[]}]}];
  for(const orbit of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    const cam={yaw:orbit,pitch:.34,dist:4,cur:4,lastDrag:0},feet=new T.Vector3(0,0,0),target=new T.Vector3(),eye=new T.Vector3();
    const update=(snap=false)=>{
      target.copy(feet).setY(feet.y+1.45);eye.set(target.x+Math.sin(cam.yaw)*4,target.y+1,target.z+Math.cos(cam.yaw)*4);
      return enclosedStairCamera(terraces,cam,1/60,snap,feet,target,eye,{near:.3,fov:60,aspect:16/9});
    };
    update(true);const before=cam.stair.yaw;cam.yaw+=.4;cam.lastDrag=1;update();
    assert.ok(wrap(cam.stair.yaw-before)>0,'drag changes the visible yaw');
    const held=stairMovementYaw(cam,1,0);
    for(let i=0;i<160;i++){
      feet.x-=Math.sin(held)*.05;feet.z-=Math.cos(held)*.05;update();
      assert.ok(degrees(stairMovementYaw(cam,1,0)-held)<1e-8,'held basis crosses the exit without a jump');
    }
    assert.equal(cam.stair,null);assert.ok(degrees(cam.yaw-held)<20,'adopted orbit has no hidden reversal');
    stairMovementYaw(cam,0,0);assert.equal(cam.stairMove,undefined);
  }
});

test('CAMKEYS1 a failed search clears the old displayed override',async()=>{
  const {enclosedStairCamera}=await import('../js/cam_stairs.js'),T=ctx.THREE;
  const ring=[[-5,-5],[5,-5],[5,5],[-5,5]],transition=[[-7,-7],[7,-7],[7,7],[-7,7]];
  const terraces=[{stairCameras:[{id:'test',ring,transition,allowed:transition,y0:0,y1:10,faces:[]}]}];
  const cam={yaw:0,pitch:.34,dist:4,cur:4,lastDrag:0},feet=new T.Vector3(),target=new T.Vector3(0,1.45,0),eye=new T.Vector3(0,2,4),view={near:.3,fov:60,aspect:16/9};
  assert.equal(enclosedStairCamera(terraces,cam,1/60,true,feet,target,eye,view),true);
  const tiny=[[-.05,-.05],[.05,-.05],[.05,.05],[-.05,.05]],blocked=[{stairCameras:[{...terraces[0].stairCameras[0],id:'blocked',allowed:tiny}]}];
  assert.equal(enclosedStairCamera(blocked,cam,1/60,false,feet,target,eye,view),false);
  assert.equal(cam.stair,null,'ordinary-camera fallback cannot leave a stale displayed-yaw override');
});

test('CAMKEYS1 input already held before entry keeps its world basis at the boundary',async()=>{
  const {enclosedStairCamera}=await import('../js/cam_stairs.js'),T=ctx.THREE,M=movementHost(ctx);
  M.place({x:0,y:2,z:0});M.cam.yaw=1.8;M.input.forward=1;M.update(1/60,0);
  assert.deepEqual(M.cam.stairInput,{forward:1,right:0,yaw:1.8},'production movement records its last visible basis');
  const ring=[[-5,-5],[5,-5],[5,5],[-5,5]],terraces=[{stairCameras:[{id:'entry',ring,transition:ring,allowed:ring,y0:0,y1:10,faces:[]}]}];
  Object.assign(M.cam,{pitch:.34,dist:4,cur:4,lastDrag:0});
  const p=M.pState.pos,target=p.clone().setY(p.y+1.45),eye=new T.Vector3(target.x+Math.sin(1.8)*4,target.y+1,target.z+Math.cos(1.8)*4);
  assert.equal(enclosedStairCamera(terraces,M.cam,1/60,false,p,target,eye,{near:.3,fov:60,aspect:16/9}),true);
  assert.ok(degrees((M.cam.stairMove?.(1,0)??M.cam.yaw)-1.8)<1e-8,'no held-direction flip on entry');
  assert.ok(degrees(Math.atan2(eye.x-target.x,eye.z-target.z)-1.8)<30,'the entry search follows the held basis when clear');
});

test('CAMKEYS1 main remains 1798 lines and exact pinned bytes after the reviewed undo',async()=>{
  const {beforeCamkeys1,beforeCamkeys2}=await import('./staircam1_oracles.mjs'); // CAMKEYS2 undone first (owner 20/11).
  const source=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  assert.equal(source.split('\n').length-1,1798);
  const old=execFileSync('git',['show',BASE+':js/main.js'],{timeout:30000});
  assert.equal(createHash('sha256').update(beforeCamkeys1((await import('./spawn1_oracles.mjs')).beforeSPAWN1(beforeCamkeys2(source,'js/main.js'),'js/main.js'),'js/main.js')).digest('hex'),createHash('sha256').update(old).digest('hex'));
});
