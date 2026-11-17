await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync,existsSync}=await import('node:fs');
const {inflateRawSync}=await import('node:zlib');
const subjectURL=new URL('../js/shared/match4v4/field.js',import.meta.url);
const subject=async()=>{
  assert.ok(existsSync(subjectURL),'Task 1 requires the new shared field.js; the pinned BASE has no 4v4 layout');
  return import(subjectURL.href);
};
const near=(a,b,message='',epsilon=1e-8)=>assert.ok(Math.abs(a-b)<epsilon,`${message}: ${a} != ${b}`);
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const fixture=JSON.parse(read('tests/fixtures/ltstada/stadium_osm.json'));
const survey=fixture.game_xz.find(p=>p.id===242712123).xz.slice(0,4);
const {landOk,inStandZone}=await import('../js/shared/move.js');
const {exteriorPlan}=await import('../js/lm/lachtray_exterior.js');
const points=(value,out=[])=>{
  if(value&&typeof value==='object'){
    if(Number.isFinite(value.x)&&Number.isFinite(value.z))out.push(value);
    for(const child of Object.values(value))points(child,out);
  }
  return out;
};
let built;
async function stadium(){
  if(built)return built;
  const {makeCtx,TARGETS}=await import('../js/lm/index.js');
  const {default:module}=await import('../js/lm/svd_lachtray.js');
  const {makeDeckIndex}=await import('../js/bridges.js');
  const {groundHeightNoDeck}=await import('../js/terrain.js');
  const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);
  module.build(k);const decks=makeDeckIndex([]);for(const t of pend.terraces)decks.addTerrace(t);
  const {distanceToPolygon}=await import('../tools/qa/ltstadext/audit.mjs');
  const free=p=>{
    const q={...p,y:2};decks.pushOutBelow(q,.45);
    return landOk(p.x,p.z)&&Math.hypot(q.x-p.x,q.z-p.z)<.002&&pend.solids.every(s=>distanceToPolygon(p.x,p.z,s.ring)>.45);
  };
  return built={k,pend,decks,free};
}

test('LT4V4A0 FIELD and both coordinate transforms match the existing exterior exactly',async()=>{
  const {FIELD,toWorld,toField}=await subject();
  const literal=read('js/lm/lachtray_exterior.js').match(/^const FIELD = (\{[^\n]+\});$/m);
  assert.ok(literal);assert.deepEqual(FIELD,Function('return ('+literal[1]+')')());
  assert.match(read('js/shared/match4v4/field.js'),/export const FIELD/);
  assert.doesNotMatch(read('js/shared/match4v4/field.js'),/\bimport\s|\bdocument\b|\bwindow\b|node:|\bTHREE\b/);
  for(let u=-105;u<=105;u+=7.5)for(let d=-70;d<=150;d+=11){
    const p=toWorld(u,d),q=toField(p.x,p.z);near(q.u,u,'u round trip');near(q.d,d,'d round trip');
    near(p.x,FIELD.x+Math.cos(FIELD.th)*u+Math.sin(FIELD.th)*d,'exterior x');
    near(p.z,FIELD.z-Math.sin(FIELD.th)*u+Math.cos(FIELD.th)*d,'exterior z');
  }
});

test('LT4V4A0 PITCH measures the drawn soccer survey, and samples the actual TURF raster',async()=>{
  const {PITCH,toWorld}=await subject();
  assert.deepEqual(PITCH.ring,survey);assert.equal(PITCH.osmWay,242712123);
  const lengths=survey.map((a,i)=>Math.hypot(a[0]-survey[(i+1)%4][0],a[1]-survey[(i+1)%4][1]));
  near(PITCH.halfLength,(lengths[0]+lengths[2])/4,'survey half length');
  near(PITCH.halfWidth,(lengths[1]+lengths[3])/4,'survey half width');
  const {LU_META,LU_CLS}=await import('../js/landuse_data.js');
  const data=inflateRawSync(Buffer.from(LU_CLS,'base64')),n=LU_META.n;
  assert.equal(data.length,n*n);
  for(let j=1;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;data[k]=(data[k]+data[k-n])&255;}
  for(const u of [-40,-20,0,20,40])for(const d of [-20,0,20]){
    const p=toWorld(u,d),i=Math.floor((p.x-LU_META.x0)/LU_META.res),j=Math.floor((p.z-LU_META.z0)/LU_META.res);
    assert.equal(data[j*n+i],LU_META.classes.TURF,`drawn ground ${u},${d}`);
  }
  assert.equal(PITCH.rasterResolution,LU_META.res);
});

