await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const {prepare,nonCampusTrace,movementHost}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {dropEdgeChecks}=await import('../tools/qa/nqcampus/collision_edge_checks.mjs');
const {blockers,naturalRun}=await import('../tools/qa/nqcampus/collision_natural_stairs.mjs');
const fp=await import(pathToFileURL(path.join(root,'js/footprints.js'))),p=await prepare(root);

test('NQCOLLIDE8 the natural up key advances at the reported S9 inner tread edge',()=>{
  const start={x:-207.36,y:3.73,z:310.35};p.host.place(start);
  const end=p.host.walk(0,1,.5);
  assert.ok(Math.hypot(end.x-start.x,end.z-start.z)>.9,JSON.stringify({start,end}));
  assert.ok(end.y>=4.06,JSON.stringify(end));
  assert.equal(fs.readFileSync(path.join(root,'js/main.js'),'utf8').split('\n').length-1,1798);
});

test('NQCOLLIDE8 U-turn sideways intent slides to the landing while the slot itself stays blocked',()=>{
  for(const [stair,start,dx] of [
    ['S9',{x:-207.45180451232704,y:4.237083333333333,z:311.2485642437256},1],
    ['S8',{x:-222.28829541595962,y:4.237083333333333,z:245.7482726088679},-1],
  ]){
    const t=p.ctx.world.decks.terraces.find(t=>t.id===stair+'_upper');
    const d=(start.x-t.frame.ox)*Math.sin(t.frame.th)+(start.z-t.frame.oz)*Math.cos(t.frame.th);
    assert.ok(d>0&&d<.18,'still on the first upper-flight tread, before the landing');
    assert.ok(blockers(p.ctx,p.ctx.world.landmarkCollision,start,{x:dx,z:0}).xz.includes('CLIFF'));
    p.host.place(start);assert.equal(p.host.tryMove(start.x+dx*.05,start.z),false);
    const end=p.host.walk(dx,0,2);
    assert.ok(Math.hypot(end.x-start.x,end.z-start.z)>1,stair+JSON.stringify(end));
    assert.ok(Math.abs(end.y-4.065)<.01,stair+' remains on the landing');
  }
});

test('NQCOLLIDE8 fallback measurably improves seeded climbs without rescues',()=>{
  for(const stair of ['S8','S9'])for(const camera of ['fixed','follow']){
    let completed=0;
    for(let seed=1;seed<=30;seed++){
      const r=naturalRun(p,{stair,camera,seed});completed+=r.reached;assert.equal(r.rescues,0);
    }
    assert.ok(completed>=29,`${stair}/${camera}: ${completed}/30`);
  }
});

test('NQCOLLIDE8 S2 retains baseline movement even where a projected slide could advance',()=>{
  const t=p.ctx.world.decks.terraces.find(t=>t.id==='S2_lower'),c=Math.cos(t.frame.th),s=Math.sin(t.frame.th);
  const d=(-261.75-t.frame.ox)*s+(255.45-t.frame.oz)*c;
  const start={x:t.frame.ox+.004*c+d*s,z:t.frame.oz-.004*s+d*c,y:3.59};start.y=p.ctx.surfaceY(start.x,start.z,start.y);
  assert.ok(blockers(p.ctx,p.ctx.world.landmarkCollision,start,{x:1,z:0}).xz.includes('CLIFF'));
  let checked=0;const q={...start};
  assert.equal(fp.campusEdgeSlide(p.ctx.world)(q,q.x+.05,q.z,()=>{checked++;return true;},p.ctx.surfaceY),false);
  assert.equal(checked,0);assert.deepEqual(q,start);
});

test('NQCOLLIDE8 every authored drop edge resists walking and running, including both slots and upper verandas',()=>{
  const proof=dropEdgeChecks(p);
  assert.deepEqual(proof.failures,[],JSON.stringify(proof.failures.slice(0,2)));
  for(const id of ['S8_lower','S8_upper','S9_lower','S9_upper','D7_veranda_1','D8_veranda_1','D6_upper_floor'])
    // owner 20/11: D6 corridor section and central stair; the slab now has a void and multiple polygons.
    assert.ok(proof.rows.some(q=>q.id===id||id==='D6_upper_floor'&&q.id.startsWith(id+'_')),id+' sampled');
});

test('NQCOLLIDE8 projection requires the guard callback, stays in campus and handles late plans',()=>{
  assert.equal(typeof fp.campusEdgeSlide,'function');
  const start={x:-207.36,y:3.734166666666667,z:310.35},slide=fp.campusEdgeSlide(p.ctx.world);
  const refused={...start};let guards=0;
  assert.equal(slide(refused,refused.x,refused.z+.05,()=>{guards++;return false;},p.ctx.surfaceY),false);
  assert.ok(guards>0,'must run the production guard callback');assert.deepEqual(refused,start);
  const outside={x:100,y:6,z:100};let checked=0;
  assert.equal(slide(outside,100,100.05,()=>{checked++;return true;},()=>6),false);
  assert.equal(checked,0);assert.deepEqual(outside,{x:100,y:6,z:100});
  const emptyWorld={decks:{terraces:[]}},late=fp.campusEdgeSlide(emptyWorld),q={...start};
  assert.equal(late(q,q.x,q.z+.05,()=>true,p.ctx.surfaceY),false);
  emptyWorld.decks=p.ctx.world.decks;
  assert.equal(late(q,q.x,q.z+.05,()=>true,p.ctx.surfaceY),true,'plans may arrive after world creation');
});

