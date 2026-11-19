await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/layout_probe.mjs');
const depth=await import('../tools/qa/nqcampus/depth_probe.mjs');
const {streetAudit}=await import('../tools/qa/nqcampus/integrity.mjs');
const {fixedStreetTriangles}=await import('../tools/nq/fixed_streets.mjs');
if(process.env.NQCAMPUS4B_CHILD!=='1'){
  for(const tier of [1,3])test('owner B3 depth regression T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS4B_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:12<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await (await import('../tools/qa/nqcampus/probe.mjs')).buildTarget(),C=b.info.campus,E=C.elements,F=depth.fenceFrames(E,C.lot);
  const feature=id=>C.features.find(f=>f.id===id),points=id=>feature(id)?probe.points(b,feature(id)):[];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  test('D2 owner correction: red tile hip inside a W1-parallel, measured footprint',()=>{
    const roof=feature('D2_roof');
    // PRIMARY: BASE has a flat stucco roof and a skew east face.
    assert.ok(roof.ranges.some(r=>r.key.startsWith('tileFR|')),'owner 16/11 requires red tile geometry on D2');
    const W=F.find(f=>f.id==='W1'),east=E.D2.poly.filter(p=>Math.abs(dot(sub(p,W.a),W.n)-2.5)<1e-5);
    assert.equal(east.length,2,'survey_d2 decision: east face 2.5 m behind W1 centre');assert.ok(depth.angleDegrees(east,E.W1.line)<=1);
    assert.ok(depth.angleDegrees([E.D2.poly[0],E.D2.poly[1]],E.W3.line)<=1,'guard: north face remains along NDC');
    const tiles=roof.ranges.filter(r=>r.key.startsWith('tileFR|')).flatMap(r=>{const bb=b.buffers.get(r.key);return bb.i.slice(r.start,r.start+r.count).map(i=>bb.p.slice(i*3,i*3+3));});
    assert.ok(tiles.length>=12&&Math.max(...tiles.map(p=>p[1]))<=2+9.42+.001,'tiles stay below parapet silhouette');
    assert.ok(Math.abs(Math.max(...points('D2_parapet').map(p=>p[1]))-2-9.42)<.01,'guard: approved parapet height');
    assert.equal(feature('D2_NDC_facade').slabDepth,1.6);assert.ok(feature('D2_corner_planter'),'N139 corner tree has a raised inside planter');
  });
  test('D4 street correction and every emitted building/eave/relief vertex clear the fences',()=>{
    // PRIMARY: BASE loggia is 4.21 degrees off W2 and intrudes into its relief.
    assert.ok(depth.angleDegrees([E.D4.loggia[3],E.D4.loggia[2]],E.W2.line)<=1,'D4 front parallel to W2');
    // NQROOF1 owner defect (3): D4's roof must cover the street arcade. Its
    // high eave can project over fence relief while staying inside the lot.
    // INTEG2 (merge NQROOF1): D4_north_pediment closes that same roof's eave boundary
    // (NQFINAL gable rebuilt on the NQROOF1 roof outline), so it shares the roof's
    // vertices and its measured -0.1521 m projection at y >= 11 m. NQROOF1 left this
    // subtest red on its own branch for exactly that id (jobs-out/NQROOF1/
    // release-tests_nqcampus4b_depth.test.mjs-plain.log); it gets the same two checks.
    const report=depth.fenceClearance(b),overhead=report.hits.filter(h=>/^D4_(?:roof(?:_fascia|_soffit)?|north_pediment)$/.test(h.id));
    for(const h of overhead){assert.ok(Math.min(...points(h.id).map(p=>p[1]))>=2+E.D4.eave-E.D4.fascia-.001,'D4 overhang stays above the fence');assert.ok(h.minimum>=-.16,'D4 keeps the approved 0.5 m eave, not a wider street projection');}
    assert.deepEqual(report.hits.filter(h=>!overhead.includes(h)),[]);assert.deepEqual(report.outside,[],'guard: all selected vertices inside the cadastral lot');
    assert.ok(depth.angleDegrees([E.D3.poly[0],E.D3.poly[1]],E.W1.line)<=1,'guard: D3 east parallel W1');
    const north=E.D1.poly.map((a,i)=>[a,E.D1.poly[(i+1)%E.D1.poly.length]]).sort((a,b)=>probe.mid(a)[1]-probe.mid(b)[1])[0],lotNorth=C.lot.map((a,i)=>[a,C.lot[(i+1)%C.lot.length]]).sort((a,b)=>north.reduce((s,p)=>s+probe.distance(p,...a),0)-north.reduce((s,p)=>s+probe.distance(p,...b),0))[0];
    assert.ok(depth.angleDegrees(north,lotNorth)<=1,'guard: D1 street face follows the NDC lot edge');
    const audit=streetAudit(b,fixedStreetTriangles(C.lot));assert.deepEqual(audit.hits,[],'guard: actual projected triangles avoid roads and sidewalks');
    console.log('B3_FENCE_CLEARANCE '+JSON.stringify({tier:report.tier,vertices:report.vertices,minimum:Math.min(...report.rows.map(r=>r.minimum)),hits:report.hits,outside:report.outside}));
  });
  test('C2 outer fascia has the measured low, wide profile and a front-face static clock',()=>{
    // PRIMARY: BASE has no fascia and its 6 m pediment has a 50.4 degree pitch.
    const m=depth.vergeMeasure(b);assert.ok(m,'emitted dark verge fascia is required');
    assert.ok(Math.abs(m.pitch-31.5)<=1.5);assert.ok(Math.abs(m.span-8.55)<=.3);assert.ok(m.apex>=E.D6.ridge-.6&&m.apex<=E.D6.ridge);assert.ok(m.forward>=.5);
    const P=points('C1'),centre=[0,1,2].map(i=>(Math.min(...P.map(p=>p[i]))+Math.max(...P.map(p=>p[i])))/2);
    assert.ok(Math.abs(centre[1]-2-E.D6.eave)<=.2);assert.ok(Math.hypot(centre[0]-E.C1.point[0],centre[2]-E.C1.point[1])<.05);
    const normal=C.clock.normal,t=E.G1.facing_deg*Math.PI/180,g=[Math.cos(t),Math.sin(t)],eyes=[0,-E.G1.pedestrianOffset,E.G1.pedestrianOffset].map(u=>[E.G1.point[0]+g[0]*u-normal[0]*2,3.65,E.G1.point[1]+g[1]*u-normal[1]*2]);
    assert.deepEqual(probe.campusRay(b,eyes,[...centre]).hits,[],'guard: all three real G1 eye points see the lowered dial');
    console.log('B3_VERGE '+JSON.stringify(m));
  });
  test('roof overhangs have emitted soffits, and arcade piers have real width and depth',()=>{
    // PRIMARY: BASE roofs end at the wall and emit no eave underside.
    assert.ok(points('D6_roof_soffit').length>=12,'D6 needs real differently-facing eave geometry at T1 as well');
    for(const f of C.features.filter(f=>[1,2].includes(f.roofKind))){
      assert.ok(feature(f.id+'_soffit'),'each tile roof has its own soffit feature');
      if(f.id==='D2_roof')continue; // Guard: its entire roof is behind a parapet.
      for(let i=0;i<f.wallPolygon.length;i++){
        const wall=[f.wallPolygon[i],f.wallPolygon[(i+1)%f.wallPolygon.length]],lotLine=wall.some(p=>C.lot.some((a,j)=>probe.distance(p,a,C.lot[(j+1)%C.lot.length])<.55)),streetInset=/^G[12]/.test(f.id)||f.id==='D1_street_cross_gable';
        if(!lotLine&&!streetInset){
          assert.ok(f.overhangs[i]>=.4,f.id+' non-street eave '+i+' must project >=0.4 m');
          const outer=[f.eavePolygon[i],f.eavePolygon[(i+1)%f.eavePolygon.length]],d=probe.distance(probe.mid(outer),...wall);
          assert.ok(d>=.4-1e-5,f.id+' emitted outer edge is >=0.4 m from its wall');
        }
      }
    }
    for(const q of C.features.filter(f=>f.kind==='roof-soffit')){
      const P=probe.points(b,q);for(const edge of q.edges.filter(e=>e.overhang>=.4)){
        assert.ok(P.some(p=>probe.distance([p[0],p[2]],...edge.edge)<1e-5),q.id+' actual outer underside vertices');
        assert.ok(P.some(p=>probe.distance([p[0],p[2]],...edge.wall)<1e-5),q.id+' actual wall-side return vertices');
      }
    }
    if(b.k.tier>=2)for(const roof of C.features.filter(f=>f.hipEnds>0)){
      const cap=feature(roof.id+'_hip_caps');assert.ok(cap&&cap.ranges.reduce((n,r)=>n+r.count,0)>=24,roof.id+' has real diagonal hip caps');
      assert.ok(probe.points(b,cap).every(p=>p.every(Number.isFinite)),'guard: hip caps have finite emitted vertices');
    }
    for(const id of ['D7_arcade','D8_arcade','J1_arcade','J2_arcade','D4_east_arcade']){
      const f=feature(id),minimum=id.startsWith('D4')?.7:1;
      assert.ok(f.pierWidth>=minimum&&f.pierDepth>=.4);assert.ok(Math.abs(f.riseSpan-.15)<.001);
      const shaft=feature(id.replace('_arcade','')+'_pier_0_1'),P=probe.points(b,shaft),a=f.face[0],u=sub(f.face[1],a),length=Math.hypot(...u),t=u.map(v=>v/length),n=[-t[1],t[0]],U=P.map(p=>dot(sub([p[0],p[2]],a),t)),V=P.map(p=>dot(sub([p[0],p[2]],a),n));
      assert.ok(Math.max(...U)-Math.min(...U)>=minimum-1e-5&&Math.max(...V)-Math.min(...V)>=.4-1e-5,id+' emitted shaft width and depth');
    }
    assert.equal(b.buffers.size,8,'guard: registered material/call budget'); // INTEG2: +1 NQWIN2 opening atlas; // NQFENCE1 item 2: one private inward-face material.
  });
  test('authored full-panel shutter map and real upper-window reveals replace flat cards',()=>{
    const B=b.pend.builders.find(B=>B.custom.has('nq_louvres')),m=B.custom.get('nq_louvres').m;
    // PRIMARY: BASE uses the shared 64x64 repeating louvre map.
    assert.equal(m.map.name,'nq_b3_window_panels');assert.ok(m.map.image.width>=512);
    assert.equal(m.name,'lm_nq_louvres','guard: retain the registered material object/key');assert.equal(m.side,b.T.DoubleSide,'NQFINAL Stage 1 / owner 19/11: closed shutters also block the inward view');
    const f=feature('D6_window_4');assert.ok(f,'one complete window per bay');
    if(b.k.tier>=2){assert.ok(f.reveal>=.15);const P=probe.points(b,f),n=C.clock.normal,wallPoint=E.C1.point.map((v,i)=>v-n[i]*E.C1.frontOffset);
      // owner 19/11: windows per photos (NQWIN1 survey row "D6 | yard | 9 bays | 2 rows | tall arched upper glazing", N037 N041 N042 N062; before: opaque rectangular cards).
      // The recessed plane is now the glazing of the surveyed opening in this bay, not a louvre card; the same >= 0.15 m set-back behind the upper wall is required of it.
      const opening=C.openings.find(o=>o.host==='D6'&&o.facade==='yard'&&o.row===1&&o.bay===4);assert.ok(opening&&opening.type==='tall-arch','surveyed tall arch in the D6_window_4 bay');
      const shutter=['glass','backing'].flatMap(part=>feature(opening.id+'_'+part).ranges.flatMap(r=>{const bb=b.buffers.get(r.key);return bb.i.slice(r.start,r.start+r.count).map(i=>[bb.p[i*3],bb.p[i*3+2]]);}));
      assert.ok(shutter.length>=6&&Math.max(...shutter.map(p=>dot(sub(p,wallPoint),n)))<=E.D6.projection-.15,'actual glazing plane behind upper wall');assert.ok(P.length>6);
      assert.equal(f.ranges.filter(r=>r.key.startsWith('nq_louvres')).length,0,'no old shutter card remains in the bay');
    }
    assert.ok(points('D6_stage_canopy').length);assert.ok(feature('D6_stage_canopy').front<=1.05||feature('D6_stage_canopy').underside>=3.9,'guard: event backdrop clearance');
  });
  test('G1 photo proportions retain central access and wider solid piers',()=>{
    // PRIMARY: actual BASE gate triangles leave these widened-shaft rays open.
    const q=E.G1,theta=q.facing_deg*Math.PI/180,t=[Math.cos(theta),Math.sin(theta)],n=[-t[1],t[0]],P=probe.tris(b,feature('G1'));
    for(const u of [-2.85,2.85]){
      const eye=new b.T.Vector3(q.point[0]+t[0]*u-2*n[0],3.5,q.point[1]+t[1]*u-2*n[1]),ray=new b.T.Ray(eye,new b.T.Vector3(n[0],0,n[1]));
      const hits=P.filter(p=>{const h=ray.intersectTriangle(...p.map(p=>new b.T.Vector3(...p)),false,new b.T.Vector3());return h&&h.distanceTo(eye)<4;});
      assert.ok(hits.length>0,'emitted pier fills the photographed wider shaft at u='+u);
    }
    assert.equal(feature('G1').pierWidth,.8);assert.ok(Math.abs(feature('G1').archCrown-3.5)<=.3);
    assert.ok(E.G1.pedestrianWidth>=1.6&&E.G1.pedestrianWidth<=1.65);assert.equal(E.G1.pedestrianOffset,3.725);
    assert.equal(feature('G1').leavesOpen,true,'guard: B2 owner-approved open leaves');
    const leaf=b.pend.builders.find(B=>B.custom.has('sign_thptnq')).custom.get('sign_thptnq').m.map.image.nqPaintOps;
    assert.ok(leaf.some(p=>p.method==='fillRect'&&p.fillStyle==='#24272b'),'NQGATE1 decision 1: black iron replaces the green leaf island');
  });
}
