import {LM, groundHeightNoDeck, footSurfaceY} from '/js/world.js';
import {FISH_STALLS} from '/js/lm/fish_stall_site.js';
import {streetWalkers} from './blocking.mjs';
const h = window.__hp, T = h.THREE;
const clock = window.__promoClock;
let cameraPose, beforeRender, grabRoom, roomScene,stageError,poseOnly=false;
const labels = new Set();
let poses=0;
const walkers=streetWalkers(h.scene,h.camera);
let steadyWalkers=false;
function hideLabels() {
  h.scene.traverse(o => {
    if (o.isSprite && (typeof o.dispose === 'function' || o.material?.map?.isCanvasTexture)) labels.add(o);
  });
}
function pointCamera() {
  if (!cameraPose) return;
  const cam = h.camera, {eye,look,fov,roll=0} = cameraPose;
  cam.position.fromArray(eye); cam.up.set(0,1,0); cam.lookAt(...look); cam.rotateZ(roll);
  cam.fov = fov; cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
h._aerialCam = h.camera;
function stageActors(){
  try{
    if(beforeRender){beforeRender();poses++;}
    if(steadyWalkers)walkers.pose();
  }catch(error){stageError=error;}
}
h.hooks.on('frame',(_dt,_time,g) => {
  h.player.group.visible = false;
  if (h.player.blob) h.player.blob.visible = false;
  for (const label of labels) label.visible = false;
  for (const s of g.signs || []) if (s.sprite) s.sprite.visible = false;
  pointCamera();
  stageActors();
});
const render = h.renderer.render;
h.renderer.render = function(scene,cam) {
  if(poseOnly)return;
  if (grabRoom && scene.children.some(c=>c.name==='nq-player')) {
    roomScene = scene;
    scene.getObjectByName('nq-player').visible = false;
    pointCamera(); stageActors();
    cam = h.camera;
  }
  return render.call(this,scene,cam);
};
function activate(eye,look,hour,fov=48) {
  cameraPose = {eye,look,fov};
  h.teleport(look[0],look[2]); h.setTime(hour/24);
  h.dayNight.update(0,h.pState.pos,h.camera);
  pointCamera(); hideLabels();
}
function step() {
  const n = h.renderer.info.render.frame;
  walkers.restore();
  clock.step();
  if(stageError)throw stageError;
  if (clock.errors.length) throw Error(clock.errors.at(-1));
  if (h.renderer.getContext().isContextLost()) throw Error('WebGL context lost');
  return n !== h.renderer.info.render.frame;
}
function still(processImage) {
  const before=poses;
  if (!step()) throw Error('Capture clock missed a frame');
  if(beforeRender && !grabRoom && poses!==before+1)throw Error('Missing or repeated actor pose');
  const canvas=h.renderer.domElement;
  return (processImage?processImage(canvas):canvas).toDataURL('image/png').split(',')[1];
}
function stepPose() {
  // Advance the same game and cast frame without rasterizing a replacement take.
  const before=poses;poseOnly=true;
  try {step();} finally {poseOnly=false;}
  if(poses!==before+1)throw Error('Missing or repeated actor pose');
}
function survey() {
  const port=h.world.portAnchor,boat=h.vehicles.find(v=>v.type==='boat'),quay=[245,-951],fishMarket=[FISH_STALLS[0].x,FISH_STALLS[0].z];
  const sites=[quay,fishMarket,[-360.82,177.88],[-24,-1009],[-24,-1001],[-26.93,-1007.8],[150,-985]];
  const water=[[145,-1026.55],[150,-1027.5],[132.2,-1004.5],[-30.9,-1047.7],[-29.75,-1046.2],[-26.8,-1023.9],[-24.8,-1017.45]];
  return {quay,pier:[boat.x,boat.z+9],fishMarket,boat:{x:boat.x,z:boat.z,y:boat.pos.y},bridge:LM.bridge_hvt,
    unusedPortAnchor:port,limit:h.PLAY_RADIUS,npc:h.world.npcSpots,nq:!!h.nq?.qa,
    sites:sites.map(([x,z])=>({x,z,feet:footSurfaceY(x,z,2),bare:groundHeightNoDeck(x,z)})),
    water:water.map(([x,z])=>({x,z,bottom:groundHeightNoDeck(x,z)}))};
}
window.henStage = {
  survey,activate,still,step,stepPose,hideLabels,
  get room(){return roomScene;}, set roomCapture(v){grabRoom=v;roomScene=null;},
  set steadyWalkers(v){steadyWalkers=v;},
  set pose(v){cameraPose=v;pointCamera();}, set action(v){beforeRender=v;},
};