test('NQCOLLIDE8 production guards remain effective on second and third floor support fixtures',()=>{
  assert.equal(typeof fp.campusEdgeSlide,'function');
  // The authored campus has no third-floor veranda; duplicate its rotated support at 10.18 m.
  const t0=p.ctx.world.decks.terraces.find(t=>t.id==='S9_lower'),scope=p.ctx.world.decks.terraces.find(t=>t.playerCollisionRing).playerCollisionRing;
  const c=Math.cos(t0.frame.th),s=Math.sin(t0.frame.th),at=(u,d)=>[t0.frame.ox+u*c+d*s,t0.frame.oz-u*s+d*c];
  const local=(x,z)=>({u:(x-t0.frame.ox)*c-(z-t0.frame.oz)*s,d:(x-t0.frame.ox)*s+(z-t0.frame.oz)*c});
  for(const height of [6.13,10.18])for(const guard of ['wall','water','drop','parapet']){
    const t={...t0,rows:[{d0:0,d1:4.6,y:height}],playerCollisionRing:scope,
      playerSolids:guard==='wall'?[{id:'fixture_wall',ring:[at(-1,3.98),at(2,3.98),at(2,4.2),at(-1,4.2)],y0:height-.01,y1:height+2}]:[]};
    const surface=(x,z)=>{const {u,d}=local(x,z);return u<0||u>t.u1||d<0||d>4.6?2.08:d>=3.98&&guard==='water'?.1:d>=3.98&&guard==='drop'?2.08:height;};
    let parapetChecks=0;
    const world={decks:{terraces:[t],yAt:surface,pushOutBelow(){},crossesParapet(x,z,nx,nz){parapetChecks++;return guard==='parapet'&&local(nx,nz).d>=3.98;}}};
    world.landmarkCollision=fp.playerVolumeIndex(world);world.campusEdgeSlide=fp.campusEdgeSlide(world);
    const host=movementHost({root,THREE:p.ctx.THREE,world,surfaceY:surface,b:{pend:{solids:[],colliders:[],plants:[]}}});
    const [x,z]=at(.003,3.5),start={x,z,y:height};assert.deepEqual(world.landmarkCollision.hits(start,.45),[]);
    host.place(start);const end=host.walk(0,1,2);
    assert.ok(local(end.x,end.z).d<3.98,`${height}/${guard}: crossed refused boundary`);
    assert.equal(end.y,height,`${height}/${guard}: left support`);
    if(guard==='parapet')assert.ok(parapetChecks>0);
  }
});

test('NQCOLLIDE8 street, raised-deck parapet and low-slab traces are unchanged',async()=>{
  // Full 320-frame trace hashes from pinned live base 52eebdffc5a0eec4a7496607cb772627a83fb97c.
  const expected={street:'a62147a7741e00ec39aad5184383b8cceeb8fd5ccf77fc0f5ea905e31dea35ec',raised_deck:'70729503231fbc085f55aa1d7f0e6544b354c1983a9d779b993709eec6913544',low_slab:'990af8714619806f199aa26a1898fc40ec838ff9028791d4ea6af48b8c4621b8'};
  for(const r of await nonCampusTrace(root)){assert.equal(r.frames,320);assert.equal(r.sha256,expected[r.id]);}
});

test('NQCOLLIDE8 a running projection cannot bridge a narrow unsupported interval',()=>{
  assert.equal(typeof fp.campusEdgeSlide,'function');
  const original=p.ctx.world.decks.terraces.find(t=>t.id==='S9_lower'),t={...original,rows:[{d0:0,d1:4.6,y:6.13}]};
  const c=Math.cos(t.frame.th),s=Math.sin(t.frame.th),at=(u,d)=>({x:t.frame.ox+u*c+d*s,z:t.frame.oz-u*s+d*c,y:6.13});
  const local=(x,z)=>({u:(x-t.frame.ox)*c-(z-t.frame.oz)*s,d:(x-t.frame.ox)*s+(z-t.frame.oz)*c});
  const scope=p.ctx.world.decks.terraces.find(t=>t.playerCollisionRing).playerCollisionRing;
  const slide=fp.campusEdgeSlide({decks:{terraces:[{...t,playerCollisionRing:scope}]}}),start=at(.003,3.5),q={...start};
  const surface=(x,z)=>{const {u,d}=local(x,z);return u>=0&&!(d>3.61&&d<3.70)?6.13:2.08;};
  assert.equal(surface(start.x,start.z+.35),2.08,'original diagonal crosses the side');
  const end=at(.003,3.5+c*.35);assert.equal(surface(end.x,end.z),6.13,'projected endpoint is supported');
  assert.equal(slide(q,q.x,q.z+.35,(x,z)=>surface(x,z)>=6.13-1.2,surface),false);
  assert.deepEqual(q,start,'the unsupported interior prevents the whole projected move');
});
