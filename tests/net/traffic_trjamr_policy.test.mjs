await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {setup}=await import('./traffic_fixture.mjs');
const {GRIDLOCK}=await import('../../js/traffic_control.js');
const {setTrafficClock}=await import('../../js/traffic_rules.js');

function fixture(kind='cycle'){
  const f=setup(),{jc,west,east,vehicle}=f;
  assert.ok(jc.gridlock,'BASE lacks the pathological-set recovery');
  const a=vehicle(west^1,east,1),b=vehicle(east^1,west,2);
  Object.assign(a,{v:0,lim:0,stationary:0,latCur:2,lane:0});
  Object.assign(b,{v:0,lim:0,stationary:0,latCur:2,lane:0});
  let now=0;setTrafficClock(()=>now*1000);jc.prepare([a,b],0);
  a.stationary=b.stationary=200;
  a.kinematicBlocker=b;b.rollbackBlocker=a;
  const j=jc.controls.get(west^1).j;
  const set={kind,j,since:0,attemptAt:0,acted:true,retired:false,noAlternate:true,
    members:new Map([a,b].map(v=>[v,{x:v.x,z:v.z,length:4.5,done:false}]))};
  jc.gridlock.active.add(set);jc.gridlock.bodies=[a,b];
  return {...f,a,b,set,at(seconds){now=seconds;jc.breakRings([a,b],seconds);}};
}

test('TRJAMR G0 constants are frozen and ordinary retirement remains 300 s',()=>{
  assert.ok(GRIDLOCK,'BASE has no frozen recovery policy');
  assert.ok(Object.isFrozen(GRIDLOCK));
  assert.deepEqual(GRIDLOCK,{T_G:120,M1_S:20,M2_S:20,PASS_S:20,RETIRE_AFTER:90,
    RETIRE_MIN_STILL:300,DEADLOCK_MIN_STILL:200,FADE_S:1.5,RETIRE_IN_VIEW:true,RETIRE_CAP_10MIN:2});
});

test('TRJAMR G3a never grants a pass through either live same-set body blocker',()=>{
  for(const blocker of ['kinematicBlocker','rollbackBlocker']){
    const {jc,a,b,set,at}=fixture();
    delete a.kinematicBlocker;delete b.rollbackBlocker;
    // Only a has a candidate movement. Keep b far outside its swept path so
    // the negative result specifically tests the independent body-guard link.
    b.x=1000;b.z=1000;
    a.movement={...jc.movementOf(a,jc.controls.get(a.e*2+a.dir)),active:true};
    set.acted=false;a[blocker]=b;at(1);
    assert.equal(jc.gridlock.passes.size,0,blocker+' must prevent the grant');
    delete a[blocker];at(2);
    assert.equal(jc.gridlock.passes.size,1,'the identical geometric path can grant without that blocker');
    assert.equal(jc.gridlock.passAllowed(a),true);
    a[blocker]=b;
    assert.equal(jc.gridlock.passAllowed(a),false,'a previously granted pass must recheck the body guard');
  }
});

test('TRJAMR G3a logs an ineffective pass unless some member moved at least 0.5 m',()=>{
  for(const distance of [0,.49,.5]){
    const {jc,a,b,set}=fixture();delete a.kinematicBlocker;delete b.rollbackBlocker;
    set.pass={until:20,origins:new Map([[a,{x:a.x,z:a.z}],[b,{x:b.x,z:b.z}]]),moved:false,evaluated:false};
    a.x+=distance;setTrafficClock(()=>20000);jc.prepare([a,b],20);
    assert.equal(set.pass.ineffective,distance<.5);
    assert.equal(jc.state.gridlockLog.filter(e=>e.kind==='ineffective').length,distance<.5?1:0);
    jc.prepare([a,b],21);
    assert.equal(jc.state.gridlockLog.filter(e=>e.kind==='ineffective').length,distance<.5?1:0,'one log per pass');
  }
});

test('TRJAMR G4d requires the complete physical cycle, persisted 90 s and stationary 200 s',()=>{
  const {jc,a,b,set,at}=fixture();
  at(89.99);assert.equal(a.gridlockRetire,undefined);
  a.stationary=b.stationary=199.99;at(90);assert.equal(a.gridlockRetire,undefined);
  a.stationary=b.stationary=200;at(91);
  assert.ok(a.gridlockRetire);assert.equal(b.gridlockRetire,undefined);
  assert.equal(jc.gridlock.stats.deadlock,1);assert.equal(set.retired,true);
  at(1000);assert.equal(b.gridlockRetire,undefined,'exactly one retire per set');
  assert.equal(jc.gridlock.allowRetire(a,false,1000),true);
  delete b.rollbackBlocker;
  assert.equal(jc.gridlock.allowRetire(a,false,1000),false,'recheck every live member at retirement');
  a.stationary=300;
  assert.equal(jc.gridlock.allowRetire(a,false,1000),true,'the ordinary 300 s floor still applies');
});

