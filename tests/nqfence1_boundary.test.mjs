await import('./net/register.mjs');
// INTEG2: base 74882c498 + NQFINAL d5c6fe756 Stage 1 only (+49/+61 T1/T3; WALLGAME remains reverted) + NQFENCE1 abd896d2 (+549/+613) = 9496/24382; calls 6 -> 7. owner 19/11: campus shell integrity fixes; T1 cap 9496 + 150 = 9646, conditional on packaged phone proof; T3 cap stays 25000.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const path=await import('node:path');
const {buildLayout,geometryAudit,ringDist}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {perimeterRaster,preservedCampus}=await import('../tools/qa/nqfence/audit.mjs');
if(!process.env.NQFENCE_CHILD){
 for(const tier of [0,1,2,3])test('NQFENCE1 whole-boundary T'+tier,()=>{const env={...process.env,HP_TIER:String(tier),NQFENCE_CHILD:'1'};delete env.NODE_TEST_CONTEXT;const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:120000,maxBuffer:3<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);});
}else{
 const b=await buildLayout(),C=b.info.campus,r=perimeterRaster(b),F=C.features.filter(f=>f.kind==='boundary-wall'),terrace=b.pend.terraces.find(t=>t.id==='ground_yard');
 test('NQFENCE1 rasterised inside/street pixels below masonry top are closed, excluding actual gate openings',()=>{
  for(const side of ['inside','street']){const a=perimeterRaster(b,{side});assert.equal(a.leakingMetres.length,0,JSON.stringify(a.leakingMetres.map(m=>[m.edge,m.metre,m.outsidePixels])));assert.equal(a.edges.length,C.lot.length);assert.ok(a.perimeter>370&&a.perimeter<380);assert.ok(a.edges.flatMap(e=>e.metres).some(m=>m.gatePixels>0),'intentional gate pixels are accounted separately');}
 });
 test('NQFENCE1 every new wall has thickness, front-sided inward material, player and camera volumes',()=>{
  assert.ok(F.length>=6,'BASE lacks the complete boundary builder');const mat=b.pend.builders[0].custom.get('nq_boundary_inner').m;assert.equal(mat.side,b.T.FrontSide);assert.equal(mat.transparent,false);assert.ok(b.k.world.facadeMats.includes(mat));
  for(const f of F){assert.ok(f.height>=2.4&&f.height<=2.8);assert.ok(f.thickness>=.2);assert.ok(terrace.playerSolids.some(s=>s.id===f.id),'player '+f.id);assert.ok(terrace.walls.some(w=>f.footprint.every(p=>ringDist(p,w.ring)<.01)),'camera '+f.id);}
  for(const id of ['W1','W2','W3'])assert.ok(terrace.playerSolids.some(s=>s.id===id+'_boundary'),id);
  const a=geometryAudit(b);assert.equal(a.outside,0);assert.equal(a.duplicates,0);assert.equal(a.degenerate,0);assert.equal(a.invalid,0);
 });
 test('NQFENCE1 every 0.2 m non-gate boundary sample crosses a continuous player collider',async()=>{
  const {playerVolumeIndex}=await import(pathToFileURL(path.join(b.root,'js/footprints.js'))),world={decks:b.decks,resolveCollisions(){}},v=playerVolumeIndex(world);let n=0;
  for(const edge of r.edges)for(let t=.1;t<edge.L;t+=.2){const x=edge.a[0]+edge.u[0]*t,z=edge.a[1]+edge.u[1]*t,px=Math.min(edge.width-1,Math.floor(t/edge.L*edge.width));if(edge.gates[px])continue;
   let stops=0;for(let d=-1.5;d<=.4;d+=.05){const p={x:x+edge.n[0]*(d-.08),z:z+edge.n[1]*(d-.08),y:2.08};const q=[x+edge.n[0]*d,z+edge.n[1]*d];if(!v.canStep(p,...q,2.08)||b.pend.solids.some(s=>s.h>.1&&ringDist(q,s.ring)<.45))stops++;}
   assert.ok(stops>0,'missing collider '+JSON.stringify({edge:edge.edge,t,x,z}));n++;
  }assert.ok(n>1700);
 });
 test('NQFENCE1 emitted boundary clears the unchanged street triangles',async()=>{
  const {streetAudit}=await import('../tools/qa/nqcampus/integrity.mjs');
  const {fixedStreetTriangles}=await import('../tools/nq/fixed_streets.mjs');
  assert.deepEqual(streetAudit(b,fixedStreetTriangles(C.lot)).hits,[]);
 });
 test('NQFENCE1 recovery positions never intersect the new boundary or pots',()=>{
  assert.ok(terrace.playerSafePoints.length>50);
  const walls=terrace.playerSolids.filter(s=>s.id.startsWith('boundary_'));
  assert.ok(walls.length>=6);
  for(const p of terrace.playerSafePoints){
   assert.equal(walls.some(s=>p.y>=s.y0&&p.y<s.y1&&ringDist([p.x,p.z],s.ring)<.45),false,JSON.stringify(p));
   assert.equal(b.pend.colliders.filter(c=>c[2]===.29).some(c=>Math.hypot(p.x-c[0],p.z-c[1])<.74),false,JSON.stringify(p));
  }
 });
 test('NQFENCE1 edge dressing stays under its independent tier budget',()=>{const f=C.features.find(f=>f.id==='boundary_dressing');assert.ok(f);const tris=f.ranges.reduce((n,r)=>n+r.count/3,0);assert.ok(tris<=(b.k.tier<=1?300:1200));assert.ok(f.pots>=2&&f.lamps===3);console.log('NQFENCE_BUDGET '+JSON.stringify({...geometryAudit(b),dressing:tris}));});
 test('NQFENCE1 pots and lamp faces sit in front of the inward masonry',()=>{
  const walls=terrace.playerSolids.filter(s=>s.id.startsWith('boundary_'));
  for(const [x,z,r]of b.pend.colliders.filter(c=>c[2]===.29))assert.ok(walls.every(s=>ringDist([x,z],s.ring)>r),'pot inside wall');
  const f=C.features.find(f=>f.id==='boundary_dressing');let vertices=0;
  for(const r of f.ranges.filter(r=>r.key.startsWith('nq_paving'))){const buf=b.buffers.get(r.key);for(const i of buf.i.slice(r.start,r.start+r.count)){const p=[buf.p[i*3],buf.p[i*3+2]];assert.ok(walls.every(s=>ringDist(p,s.ring)>.02),'buried lamp face');vertices++;}}
  assert.equal(vertices,18,'three visible lamp quads');
 });
 test('NQFENCE1 building, gate, flag and tree geometry retains the pinned base bytes',async()=>{
  const fs=await import('node:fs'),{createHash}=await import('node:crypto');
  const pins=JSON.parse(fs.readFileSync(new URL('./nqfence1_preserved_features.json',import.meta.url)));
  assert.equal(pins.base,'fc46766c99f585796ccd9004bdf6264fad440177');
  assert.deepEqual(b.pend.colliders[0],[...C.elements.F1.point,C.elements.F1.radius],'preserve the flagpole collider index');
  // INTEG2: same platform rule as tests/nq/flaggame — every number is quantised to 1e-5 by
  // tools/qa/integ2/census.mjs before hashing (the raw T3 hash differs between macOS ARM and
  // Windows x64 in the last bit); order, counts, keys and materials stay in the digest.
  const {canonical}=await import('../tools/qa/integ2/census.mjs');
  assert.equal(createHash('sha256').update(JSON.stringify(canonical(preservedCampus(b)))).digest('hex'),pins.tiers[b.k.tier]);
 });
}
