await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const path=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const {safetyGate}=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_audit.mjs')));
const {MERGE_RUNTIME_FILES,mergedProofFailures,nodeMergeChecks}=await import('../tools/qa/nqcampus/collision_merge_checks.mjs');

function collisionCertificate(){
  return {schema:3,protectedRemoved:0,zones:{},newlyDisconnectedNodes:0,returnToGate:{branchCannotReturn:[]},anchors:[],geometryUnchanged:true,
    nativeProof:{pass:true},standable:{disconnected:[]},safePoints:{count:597,failed:[]},
    movement:{branch:{floorTwo:Array.from({length:12},(_,id)=>({id,entered:false})),underStairs:[]}},
    frameProof:{branch:{recovery:['ground','D7_upper','D8_upper'].flatMap((group,z)=>Array.from({length:20},(_,x)=>({group,start:{x,y:2,z},frames:1,startBlocked:true,pass:true}))),
      stairs:['S2_up','S2_down','S8_up','S8_down','S9_up','S9_down'].map(id=>({id,pass:true}))},
      nonCampus:['street','raised_deck','low_slab'].map(id=>({id,frames:320,identical:true})),exits:{failed:[]},wallPressure:{failed:[]},wideLanes:[{pass:true}],notDone:[]}};
}

test('NQCOLLIDE4 a valid old collision certificate cannot approve a merged tree without merge evidence',()=>{
  const r=collisionCertificate();assert.equal(safetyGate(r).pass,true,'old gate positive control');
  r.schema=4;
  assert.equal(safetyGate(r).pass,false,'camera/sign/act evidence is required on the merged tree');
  assert.ok(safetyGate(r).failures.some(q=>q.code==='merged_runtime_proof_incomplete'));
  r.mergeProof={pass:false,failures:['merge source js/cam_volumes.js']};assert.equal(safetyGate(r).pass,false);
  r.mergeProof={pass:true,failures:[]};assert.equal(safetyGate(r).pass,true);
});

function mergeCertificate(){
  const hashes=Object.fromEntries(MERGE_RUNTIME_FILES.map(f=>[f,'1'.repeat(64)]));
  const idle={pass:true,rows:['D7','D8'].flatMap(block=>[1,2].flatMap(floor=>Array.from({length:20},(_,i)=>({id:`${block}_${floor}_${i}`,block,floor,wallDistance:.5,frames:200,rescues:0,pass:true}))))};
  const exits=['L1','L2'].map(id=>({id,frames:200,rescues:0,pass:true}));
  return {hashes,proof:{runtimeSha:{...hashes},node:{pass:true,idle:structuredClone(idle),camera:{pass:true},exits:structuredClone(exits)},
    native:{complete:true,tier:1,renderer:'ANGLE Metal Renderer: Apple',pageErrors:[],httpErrors:[],mergeRuntimeSha:{...hashes},
      merge:{idle,exits,signs:{pass:true,landmark:{id:'thptnq',pass:true},plaques:{pass:true},safePoints:{count:597,failed:[]}},
        acts:{pass:true,rows:['flag','show'].map(phase=>({phase,frames:200,rescues:0,pass:true,ids:[phase==='flag'?-1:3]}))}}}}};
}

test('NQCOLLIDE4 rejects stale merged sources, missing errors, duplicate idle points and rescue events',()=>{
  const {hashes,proof}=mergeCertificate();assert.deepEqual(mergedProofFailures(proof,hashes),[]);
  for(const f of ['js/cam_volumes.js','js/lm/place_signs.js','js/nq/world/door_signs.js','js/nq/yard/acts.js','js/n1_character.js']){
    const stale=structuredClone(proof);stale.native.mergeRuntimeSha[f]='0'.repeat(64);
    assert.ok(mergedProofFailures(stale,hashes).includes('merge source '+f));
  }
  for(const mutate of [r=>delete r.native.pageErrors,r=>r.native.httpErrors.push('404'),r=>r.native.merge.idle.rows[1]=r.native.merge.idle.rows[0],
    r=>r.native.merge.idle.rows[0].rescues=1,r=>r.native.merge.idle.rows[0].frames=199,r=>r.native.merge.exits[1]=r.native.merge.exits[0],
    r=>r.native.merge.acts.rows.pop(),r=>r.native.merge.signs.safePoints.failed.push({x:0,z:0})]){
    const bad=structuredClone(proof);mutate(bad);assert.ok(mergedProofFailures(bad,hashes).length);
  }
});

test('NQCOLLIDE4 merged movement leaves legal wall-adjacent poses and camera-only volumes alone',async()=>{
  const proof=await nodeMergeChecks(root);
  assert.equal(proof.idle.rows.length,80);assert.equal(proof.idle.frames,16000);assert.equal(proof.idle.rescues,0);
  assert.equal(proof.idle.pass,true);assert.equal(proof.camera.withoutCameraIdentical,true);assert.equal(proof.camera.injectedCameraIdentical,true);
  assert.deepEqual(proof.exits.map(q=>[q.id,q.rescues,q.pass]),[['L1',0,true],['L2',0,true]]);
  assert.equal(proof.pass,true);
});
