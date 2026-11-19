await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { spawnSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');

if (!process.argv.includes('--probe')) {
  for (const tier of [1, 3]) test(`THCSNQ1 T${tier}: actual street gates, openings, fences, roofs and default install`, () => {
    const env = { ...process.env, HP_TIER: String(tier) };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--probe'], {
      env, encoding: 'utf8', timeout: 60000, maxBuffer: 4 << 20,
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
} else {
  const q = await import('../tools/qa/thcsnq2.mjs');
  const a = await q.schoolSnapshot(), { ROADS_DT } = await import('../js/mapdata.js');
  const { facadeLine } = await import('../js/xsection.js');
  const road = ROADS_DT.find(r => r.id === 37859884), start = road.pts[1], end = road.pts[2];
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const outward = [(end[1] - start[1]) / length, -(end[0] - start[0]) / length];
  const setback = p => -p.reduce((n, v, i) => n + (v - start[i]) * outward[i], 0) - facadeLine(road);
  // Numeric survey is independent of the producer table: OSM street mouth for B,
  // 15.5 m west for A from owner photo 133916 (both gates in the SAME frame).
  // No assertion pretends that the supplied JPGs contain GPS coordinates.
  const expected = [[-347.811192,244.559217],[-332.618049,241.490278]];
  const summary={tier:a.tier,budget:a.info.budget};
  test('THCSNQ1 actual gate geometry meets the street edge',()=>{
  for (const [i, gate] of a.info.gates.entries()) {
    assert.ok(Math.abs(setback(gate.center)) <= .5, `G${i+1} within .5 m of sidewalk back edge; got ${setback(gate.center)} m`);
    assert.ok(Math.hypot(...gate.center.map((v,j)=>v-expected[i][j])) < .01, 'photo/OSM street mouth');
    assert.ok(Math.sin(gate.yaw)*outward[0]+Math.cos(gate.yaw)*outward[1] > .99999, 'faces the street');
    // Geometry, not only metadata: the two outer piers straddle that centreline.
    const piers = a.info.features.filter(f=>f.kind===`g${i+1}-pier`);
    const centers = [piers[0],piers.at(-1)].map(f=>{
      const points=f.spans.flatMap(s=>{const b=a.buffers.get(s.key);return b.i.slice(s.start,s.start+s.count).map(n=>[b.p[n*3],b.p[n*3+2]]);});
      return [0,1].map(axis=>(Math.min(...points.map(p=>p[axis]))+Math.max(...points.map(p=>p[axis])))/2);
    });
    const mid=centers[0].map((v,j)=>(v+centers[1][j])/2);
    assert.ok(Math.hypot(...mid.map((v,j)=>v-gate.center[j]))<.08,'indexed piers at advertised gate');
    const sign=a.info.features.find(f=>f.kind===`g${i+1}-sign`),s=sign.spans[0],b=a.buffers.get(s.key),n=b.i[s.start]*3;
    assert.ok(b.n[n]*outward[0]+b.n[n+2]*outward[1]>.999,'real sign front faces street');
  }
  });
  test('THCSNQ1 openings lead to the yard and fence joints stay solid',()=>{
  // Independent capsule paths from the sidewalk, across each opening and into
  // the old yard. Retraction must be reflected by actual ground collision rings.
  const routes=[[[0,4],[0,-43],[12,-50],[12,-65]], [[-17.5,4],[-17.5,-38],[0,-43],[12,-50],[12,-65]]];
  let samples=0,minClearance=Infinity;
  for(const route of routes)for(let j=1;j<route.length;j++){
    const p=route[j-1],r=route[j],steps=Math.ceil(Math.hypot(r[0]-p[0],r[1]-p[1])/.2);
    for(let i=0;i<=steps;i++){
      const w=a.k.toWorld(...p.map((v,axis)=>v+(r[axis]-v)*i/steps));
      for(const solid of a.pend.solids){const d=q.inside(w,solid.ring)?0:q.distance(w,solid.ring);assert.ok(d>=.8,'passable opening and yard: .35 m capsule + .45 m margin');minClearance=Math.min(minClearance,d-.35);}
      for(const [x,z,radius]of a.pend.colliders)assert.ok(Math.hypot(w[0]-x,w[1]-z)>=radius+.8);
      samples++;
    }
  }
  const solidAt=(x,z)=>a.pend.solids.some(s=>q.inside(a.k.toWorld(x,z),s.ring)||q.distance(a.k.toWorld(x,z),s.ring)<.002);
  // These are the only three front-plane passages; all other fence/pillar/side
  // gate samples must be solid, including every wall-to-jamb junction.
  const holes=[[-19.69,-14.61],[-13.69,-11.31],[-2.5,2.5]];
  for(let x=-21.09;x<=6.09;x+=.025)if(!holes.some(([lo,hi])=>x>lo-.005&&x<hi+.005))assert.ok(solidAt(x,0),`continuous fence at local x=${x}`);
  for(const x of [-4.15,4.15])assert.ok(solidAt(x,.025),'closed pedestrian side gate');
  for(const x of [-2.44,2.44,-19.52,-11.48])assert.ok(solidAt(x,-1.35),'retracted steel leaves are solid');
  Object.assign(summary,{samples,minClearance});
  });
  test('THCSNQ1 photo forms, clear forecourt and school budgets',()=>{
  const features=kind=>a.info.features.filter(f=>f.kind===kind);
  assert.equal(features('g1-pier').length,4);assert.equal(features('g1-closed-leaf').length,2);assert.equal(features('g1-open-leaf').length,2);
  assert.equal(features('g1-flags')[0].count,4);
  assert.deepEqual(a.info.wings.map(w=>w.edge),[3,4,9],'only the forecourt-blocking wing is removed');
  q.assertCanopy(a);q.assertSigns(a);q.assertBuffers(a);
  });
  test('THCSNQ1 all retained roofs face upward',()=>{
  // Slopes must be visible from above (old opt-in roof normals pointed DOWN).
  const roof=new a.T.Color(0xa65440).toArray();let roofTriangles=0;
  for(const b of a.buffers.values())for(let j=0;j<b.i.length;j+=3){const v=b.i[j];if(roof.every((x,i)=>Math.abs(b.c[v*3+i]-x)<1e-6)){assert.ok(b.n[v*3+1]>.5,'upward roof winding');roofTriangles++;}}
  assert.equal(roofTriangles,14,'all three rear roofs remain');
  assert.ok(a.info.budget.triangles<=(a.tier===1?768:2048));assert.equal(a.info.budget.calls,5);
  });
  test('THCSNQ1 self-lit canvas lettering receives no second night wash',async()=>{
    const { wantsPlaceGlow }=await import('../js/lm/night_glow.js');
    const material=a.B.custom.get('thcsnq_atlas').m;
    assert.ok(material.map,'real canvas atlas material');
    assert.equal(wantsPlaceGlow({isMesh:true,name:'lm_thcsnq_street_atlas',material}),false);
  });
  test('THCSNQ1 live hook installs once and preserves other schools',async()=>{
  assert.ok(q.source('js/world.js').includes('schools/thcsnq_install.js'), 'default world hook is present');
  // Execute the live installer with real Three meshes and both collider ledgers.
  const { installStreetCampus }=await import('../js/schools/thcsnq_install.js');
  const { placeGlowOptions, wantsPlaceGlow }=await import('../js/lm/night_glow.js');
  const scene=new a.T.Scene(),old=new a.T.Mesh(new a.T.BoxGeometry());old.name='lm_thcsnq';scene.add(old);
  const neighbor=new a.T.Mesh(new a.T.BoxGeometry());neighbor.name='lm_thcstp';neighbor.position.set(-684,2,353);scene.add(neighbor);
  const neighborMass={key:'thcstp',ring:[[-685,352],[-684,352],[-684,353]],h:4};
  const world={lmMasses:[{key:'thcsnq',ring:[[0,0],[1,0],[0,1]],h:7},neighborMass],facadeMats:[],updaters:[]};
  const colliders=a.mod.default.suppress.circles().map(([x,z,r])=>({x,z,r})),lmSolids=[...world.lmMasses];
  const saved=neighbor.toJSON();
  const installed=installStreetCampus(scene,{world,lmSolids,colliders,LAND_H:2,groundHeightNoDeck:a.terrain.groundHeightNoDeck,
    lmSolid:(ring,key)=>lmSolids.push({ring,key}),addCollider:(x,z,r)=>colliders.push({x,z,r})});
  assert.equal(old.parent,null);assert.deepEqual(neighbor.toJSON(),saved);assert.ok(world.lmMasses.includes(neighborMass));
  assert.ok(colliders.every(c=>c.x===1e7));assert.equal(lmSolids.filter(s=>s.key==='thcsnq').length,a.pend.solids.length);
  assert.equal(scene.children.filter(o=>o.name.startsWith('lm_thcsnq_street')).length,5);
  for(const mesh of scene.children.filter(o=>o.name.startsWith('lm_thcsnq_street')))assert.deepEqual(placeGlowOptions(mesh.name),{strength:.5,floor:.4});
  const signMesh=scene.children.find(o=>o.material?.map && !o.material.alphaTest);
  assert.equal(wantsPlaceGlow(signMesh),false,'self-lit sign atlas must not receive a second night wash');
  assert.deepEqual(installed.gates,a.info.gates);assert.equal(world.updaters.length,1); // NQTRIBUTE1: one event-calendar/locale updater; permanent geometry unchanged.
  });
  test.after(()=>console.log('THCSNQ1 '+JSON.stringify({...summary,gatePositions:a.info.gates.map(g=>g.center),setbacks:a.info.gates.map(g=>setback(g.center))})));
}
