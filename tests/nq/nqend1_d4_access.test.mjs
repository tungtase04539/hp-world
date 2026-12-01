await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {resolve}=await import('node:path');
const {pathToFileURL,fileURLToPath}=await import('node:url');
const {spawnSync}=await import('node:child_process');
if(!process.env.NQEND1_ACCESS_CHILD){
 for(const tier of [1,3])test('NQEND1 A reachable D4 offices T'+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),NQEND1_ACCESS_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,[...process.execArgv,'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:240000,maxBuffer:4<<20});console.log(r.stdout);assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
 });
}else{
 const root=resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../../',import.meta.url)));
 const {prepare,followMovementRoute}=await import('../../tools/qa/nqcampus/collision_audit.mjs');
 const {nearestCampusDoor}=await import(pathToFileURL(resolve(root,'js/nq/world/interactions.js')));
 const p=await prepare(root),entries=JSON.parse(readFileSync(resolve(root,'content/nq/entries.json'))).rooms;
 const offices=['D4-6','D4-5','D4-4'].map(id=>entries.find(r=>r.id===id));
 const approach=e=>{const a=e.door,yaw=a.yaw*Math.PI/180;return {x:a.x+Math.sin(yaw)*1.05,y:a.y,z:a.z+Math.cos(yaw)*1.05,yaw:yaw+Math.PI};};
 test('all three entrances have solid reachable support and the correct real interaction',()=>{
  for(const e of offices){const a=approach(e);
   assert.equal(p.playerBlocked(a.x,a.z,a.y,.45),false,e.id+' approach is not a closed loggia');
   assert.ok(Math.abs(p.ctx.surfaceY(a.x,a.z,a.y)-a.y)<.01,e.id+' supported floor');
   assert.equal(nearestCampusDoor(a,a.yaw)?.id,e.id,e.id+' has its own nearest E/tap action');
   const exit={...a,x:e.door.x+Math.sin(e.door.yaw*Math.PI/180)*.9,z:e.door.z+Math.cos(e.door.yaw*Math.PI/180)*.9};
   assert.equal(p.playerBlocked(exit.x,exit.z,exit.y,.45),false,e.id+' exit is clear');
   assert.ok(Math.abs(p.ctx.surfaceY(exit.x,exit.z,exit.y)-exit.y)<.01,e.id+' exit retains floor');
  }
 });
 test('production movement goes from the open north loggia to all offices and back without rescue',()=>{
  const start={x:-197.3,y:2.08,z:293.5},points=[start,...offices.map(approach)];
  let rescues=0;const collision=p.ctx.world.landmarkCollision,old=collision.rescue;
  collision.rescue=(...args)=>{const r=old(...args);if(r)rescues++;return r;};
  try{for(const route of [points,points.slice().reverse()]){const r=followMovementRoute(p.host,route,{secondsPerLeg:25,tolerance:.16});assert.ok(r.pass,JSON.stringify(r));}assert.equal(rescues,0);}finally{collision.rescue=old;}
 });
}
