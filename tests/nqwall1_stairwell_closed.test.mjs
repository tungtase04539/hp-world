await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {fileURLToPath}=await import('node:url');
const {buildLayout}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {basis,uv,at,centre}=await import('../js/lm/thptnq_geometry.js');
const {canonical,digest}=await import('../tools/qa/integ2/census.mjs');

// WALLGAME: independently measured on the task's live hotfix base
// STAIRCAM1: totals/collision updated against pinned 74882c498 after NQLINK1;
// NQLINK1 added junction stairs; walking/positions measured on that same base.
// STAIRCAM1 preserves every base walking vertex, normal and triangle position.
// These are production collision/terrace records and emitted walking faces,
// not source hashes or counts inferred from the replacement implementation.
const BASE={
  // INTEG2: the reference is the integration parent 5ee1c77d7 (A+B+NQROOF1): 9445/24339 triangles and the
  // tests/nqfinal_junctions collision pin measured there (02467107…). 74882c498 alone was 8898/23708, b89a70b2….
  // INTEG2 with NQWIN2: the stair-free replay of the final module (STAIRCAM1 module delta 5ee1c77d7..9f8de9a4b reverse-applied)
  // measured 12204/31493 before the INTEG2 window fixes (12439/31866 after them) and the same collision 02467107…; without windows the parent 5ee1c77d7 measured 9445/24339.
  triangles:{1:15600,3:35273}, // final window build: 12559/32238 minus STAIRCAM1's 120/372 (stair-free replay re-measured)
  collision:'93b923d243fd05c3c75603e03012c781f2616896fe021a714f819c2a4370f55c', // owner 20/11: D6 corridor section and central stair + NQPASS1 WC passage (D6CORE1 base lacked it: 16b9d14e→93b923d2); INTEG2 1e-5 census.
  walking:{1:'771a18df399044c7b5d7dd42b11857bf93897b9a765305f765c782ee4c1ddaca',3:'389a5bf9409962e9458c2022db2b0a5b8bb2f5155e389d81dcd017ebd2a22d7f'},
  positions:{1:'0bbb53a6f773dcc34d6c31e8f050896c2cf4ffbd8c50420d94c3d4642e095450',3:'c646bf2cbe93da60c0d49b4531a171e0a3406a026ac14443aab7e61533534dfe'},
};
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const axis=(a,b,spacing=.45)=>{
  const n=Math.max(1,Math.ceil((b-a)/spacing));
  return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
};
const terracePoint=(t,u,d,y)=>[
  t.frame.ox+u*Math.cos(t.frame.th)+d*Math.sin(t.frame.th),y,
  t.frame.oz-u*Math.sin(t.frame.th)+d*Math.cos(t.frame.th),
];

