await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/layout_probe.mjs');
const nav=await import('../tools/nq/campus4af_routes.mjs');
if(process.env.NQCAMPUS4AF_CHILD!=='1'){
  for(const tier of [1,3])test('owner F1–F5 geometry and access T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS4AF_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:12<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await probe.buildLayout(),C=b.info.campus,L=b.info.layout;
  const feature=id=>C.features.find(f=>f.id===id),points=id=>probe.points(b,feature(id)),top=id=>Math.max(...points(id).map(p=>p[1]))-2;
  test('F1: the complete D3 has two storeys and no tower or split roof',()=>{
    assert.ok(L.buildings?.D3,'F1 requires the surveyed D3 envelope');
    assert.equal(L.buildings.D3.storeys,2,'F1 owner overrides PC03');
    assert.ok(Math.abs(top('D3')-8.6)<.01);assert.ok(Math.abs(top('D3_roof')-10.77)<.01);
    assert.ok(!feature('D3_high')&&!feature('D3_low'));assert.equal(feature('D3_roof').hipEnds,1);
    // owner 19/11: windows per photos (NQWIN1 survey row "D3 | south gable | paired glazed/panelled central door, two rectangular windows, upper arch", N075 N076; before: four opaque leaves).
    assert.equal(feature('D3_south_facade').doorLeaves,2);{const south=C.openings.filter(o=>o.host==='D3'&&o.facade==='south');assert.deepEqual(south.map(o=>o.type).sort(),['rect-door','rect-glass','rect-glass','tall-arch'],'one paired door, two windows, one upper arch');assert.equal(south.filter(o=>o.door).length,1);}assert.equal(feature('D3_south_steps').treads,3);
    assert.equal(feature('D3_south_facade').upperArchedWindows,1);
    const south=points('D3_south_pediment');assert.ok(Math.abs(Math.max(...south.map(p=>p[2]))-Math.max(...C.footprints.D3.map(p=>p[1])))<.05);
  });
  test('F2/F3: measured arched soffits, open central route, pedestrian routes and closed wall panels',()=>{
    assert.equal(feature('G1').leavesOpen,true);assert.equal(feature('G1').openDeg,65); // NQGATE1 owner decision 2, 17/11.
    assert.equal(feature('G1').archCrown,3.5);assert.equal(feature('G2').blankBoard,true);
    const route=nav.buildRoutes(b).routes;assert.ok(route.G1_central);probe.routeAudit(b,{central:route.G1_central,north:route.G1_0,south:route.G1_1,D3:route.D3});
    const g=L.gate.point,theta=L.gate.facing_deg*Math.PI/180,t=[Math.cos(theta),Math.sin(theta)],n=[-t[1],t[0]];
    let boardVertices=0;
    for(const r of feature('G1').ranges)if(r.key.startsWith('sign_thptnq')){
      const buf=b.buffers.get(r.key);for(const i of new Set(buf.i.slice(r.start,r.start+r.count))){const p=buf.p.slice(i*3,i*3+3),y=p[1]-2,v=(p[0]-g[0])*n[0]+(p[2]-g[1])*n[1];if(y<4.19||y>4.94||v>-.5)continue;const u=(p[0]-g[0])*t[0]+(p[2]-g[1])*t[1];assert.ok(Math.abs(buf.u[i*2]-(.5-u/4.2))<1e-5,'street name board must read left to right');boardVertices++;}
    }assert.ok(boardVertices>=4,'two-line street name board has emitted UVs');
    for(const u of [-9,-7.9,-4.9,4.9,7.9,9])assert.ok(nav.clearanceAt(b,[g[0]+u*t[0],g[1]+u*t[1]])<.1,'wall or gatehouse at '+u);
    for(const id of ['G1','G2']){
      const f=feature(id),angle=C.elements[id].facing_deg*Math.PI/180,n=[-Math.sin(angle),Math.cos(angle)],hit=(u,y)=>{
        const t=[Math.cos(angle),Math.sin(angle)],p=[f.centre[0]+t[0]*u,2+y,f.centre[1]+t[1]*u];return probe.campusRay(b,[[p[0]-n[0]*1.5,p[1],p[2]-n[1]*1.5]],[p[0]+n[0]*1.5,p[1],p[2]+n[1]*1.5]).hits;
      };
      assert.equal(hit(0,f.archCrown-.18).length,0,id+' crown is a real opening');
      assert.ok(hit(f.passage/2-.12,f.archCrown-.18).length>0,id+' curved haunch is real geometry');
    }
  });
  test('F4: two thin rings leave the pavers visible through their centre',()=>{
    const f=feature('X1');assert.equal(f.rings,2);assert.equal(f.lineWidth,.12);assert.ok(f.fillOpacity<=.3);
    const x=C.elements.X1.point,T=b.T,ray=new T.Ray(new T.Vector3(x[0],3,x[1]),new T.Vector3(0,-1,0));
    for(const tri of probe.tris(b,f))assert.equal(ray.intersectTriangle(...tri.map(p=>new T.Vector3(...p)),false,new T.Vector3()),null,'no solid disc at emblem centre');
    for(const f of C.features.filter(f=>f.kind==='band')){assert.equal(f.colour,'#96584a');assert.ok(f.ranges.every(r=>r.key.startsWith('nq_paving|')),'bands share authored paver joints and lighting');}
  });
  test('F5: D7 arcade arches finish below the floor and roof soffits',()=>{
    const f=feature('D7_arcade');assert.ok(f,'D7 arcade has emitted geometry');
    const q=C.elements.D7,P=probe.points(b,f),a=q.yard_face[0],v=q.yard_face[1].map((x,i)=>x-a[i]),length=Math.hypot(...v),u=v.map(x=>x/length),n=[-u[1],u[0]],local=p=>({x:(p[0]-a[0])*u[0]+(p[2]-a[1])*u[1],y:p[1]-2,z:(p[0]-a[0])*n[0]+(p[2]-a[1])*n[1]});
    // NQFINAL Stage 1(a): the continuous roof ceiling owns the upper soffit.
    const vertices=[...P,...points('D7_roof_ceiling')].map(local),gaps=[];
    for(const h of [q.upperFloor,q.eave]){
      const soffit=vertices.filter(p=>Math.abs(p.y-(h-.22))<1e-5&&p.z<-.17);assert.ok(soffit.length,'real underside vertices');
      for(let i=0;i<q.bays;i++){
        const x=(i+.5)*length/q.bays,crown=vertices.filter(p=>Math.abs(p.x-x)<1e-5&&Math.abs(p.z)<.003&&p.y<h-.15&&p.y>h-.4);assert.ok(crown.length,'real arch crown in bay '+i);
        const gap=Math.min(...soffit.map(p=>p.y))-Math.max(...crown.map(p=>p.y));assert.ok(gap>=.01999,'actual arch must remain below soffit: '+gap);gaps.push(gap);
      }
    }
    console.log('F5_D7_MEASURED '+JSON.stringify({tier:b.k.tier,id:'D7_arcade',minGap:Math.min(...gaps),maxGap:Math.max(...gaps)}));
  });
}
