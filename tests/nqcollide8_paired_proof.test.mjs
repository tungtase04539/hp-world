await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:path}=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const target=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_natural_stairs.mjs')));
const {COLLISION_RUNTIME_FILES}=await import('../tools/qa/nqcampus/collision_manifest.mjs');
const hashes=Object.fromEntries(COLLISION_RUNTIME_FILES.map(f=>[f,'a'.repeat(64)]));
function fixture(){
  const runs=[];
  for(const stair of ['S9','S8','S2'])for(const dir of ['up','down'])for(const camera of ['fixed','follow'])for(const collision of [true,false])for(let seed=1;seed<=200;seed++)
    runs.push({stair,dir,camera,collision,seed,reached:dir==='down'||seed>80,seconds:30,rescues:0});
  const baseline={seeds:200,maxSeconds:30,runtimeSha:hashes,runs:structuredClone(runs)};
  for(const r of runs)if(r.dir==='up')r.reached=true;
  return {seeds:200,maxSeconds:30,runtimeSha:hashes,runs,baseline,acceptance:'NQCOLLIDE8_fallback'};
}
test('NQCOLLIDE8 paired sign test exposes wins/losses and bounded seed uncertainty',()=>{
  assert.equal(typeof target.signTail,'function');assert.equal(target.signTail(0,0),1);
  assert.equal(target.signTail(0,1),.5);assert.equal(target.signTail(0,2),.25);
  assert.equal(target.signTail(0,6),1/64);
  const r=fixture(),head=r.runs.find(q=>q.stair==='S9'&&q.dir==='down'&&q.camera==='follow'&&q.collision);head.reached=false;
  const row=target.pairedSeedAnalysis(r.baseline.runs,r.runs).find(q=>q.stair==='S9'&&q.dir==='down'&&q.camera==='follow');
  assert.equal(row.wins,0);assert.equal(row.losses,1);assert.equal(row.tiedComplete,199);assert.equal(row.pass,true);
});
test('NQCOLLIDE8 option b requires complete source-bound pairs and a measurable climb gain',()=>{
  const good=fixture();assert.deepEqual(target.naturalProofFailures(good,hashes,hashes),[]);
  const rejects=mutate=>{const r=structuredClone(good);mutate(r);assert.ok(target.naturalProofFailures(r,hashes,hashes).length);};
  rejects(r=>r.baseline.runs.pop());rejects(r=>r.runs.pop());rejects(r=>r.baseline.runs[0].seed=2);
  rejects(r=>r.baseline.runtimeSha['js/main.js']='b'.repeat(64));
  rejects(r=>r.runs.find(q=>q.collision).rescues=1);
  rejects(r=>r.runs[0].seconds=31);rejects(r=>delete r.runs[0].reached);
  rejects(r=>r.runs=structuredClone(r.baseline.runs));
  rejects(r=>{for(const q of r.runs)if(q.stair==='S8'&&q.dir==='down'&&q.camera==='fixed'&&q.collision&&q.seed<=3)q.reached=false;});
  assert.ok(target.naturalProofFailures(good,hashes).length,'caller must supply independently computed baseline hashes');
  delete good.acceptance;assert.deepEqual(target.naturalProofFailures(good,hashes),[],'legacy ON/OFF policy remains available');
});
