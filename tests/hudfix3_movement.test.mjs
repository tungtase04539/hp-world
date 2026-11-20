await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Vector3}=await import('three');
const {sourceModule,source}=await import('../tools/qa/hudfix3/source.mjs');
const {enclosedStairCamera,stairMovementYaw}=await sourceModule('js/cam_stairs.js');
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function host(){
  const ring=[[-5,-5],[5,-5],[5,5],[-5,5]],terraces=[{stairCameras:[{id:'hall',ring,transition:ring,allowed:ring,y0:0,y1:10,faces:[]}]}];
  const cam={yaw:0,pitch:.34,dist:4,cur:4,lastDrag:0},feet=new Vector3(),target=new Vector3(),eye=new Vector3();
  const update=(snap=false)=>{target.copy(feet).setY(1.45);eye.set(Math.sin(cam.yaw)*4,2,Math.cos(cam.yaw)*4);return enclosedStairCamera(terraces,cam,1/60,snap,feet,target,eye,{near:.3,fov:60,aspect:16/9});};
  update(true);return {cam,feet,update};
}
test('HUDFIX3-1 held keyboard and touch directions rebase on real drag, not automatic orbit',()=>{
  for(const [f,r] of [[1,0],[.7,.3]]){
    const {cam,update}=host();let yaw=cam.stairMove(f,r,1/60);
    for(let i=1;i<=30;i++){
      cam.yaw+=Math.PI/30;cam.lastDrag=i;update();
      const moved=cam.stairMove(f,r,1/60);
      assert.ok(Math.abs(wrap(moved-cam.stair.yaw))<1e-10,'drag uses the displayed heading');yaw=moved;
    }
    for(let i=0;i<150;i++){update();yaw=cam.stairMove(f,r,1/60);assert.ok(Math.abs(wrap(yaw-cam.stair.yaw))<.002,'remaining look motion also rebases');}
    assert.ok(Math.abs(wrap(cam.stair.yaw-Math.PI))<.02,'a half-turn drag is not consumed before the camera finishes it');
    cam.stair.yaw+=.3;assert.equal(cam.stairMove(f,r,1/60),yaw,'automatic camera motion keeps the latch');
  }
});
test('HUDFIX3-1 holding W after exit blends without snapping and retires within 300 ms',()=>{
  for(const dt of [1/120,1/60,1/30]){
    const {cam}=host();const start=cam.stairMove(1,0,dt);cam.stair=null;cam.yaw=start+2;
    let previous=start,elapsed=0;
    while(elapsed<.3){const yaw=cam.stairMove?.(1,0,dt)??cam.yaw;assert.ok(Math.abs(wrap(yaw-previous))<=2*dt/.25+1e-8);previous=yaw;elapsed+=dt;}
    assert.equal(cam.stairMove,undefined);assert.equal(previous,cam.yaw);
    cam.yaw=-.9;assert.equal(stairMovementYaw(cam,1,0,dt),cam.yaw);
  }
  assert.match(source('js/main.js'),/cam\.stairMove\(f, r, dt\)/,'production movement supplies elapsed time');
});
