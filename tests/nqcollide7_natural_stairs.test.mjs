await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:path}=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const audit=await import('../tools/qa/nqcampus/collision_audit.mjs');
const target=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_audit.mjs')));
const targetStairs=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_stairs.mjs')));
const {stairSurfaces,stairLattice}=await import('../tools/qa/nqcampus/collision_stairs.mjs');
const {naturalRun,blockers,stallKind,stallClass,NATURAL_STAIRS}=await import('../tools/qa/nqcampus/collision_natural_stairs.mjs');
const p=await audit.prepare(root),lc=p.ctx.world.landmarkCollision;
const at=(t,u,d)=>({x:t.frame.ox+u*Math.cos(t.frame.th)+d*Math.sin(t.frame.th),z:t.frame.oz-u*Math.sin(t.frame.th)+d*Math.cos(t.frame.th)});

test('NQCOLLIDE7 the room wall beside every upper flight is continuous over all treads',()=>{
  // Body centre .2 m inside the outer tread edge = .44 m from the wall plane: either every tread refuses it or none.
  for(const id of NATURAL_STAIRS){
    const t=p.ctx.b.pend.terraces.find(q=>q.id===id+'_upper'),free=[];
    for(const r of t.rows){const q=at(t,t.u1-.2,(r.d0+r.d1)/2);if(!lc.hits({...q,y:r.y},.45).some(v=>/_shell_|^wall$/.test(v.id)))free.push(+r.y.toFixed(2));}
    assert.deepEqual(free,[],id+' upper flight: a body may sink into the wall at these tread heights and is then refused the next tread');
  }
});

test('NQCOLLIDE7 every stair has continuous adjacent shell bands or stays clear of them',()=>{
  const rows=stairSurfaces(p.ctx),ids=rows.map(t=>t.id);
  for(const id of ['S1','S6','S7','S2_upper','S8_upper','S9_upper','J1_A3_steps','J2_A3_steps','D3_south_steps','D9','detail_Y5_step','detail_Y5_platform'])assert.ok(ids.includes(id),id);
  for(const t of rows)for(const r of t.rows)for(const u of [t.u0+.01,(t.u0+t.u1)/2,t.u1-.01]){
    const q=at(t,u,(r.d0+r.d1)/2),blocked=t.rows.map(row=>lc.hits({...q,y:row.y},.45).some(v=>/_shell_/.test(v.id)));
    const first=blocked.indexOf(true),last=blocked.lastIndexOf(true);
    if(first>=0)assert.ok(blocked.slice(first,last+1).every(Boolean),t.id+' has a body-width shell opening at '+JSON.stringify(q));
  }
});

test('NQCOLLIDE7 narrow-step lattice seeds stay within their authored width',()=>{
  for(const s of targetStairs.stairLattice(p))for(const q of s.points){
    const t=s.t,u=(q.x-t.frame.ox)*Math.cos(t.frame.th)-(q.z-t.frame.oz)*Math.sin(t.frame.th);
    assert.ok(u>=t.u0-1e-7&&u<=t.u1+1e-7,s.id+' '+u);
  }
});

test('NQCOLLIDE7 schema 6 rejects missing or sideways-only tread progress',()=>{
  const r={schema:6,stairSweep:{branch:{treadLocked:[]}}};
  const codes=()=>target.safetyGate(r).failures.map(q=>q.code);
  assert.ok(!codes().includes('stair_tread_locked'));
  r.stairSweep.branch.treadLocked.push({surface:'S9_upper'});
  assert.ok(codes().includes('stair_tread_locked'));
  delete r.stairSweep.branch.treadLocked;
  assert.ok(codes().includes('stair_tread_locked'));
});

