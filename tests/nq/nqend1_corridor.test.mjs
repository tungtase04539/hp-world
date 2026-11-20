await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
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
