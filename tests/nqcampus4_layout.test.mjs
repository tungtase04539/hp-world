await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/layout_probe.mjs');
const nav=await import('../tools/nq/campus4af_routes.mjs');
const {overlapAudit}=await import('../tools/qa/nqcampus/copla_probe.mjs');
const {integrityAudit,unionArea}=await import('../tools/qa/nqcampus/integrity.mjs');
const {streetAudit}=await import('../tools/qa/nqcampus/integrity.mjs');
const {fixedStreetTriangles}=await import('../tools/nq/fixed_streets.mjs');
const DATA=JSON.parse(fs.readFileSync(new URL('../tools/nq/data/nq_plan_v2b.min.json',import.meta.url)));
const clone=v=>structuredClone(v),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],mul=(a,k)=>a.map(v=>v*k),unit=a=>mul(a,1/Math.hypot(...a));
// Independent oracle: reference coordinates originate in the imported JSON.
// Do not import thptnq_plan.js or the generator's derivePlan for this transform.
export function reference(kv){
  const E=Object.fromEntries(DATA.elements.map(q=>[q.id,clone(q)]));for(const [id,v]of Object.entries(DATA.overrides))if(E[id])Object.assign(E[id],clone(v));
  const a=unit(DATA.meta.kv_v2b.axis),n=[-a[1],a[0]],o=DATA.meta.kv_v2b.origin,T=p=>add(p,mul(n,dot(sub(p,o),n)*(kv-1))),move=(q,d)=>{for(const k of ['poly','poly2','line','yard_face'])if(q[k])q[k]=q[k].map(p=>add(p,d));for(const k of ['point','crown_centre'])if(q[k])q[k]=add(q[k],d);};
  const face=E.D7.yard_face,t=unit(sub(face[1],face[0])),nn=[-t[1],t[0]],bw=Math.hypot(...sub(face[1],face[0]))/13;
  for(const [id,bay,depth]of [['S2',3,8.2],['S8',13,8.2],['L1',2,9.3]])E[id].poly=[[(bay-1)*bw,-2.2],[bay*bw,-2.2],[bay*bw,-depth],[(bay-1)*bw,-depth]].map(([u,v])=>add(face[0],add(mul(t,u),mul(nn,v))));
  E.S3.poly=[[2*bw,0],[3*bw,0],[3*bw,1.8],[2*bw,1.8]].map(([u,v])=>add(face[0],add(mul(t,u),mul(nn,v))));
  E.D7.poly=E.D7.poly.map(p=>face.some(q=>Math.hypot(...sub(q,p))<.26)?T(p):p);E.D7.yard_face=face.map(T);
  const d=sub(T(probe.mid(E.D8.yard_face)),probe.mid(E.D8.yard_face));for(const id of ['D8','V2','S9','S14','S15','S16','S17','S18','R1'])move(E[id],d);
  const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],intersect=(a,b,c,d)=>{const u=sub(b,a),v=sub(d,c);return add(a,mul(u,cross(sub(c,a),v)/cross(u,v)));};
  if(kv!==1){for(const [i,j]of [[0,1],[3,2]])E.D8.poly[i]=intersect(E.D8.poly[i],E.D8.poly[j],E.J2.poly[2],E.J2.poly[3]);if(dot(sub(E.D8.poly[3],E.J2.poly[3]),n)>0)E.D8.poly[3]=intersect(E.D8.poly[0],E.D8.poly[3],E.J2.poly[3],E.J2.poly[4]);}
  for(const id of ['V1','S3','S4','S5','S11','S12','S13','S19']){const p=E[id].point??probe.mid(E[id].poly);move(E[id],sub(T(p),p));}
  for(const [id,bay]of [['S2',3],['S8',13],['L1',2]]){const p=add(face[0],mul(t,(bay-.5)*bw));move(E[id],sub(T(p),p));}
  for(const q of Object.values(E))if(/^(K[1-9]|M[1-5]|B[123678]|T[23457]|T1[5-8]|Q[1-3]|U\d+|Z1|X1)$/.test(q.id)){const p=q.point??probe.mid(q.poly??q.line);move(q,sub(T(p),p));}
  const d4=E.D4,u=unit(sub(d4.poly[1],d4.poly[0])),east=[u[1],-u[0]];for(const i of [2,3])d4.poly[i]=add(d4.poly[i],mul(east,d4.westWallShift));d4.loggia=[d4.poly[0],d4.poly[1],add(d4.poly[1],mul(east,d4.loggiaDepth)),add(d4.poly[0],mul(east,d4.loggiaDepth))];
  // Independently solve the two street corrections from the JSON lines.
  const inward=id=>{const a=E[id].line[0],t=unit(sub(E[id].line[1],a));let n=[-t[1],t[0]];if(dot(sub(probe.mid(DATA.lot),a),n)<0)n=mul(n,-1);return {a,t,n};};
  const F=inward('W1'),d2=E.D2,original=d2.poly,result=[];
  for(let j=0;j<original.length;j++){
    const p=original[j],q=original[(j+1)%original.length],dp=dot(sub(p,F.a),F.n)-d2.eastFenceDistance,dq=dot(sub(q,F.a),F.n)-d2.eastFenceDistance;
    if(dp>=0)result.push(p);if(dp*dq<0)result.push(add(p,mul(sub(q,p),dp/(dp-dq))));
  }d2.poly=result;
  const W=inward('W2'),south=d4.loggia[2],translation=mul(W.n,d4.frontFenceDistance-dot(sub(south,W.a),W.n)),pivot=add(south,translation);
  const cosine=dot(u,W.t),sine=cross(u,W.t),turn=p=>{const v=sub(p,south);return add(pivot,[cosine*v[0]-sine*v[1],sine*v[0]+cosine*v[1]-d4.northShift]);};
  d4.poly=d4.poly.map(turn);d4.loggia=d4.loggia.map(turn);
  E.C1.point=add(E.C1.point,mul(unit(sub(E.G1.point,E.C1.point)),E.C1.frontOffset));
  const g=E.G1,theta=g.facing_deg*Math.PI/180,gt=[Math.cos(theta),Math.sin(theta)],gn=[-gt[1],gt[0]];for(const id of ['G1a','G1b'])move(E[id],sub(add(add(g.point,mul(gt,E[id].offset)),mul(gn,E[id].inset)),E[id].point));
  g.pedestrian=[-1,1].map(s=>add(g.point,mul(gt,s*g.pedestrianOffset)));
  return {E,a,n,T};
}
const width=(E,a,n)=>{const lines=[E.D7.yard_face,E.D8.yard_face],spans=lines.map(P=>P.map(p=>dot(p,a))),lo=Math.max(...spans.map(v=>Math.min(...v))),hi=Math.min(...spans.map(v=>Math.max(...v)));return Array.from({length:101},(_,i)=>{const u=lo+(hi-lo)*i/100,v=lines.map((P,j)=>{const t=(u-spans[j][0])/(spans[j][1]-spans[j][0]);return dot(add(P[0],mul(sub(P[1],P[0]),t)),n);});return v[1]-v[0];}).reduce((s,v)=>s+v,0)/101;};
export const hausdorff=(A,B)=>Math.max(...[...probe.sampleRoute(A.concat([A[0]])),...A].map(p=>Math.abs(probe.ringDist(p,B))),...[...probe.sampleRoute(B.concat([B[0]])),...B].map(p=>Math.abs(probe.ringDist(p,A))));
if(process.env.NQCAMPUS4_CHILD!=='1'){
  for(const tier of [1,3])test('v2b B2 footprints, storeys, full-tree rays and capsule routes T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS4_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:180000,maxBuffer:12<<20});assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
  test('generated plan is byte reproducible; KV=1 and KV=1.0493 follow independent references',async()=>{
    // Owner 16/11 + NQDANHNHAN1 F1/F2: one metadata-only upper-veranda entry.
    const entry=',"L2":'+JSON.stringify({id:'L2',kind:'door_anchor',host:'D8',floor:1,bayFromEast:3,verandaInset:1.1,roomsFromEast:['32','31','30']});
    const {generate}=await import('../tools/nq/plan_from_v2b.mjs'),shipped=fs.readFileSync(new URL('../js/lm/thptnq_plan.js',import.meta.url),'utf8');assert.equal(shipped.split(entry).length,2);
    // FLAGGAME (owner 19/11): only F1's model/runtime height overrides the frozen aerial survey.
    const raised='"F1":{"id":"F1","kind":"flagpole","point":[-255.3,291.47],"height_m":{"base":0.8,"top_est_aerial":10.7,"top_model":17},"storeys":0,"frame":{"u":62.91,"v":24.22,"side":"W"},"roof":1,"base":0.8,"top":17.4,"radius":0.4}';
    assert.equal(shipped.split(raised).length,2,'one exact reviewed F1 override');
    // owner 20/11: D6 corridor section and central stair. Regeneration now
    // includes these exact pre-existing live overlays; both assertions remain.
    assert.equal(generate(DATA),shipped);
    for(const kv of [1,1.0493]){const code=generate(DATA,kv),m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64')),ref=reference(kv);for(const id of ['D1','D2','D3','D4','D6','D7','D8','J1','J2','D9','G1a','G1b','P1','N1','S2','S8','S9','L1'])assert.ok(hausdorff(m.NQ_PLAN.elements[id].poly,ref.E[id].poly)<1e-6,id+' independent T/PC coordinates at '+kv);const w=width(m.NQ_PLAN.elements,ref.a,ref.n),v=width(reference(1).E,ref.a,ref.n);assert.ok(Math.abs(w-v*kv)<.05);console.log('NQCAMPUS4_WIDTH '+JSON.stringify({kv,v2b:v,measured:w}));}
    const source=fs.readFileSync(new URL('../js/lm/thptnq_plan.js',import.meta.url),'utf8');assert.doesNotMatch(source,/notes_vi|roof_vi|uncertain_vi|\.jpe?g|N0[0-9][0-9]/);
  });
}else{
  const b=await probe.buildLayout(),C=b.info.campus,L=b.info.layout,ref=reference(1.0493),T=b.T;
  const fsFor=id=>C.features.filter(f=>f.id===id),verts=id=>fsFor(id).flatMap(f=>probe.points(b,f)),height=id=>Math.max(...verts(id).map(p=>p[1]))-2;
  test('A1 emitted collision/support footprints match independent v2b polygons',()=>{
    const out=[];for(const id of ['D1','D2','D3','D4','D6','D7','D8','J1','J2','D9','G1a','G1b','P1','N1']){const actual=b.pend.terraces.find(q=>q.id===(id==='D9'?'D9':'ground_'+id));assert.ok(actual,'footprints: missing emitted '+id+' envelope');const expected=ref.E[id].poly,d=hausdorff(actual.ring,expected),ratio=probe.area(actual.ring)/probe.area(expected);assert.ok(d<=.5,id+' footprint Hausdorff '+d);assert.ok(Math.abs(ratio-1)<=.05,id+' footprint area '+ratio);out.push({id,hausdorff:d,areaRatio:ratio});}console.log('NQCAMPUS4_FOOTPRINTS '+JSON.stringify(out));
  });
  test('A1 gate, flagpole and emitted clock centres retain surveyed anchors',()=>{
    for(const id of ['G1','G2']){const p=fsFor(id)[0].centre;assert.ok(Math.hypot(...sub(p,ref.E[id].point))<(id==='G1'?.3:.5));}
    const pole=b.pend.colliders.find(([x,z,r])=>Math.abs(r-.4)<1e-8);assert.ok(pole);assert.ok(Math.hypot(...sub(pole.slice(0,2),ref.E.F1.point))<=.1);
    const C=verts('C1'),centre=[0,1,2].map(i=>(Math.min(...C.map(p=>p[i]))+Math.max(...C.map(p=>p[i])))/2);
    assert.ok(Math.hypot(...sub([centre[0],centre[2]],ref.E.C1.point))<=.15);assert.ok(Math.abs(centre[1]-2-L.clock.centre)<=.05);
    const expected=unit(sub(ref.E.G1.point,ref.E.C1.point));assert.ok(Math.acos(Math.min(1,dot(expected,L.clock.normal)))*180/Math.PI<=3);
  });
  test('A2 actual storey rows, roofs, clock, podium and ramp elevations',()=>{
    assert.equal(L?.version,4,'storeys: old campus massing');
    for(const [id,storeys,eave]of [['D6',2,10.4],['D7',2,7.55],['D8',2,7.55],['D4',2,9],['D2',2,8.85]]){assert.equal(L.buildings[id].storeys,storeys,id+' storeys');assert.ok(Math.abs(height(id)-eave)<.1,id+' emitted eave '+height(id));}
    for(const id of ['D7','D8']){const f=fsFor(id+'_arcade')[0];assert.equal(f.floors,2);assert.ok(f.bays>=12&&f.bays<=13);assert.ok(f.verandaWidth>=2.1);}
    assert.equal(L.buildings.D6.bays,9);assert.equal(L.buildings.D6.projectingBays,3);assert.ok(Math.abs(height('C2')-(ref.E.D6.eave+2.6))<.1);assert.ok(Math.abs(height('P1')-.8)<.05);assert.ok(Math.abs(height('F1')-17.4)<.02); // FLAGGAME: owner 19/11, 17 m model + existing 0.4 m offset.
    const w=width(ref.E,ref.a,ref.n),w0=width(reference(1).E,ref.a,ref.n);assert.ok(Math.abs(w-w0*1.0493)<.15);
    // owner 19/11: windows per photos (NQWIN1 survey row "D1 | north street | 9 bays | 4 rows | tall rectangular green shuttered/glazed windows", N146 N147).
    // The four rows keep the approved sills .8/3.5/6.75/9.65; they are now surveyed 1.9 m openings instead of louvre cards, so the rows are read from the opening records.
    const d1=fsFor('D1')[0],d1north=b.info.campus.openings.filter(o=>o.host==='D1'&&o.frame.n[1]<-.5),rows=new Set(d1north.map(o=>o.v0.toFixed(3)));assert.ok(d1.ranges.length);
    assert.deepEqual([...rows].sort((a,c)=>a-c),['0.800','3.500','6.750','9.650'],'four emitted D1 window rows at the approved sills');assert.equal(d1north.length,36,'nine bays in each of the four rows');
    for(const o of d1north)for(const part of ['frame','glass','backing'])assert.ok(b.info.campus.features.find(f=>f.id===o.id+'_'+part)?.ranges.length,o.id+' has '+part);
    assert.equal(d1.ranges.filter(r=>r.key.startsWith('nq_louvres')).length,0,'no old louvre card is left behind the new D1 openings');assert.equal(fsFor('D1_street_cross_gable').length,1);assert.ok(L.buildings.D1.groundFloor>=5.5&&L.buildings.D1.groundFloor<=6.8);assert.ok(height('D1')>=11.5&&height('D1')<=13.7);
    assert.ok(Math.abs(height('D2_parapet')-9.42)<.1);assert.ok(Math.abs(height('D4_roof')-11.66)<.3);assert.ok(height('G1a_roof')<height('G1_roof'));assert.ok(height('G1b_roof')<height('G1_roof'));
    for(const [id,h]of [['D3',8.6],['D3_roof',10.77],['D4_north_pediment',11.66],['D9_west_parapet',4.1],['G1_roof',6.92]])assert.ok(Math.abs(height(id)-h)<.1,id+' actual emitted height');
    const south=ref.E.D1.poly.map((p,i,P)=>[p,P[(i+1)%P.length]]).filter(P=>Math.hypot(...sub(P[1],P[0]))>25).sort((a,b)=>probe.mid(b)[1]-probe.mid(a)[1])[0],su=unit(sub(south[1],south[0])),sn=[-su[1],su[0]],sl=Math.hypot(...sub(south[1],south[0]));
    // owner 19/11: windows per photos (NQWIN1 survey row "D1 | south yard | 9 bays | 4 rows | rectangular glazing; five large open lower bays", N057 N133 N134 N136 N137).
    // Same rule as before, read from the surveyed openings: below the second floor the south wall has windows only at the hall ends; the five middle bays are the open hall entries.
    let southShutters=0;const d1south=b.info.campus.openings.filter(o=>o.host==='D1').map(o=>({o,p:[o.frame.a[0]+o.frame.u[0]*(o.u0+o.u1)/2,o.frame.a[1]+o.frame.u[1]*(o.u0+o.u1)/2]})).filter(q=>Math.abs(dot(sub(q.p,south[0]),sn))<.05);
    for(const {o,p} of d1south.filter(q=>q.o.v0+2<8.1&&q.o.facade!=='yard-entry')){southShutters++;const u=dot(sub(p,south[0]),su);assert.ok(u<sl*2/9||u>sl*7/9,'the columned parking hall has no window screens');}
    assert.ok(southShutters>0,'south windows remain at the hall ends');{const hall=d1south.filter(q=>q.o.facade==='yard-entry');assert.equal(hall.length,5,'five open lower hall bays');for(const {p} of hall){const u=dot(sub(p,south[0]),su);assert.ok(u>sl*2/9&&u<sl*7/9,'hall entries are the middle bays');}}
    assert.deepEqual(C.features.filter(f=>f.id.startsWith('D4_')&&f.kind==='inward').map(f=>f.id),['D4_east_arcade'],'D4 only has the east arcade');
    const d1a=ref.E.D1.poly[0],d1u=unit(sub(ref.E.D1.poly[1],d1a)),span=Math.hypot(...sub(ref.E.D1.poly[1],d1a)),cross=verts('D1_street_cross_gable').map(p=>dot(sub([p[0],p[2]],d1a),d1u)),fraction=1-(Math.min(...cross)+Math.max(...cross))/2/span;
    assert.ok(fraction>=.46&&fraction<=.52,'actual street cross-gable centre '+fraction);
    assert.ok(Math.abs(Math.max(...cross)-Math.min(...cross)-9)<.05,'actual street cross-gable width');
    for(const id of ['D6_parapet_0',...C.features.filter(f=>f.id.startsWith('D6_parapet_')&&f.id!=='D6_parapet_0').map(f=>f.id)])assert.ok(height(id)>10.4+.9,'both A3 end parapets rise above the eave');
    const ramp=fsFor('D9')[0];assert.ok(ramp.rise>=3);assert.ok(ramp.maxSlope<=1/6);assert.ok(Math.abs(height('D9')-4.1)<.05,'ramp rail rises with the walking plane');
    const slopes=[];for(const r of ramp.ranges){const bb=b.buffers.get(r.key);for(let i=r.start;i<r.start+r.count;i+=3){const p=bb.i.slice(i,i+3).map(j=>bb.p.slice(j*3,j*3+3)),a=p[1].map((v,j)=>v-p[0][j]),c=p[2].map((v,j)=>v-p[0][j]),n=[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];if(n[1]>.01&&Math.hypot(n[0],n[2])>.001)slopes.push(Math.hypot(n[0],n[2])/n[1]);}}
    assert.ok(slopes.length>=2&&slopes.every(v=>v<=1/6),'emitted D9 slope planes '+slopes);
  });
  test('A3 three clock rays include real installed vegetation and the legacy world loop',async()=>{
    const target=[ref.E.C1.point[0],2+ref.E.C1.centre,ref.E.C1.point[1]],normal=unit(sub(ref.E.G1.point,ref.E.C1.point)),theta=ref.E.G1.facing_deg*Math.PI/180,gt=[Math.cos(theta),Math.sin(theta)];
    const eyes=[ref.E.G1.point,...[-1,1].map(s=>add(ref.E.G1.point,mul(gt,s*ref.E.G1.pedestrianOffset)))].map(p=>add(p,mul(normal,-2))).map(p=>[p[0],3.65,p[1]]);
    const ray=probe.campusRay(b,eyes,target);assert.deepEqual(ray.hits,[],'campus sightline');
    const trees=await import(pathToFileURL(b.root+'/js/trees.js')),scene=new T.Scene();for(const p of b.pend.plants)trees.plant(...p);const sys=trees.buildTrees(scene,{facade:false,groundHeight:()=>2,R:500});scene.updateMatrixWorld(true);
    for(const eye of eyes){const origin=new T.Vector3(...eye),end=new T.Vector3(...target),rc=new T.Raycaster(origin,end.clone().sub(origin).normalize(),.01,origin.distanceTo(end)-.15);assert.equal(rc.intersectObject(scene,true).length,0,'installed tree sightline');}
    const source=fs.readFileSync(b.root+'/js/world.js','utf8'),start=source.indexOf('    // sân trường: vài cây bàng/xà cừ lớn'),end=source.indexOf('\n  }\n',start),loop=source.slice(source.indexOf('\n',start)+1,end);assert.ok(start>=0&&end>start);
    const count=active=>{const planted=[];new Function('lmActiveList','lmOBB','lmAt','_lmHash','P','world','veg','addCollider',loop)(()=>active?[['thptnq']]:[],()=>({hu:10,hv:10}),()=>[0,0],()=>.5,[],{landmarkHit:()=>false},{plant:(...p)=>planted.push(p)},()=>{});return planted.length;};
    assert.equal(count(true),0,'six legacy trees absent for procedural NQ');assert.equal(count(false),6,'lmproc=off retains six legacy trees');console.log('NQCAMPUS4_RAY '+JSON.stringify({tier:b.k.tier,eyes,target,tests:ray.tested,installedTrees:sys.recs.length}));
  });
  // INTEG2: owner 19/11: campus shell integrity fixes; NQFINAL +49 and NQFENCE1 +549 give T1 9496; NQROOF1 -51 and STAIRCAM1 +120 give 9565; NQWIN2 +2864-105 +239-4 gives the final 12559, cap 12559+150=12709 (T3 32238+500=32738); owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst.
  test('A4 finite, unique, contained T1/T3 triangles and no coplanar overlap',()=>{const audit=probe.geometryAudit(b);assert.deepEqual([audit.invalid,audit.badNormals,audit.degenerate,audit.duplicates,audit.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);assert.ok(audit.triangles<=(b.k.tier===1?15870:36145));assert.ok(audit.calls<=8);console.log('NQCAMPUS4_GEOMETRY '+JSON.stringify(audit));});
  test('A4 ground union, seated bases and fixed rear clearances',()=>{
    const audit=integrityAudit(b,ref.E,DATA.lot);assert.ok(audit.groundErrorShare<=.01,'ground union differs from lot minus independent footprints');
    assert.ok(audit.D4lane.north>=2.4);assert.ok(audit.D4lane.min>=2);assert.ok(audit.D8_N1_strip>=4);
    for(const r of audit.roots)assert.ok(r.wallDistance>=1,r.id+' moved-wall clearance');
    for(const r of audit.bases)assert.ok(Math.abs(r.error)<=.05001,r.id+' base support '+r.error);
    console.log('NQCAMPUS4_INTEGRITY '+JSON.stringify(audit));
  });
  test('A4 actual projected campus triangles avoid public road and sidewalk geometry',()=>{
    const streets=fixedStreetTriangles(DATA.lot),audit=streetAudit(b,streets);assert.deepEqual(audit.hits,[]);assert.ok(streets.length>0);
    const P=streets[0].P;b.buffers.set('injected_street_triangle',{p:P.flatMap(p=>[p[0],4,p[1]]),i:[0,1,2]});assert.ok(streetAudit(b,streets).hits.length>0,'street intrusion mutation is detected');b.buffers.delete('injected_street_triangle');
    console.log('NQCAMPUS4_STREETS '+JSON.stringify(audit));
  });
  test('A5 sampled capsule routes, live terrace support and negative crossings',()=>{
    const {routes}=nav.buildRoutes(b),report=probe.routeAudit(b,routes);for(const id of ['G1_0','G1_1','G1_central','podium','G2_D9','S2','S8','S9','S2_passage','D3','Y6_N1'])assert.ok(report.some(r=>r.id===id));
    assert.ok(Math.abs(report.find(r=>r.id==='S2_passage').endY-2.08)<.01,'PC12 passage remains at grade below the upper flight');
    const passage=routes.S2_passage.slice(-4),ray=new T.Ray(),up=new T.Vector3(0,1,0),hit=new T.Vector3();let headroom=Infinity;
    for(const p of probe.sampleRoute(passage)){ray.set(new T.Vector3(p[0],2.081,p[1]),up);for(const bb of b.buffers.values())for(let i=0;i<bb.i.length;i+=3){const tri=bb.i.slice(i,i+3).map(j=>new T.Vector3(...bb.p.slice(j*3,j*3+3)));if(ray.intersectTriangle(...tri,false,hit)&&hit.y>2.2)headroom=Math.min(headroom,hit.y-2.08);}}
    assert.ok(headroom>=2.05,'PC12 passage headroom '+headroom);
    const g=ref.E.G1.point;assert.ok(nav.clearanceAt(b,g)>=.45,'F2: open central passage must be walkable');for(const id of ['B1','B4','D2'])assert.ok(nav.clearanceAt(b,probe.mid(ref.E[id].poly))<0||id==='D2'&&nav.clearanceAt(b,ref.E[id].poly[0])<=0,'bed/wall crossings block '+id);
    const edge=ref.E.P1.poly[0];assert.ok(nav.clearanceAt(b,edge)<.05,'podium side edges block at ground');
    const blocker=routes.G1_0[Math.floor(routes.G1_0.length/2)];b.pend.colliders.push([...blocker,1]);assert.throws(()=>probe.routeAudit(b,{mutated:routes.G1_0}),/clearance/);b.pend.colliders.pop();console.log('NQCAMPUS4_ROUTES '+JSON.stringify(report));
  });
  test('A5 re-derived event props clear buildings and the two-metre sightline corridor',async()=>{
    const {SITE}=await import('../js/nq/site.js'),buildings=['D1','D2','D3','D4','D6','D7','D8','J1','J2','N1','H1','H2','H3','H4'].map(id=>ref.E[id].poly).concat([ref.E.D4.loggia]);
    const baseArea=unionArea(buildings),axis=[ref.E.G1.point,probe.mid([ref.E.P1.poly[1],ref.E.P1.poly[2]])];
    for(const q of [SITE.photo,SITE.board,...SITE.stalls]){const t=q.yaw*Math.PI/180,c=Math.cos(t),s=Math.sin(t),P=[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]].map(([x,z])=>[q.x+x*c+z*s,q.z-x*s+z*c]);assert.ok(probe.area(P)+baseArea-unionArea([...buildings,P])<1e-5,q.id+' intersects a building');assert.ok(probe.distance([q.x,q.z],...axis)-Math.hypot(q.w,q.d)/2>=2,q.id+' sightline corridor');}
    assert.ok(Math.hypot(SITE.stalls[0].x-SITE.stalls[1].x,SITE.stalls[0].z-SITE.stalls[1].z)>=8.01);
    assert.equal(SITE.stage.existingPodium,true);assert.ok(hausdorff(SITE.stage.ring,ref.E.P1.poly)<.01);
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