test('LT4V4A0 eight indexed seats reuse real chairs, captains nearest the tunnel; board clears entrances',async()=>{
  const {DUGOUTS,NOTICEBOARD,FIELD}=await subject(),plan=exteriorPlan();
  assert.deepEqual(DUGOUTS.map(d=>[d.u,d.d,d.length,d.depth]),plan.dugouts.map(d=>[d.u,d.d,d.length,d.depth]));
  assert.deepEqual(DUGOUTS.flatMap(d=>d.seats.map(s=>s.index)),[0,1,2,3,4,5,6,7]);
  for(const d of DUGOUTS){
    assert.equal(d.seats.length,4);assert.equal(d.seats[0].captain,true);
    for(const s of d.seats){
      assert.equal(s.team,d.team);assert.equal(s.captain,s.seat===0);
      assert.ok(Math.abs(s.u-d.u)+.39<=d.length/2);assert.ok(Math.abs(s.d-d.d)+.3<=d.depth/2);
      near((s.u-(d.u-4.3))/.95,Math.round((s.u-(d.u-4.3))/.95),'existing chair');
      assert.ok(Math.abs(s.u)>=Math.abs(d.seats[0].u));
    }
  }
  assert.ok(Math.abs(NOTICEBOARD.u)-NOTICEBOARD.width/2-plan.facade.tunnel.width/2>=1.5);
  for(const d of DUGOUTS)assert.ok(Math.abs(NOTICEBOARD.u-d.u)-NOTICEBOARD.width/2-d.length/2>=1.5);
  assert.ok(NOTICEBOARD.approach.d<NOTICEBOARD.d);near(NOTICEBOARD.yaw,FIELD.th+Math.PI,'board faces walkway');
});

test('LT4V4A0 two disjoint halves contain exact tug geometry, rope, win lines and 4 x 2 stand points',async()=>{
  const {SLOTS,TUG,PITCH,toField}=await subject();assert.equal(SLOTS.length,2);assert.equal(TUG.length,2);
  assert.deepEqual(SLOTS.map(s=>[s.u0,s.u1]),[[-PITCH.halfLength,0],[0,PITCH.halfLength]]);
  for(const [i,t]of TUG.entries()){
    assert.equal(t.centre.u,i===0?-26:26);assert.equal(t.centre.d,0);
    near(Math.hypot(t.rope.b.x-t.rope.a.x,t.rope.b.z-t.rope.a.z),16,'rope length');
    near(t.play.u1-t.play.u0,22,'tug length');near(t.play.d1-t.play.d0,8,'tug width');
    assert.deepEqual(t.lines.map(l=>toField(l.a.x,l.a.z).u-t.centre.u).map(x=>Math.round(x)),[-2,2]);
    assert.equal(t.teams.flat().length,8);
    for(const [team,seats]of t.teams.entries())for(const [seat,p]of seats.entries()){
      near(p.u,t.centre.u+(team===0?-1:1)*(3+1.3*seat),'tug stand spacing');near(p.d,0);
      assert.ok(p.u>=SLOTS[i].u0&&p.u<=SLOTS[i].u1);
    }
    assert.ok(t.play.u0>=SLOTS[i].u0&&t.play.u1<=SLOTS[i].u1);
  }
});

test('LT4V4A0 penalty goals, nets, areas, marks, arc, players and waiting points have the specified dimensions',async()=>{
  const {PENALTY,PITCH}=await subject();assert.equal(PENALTY.length,2);
  for(const [i,p]of PENALTY.entries()){
    near(p.goal.u,(i===0?-1:1)*PITCH.halfLength);near(p.goal.width,7.32);near(p.goal.height,2.44);near(p.goal.netDepth,2);
    near(p.area.u1-p.area.u0,16.5);near(p.area.d1-p.area.d0,40.32);
    near(p.goalArea.u1-p.goalArea.u0,5.5);near(p.goalArea.d1-p.goalArea.d0,18.32);
    near(Math.hypot(p.mark.x-p.goal.x,p.mark.z-p.goal.z),11);near(p.arc.radius,9.15);
    near(Math.sin(p.goal.yaw)*(p.mark.x-p.goal.x)+Math.cos(p.goal.yaw)*(p.mark.z-p.goal.z),11,'goal faces into the pitch');
    near(p.play.u1-p.play.u0,22.5);near(p.play.d1-p.play.d0,46.32);
    near(Math.abs(p.kicker.u-p.goal.u),11.8);near(Math.abs(p.keeper.u-p.goal.u),.2);
    assert.equal(p.waiting.length,6);assert.ok(p.waiting.every(w=>Math.abs(w.d)>p.play.d1));
    for(const n of p.goal.net)near(Math.abs(n.u-p.goal.u),2);
  }
});

