await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera,Frustum,Matrix4,Sphere,Vector3}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const control=await import('../../js/traffic_control.js');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {bodyOverlap}=await import('./fixtures/trjam/harness.mjs');

function committed(){
  const f=setup(),{jc,vehicle}=f;
  const agents=[vehicle(250,1300,1),vehicle(1301,557,2)];
  agents.forEach((a,i)=>{
    const c=jc.controls.get(a.e*2+a.dir),s=jc.state.get(c.j);
    a.v=0;a.lim=0;a.stationary=120;a.controlPassed=c;
    a.movement={...jc.movementOf(a,c),active:true,junction:c.j,grantOrder:i+1,grantAt:0};
    s.owners.add(a);s.movements.set(a,a.movement);
    a.leader=agents[(i+1)%agents.length];
  });
  return {...f,agents};
}

test('TRJAM constants are frozen and retain the episode threshold',()=>{
  assert.deepEqual(control.GRIDLOCK,{T_G:120,PASS_S:20,RETIRE_AFTER:90,FADE_S:1.5,RETIRE_IN_VIEW:true});
  assert.ok(Object.isFrozen(control.GRIDLOCK));
});

test('TRJAM restricts grants, elections and nearby spawns before breaking a cycle',()=>{
  const {jc,graph,agents,vehicle}=committed(),a=agents[0],ref=a.e*2+a.dir,c=jc.controls.get(ref);
  agents.forEach(a=>a.stationary=119);
  jc.prepare(agents,119);
  const candidate=vehicle(ref,1300,3);
  let spawn=null;
  for(let s=1;s<graph.edges[a.e].L;s+=1){
    const b={...candidate,s};if(graph.edges[a.e].L-s<=120&&jc.spawnAllowed(b)){spawn=b;break;}
  }
  assert.ok(spawn,'the spawn is otherwise legal before activation');
  agents.forEach(a=>a.stationary=120);jc.prepare(agents,120.1);
  assert.ok(jc.gridlock.stats.activations>0);
  assert.equal(jc.spawnAllowed(spawn),false);
  candidate.lim=8;
  jc.limit(candidate,120.1);
  assert.equal(candidate.holdReason,'gridHold');
  assert.ok(!jc.state.get(c.j).owners.has(candidate));
  assert.ok(!jc.state.get(c.j).elected?.has(candidate));
  assert.equal(jc.state.gridlockLog[0].kind,'cycle');
});

test('TRJAM G3 body obstruction wins on every tick of a one-shot pass window',()=>{
  const {jc,agents}=committed(),[a,b]=agents;
  b.x=a.x;b.z=a.z;b.h=a.h;
  for(let tick=0;tick<=400;tick++){
    const seconds=120+tick*.05;
    agents.forEach(a=>a.stationary=seconds);jc.prepare(agents,seconds);
    assert.equal(bodyOverlap(a,b),true,'independent body oracle at '+tick);
    for(const member of agents)assert.equal(jc.gridlock.passAllowed(member,seconds),false);
    for(const [member,pass]of jc.gridlock.passes){
      if(!jc.gridlock.passAllowed(member,seconds))continue;
      const m=member.movement?.active?member.movement:member.controlMovement;
      const sweep=jc.conflicts.sweep(m),position=jc.movementPosition(member,m);
      for(let i=0;i<sweep.n;i++){
        const k=i*6;if(sweep.data[k+2]<position)continue;
        const pose={...member,x:sweep.data[k],z:sweep.data[k+1],h:Math.atan2(sweep.data[k+4],sweep.data[k+5])};
        for(const other of agents)if(other!==member)assert.equal(bodyOverlap(pose,other),false,'independent swept body oracle at '+tick);
      }
      assert.ok(pass.until<=seconds+20);
    }
  }
  assert.equal(jc.gridlock.stats.passes,0);
});

test('TRJAM detects a dead chain but rejects pedestrian and player roots',()=>{
  for(const kind of ['chain','ped','player']){
    const {jc,agents}=committed(),[a,b]=agents;
    b.leader=null;
    if(kind==='ped')b.holdReason='ped';
    if(kind==='player')b.playerBlocker={type:'player'};
    jc.prepare(agents,120);
    assert.equal(jc.gridlock.stats.activations>0,kind==='chain',kind);
    if(kind==='chain')assert.equal(jc.state.gridlockLog[0].kind,'chain');
    assert.equal(a.kill,undefined);
  }
});

test('TRJAM G3 rechecks a granted pass with an independent swept-body oracle every tick',()=>{
  const {jc,agents}=committed(),[a,b]=agents;
  b.x+=1000;b.z+=1000;
  jc.prepare(agents,120);
  assert.equal(jc.gridlock.stats.passes,1,'a physically clear member gets one pass');
  assert.ok(jc.gridlock.passes.has(a),'lowest grant order passes first');
  const obstacle={...b,type:'walk',audioId:10};agents.push(obstacle);
  let permitted=0,obstructed=0;
  for(let tick=0;tick<=420;tick++){
    const seconds=120+tick*.05;
    obstacle.x=tick%2?a.x:b.x;obstacle.z=tick%2?a.z:b.z;obstacle.h=a.h;
    jc.prepare(agents,seconds);
    const allowed=jc.gridlock.passAllowed(a,seconds);
    if(bodyOverlap(a,obstacle)){assert.equal(allowed,false);obstructed++;}
    if(!allowed)continue;
    permitted++;
    const m=a.movement,sweep=jc.conflicts.sweep(m),position=jc.movementPosition(a,m);
    for(let i=0;i<sweep.n;i++){
      const k=i*6;if(sweep.data[k+2]<position)continue;
      const pose={...a,x:sweep.data[k],z:sweep.data[k+1],h:Math.atan2(sweep.data[k+4],sweep.data[k+5])};
      for(const other of agents)if(other!==a)assert.equal(bodyOverlap(pose,other),false,'independent swept body at tick '+tick);
    }
  }
  assert.ok(permitted>0&&obstructed>0,'both clear and obstructed bodies were observed');
  assert.equal(jc.gridlock.passAllowed(a,141),false,'the one-shot pass expires');
});

