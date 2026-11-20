await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
test('city frames do not scan campus halls after the installation bound is cached',async()=>{
  const {resolve}=await import('node:path'),{pathToFileURL}=await import('node:url');
  const root=process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../../',import.meta.url));
  const {enclosedStairCamera}=await import(pathToFileURL(resolve(root,'js/cam_stairs.js')));
  let reads=0;const ring=[[0,0],[10,0],[10,10],[0,10]],hall={ring,transition:ring,y0:0,y1:8};
  const terraces=[{get stairCameras(){reads++;return [hall];}}],cam={},feet={x:100,y:2,z:100};
  assert.equal(enclosedStairCamera(terraces,cam,1/60,false,feet),false);reads=0;
  for(let i=0;i<120;i++)assert.equal(enclosedStairCamera(terraces,cam,1/60,false,feet),false);
  assert.equal(reads,0,'outside frames never touch any campus camera volume');
  // Loading a new terrace must invalidate the cheap bound.
  terraces.push({stairCameras:[]});enclosedStairCamera(terraces,cam,1/60,false,feet);assert.equal(reads,1);
});
if(!process.env.NQEND1_CORRIDOR_CHILD){
  for(const tier of [1,3])test('NQEND1 C production upper corridor camera T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQEND1_CORRIDOR_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,[...process.execArgv,'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:240000,maxBuffer:4<<20});
    console.log(r.stdout);assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  });
}else{
  const {setup,corridorAudit}=await import('../../tools/qa/nqend/corridor.mjs');
  const ctx=await setup();
  test('both upper junctions and verandas keep the avatar visible through the production hide hook',()=>{
    const r=corridorAudit(ctx);console.log('NQEND1_CORRIDOR '+JSON.stringify(r));
    for(const row of r.rows){assert.ok(row.frames>800);assert.equal(row.hidden,0);assert.equal(row.blocked,0);assert.equal(row.clip,0);}
  });
}