test('LT4V4A0 every proposed point is on land, outside stand walls and at least 3 m from existing interactions',async()=>{
  const f=await subject(),all=points([f.DUGOUTS,f.NOTICEBOARD,f.SLOTS,f.TUG,f.PENALTY,f.EXIT,f.CAMERAS]);
  const {LIFE_POINTS}=await import('../js/shared/life.js');
  const {KITE_FIELDS}=await import('../js/shared/life2.js');
  const {BENCHES}=await import('../js/shared/benches.js');
  const {quest3PublicPoints}=await import('../server/src/game/quest3_world.js');
  const {questNpcPublicPoints}=await import('../js/quest_mapbridge.js');
  const {STORY2_POINTS}=await import('../js/shared/story2.js');
  const anchors=JSON.parse(read('content/v2/npc80/anchors.json')).points;
  const landmarkPoints=Object.fromEntries(quest3PublicPoints().map(p=>[p.id,p]));
  const npcs=questNpcPublicPoints(JSON.parse(read('content/dot3q/npcs.json')).npcs,landmarkPoints);
  const interactions=[...LIFE_POINTS,...KITE_FIELDS,...BENCHES,...Object.values(landmarkPoints),...Object.values(npcs),...Object.values(anchors),...Object.values(STORY2_POINTS)];
  let minimum=Infinity,nearest;
  for(const p of all){
    assert.equal(landOk(p.x,p.z),true,JSON.stringify(p));assert.equal(inStandZone(p.x,p.z),null,JSON.stringify(p));
    const q=f.toWorld(p.u,p.d);near(q.x,p.x);near(q.z,p.z);
    for(const other of interactions){const distance=Math.hypot(p.x-other.x,p.z-other.z);if(distance<minimum){minimum=distance;nearest={p,other};}assert.ok(distance>=3,JSON.stringify({p,other,distance}));}
  }
  assert.ok(all.length>100);console.log('LT4V4A0_CLEARANCE '+JSON.stringify({points:all.length,interactions:interactions.length,minimum,nearest}));
  assert.equal(f.SPECTATOR_R,115);assert.equal(f.EXIT.length,2);
  for(const c of f.CAMERAS){
    assert.equal(c.tug.eye.d,47);assert.equal(c.penalty.side.eye.d,47);assert.ok(c.tug.eye.y>2);
    for(const a of [c.tug,c.penalty.side,c.penalty.behind]){
      const dx=a.target.x-a.eye.x,dz=a.target.z-a.eye.z;
      near(Math.sin(a.eye.yaw)*dx+Math.cos(a.eye.yaw)*dz,Math.hypot(dx,dz),'camera bearing points at target');
    }
  }
  const frozen=value=>{if(value&&typeof value==='object'){assert.equal(Object.isFrozen(value),true);for(const v of Object.values(value))frozen(v);}};
  for(const key of ['FIELD','PITCH','DUGOUTS','NOTICEBOARD','SLOTS','TUG','PENALTY','EXIT','CAMERAS'])frozen(f[key]);
});

