await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const runtime=await import('../../js/traffic_control.js');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const threshold=runtime.GRIDLOCK?.M1_S??20;

function fixture(){
  let now=100;
  setTrafficClock(()=>now*1000);
  const jc=runtime.createJunctionControl({nodes:[],edges:[]});
  const c={j:{x:10,z:20,rad:4}},w={type:'walk',audioId:9};
  const car=(values={})=>({type:'car',x:10,z:20,v:0,stationary:threshold,audioId:2,kinematicBlocker:w,...values});
  return {jc,c,w,car,time:value=>{now=value;}};
}

test('M1 exports only its frozen threshold',()=>{
  assert.ok(runtime.GRIDLOCK,'M1 constants exist');
  assert.ok(Object.isFrozen(runtime.GRIDLOCK));
  assert.deepEqual(Object.keys(runtime.GRIDLOCK),['M1_S']);
  assert.ok([10,20,30].includes(runtime.GRIDLOCK.M1_S));
});

test('M1 ignores only an aged stationary vehicle yielding to this walker',()=>{
  const {jc,c,w,car}=fixture();
  assert.equal(jc.safeToCross(c,[car()],w),true,'direct mutual wait clears');
  for(const v of [.1,1])assert.equal(jc.safeToCross(c,[car({v})],w),false,'moving vehicle blocks');
  assert.equal(jc.safeToCross(c,[car({stationary:threshold-.001})],w),false,'young stop blocks');
  assert.equal(jc.safeToCross(c,[car({kill:true})],w),false,'removed yielder cannot activate');
  assert.equal(jc.safeToCross(c,[car({kinematicBlocker:{type:'walk'}})],w),false,'another walker blocks');
  assert.equal(jc.safeToCross(c,[car({kinematicBlocker:{type:'car'}})],w),false,'vehicle blocker alone blocks');
  assert.equal(jc.safeToCross(c,[car(),car({audioId:3,v:.1})],w),false,'every in-radius vehicle must qualify');
});

test('M1 uses a chain only while the existing ring graph is fresh',()=>{
  const {jc,c,w,car,time}=fixture();
  const a=car({kinematicBlocker:null}),middle=car({audioId:3,kinematicBlocker:null}),yielder=car({audioId:4});
  jc.prepare([],100);
  jc.waitGraph.set(a,new Set([middle]));
  jc.waitGraph.set(middle,new Set([a,yielder]));
  for(const at of [100,100.5,101]){
    time(at);
    assert.equal(jc.safeToCross(c,[a],w),true,'fresh transitive yielder at '+at);
  }
  for(const at of [99.999,101.001]){
    time(at);
    assert.equal(jc.safeToCross(c,[a],w),false,'stale or future graph blocks at '+at);
  }
  time(100.5);
  jc.waitGraph.set(middle,new Set([a]));
  assert.equal(jc.safeToCross(c,[a],w),false,'cycle with no yielder blocks');
  jc.waitGraph.set(middle,new Set([car({kinematicBlocker:{type:'walk'}})]));
  assert.equal(jc.safeToCross(c,[a],w),false,'chain to another walker blocks');
  jc.waitGraph.set(middle,new Set([car({stationary:threshold-.001})]));
  assert.equal(jc.safeToCross(c,[a],w),false,'chain needs an aged yielder');
  jc.waitGraph.set(middle,new Set([car({v:.1})]));
  assert.equal(jc.safeToCross(c,[a],w),false,'chain needs a stationary yielder');
});

test('M1 absent walker retains the BASE radius decision and stays dormant',()=>{
  const {jc,c,w,car}=fixture();
  for(const v of [0,.1,3])for(const distance of [0,11.999,12,24.001]){
    const a=car({v,x:c.j.x+distance});
    const expected=!(Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4);
    assert.equal(jc.safeToCross(c,[a]),expected);
  }
  assert.equal(jc.safeToCross(c,[w]),true);
  assert.equal(jc.gridlock?.stats.walk??0,0);
  assert.equal(jc.state.gridlockLog?.length??0,0);
});

test('M1 logs each vehicle / walker object pair once and bounds the log at 2000',()=>{
  const {jc,c,w,car,time}=fixture();
  const a=car();
  assert.equal(jc.safeToCross(c,[a],w),true);
  assert.equal(jc.safeToCross(c,[a],w),true);
  assert.equal(jc.gridlock.stats.walk,1);
  assert.deepEqual(jc.state.gridlockLog,[{t:100,box:{x:10,z:20},kind:'walk',ids:[2,9],step:1}]);
  const other={type:'walk',audioId:1};a.kinematicBlocker=other;
  assert.equal(jc.safeToCross(c,[a],other),true);
  assert.deepEqual(jc.state.gridlockLog[1].ids,[1,2]);
  // Equal audio IDs do not coalesce distinct object pairs.
  time(101);
  for(let i=0;i<2001;i++)assert.equal(jc.safeToCross(c,[car()],w),true);
  assert.equal(jc.gridlock.stats.walk,2003);
  assert.equal(jc.state.gridlockLog.length,2000);
  assert.equal(jc.state.gridlockLog[0].step,4);
  assert.equal(jc.state.gridlockLog.at(-1).step,2003);
  assert.equal(jc.state.gridlockLog.at(-1).t,101);
  assert.equal(jc.gridlock.active.size,0,'M1 never activates recovery sets');
});
