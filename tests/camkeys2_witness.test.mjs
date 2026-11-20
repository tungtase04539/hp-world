await import('./net/register.mjs');
if(process.env.CAMKEYS2_BASE==='1')await import('../tools/qa/camkeys/camkeys2_base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {continuousInputs}=await import('../tools/qa/camkeys/continuity.mjs');
test('CAMKEYS2 D7 held forward stops at the wall without turning into a sideways slide',async()=>{
  const r=await continuousInputs([[.7,0]],{only:'NQEND1_D7_forth',orbits:[0],warmup:8});
  console.log('CAMKEYS2_WITNESS '+JSON.stringify(r));
  assert.equal(r.samples,24);assert.ok(r.moving>=8,'must reach the wall through actual movement');
  assert.equal(r.screenOver30,0);assert.equal(r.flips,0);assert.equal(r.hidden,0);
});
if(process.env.CAMKEYS2_BASE!=='1')test('CAMKEYS2 the same movement assertion is red on the pinned base in both loader modes',()=>{
  const file=fileURLToPath(import.meta.url);
  for(const preload of [false,true]){
    const args=[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',file];
    const env={...process.env,CAMKEYS2_BASE:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,args,{env,encoding:'utf8',timeout:30000});
    console.log('CAMKEYS2_NEGATIVE '+JSON.stringify({mode:preload?'preload':'plain',status:r.status,stdout:r.stdout,stderr:r.stderr}));
    assert.equal(r.status,1,'the immutable base must fail the unchanged movement assertion');
    assert.match(r.stdout,/CAMKEYS2_WITNESS/);assert.match(r.stdout,/screenOver30\":(?:[1-9][0-9]*)/);
  }
});
