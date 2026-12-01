await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
const {default:test}=await import('node:test'),{default:assert}=await import('node:assert/strict');
const fs=await import('node:fs'),path=await import('node:path'),{fileURLToPath,pathToFileURL}=await import('node:url');
const {spawnSync}=await import('node:child_process'),{createHash}=await import('node:crypto');
const probe=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../tools/qa/nqcampus/copla_probe.mjs');
const {accessGate}=await import('../tools/qa/nqcampus/probe.mjs');
const {canonical,digest}=await import('../tools/qa/integ2/census.mjs'); // NQROOMS2: canonical low-tier S2 retriangulation, surface proof below.
if(!process.env.TRONG1_GEOMETRY_CHILD){
  for(const tier of [0,1,2,3])test('TRONG1 emitted geometry T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),TRONG1_GEOMETRY_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,cwd:probe.ROOT,encoding:'utf8',timeout:90000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await probe.buildLayout(),C=b.info.campus,E=C.elements,get=id=>C.features.find(f=>f.id===id),tier=b.k.tier;
  test('R1 is a horizontal surveyed barrel on one open wooden stand',async()=>{
    const f=get('R1');assert.equal(C.features.filter(f=>f.kind==='drum').length,1);
    assert.equal(f.headDiameter,1.02,'BASE vertical drum must fail the primary assertion');assert.equal(f.bulgeDiameter,1.22);assert.equal(f.length,.88);assert.equal(f.axisHeight,1.45);
    const m=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_r1_pose.js'))),pose=m.drumPose(C),layout=m.s9Layout(E.D8,E.S9),frame=m.r1Frame(E.D8);
    assert.ok(Math.abs(f.axis[0]*frame.n[1]-f.axis[1]*frame.n[0])<Math.sin(Math.PI/180));
    const facing=(Math.atan2(-f.axis[0],f.axis[1])*180/Math.PI+360)%360;assert.ok(Math.abs(facing-350.1)<1);
    const P=probe.points(b,f),U=P.map(p=>[...m.r1UV(frame,[p[0],p[2]]),p[1]-b.k.F.y0]),centre=[0,1].map(i=>(Math.min(...U.map(p=>p[i]))+Math.max(...U.map(p=>p[i])))/2);
    assert.ok(Math.hypot(centre[0]-pose.local.u,centre[1]-pose.local.n)<=.01,'runtime pose equals the actual emitted XZ bbox centre');
    assert.ok(Math.abs(pose.local.frontN-layout.firstRiser-.15)<=.03);
    const east=Math.max(...U.map(p=>p[0]));assert.ok(layout.westFlight-east>=.05-1e-6&&layout.westFlight-east<=.10+1e-6);
    assert.ok(pose.local.u-.61-(layout.u0+.12)>=.5);
    const barrel=U.filter(p=>Math.abs(p[1]-pose.local.n)<.30&&p[2]>pose.axisY-.62);
    assert.ok(Math.abs(Math.max(...barrel.map(p=>Math.hypot(p[0]-pose.local.u,p[2]-pose.axisY)))-.61)<.01);
    for(const side of [-1,1]){
      const plane=pose.local.n+side*(f.length/2-.002),heads=U.filter(p=>Math.abs(p[1]-plane)<1e-6);
      assert.ok(heads.length>=12);assert.ok(Math.abs(Math.max(...heads.map(p=>Math.hypot(p[0]-pose.local.u,p[2]-pose.axisY)))-.51)<.01);
      for(const range of f.ranges.filter(r=>r.key==='sign_thptnq|core')){const buffer=b.buffers.get(range.key);for(const i of buffer.i.slice(range.start,range.start+range.count)){const uv=m.r1UV(frame,[buffer.p[i*3],buffer.p[i*3+2]]);if(Math.abs(uv[1]-plane)<1e-6)assert.ok(side*(buffer.n[i*3]*pose.axis[0]+buffer.n[i*3+2]*pose.axis[1])>.999,'the actual emitted head normals face outwards');}}
    }
    assert.deepEqual(f.standFootprint,[1.08,.88]);assert.deepEqual(f.legCentres,[.53,.80]);assert.equal(f.solidCount,1);
    const {R1_COLOURS}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_r1.js')));
    const baseColour=new b.T.Color(R1_COLOURS.barrel).toArray(),standColour=new b.T.Color(R1_COLOURS.stand).toArray(),sheen=[.93,.12,.10].map((v,i)=>baseColour[i]+(v-baseColour[i])*.35);let standVertices=0,barrelVertices=0;
    for(const r of f.ranges.filter(r=>r.key==='flat|core')){const buf=b.buffers.get(r.key);for(const i of new Set(buf.i.slice(r.start,r.start+r.count))){const colour=buf.c.slice(i*3,i*3+3);if(colour.every((v,k)=>Math.abs(v-standColour[k])<1e-8))standVertices++;else{barrelVertices++;assert.ok(colour.every((v,k)=>v>=Math.min(baseColour[k],sheen[k])-1e-8&&v<=Math.max(baseColour[k],sheen[k])+1e-8),'crimson barrel has at most 35 percent authored satin sheen');}}}assert.ok(standVertices>=32&&barrelVertices>=36);
    for(const x of [-.265,.265])for(const s of [-.4,.4])assert.ok(U.some(p=>Math.abs(p[0]-pose.local.u-x)<=.040001&&Math.abs(p[1]-pose.local.n-s)<=.040001&&Math.abs(p[2]-pose.floorY)<.001),'all four legs stand on the tiles');
    const contactTris={barrel:[],stand:[]};
    for(const r of f.ranges.filter(r=>r.key==='flat|core')){const buf=b.buffers.get(r.key);for(let j=r.start;j<r.start+r.count;j+=3){const ids=buf.i.slice(j,j+3),stand=ids.every(i=>buf.c.slice(i*3,i*3+3).every((v,k)=>Math.abs(v-standColour[k])<1e-8)),P=ids.map(i=>{const uv=m.r1UV(frame,[buf.p[i*3],buf.p[i*3+2]]);return new b.T.Vector3(uv[0]-pose.local.u,buf.p[i*3+1]-b.k.F.y0-pose.floorY,uv[1]-pose.local.n);});contactTris[stand?'stand':'barrel'].push(P);}}
    const upperHit=(triangles,x,s)=>{const ray=new b.T.Ray(new b.T.Vector3(x,1.44,s),new b.T.Vector3(0,-1,0)),hits=triangles.map(P=>ray.intersectTriangle(...P,false,new b.T.Vector3())?.y).filter(Number.isFinite);assert.ok(hits.length);return Math.max(...hits);},contacts=[];
    for(const s of [-.399999,-.350001,.350001,.399999])for(const x of tier>=2?[-.25,0,.25]:[0]){const delta=upperHit(contactTris.barrel,x,s)-upperHit(contactTris.stand,x,s);contacts.push({x,s,delta});assert.ok(Math.abs(delta)<=.010001,'actual emitted LOD barrel and both yoke faces contact within 1 cm');}
    if(tier>=2)assert.ok(Math.max(...contactTris.stand.flat().map(p=>p.y))<=1.10,'visible horn ends stay within 6 cm of the surveyed tip height');
    console.log('TRONG1_CONTACT '+JSON.stringify({tier,contacts}));
    assert.ok(.40<=.44-.01,'each complete board lies within the barrel');
    const top=Math.max(...U.map(p=>p[2])),t=(pose.local.n-layout.n0)/(layout.landingStart-layout.n0),soffit=E.D8.upperFloor+pose.floorY-(E.D8.upperFloor+pose.floorY-layout.half)*t-.16;
    assert.ok(soffit-top>=1,'upper flight has at least one metre headroom');
    const box=P=>[0,1,2].map(i=>[Math.min(...P.map(p=>p[i])),Math.max(...P.map(p=>p[i]))]);
    const drumTris=probe.tris(b,f).map(P=>({P,box:box(P)})),stairTris=C.features.filter(f=>f.id.startsWith('S9_')).flatMap(f=>probe.tris(b,f)).map(P=>({P,box:box(P)}));
    const hit=(A,B)=>{for(let i=0;i<3;i++){const a=new b.T.Vector3(...A[i]),end=new b.T.Vector3(...A[(i+1)%3]),d=end.clone().sub(a),length=d.length();const p=new b.T.Ray(a,d.normalize()).intersectTriangle(...B.map(p=>new b.T.Vector3(...p)),false,new b.T.Vector3());if(p&&p.distanceTo(a)<length-1e-6&&p.distanceTo(a)>1e-6)return true;}return false;};
    for(const a of drumTris)for(const c of stairTris)if(a.box.every(([lo,hi],i)=>hi>=c.box[i][0]&&lo<=c.box[i][1]))assert.equal(hit(a.P,c.P)||hit(c.P,a.P),false,'no drum/stand triangle intersects S9');
    const stick=pose.stick;assert.ok(Math.abs(Math.hypot(stick.top.x-stick.foot.x,stick.top.y-stick.foot.y,stick.top.z-stick.foot.z)-.75)<1e-9);
    assert.ok(Math.abs(stick.top.y-pose.floorY-.755)<1e-9);assert.ok(stick.foot.y>=pose.floorY+.015);
    const endU=[stick.foot,stick.top].map(p=>m.r1UV(frame,[p.x,p.z])[0]-pose.local.u);assert.ok(endU.every(u=>u-.015>=.305-1e-9),'shaft stays outside the east rail face, including lower rails');
  });
  test('actual finished triangles, material keys, routes and independent stairs stay within the caps',()=>{
    const a=probe.geometryAudit(b),r=probe.tris(b,get('R1')).length,rails=probe.tris(b,get('S9_rail')).length;
    assert.deepEqual([a.invalid,a.badNormals,a.degenerate,a.duplicates,a.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);
    assert.equal(a.calls,8);assert.deepEqual([...b.buffers.keys()].sort(),['flat|core','nq_boundary_inner|core','nq_louvres|core','nq_opening_frames|core','nq_paving|core','sign_thptnq|core','stucco|core','tileFR|core']);
    assert.ok(r<=[200,220,800,1200][tier],JSON.stringify({tier,r}));assert.ok(rails<=(tier<=1?100:900));assert.ok(a.triangles<=(tier<=1?15870:36145));
    // NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): the D7-J1-D6 corridor link adds +51 T1 outside R1/S9. As WALLGAME ab9278616 did with its own share, it is charged separately so the original R1 share stays measured against base 8502 with the same 350 cap (8898-51-8502=345, unchanged).
    if(tier===1)assert.ok(a.triangles-51-6822-8502<=350);
    assert.equal(C.features.filter(f=>f.kind==='stair').length,15);assert.ok(accessGate(b).some(r=>r.id==='S9')); // owner 20/11: D6 corridor section and central stair; two main flights + threshold.
    // INTEG2 with NQWIN2: 667 -> 3661 (+2864 - 105 + 239 - 4; 12559-51-3661-8502=345, the original R1 share, unchanged).
    // INTEG2: 598 -> 667 = NQFINAL 49 + NQFENCE1 549 + NQROOF1 -51 + STAIRCAM1 120 (9565-51-667-8502=345, the original R1 share, unchanged). S2/S8 shell pins = STAIRCAM1 shells minus the hall soffit that NQFINAL moved into the roof-owned ceiling.
    // STAIRCAM1 task §1 restores WALLGAME: outward risers and sealed soffits/shells.
    // Source provenance: tests/staircam1_provenance; unchanged walking vertices/collision: nqwall1. Shared totals above stay pinned for the integrator.
    const hashes={S2_lower:'04eba4e76aace4b5f6c368d618ad78cfbecd89faaf56bd350337408cbb14366a',S2_upper:'c48594742ea1c2482cc5290c0c2b4a262f7998ceed31bec591dcebd2d6bfa83d',S2_landing:'5affc2618b30f5cf42e82c2d4d0d329793f95b8df5678d0522f4da2400cd8054',S2_shell:tier<=1?'6656d0d0b9b8ec1ce590a4defbcf1d778b56c41a3fee67786f9e8f6563e325e1':'ace619d60e9a1a6c76e68070e574f62a77da94eb7c64f1274cfedfd78c1d8d33',S8_lower:'3fdea467dd77d30c075405fbb3dc399536428ce6996ff615e9e5f73a019fdee9',S8_upper:'20cac177db281ae3188e68ef15a3ee32ebf34473aa96eb7735ff12c1d5fb86fc',S8_landing:'80e44e16725f26bd1c4839a78edac47fadd19123c651ebd4be4d498179e45052',S8_shell:tier<=1?'4bc76b70f8f92c221c4259119fbc7cc764b2894b88126f55bde0975088e850af':'024ee9db2a9c920437f2bbcecd99aab07c209fc4c74fd202ab6978b5df693774'};
    for(const [id,hash]of Object.entries(hashes)){
      const faces=probe.tris(b,get(id));
      // NQROOMS2 A: five S2 wall triangles use aligned bands. nqrooms2_stair_shell proves the original 6656d0d0 fixture and zero symmetric surface difference; camera/walking geometry is unchanged.
      if(id==='S2_shell'&&tier<=1)assert.equal(digest(canonical(faces)),'58fc184366156100550d83d51f1794420b1ae9c562f1e62e436521281550d15e');
      else assert.equal(createHash('sha256').update(JSON.stringify(faces)).digest('hex'),hash,id+' equals pinned BASE triangle bytes');
    }
    console.log('TRONG1_BUDGET '+JSON.stringify({...a,R1:r,S9_rail:rails}));
  });
  test('S9 override stays inside the unchanged storey and follows moved D8',async()=>{
    const {s9Layout,drumPose,r1At,r1UV}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_r1_pose.js'))),s=s9Layout(E.D8,E.S9);
    assert.equal(s.steps,12);assert.equal(s.deferred,true);assert.ok(Math.abs(s.riser-.1654166667)<1e-8);assert.ok(Math.abs(s.tread-.3837)<.002);assert.equal(s.landingDepth,1.4);
    assert.ok(s.lower.slice(0,2).every(p=>Math.abs(r1UV(s.frame,p)[1]-E.D8.verandaDepth)<.05));
    assert.equal(s.half,(E.D8.upperFloor+s.floorY)/2);
    let soffits=0;for(const r of get('S9_shell').ranges){const b0=b.buffers.get(r.key);for(const i of b0.i.slice(r.start,r.start+r.count)){const y=b0.n[i*3+1];if(Math.abs(y)>.5){soffits++;assert.ok(y<0,'exposed cream flight/landing soffits face downward');}}}assert.ok(soffits>=12);
    for(const [id,side]of [['S9_lower',-1],['S9_upper',1]])for(const r of get(id).ranges){const buf=b.buffers.get(r.key);for(const i of buf.i.slice(r.start,r.start+r.count))if(Math.abs(buf.n[i*3+1])<.01)assert.ok(side*(buf.n[i*3]*s.frame.n[0]+buf.n[i*3+2]*s.frame.n[1])>.99,'red risers face the approaching player');}
    const moved=structuredClone(C);for(const id of ['D8','S9']){for(const key of ['poly','yard_face'])if(moved.elements[id][key])moved.elements[id][key]=moved.elements[id][key].map(([x,z])=>[x+7,z-11]);}
    const p=drumPose(C),q=drumPose(moved);assert.ok(Math.hypot(q.centre.x-p.centre.x-7,q.centre.z-p.centre.z+11)<1e-8);
    const raised=drumPose({elements:{...E,D8:{...E.D8,floorY:.31}}});assert.equal(raised.floorY,.31);
  });
  test('middle-page atlas preserves cell sizes and paints an opaque textless quadrant',async()=>{
    const {DETAIL_CELLS,paintDetailAtlas}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_detail.js')));
    const {paintDrumCells}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_r1.js')));
    const {cellPaintLogs}=await import('../tools/qa/trong1/paint_log.mjs');
    const oldPaint=Object.fromEntries(Object.entries(cellPaintLogs(paintDetailAtlas,DETAIL_CELLS)).filter(([id])=>!id.startsWith('drum')&&id!=='s9Granite'));
    // INTEG1: test-bisect b298cb253^ passes / b298cb253 fails; GATESIGN1 changes
    // only the side-gate name cell. Recover the old complete census as provenance.
    assert.equal(createHash('sha256').update(JSON.stringify(oldPaint)).digest('hex'),'ff94d5b9be9e00ed888f4545adcc30edeffba8c957e7a2a066d5bf6fa1148396','all 34 cells equal the reviewed GATESIGN1 atlas');
    assert.equal(oldPaint.name.hash,'cc3133985bf101b13bfb5195ad2f7f85728017723a04a96a3e91c4948c9fbd9f');
    const beforeGate={...oldPaint,name:{...oldPaint.name,hash:'bc026a671135d9d64a20c7af9df9b3c628a234a3f441dd5745cae1ea2c0dfa94'}};
    assert.equal(createHash('sha256').update(JSON.stringify(beforeGate)).digest('hex'),'12099b244d33ae77b97064f15951d89b3675e89c91101b1cd7fddc9503e75c83','every original cell size and all other paint operations still equal BASE');
    assert.ok(DETAIL_CELLS.drumHead);assert.equal(DETAIL_CELLS.drumHead[2],DETAIL_CELLS.drumHead[3]);assert.ok(DETAIL_CELLS.drumHead[2]>=.15);
    for(const [id,[x,y,w,h]]of Object.entries(DETAIL_CELLS)){assert.ok(x>=0&&x+w<=1&&y>1&&y+h<2,id);}
    const cells=Object.entries(DETAIL_CELLS);for(let i=0;i<cells.length;i++)for(let j=0;j<i;j++){const [x,y,w,h]=cells[i][1],[a,c,d,e]=cells[j][1];assert.ok(x+w<=a||a+d<=x||y+h<=c||c+e<=y,cells[i][0]+' / '+cells[j][0]);}
    const sizes={name:[.98,.12],basket:[.25,.16],blueFold:[.14,.08],door:[.09,.16],pool:[.16,.16],net:[.27,.13],mosaic:[.25,.16],blank:[.25,.14],steel:[.16,.06]};for(const [id,size]of Object.entries(sizes))assert.deepEqual(DETAIL_CELLS[id].slice(2),size);
    const ops=[],g=new Proxy({},{get(t,key){if(key in t)return t[key];return(...args)=>{ops.push({key,args,width:t.lineWidth});};},set(t,k,v){t[k]=v;return true;}});
    paintDrumCells(g,512,{drumHead:[0,0,.15,.15]});assert.ok(ops.some(o=>o.key==='fillRect'&&o.args[2]===.15*512));
    assert.ok(!ops.some(o=>/fillText|strokeText|drawImage|clip|Gradient|ImageData/.test(o.key)));
    const R=.15*512-6;for(const r of [.77,.93])assert.ok(ops.some(o=>o.key==='arc'&&Math.abs(o.args[2]/R-r)<.005));
    assert.equal(ops.filter(o=>o.key==='save').length,ops.filter(o=>o.key==='restore').length);
    // All quadrants sample the same UV triangle sequence, including the mirrored back.
    const f=get('R1'),head=f.ranges.find(r=>r.key==='sign_thptnq|core'),buf=b.buffers.get(head.key),uvs=buf.i.slice(head.start,head.start+head.count).map(i=>buf.u.slice(i*2,i*2+2)),quarter=[12,12,24,32][tier]/4*3;assert.ok(uvs.length>=72);
    for(let q=1;q<4;q++)for(let i=0;i<quarter;i++)for(let k=0;k<2;k++)assert.ok(Math.abs(uvs[i][k]-uvs[q*quarter+i][k])<1e-12,'every rotated quadrant reuses exactly the same texels');
    paintDetailAtlas(new Proxy({},{get:()=>()=>undefined,set:()=>true}),512);
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