test('TRJAM G3 replans a committed approach only before its first physical conflict',()=>{
  for(const entered of [false,true]){
    const {jc,vehicle}=setup(),agents=[vehicle(0,2,1),vehicle(168,1,2)];
    agents.forEach((a,i)=>{
      const c=jc.controls.get(a.e*2+a.dir),s=jc.state.get(c.j);
      a.movement={...jc.movementOf(a,c),active:true,junction:c.j,grantOrder:i+1,grantAt:0};
      s.owners.add(a);s.movements.set(a,a.movement);a.controlPassed=c;
      a.v=0;a.lim=0;a.stationary=120;a.s-=20;a.leader=agents[(i+1)%2];
    });
    const [a,b]=agents,c=jc.controls.get(0),hit=jc.conflicts.conflict(a.movement,b.movement);
    assert.ok(hit?.body,'the first entry uses physical swept bodies, including following frontiers');
    if(entered)a.s=c.stop+hit.pA;
    const obstacles=agents.map((a,i)=>({...a,type:'walk',audioId:10+i,movement:null}));
    jc.prepare([...agents,...obstacles],120);
    assert.equal(jc.gridlock.stats.passes,0,'body obstruction prevents a pass');
    if(entered){assert.equal(a.controlPassed,c);assert.ok(jc.state.get(c.j).owners.has(a));}
    else {
      assert.equal(a.controlPassed,null);assert.ok(!jc.state.get(c.j).owners.has(a));
      assert.equal(jc.gridlock.stats.replans,1);
      assert.equal(a.next.e*2+a.next.dir,169,'the legal alternative has free exit storage');
      assert.notEqual(jc.routeFor(a).at(-1).ref,[...jc.gridlock.active.values()][0].exitRef);
    }
  }
});

test('TRJAM a red phase longer than T_G never activates',()=>{
  const {jc,vehicle}=setup(),[ref,c]=[...jc.controls].find(([_ref,c])=>c.j.signal);
  const a=vehicle(ref,ref^1,1);
  c.plan={C:1000,off:0,amber:3,allRed:2,phases:[{g0:700,g:10}],walk:[]};c.phase=0;
  a.v=0;a.lim=0;
  for(let seconds=0;seconds<=600;seconds++){
    a.stationary=seconds;jc.prepare([a],seconds);jc.limit(a,seconds);
    assert.equal(a.holdReason,'red');
  }
  assert.equal(jc.gridlock.stats.activations,0);
});

test('TRJAM ends a set and lifts its restriction on the same prepare tick',()=>{
  const {jc,agents,vehicle}=committed();jc.prepare(agents,120);
  assert.ok(jc.gridlock.active.size>0);
  agents.forEach(a=>{a.x+=8;a.stationary=0;});
  jc.prepare(agents,120.1);
  assert.equal(jc.gridlock.active.size,0);
  const fresh=vehicle(250,1300,3);jc.limit(fresh,120.1);
  assert.notEqual(fresh.holdReason,'gridHold');
});

test('TRJAM requests one retirement only after RETIRE_AFTER',()=>{
  const {jc,agents}=committed();
  agents[1].x=agents[0].x;agents[1].z=agents[0].z;agents[1].h=agents[0].h;
  jc.prepare(agents,120);jc.prepare(agents,209);
  assert.ok(agents.every(a=>!a.gridlockRetire));
  jc.prepare(agents,210);
  assert.equal(agents.filter(a=>a.gridlockRetire).length,1);
  assert.ok(agents[0].gridlockRetire,'lowest grant order retires first');
});

for(const retireInView of [true,false])test('TRJAM retirement presentation with RETIRE_IN_VIEW='+retireInView,async()=>{
  const {net}=setup(),{createTraffic}=await import('../../js/traffic.js?trjam-retire='+retireInView);
  let now=0;setTrafficClock(()=>now*1000);
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const player={x:-5,z:72,y:100},camera=new PerspectiveCamera(100,16/9,.1,2000);
  camera.position.set(player.x,170,player.z);camera.lookAt(player.x,2,player.z);camera.updateMatrixWorld();
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const a=t.agents.find(a=>a.type!=='walk'&&Math.hypot(a.x-player.x,a.z-player.z)<50);
  assert.ok(a);assert.ok(frustum.intersectsSphere(new Sphere(new Vector3(a.x,3,a.z),3)));
  a.v=0;a.vmax=0;a.lim=0;
  const r=a.gridlockRetire={at:null,progress:0,counted:false};
  t.junctionControl.gridlock.retireInView=retireInView;
  let progress=0;
  for(let tick=0;tick<50;tick++){
    now=tick*.05;t.update(.05,now,player,camera.position,camera);
    assert.ok(r.progress>=progress,'fade/sink progress is monotonic');progress=r.progress;
    if(!retireInView){assert.ok(!a.kill);assert.equal(r.progress,0);}
  }
  if(retireInView){assert.equal(r.progress,1);assert.equal(a.kill,true);assert.equal(t.stats().gridlock.retires,1);}
  else {assert.ok(t.agents.includes(a));assert.equal(t.stats().gridlock.retires,0);}
});
