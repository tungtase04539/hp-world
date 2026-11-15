await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const F=await import('../tools/qa/centralstrip/fixture.mjs');

if(!process.env.CENTRALSTRIPFFUFU_CHILD){
  for(const tier of [0,1,2,3])test('CENTRALSTRIPFFUFU complete driveway and kerb T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),CENTRALSTRIPFFUFU_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:90000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    for(const line of r.stdout.split('\n'))if(line.includes('CENTRALSTRIPFFUFU_DRIVEWAYS '))console.log(line);
  });
}else{
  const f=await F.environment();
  test('both full four-metre driveways admit a .35 m capsule across x 207.5..220',()=>{
    let samples=0;
    for(const centre of f.plan.fuel.driveways)for(let ix=0;ix<=50;ix++)for(let iz=0;iz<=20;iz++){
      const x=207.5+ix*.25,z=centre-2+iz*.2;
      assert.ok(F.capsuleFree(f.colliders,x,z),`blocked full driveway at ${x},${z}`);samples++;
    }
    console.log('CENTRALSTRIPFFUFU_DRIVEWAYS '+JSON.stringify({tier:+process.env.HP_TIER,samples,radius:.35,x:[207.5,220],width:4}));
  });
  test('office faces and raised kerbs leave the opening clear, with a continuous office perimeter',()=>{
    const [office]=F.parts(f,'fuel_frontage'),b=F.bounds(office.points),north=f.plan.fuel.driveways[0]-2;
    assert.ok(b.max[2]+.35<north,'roof, window, step and office all stay north of the opening');
    for(let z=b.min[2]+.2;z<=b.max[2]-.2;z+=.2)
      assert.equal(F.capsuleFree(f.colliders,214.15,z),false,'shortened west wall has no collider gaps');
    for(const p of F.parts(f,'fuel_verge_edge')){
      const edge=F.bounds(p.points);assert.ok(edge.size[0]>=.6,'kerb has a visible top at street scale');
      for(const centre of f.plan.fuel.driveways)
        assert.ok(edge.max[2]<=centre-2-.35||edge.min[2]>=centre+2+.35,'kerb ends preserve capsule clearance');
    }
  });
}
