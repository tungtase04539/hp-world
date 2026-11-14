await import('./register.mjs');
process.env.HP_TIER='1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const {replay,stateHash}=await import('./fixtures/trjamd/harness.mjs');

test('TRJAMD 900 s repair-negative repeat preserves every tick and RNG call',async()=>{
 const roads=[{c:'r',pts:[[-150,0],[150,0]],traffic:{oneway:0,explicit:true}}];
 const A=await replay(0,0,'dormant-A',undefined,roads),B=await replay(0,0,'dormant-B',undefined,roads),digest=createHash('sha256');
 assert.equal(A.t.graph.edges.length,1);assert.equal(A.t.junctionControl.state.size,0);
 assert.ok(A.t.trjamInspect.terminal.every(d=>d.every(v=>!v)));
 let motion=0;
 for(let tick=0;tick<18000;tick++){
  const positions=new Map(A.t.agents.map(a=>[a.audioId,[a.x,a.z]]));
  A.step(tick);B.step(tick);
  const a=stateHash(A.t),b=stateHash(B.t);assert.equal(a,b,'state at tick '+tick);assert.deepEqual(A.rng(),B.rng(),'RNG at tick '+tick);
  digest.update(a+':'+A.rng().join(','));
  for(const v of A.t.agents){const p=positions.get(v.audioId);if(p)motion+=Math.hypot(v.x-p[0],v.z-p[1]);}
 }
 assert.ok(A.t.agents.length>0&&motion>100,'the healthy replay contains moving agents');
 console.log('TRJAMD_DORMANCY '+JSON.stringify({ticks:18000,duration:900,digest:digest.digest('hex'),rng:A.rng(),motion,repairEligible:false,cycleEligible:false}));
});
