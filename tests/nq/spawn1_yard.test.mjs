await import('../net/register.mjs');
if(process.env.SPAWN1_BASE==='1'){const {register}=await import('node:module');register('../../tools/qa/spawn1/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const S=await import('../../js/shared/spawns.js');
const {inYard,SITE}=await import('../../js/nq/site.js');
if(!process.env.SPAWN1_GEOMETRY_CHILD){
  for(const tier of [1,3])test('SPAWN1 production yard ground, collisions, NPC paths and spacing T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),SPAWN1_GEOMETRY_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,[...process.execArgv,'--test',fileURLToPath(import.meta.url)],{
      env,encoding:'utf8',timeout:210000,maxBuffer:2<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    assert.match(r.stdout,/every pad and jitter square/,'the child actually executed the geometry assertion');
  });
}else test('every pad and jitter square remains on the real walkable yard',async()=>{
  assert.ok(S.SPAWNS.some(s=>s.id==='nqyard'),'school place exists');
  assert.equal(S.NQYARD_POINTS.length,60);
  const {geometry}=await import('../../tools/qa/spawn1/geometry.mjs'),g=await geometry(+process.env.HP_TIER);
  try{
    const {NQ_PLAN}=await import('../../js/lm/thptnq_plan.js');
    const {readFileSync}=await import('node:fs');
    const camera=readFileSync(new URL('../../js/main.js',import.meta.url),'utf8').match(/const cam = \{ yaw: [^,]+, pitch: ([\d.]+), dist: ([\d.]+)/);assert.ok(camera);
    const boom=Math.cos(+camera[1])*+camera[2];
    for(const p of S.NQYARD_POINTS.slice(0,3))for(const tree of Object.values(NQ_PLAN.elements).filter(q=>q.kind==='tree'&&q.include!==0)){
      const dx=-Math.sin(p.yaw)*boom,dz=-Math.cos(p.yaw)*boom;
      const t=Math.max(0,Math.min(1,((tree.point[0]-p.x)*dx+(tree.point[1]-p.z)*dz)/(boom*boom)));
      assert.ok(Math.hypot(tree.point[0]-p.x-t*dx,tree.point[1]-p.z-t*dz)>tree.height_m.crown_radius+.5,'the first group and its default camera boom stay outside '+tree.id+' crown, including jitter');
    }
    for(const [i,p]of S.NQYARD_POINTS.entries()){
      assert.ok(inYard(p.x,p.z,1));
      const aim=Math.atan2(SITE.stage.x-p.x,SITE.stage.z-p.z);assert.ok(Math.abs(aim-p.yaw)<1e-9);
      for(const q of S.NQYARD_POINTS.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)-2*Math.SQRT2*S.NQYARD_JITTER_M-.15>=1.5);
      for(const dx of [-S.NQYARD_JITTER_M,0,S.NQYARD_JITTER_M])for(const dz of [-S.NQYARD_JITTER_M,0,S.NQYARD_JITTER_M]){
        const x=p.x+dx,z=p.z+dz,y=g.ctx.surfaceY(x,z,2);
        assert.ok(g.clear(x,z,.55),JSON.stringify({i,x,z,y}));
        g.host.place({x,y,z});const after=g.host.walk(0,0,.1);
        assert.ok(Math.hypot(after.x-x,after.z-z)<1e-7,'production idle collision cannot move a spawn');
        assert.ok(Math.abs(after.y-y)<.01);
      }
    }
  }finally{g.dispose();}
});