test('LT4V4A0 on-foot client collision graph reaches the tunnel mouth, all seats and board; real server validator accepts every step',async()=>{
  const f=await subject(),{free}=await stadium();
  const {Validator}=await import('../server/src/game/validate.js');const {MODE}=await import('../js/shared/constants.js');
  const step=.5,u0=-112,d0=-78,nu=449,nd=485,total=nu*nd;
  const index=p=>Math.round((p.d-d0)/step)*nu+Math.round((p.u-u0)/step);
  const point=i=>f.toWorld(u0+i%nu*step,d0+Math.floor(i/nu)*step);
  function routes(start,targets){
    const states=new Uint8Array(total),parent=new Int32Array(total).fill(-1),queue=new Int32Array(total);
    const first=index(start),left=new Set(targets.map(index));let head=0,tail=1;queue[0]=first;states[first]=1;
    while(head<tail&&left.size){const at=queue[head++];left.delete(at);const x=at%nu,z=Math.floor(at/nu);
      for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<0||nx>=nu||nz<0||nz>=nd)continue;const n=nz*nu+nx;if(states[n])continue;states[n]=free(point(n))?1:2;if(states[n]===1){parent[n]=at;queue[tail++]=n;}}
    }
    return targets.map(target=>{const last=index(target);assert.equal(states[last],1,'client collision route disconnected: '+JSON.stringify(target));const path=[];
      for(let at=last;at>=0;at=parent[at]){path.push(point(at));if(at===first)break;}return path.reverse();});
  }
  const [gx,gz]=exteriorPlan().gate.centre,gate=f.toField(gx,gz),tunnel={u:0,d:46};
  assert.ok(free({x:gx,z:gz}),'main gate is a free on-foot start');
  for(const p of [...f.DUGOUTS.flatMap(d=>d.seats),f.NOTICEBOARD.approach,...f.EXIT])assert.ok(free(p),'exact destination, before grid rounding: '+JSON.stringify(p));
  const [approach]=routes(gate,[tunnel]);
  const branches=routes(tunnel,[...f.DUGOUTS.flatMap(d=>d.seats),f.NOTICEBOARD.approach,...f.EXIT]);
  let steps=0;
  for(const branch of branches){const route=[...approach,...branch.slice(1)],v=new Validator();let now=1000;
    v.reset(route[0].x,route[0].z,MODE.WALK,now,false);
    for(const p of route.slice(1)){now+=130;const result=v.onState(now,p.x,p.z,MODE.WALK,now,true);assert.equal(result.accepted,true,JSON.stringify({p,result}));steps++;}
    assert.equal(v.pointsNow,0);
  }
  console.log('LT4V4A0_WALK '+JSON.stringify({step,radius:.45,steps,targets:branches.length,viaTunnelMouth:true,note:'Graph can go around W; physical through-tunnel contract is a separate gate below.'}));
});

// D4 (17/11): the owner accepts the physical detour; no stadium art is changed.
async function detourRoutes(targets){
  const f=await subject(),{free}=await stadium(),{Validator}=await import('../server/src/game/validate.js');
  const {MODE}=await import('../js/shared/constants.js');
  const [gx,gz]=exteriorPlan().gate.centre,start=f.toField(gx,gz),step=.5,u0=-112,d0=-78,nu=449,nd=485;
  const idx=p=>Math.round((p.d-d0)/step)*nu+Math.round((p.u-u0)/step);
  const point=i=>f.toWorld(u0+i%nu*step,d0+Math.floor(i/nu)*step);
  const parent=new Int32Array(nu*nd).fill(-1),seen=new Uint8Array(nu*nd),queue=[idx(start)],first=queue[0];seen[first]=1;
  const pending=new Set(targets.map(idx));
  for(let head=0;head<queue.length&&pending.size;head++){
    const i=queue[head];pending.delete(i);const u=i%nu,d=Math.floor(i/nu);
    for(const [du,dd]of [[1,0],[-1,0],[0,1],[0,-1]]){const a=u+du,b=d+dd,j=b*nu+a;
      if(a<0||a>=nu||b<0||b>=nd||seen[j])continue;seen[j]=2;
      if(free(point(j))){seen[j]=1;parent[j]=i;queue.push(j);}
    }
  }
  const lengths=[];
  for(const target of targets){
    assert.ok(free(target),'exact destination clear');assert.equal(seen[idx(target)],1,'detour reaches destination');
    const path=[];for(let i=idx(target);i>=0;i=parent[i]){path.push(point(i));if(i===first)break;}path.reverse();
    const v=new Validator();let now=1000;v.reset(path[0].x,path[0].z,MODE.WALK,now,false);
    for(const p of path.slice(1)){now+=130;assert.equal(v.onState(now,p.x,p.z,MODE.WALK,now,true).accepted,true);}
    assert.equal(v.pointsNow,0);lengths.push({u:target.u,d:target.d,metres:(path.length-1)*step});
  }
  console.log('LT4V4A_D4_DETOUR '+JSON.stringify(lengths));return lengths;
}
test('LT4V4A0 D4 main gate reaches every approved seat on foot around the W stand',async()=>{
  const f=await subject();assert.equal((await detourRoutes(f.DUGOUTS.flatMap(d=>d.seats))).length,8);
});

test('LT4V4A0 D4 main gate reaches the owner-approved right-side board by the walking detour',async()=>{
  const f=await subject();assert.equal(f.NOTICEBOARD.u,7);
  assert.deepEqual(f.DUGOUTS.map(d=>[d.id,d.u]),[['red',-23],['blue',23]]);
  const [route]=await detourRoutes([f.NOTICEBOARD.approach]);assert.ok(route.metres>0);
});
