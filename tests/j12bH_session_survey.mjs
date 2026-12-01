// Check the collision survey again through complete sessions and real N1 bones.
import './net/register.mjs';import fs from 'node:fs';import {pathToFileURL} from 'node:url';
const T=await import('three'),{installAssetFixture}=await import('../tools/qa/fixride_glb.mjs'),{configureN1Assets}=await import('../js/n1_assets.js');
installAssetFixture();configureN1Assets({male:'assets_lite/N1_Nam.glb',female:'assets_lite/N1_Nu.glb'},s=>s,s=>s);
const label=process.argv[2]||'after',root=label==='before'?'/work/j12bh-base':process.cwd(),{makeN1Player}=await import(pathToFileURL(root+'/js/n1_character.js'));
// The baseline has its own asset catalogue module; point it to the same immutable lite assets.
const catalog=await import(pathToFileURL(root+'/js/n1_assets.js'));catalog.configureN1Assets({male:'assets_lite/N1_Nam.glb',female:'assets_lite/N1_Nu.glb'},s=>s,s=>s);
const {createKiteSession,kiteHand}=await import(pathToFileURL(root+'/js/hobby/kite_session.js')),{kiteObstacles,kiteObstacleAt}=await import(pathToFileURL(root+'/js/hobby/kite_obst.js')),{KITE_SPOTS}=await import(pathToFileURL(root+'/js/shared/kite_spots.js'));
const {groundHeightNoDeck}=await import('../js/terrain.js'),system=JSON.parse(fs.readFileSync('tests/fixtures/j12bH_square_trees.json'));
const trees=fs.existsSync(root+'/js/hobby/kite_trees.js')?await import(pathToFileURL(root+'/js/hobby/kite_trees.js')):null;
const body=fs.readFileSync(root+'/js/hobby/kite_world.js','utf8').match(/\/\/ @frame\r?\n  (function obstacle[\s\S]+?)\r?\n  \/\/ @endframe/)[1],rows=[];
for(const gender of ['male','female'])for(const seed of [1793481600000,1793481700000,1793481800000])for(const spot of KITE_SPOTS.filter(s=>s.kind==='square')){
 const rig=makeN1Player({gender});await rig.ready;rig.group.position.set(spot.x,2,spot.z);const originalNow=Date.now;let clock=seed;Date.now=()=>clock;
 try{
  const game={player:rig,pState:{pos:new T.Vector3(spot.x,2,spot.z),yaw:0},cam:{yaw:0,pitch:.34,dist:13},weather:{current:{wind:.1}},dayNight:{hours:10},life2:{}};
  let collision;const events=[],io={handVector:new T.Vector3(),hand:p=>kiteHand(rig,p),ground:groundHeightNoDeck,obstacle:(...a)=>collision(...a),show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){},ended(reason){events.push({reason,seconds:(clock-seed)/1000,position:[s.state.x,s.state.y,s.state.z]});}};
  const s=createKiteSession(game,io),treeQuery=trees?.createKiteTreeObstacles(system,spot),trunkNear=(x,z,r)=>system.recs.some(t=>(t.x-x)**2+(t.z-z)**2<r*r);
  collision=new Function('kiteObstacleAt','table','footprints','trunkNear','trees','session',body+';return obstacle;')(kiteObstacleAt,kiteObstacles(spot.id),{topAt:()=>-1},trunkNear,treeQuery,s);
  s.start(spot,'life2_kite_phuong');
  for(let i=0;i<180*60;i++){clock=seed+i*1000/60;if(s.canLaunch())s.start(spot,'life2_kite_phuong');rig.animate(1/60,0,i/60);rig.tickN1(1/60);s.update(1/60,i/60,0,s.state.L<30?1:0);}
  rows.push({gender,spot:spot.id,seed,tangles:events.filter(e=>e.reason==='tangled').length,landed:events.filter(e=>e.reason==='landed').length,events});s.destroy();
 }finally{Date.now=originalNow;rig.disposeN1();}
}
fs.writeFileSync('/work/evidence/j12bH/sessions-'+label+'.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.map(({events,...r})=>r)));