function hallAudit(b,id){
  const T=b.T,E=b.info.campus.elements,q=E[id],host=E[id==='S9'?'D8':'D7'],Y=b.k.F.y0;
  let f=basis(...host.yard_face);
  if(uv(f,centre(host.poly))[1]>0)f=basis(...host.yard_face.slice().reverse());
  const P=q.poly.map(p=>uv(f,p));
  const u0=Math.min(...P.map(p=>p[0])),u1=Math.max(...P.map(p=>p[0]));
  const v0=Math.min(...P.map(p=>p[1])),v1=Math.max(...P.map(p=>p[1]));
  const top=host.eave-.22,um=(u0+u1)/2;
  const point=(u,y,v)=>{const p=at(f,u,v);return [p[0],Y+y,p[1]];};

  // Test the emitted campus triangles, with the actual material's culling.
  // The broad phase includes intersecting host walls, windows and doors; no
  // neighbour/terrain geometry can count as a campus enclosure witness.
  const triangles=[];
  for(const [key,bb]of b.buffers){
    const material=b.pend.builders[0].custom.get(bb.mk)?.m;
    for(let j=0;j<bb.i.length;j+=3){
      const ps=bb.i.slice(j,j+3).map(i=>bb.p.slice(i*3,i*3+3));
      const local=ps.map(p=>uv(f,[p[0],p[2]]));
      if(Math.max(...local.map(p=>p[0]))<u0-.4||Math.min(...local.map(p=>p[0]))>u1+.4||
         Math.max(...local.map(p=>p[1]))<v0-.4||Math.min(...local.map(p=>p[1]))>v1+.5)continue;
      triangles.push({p:ps.map(p=>new T.Vector3(...p)),double:material?.side===T.DoubleSide,key,index:j});
    }
  }
  const ray=new T.Ray(),end=new T.Vector3(),hit=new T.Vector3();
  const crosses=(origin,target)=>{
    ray.origin.fromArray(origin);end.fromArray(target);
    const length=end.distanceTo(ray.origin);
    ray.direction.copy(end).sub(ray.origin).normalize();
    return triangles.some(t=>{
      if(!ray.intersectTriangle(...t.p,!t.double,hit))return false;
      const d=hit.distanceTo(ray.origin);
      return d>.005&&d<length+.003;
    });
  };
  const eyes=[];
  for(const u of [u0+.4,um,u1-.4])for(const v of [v1+1,v1+3])
    for(const y of [1.2,1.7,host.upperFloor+1.7])eyes.push({kind:'yard',p:point(u,y,v)});
  for(const t of b.pend.terraces.filter(t=>t.id.startsWith(id+'_')))
    for(const r of t.rows)for(const u of [t.u0+.3,(t.u0+t.u1)/2,t.u1-.3])
      for(const dy of [1.2,1.7])eyes.push({kind:t.id,p:terracePoint(t,u,(r.d0+r.d1)/2,r.y+dy)});
  for(const u of [u0+.3,um,u1-.3])for(const v of [v1+.15,v1+1])
    eyes.push({kind:'veranda',p:point(u,host.upperFloor+1.7,v)});

  // Boundary grids include the 5 mm corner strips missed by a centre ray.
  // Front access remains open. S2's surveyed ground passage is the sole rear
  // portal; its lintel and jambs are still sampled, with no arbitrary masks.
  const targets=[];
  for(const y of axis(.09,top-.03)){
    for(const u of axis(u0+.005,u1-.005)){
      if(id==='S2'&&u>um-.08&&u<u1-.12&&y<2.3)continue;
      targets.push({face:y<.45?'back-plinth':'back',p:point(u,y,v0-.03)});
    }
    for(const v of axis(v0+.005,v1-.005))
      for(const [face,u]of [['left',u0-.03],['right',u1+.03]])
        targets.push({face:y<.45?face+'-plinth':face,p:point(u,y,v)});
  }
  for(const u of axis(u0+.005,u1-.005))for(const v of axis(v0+.005,v1-.005))
    targets.push({face:'ceiling',p:point(u,top+.03,v)});

  const counts={},examples=[];
  for(const eye of eyes)for(const target of targets){
    const row=counts[target.face]??={rays:0,leaks:0};row.rays++;
    if(!crosses(eye.p,target.p)){
      row.leaks++;
      if(examples.filter(x=>x.face===target.face).length<2)
        examples.push({face:target.face,eye,target:target.p});
    }
  }
  // A wall farther away must not conceal an upward-facing flight soffit.
  // Probe immediately below the analytic slab, separately from envelope rays.
  const soffits=[];
  for(const t of b.pend.terraces.filter(t=>t.id===id+'_lower'||t.id===id+'_upper')){
    const first=t.rows[0],last=t.rows.at(-1),rise=(last.y-first.y)/(t.rows.length-1),y0=first.y-rise;
    for(const fraction of [.15,.35,.55,.75,.95])for(const lateral of [.1,.5,.9]){
      const u=t.u0+(t.u1-t.u0)*lateral,d=first.d0+(last.d1-first.d0)*fraction;
      const y=y0+(last.y-y0)*fraction-.16;
      soffits.push({flight:t.id,fraction,lateral,closed:crosses(terracePoint(t,u,d,y-.12),terracePoint(t,u,d,y+.025))});
    }
    for(const r of t.rows){
      const u=(t.u0+t.u1)/2,y=r.y-rise/2;
      soffits.push({flight:t.id+'-riser',d:r.d0,closed:crosses(
        terracePoint(t,u,r.d0-.035,y),terracePoint(t,u,r.d0+.035,y))});
    }
    for(const r of t.rows)for(const side of [-1,1]){
      const u=side<0?t.u0:t.u1,d=(r.d0+r.d1)/2,y=r.y-.025;
      soffits.push({flight:t.id+'-side',side,d,closed:crosses(
        terracePoint(t,u+side*.035,d,y),terracePoint(t,u-side*.035,d,y))});
    }
  }
  const landing=b.pend.terraces.find(t=>t.id===id+'_landing');
  for(const lateral of [.1,.5,.9])for(const fraction of [.1,.5,.9]){
    const r=landing.rows[0],u=landing.u0+(landing.u1-landing.u0)*lateral,d=r.d0+(r.d1-r.d0)*fraction,y=r.y-.16;
    soffits.push({flight:landing.id,fraction,lateral,closed:crosses(terracePoint(landing,u,d,y-.12),terracePoint(landing,u,d,y+.025))});
  }
  const portals=[];
  for(const u of [(u0+um)/2,(um+u1)/2])for(const y of [1.7,host.upperFloor+1.7])
    portals.push({side:'front',u,y,blocked:crosses(point(u,y,v1+.12),point(u,y,v1-.12))});
  if(id==='S2')for(const y of [.4,1.2,Math.min(2.3,landing.rows[0].y-Y-.16)-.02]){
    const u=(um-.08+u1-.12)/2;
    portals.push({side:'rear-passage',u,y,blocked:crosses(point(u,y,v0+.1),point(u,y,v0-.3))});
  }
  return {id,eyes:eyes.length,targets:targets.length,counts,soffits,portals,examples};
}