test('TRJAMR G4d excludes M2, partial physical sets, replans and effective or pending passes',()=>{
  for(const mode of ['exit','partial','replan','effective','pending','departed','self']){
    const {jc,a,b,set,at}=fixture(mode==='exit'?'exit':'cycle');
    if(mode==='partial')delete b.rollbackBlocker;
    if(mode==='replan')set.replanned=true;
    if(mode==='effective')set.pass={ineffective:false};
    if(mode==='pending')set.pass={};
    if(mode==='departed')b.kill=true;
    if(mode==='self')b.rollbackBlocker=b;
    at(90);assert.equal(a.gridlockRetire,undefined,mode+' cannot use 200 s');
    a.stationary=b.stationary=299.99;at(91);assert.equal(a.gridlockRetire,undefined,mode+' retains 300 s');
    a.stationary=b.stationary=300;at(92);assert.ok(a.gridlockRetire,mode+' may use ordinary retirement');
    assert.equal(jc.gridlock.stats.deadlock,0);
  }
  const {a,set,at}=fixture();set.pass={ineffective:true};at(90);
  assert.ok(a.gridlockRetire,'a proved ineffective pass permits physical deadlock recovery');
});

test('TRJAMR M1 ignores only a stopped chain reaching this walker and never retires its yielders',()=>{
  const {jc,a,b,set,at}=fixture(),c=jc.controls.get(a.e*2+a.dir);
  const w={type:'walk',audioId:3,x:c.j.x,z:c.j.z,v:0};
  a.x=c.j.x;a.z=c.j.z;b.x=1000;b.z=1000;
  delete a.kinematicBlocker;delete b.rollbackBlocker;
  assert.equal(jc.safeToCross(c,[a],w),false,'no walker endpoint');
  a.kinematicBlocker=w;a.v=.1;
  assert.equal(jc.safeToCross(c,[a],w),false,'a moving body remains a crossing blocker');
  a.v=0;a.stationary=19.99;
  assert.equal(jc.safeToCross(c,[a],w),false,'M1 is dormant before 20 s');
  a.stationary=200;
  assert.equal(jc.safeToCross(c,[a],{...w}),false,'the endpoint must be this walker');
  assert.equal(jc.state.gridlockLog.length,0,'negative predicates write no activation state');
  a.kinematicBlocker=b;b.kinematicBlocker=w;jc.findWaitCycles([a,b]);
  assert.equal(jc.safeToCross(c,[a],w),true,'the stopped dependency chain reaches this walker');
  b.kinematicBlocker=a;
  a.stationary=b.stationary=400;at(90);
  assert.equal(a.gridlockRetire,undefined,'M1 yielder must never retire');
  // A walker-held vehicle is also excluded at the final allow/kill boundary.
  a.gridlockRetire={set,progress:0};
  assert.equal(jc.gridlock.allowRetire(a,false,90),false);
});

test('TRJAMR G4 rolling visible cap is two, false blocks in-view, and out-of-view remains eligible',()=>{
  const {jc,a,b,set}=fixture();a.stationary=b.stationary=400;
  const make=id=>({...a,audioId:id,gridlockRetire:{set,progress:0,counted:false,inView:false}});
  const one=make(10),two=make(11),three=make(12);
  let now=100;setTrafficClock(()=>now*1000);
  assert.equal(jc.gridlock.allowRetire(one,true,now),true);jc.gridlock.retired(one);
  assert.equal(jc.gridlock.allowRetire(two,true,now),true);jc.gridlock.retired(two);
  assert.equal(jc.gridlock.allowRetire(three,true,now),false);
  assert.equal(jc.gridlock.allowRetire(three,false,now),true);
  jc.gridlock.retired(one);assert.equal(jc.gridlock.stats.retire,2,'count once');
  now=699.99;assert.equal(jc.gridlock.allowRetire(three,true,now),false);
  now=700;assert.equal(jc.gridlock.allowRetire(three,true,now),true);
  jc.gridlock.retireInView=false;
  assert.equal(jc.gridlock.allowRetire(three,true,now),false);
  assert.equal(jc.gridlock.allowRetire(three,false,now),true);
});
