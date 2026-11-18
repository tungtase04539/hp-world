await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {MERGE_RUNTIME_FILES,mergedProofFailures}=await import('../tools/qa/nqcampus/collision_merge_checks.mjs');

function certificate(){
  const hashes=Object.fromEntries(MERGE_RUNTIME_FILES.map(f=>[f,'1'.repeat(64)]));
  const idle={pass:true,rows:['D7','D8'].flatMap(block=>[1,2].flatMap(floor=>Array.from({length:20},(_,i)=>({id:`${block}_${floor}_${i}`,block,floor,wallDistance:.5,frames:200,rescues:0,pass:true}))))};
  const exits=['L1','L2'].map(id=>({id,frames:200,rescues:0,pass:true}));
  return {hashes,proof:{runtimeSha:{...hashes},node:{pass:true,idle:structuredClone(idle),camera:{pass:true},exits:structuredClone(exits)},
    native:{complete:true,tier:1,renderer:'ANGLE Metal Renderer: Apple',pageErrors:[],httpErrors:[],mergeRuntimeSha:{...hashes},
      merge:{idle,exits,signs:{pass:true,landmark:{id:'thptnq',pass:true},plaques:{pass:true},safePoints:{count:597,failed:[]}},
        acts:{pass:true,rows:['flag','show'].map(phase=>({phase,frames:200,rescues:0,pass:true,ids:[phase==='flag'?-1:3]}))}}}}};
}

test('NQCOLLIDE5 both legal interior floors need independent 200-frame Node receipts',()=>{
  const {hashes,proof}=certificate();
  assert.deepEqual(mergedProofFailures(proof,hashes),[],'complete receipt positive control');
  for(const [label,mutate] of [
    ['L2 replaced with a duplicate L1',p=>p.node.exits[1]=structuredClone(p.node.exits[0])],
    ['L2 only observed for 199 frames',p=>p.node.exits[1].frames=199],
    ['L2 observation duration missing',p=>delete p.node.exits[1].frames],
  ]){
    const bad=structuredClone(proof);mutate(bad);
    assert.ok(mergedProofFailures(bad,hashes).includes('node merge checks'),label);
  }
});