test('NQCOLLIDE7 schema 6 cannot certify an absent or regressed natural-controller matrix',()=>{
  const r={schema:6};
  const rejected=()=>target.safetyGate(r).failures.some(q=>q.code==='natural_controller_regression');
  assert.ok(rejected());r.naturalProof={pass:false,failures:['S8/down/fixed completes fewer runs']};assert.ok(rejected());
  r.naturalProof={pass:true,failures:[]};assert.equal(rejected(),false);
});

test('NQCOLLIDE7 a wall-hugging descent of each upper flight is not wedged on the 4.75 m tread',()=>{
  for(const id of NATURAL_STAIRS){
    const t=p.ctx.b.pend.terraces.find(q=>q.id===id+'_upper'),row=t.rows[6],start=at(t,t.u1-.02,(row.d0+row.d1)/2),down=at(t,t.u1-.02,t.rows[0].d0-.4);
    p.host.place({...start,y:row.y});const end=p.host.walk(down.x-start.x,down.z-start.z,2);
    assert.ok(end.y<t.rows[1].y,id+' stopped at y '+end.y.toFixed(2));
  }
});

test('NQCOLLIDE7 natural corner-cutting descents complete as often as without the player solids',()=>{
  let on=0,off=0;
  for(const stair of NATURAL_STAIRS)for(const camera of ['fixed','follow'])for(let seed=1;seed<=30;seed++){
    const a=naturalRun(p,{stair,dir:'down',seed,camera,collision:true}),b=naturalRun(p,{stair,dir:'down',seed,camera,collision:false});
    on+=a.reached;off+=b.reached;assert.equal(a.rescues,0);
    for(const s of a.stalls){
      const ids=[...s.blockers.xz,...s.blockers.x,...s.blockers.z];
      assert.ok(!ids.some(id=>/_shell_/.test(id)),`${stair} ${camera} seed ${seed}: wedged on a room shell at ${JSON.stringify(s.pos)}`);
      assert.notEqual(stallClass(stallKind(s)),'guard',`${stair} ${camera} seed ${seed}: under-stair guard in the walking volume at ${JSON.stringify(s.pos)}`);
    }
    // A run that only fails with collision must end at the unchanged tread-edge drop guard, never at a player solid.
    if(b.reached&&!a.reached)assert.equal(stallKind(a.stalls.at(-1)),'EDGE_DROP',`${stair} ${camera} seed ${seed}`);
  }
  assert.ok(on>=off,JSON.stringify({on,off}));
});

test('NQCOLLIDE7 the reported edges retain the drop guard while the NQCOLLIDE8 fallback advances',()=>{
  // Smoke poses (rounded to 1 cm by the capture) snapped onto the inner tread edge; key at camera yaw 0.
  for(const [id,x,y,z,dx,dz] of [['S9',-207.36,3.73,310.35,0,1],['S9',-207.36,3.73,310.35,-1,0],['S8',-222.37,3.73,246.68,1,0],['S2',-261.75,3.59,255.45,1,0]]){
    const t=p.ctx.b.pend.terraces.find(q=>q.id===id+'_lower'),c=Math.cos(t.frame.th),s=Math.sin(t.frame.th),d=(x-t.frame.ox)*s+(z-t.frame.oz)*c,start={...at(t,.004,d),y};
    start.y=p.ctx.surfaceY(start.x,start.z,y);assert.ok(Math.abs(start.y-y)<.01,id);
    const moved=collision=>{p.ctx.world.landmarkCollision=collision?lc:null;try{p.host.place(start);const e=p.host.walk(dx,dz,2);return Math.hypot(e.x-start.x,e.z-start.z);}finally{p.ctx.world.landmarkCollision=lc;}};
    assert.ok(blockers(p.ctx,lc,start,{x:dx,z:dz}).xz.includes('CLIFF'),id);
    // NQCOLLIDE8 task 2(b): S8/S9 advance; S2 retains its original oracle after the touch comparison.
    if(id==='S2')assert.equal(moved(true),moved(false),id);else assert.ok(moved(true)>.5&&moved(false)>.5,id+' must advance with and without player solids');
  }
});