if(!process.env.WALLGAME_CHILD){
  for(const tier of [1,3])test(`WALLGAME closed stair halls and unchanged movement T${tier}`,()=>{
    const env={...process.env,HP_TIER:String(tier),WALLGAME_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,[...process.execArgv,'--test',fileURLToPath(import.meta.url)],
      {env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildLayout(),C=b.info.campus,tier=b.k.tier;
  const halls=Object.values(C.elements).filter(q=>q.kind==='stair').map(q=>hallAudit(b,q.id));
  for(const hall of halls)test(`${hall.id}: yard, every tread, landings and veranda cannot see through masonry`,()=>{
    console.log('WALLGAME_RAYS '+JSON.stringify({tier,...hall,examples:undefined,soffits:{rays:hall.soffits.length,leaks:hall.soffits.filter(s=>!s.closed).length}}));
    assert.ok(hall.eyes>=170&&hall.targets>=800);
    assert.equal(Object.values(hall.counts).reduce((n,r)=>n+r.leaks,0),0,JSON.stringify(hall.examples));
    assert.deepEqual(hall.soffits.filter(s=>!s.closed),[],'each flight has a downward-facing soffit');
    assert.deepEqual(hall.portals.filter(p=>p.blocked),[],'real veranda doors and S2 passage remain visibly open');
  });
  test('all enclosed stair elements are covered; stairs, collision and camera volumes retain the base bytes',()=>{
    assert.deepEqual(halls.map(h=>h.id).sort(),['S2','S8','S9']);
    // STAIRCAM1: NQLINK1 is already in pinned base 74882c498; strip only the new camera payload.
    const prior=structuredClone(b.pend.terraces);for(const t of prior){delete t.stairCameras;if(t.walls)t.walls=t.walls.filter(w=>!w.stairHall);}
    assert.equal(b.pend.terraces.flatMap(t=>t.walls??[]).filter(w=>w.stairHall).length,8,'six original and two D6 side walls stop camera booms');
    assert.equal(digest(canonical({solids:b.pend.solids,colliders:b.pend.colliders,terraces:prior,stairs:C.stairs})),BASE.collision);
    // owner 20/11: D6 corridor section and central stair. Preserve every old
    // stair face exactly; new D6 flights have their own walking/shell regressions.
    const all=C.features.filter(f=>['stair','landing'].includes(f.kind)&&!f.id.startsWith('D6_')).map(f=>({id:f.id,faces:f.ranges.flatMap(r=>{
      const q=b.buffers.get(r.key),out=[];
      for(let j=r.start;j<r.start+r.count;j+=3)out.push(q.i.slice(j,j+3).map(i=>({p:q.p.slice(i*3,i*3+3),n:q.n.slice(i*3,i*3+3)})));
      return out;
    })}));
    const walking=all.map(f=>({id:f.id,faces:f.faces.filter(t=>t.every(v=>v.n[1]>.99))}));
    // Riser winding is corrected, but every triangle position stays fixed.
    // Canonicalise winding and sub-nanometre interpolation roundoff only.
    const order=(a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b));
    const positions=all.map(f=>({id:f.id,faces:f.faces.map(t=>t.map(v=>v.p.map(v=>+v.toFixed(8))).sort(order)).sort(order)}));
    assert.equal(sha(walking),BASE.walking[tier],'walking tops retain every vertex and normal');
    assert.equal(sha(positions),BASE.positions[tier],'all stair triangle positions retain the base geometry');
  });
  test('complete enclosures fit the owner triangle allowance and retain six material calls',()=>{
    const total=[...b.buffers.values()].reduce((n,buf)=>n+buf.i.length/3,0),added=total-BASE.triangles[tier]-(tier===1?-1004:-1312); // NQROOMS3 (owner 20/11): one interior volume per room, campus -1004 T1 / -1312 T3; stair-hall enclosure share unchanged.
    console.log('WALLGAME_TRIANGLES '+JSON.stringify({tier,base:BASE.triangles[tier],total,added}));
    assert.ok(added>=0&&added<=(tier===1?160:400));assert.equal(added,tier===1?120:372);assert.equal(b.buffers.size,8); // +1 NQWIN2 opening atlas; // INTEG2: NQFENCE1's private inward boundary material is the seventh call; STAIRCAM1 adds none.
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
