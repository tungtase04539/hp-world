await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget,triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const {roofAudit,attachmentAudit}=await import('../tools/qa/nqroof/audit.mjs');
const {basis,at,uv}=await import('../js/lm/thptnq_geometry.js');
const {rayScene}=await import('../tools/qa/nqfinal/audit.mjs');

if(process.env.NQROOF1_CHILD!=='1'){
  for(const tier of [1,3])test('NQROOF1 emitted roof envelope T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQROOF1_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await buildTarget(),F=built.info.campus.features,E=built.info.campus.elements;
  const audit=roofAudit(built),feature=id=>F.find(f=>f.id===id),tileTriangles=id=>triangles(built,{ranges:feature(id).ranges.filter(r=>r.key.startsWith('tileFR|'))});
  for(const r of audit.rows)test(r.id+' covers the independent eave/arcade polygon on a 0.25 m grid',()=>{
    assert.ok(r.samples>10);assert.ok(r.coverage>=.995,JSON.stringify(r));assert.equal(r.slabs,0,JSON.stringify(r));
  });
  test('D1 street gable reaches the main ridge and joins two real valley lines',()=>{
    const q=E.D1,f=basis(q.poly[0],q.poly[1]),P=q.poly.map(p=>uv(f,p)),lo=Math.min(...P.map(p=>p[0])),hi=Math.max(...P.map(p=>p[0])),front=Math.max(...P.map(p=>p[1]));
    const mid=lo+(hi-lo)*(1-q.crossGableFraction),tiles=tileTriangles('D1_street_cross_gable');
    for(const u of [-3,-1,0,1,3]){
      const p=at(f,mid+u,front-.15),ray=new built.T.Ray(new built.T.Vector3(p[0],40,p[1]),new built.T.Vector3(0,-1,0));
      const hits=tiles.map(t=>ray.intersectTriangle(...t.map(p=>new built.T.Vector3(...p)),true,new built.T.Vector3())).filter(Boolean);
      assert.ok(hits.length,'the street gable must face the street, not run parallel to it');
      const y=E.D1.eave+(E.D1.ridge-E.D1.eave)*(1-Math.abs(u)/(q.crossGableWidth/2))+built.k.F.y0;
      assert.ok(Math.abs(Math.max(...hits.map(p=>p.y))-y)<.05,'street gable follows the surveyed 9 m span');
    }
    const main=tileTriangles('D1_roof'),cross=tiles,all=[...main,...cross];
    for(let u=mid-4;u<mid+4;u+=.5)for(let v=front-7;v<front-.3;v+=.5){
      const p=at(f,u+.073,v+.037),ray=new built.T.Ray(new built.T.Vector3(p[0],40,p[1]),new built.T.Vector3(0,-1,0));
      const hits=all.map(t=>ray.intersectTriangle(...t.map(p=>new built.T.Vector3(...p)),true,new built.T.Vector3())).filter(Boolean);
      assert.equal(hits.length,1,'one tiled surface at the union; no opening or buried overlapping roof');
    }
  });
  test('D2 tiles sit above its finished deck and the original parapet height stays fixed',()=>{
    const r=feature('D2_roof'),deck=feature('D2_roof_deck');
    assert.ok(r.eave>E.D2.eave,'tile eave must not sink through the interior ceiling');
    assert.ok(deck?.finished,'the surrounding flat zone is a deliberately finished roof');
    assert.equal(audit.rows.find(r=>r.id==='D2').coverage,1,'the skewed shell corners remain inside the finished deck');
    assert.equal(r.ridge,E.D2.ridge);
    assert.ok(Math.max(...triangles(built,feature('D2_parapet')).flat().map(p=>p[1]))<=E.D2.ridge+built.k.F.y0+.001);
  });
  test('N1 low sheet covers every 2.60 m post',()=>{
    const roof=feature('N1_roof');assert.ok(roof.eave>=2.64);assert.equal(roof.ridge,2.83);
  });
  for(const id of ['H1','H2','H3','H4'])test(id+' flat roof closes its underside',()=>{
      const ts=triangles(built,feature(id+'_roof')),ys=ts.flat().map(p=>p[1]);
      assert.ok(Math.max(...ys)-Math.min(...ys)>=.099,id+' needs an underside below its top');
      const p=E[id].poly.reduce((a,p)=>[a[0]+p[0]/E[id].poly.length,a[1]+p[1]/E[id].poly.length],[0,0]),bottom=Math.min(...ys);
      const ray=new built.T.Ray(new built.T.Vector3(p[0]+.017,bottom-.05,p[1]+.023),new built.T.Vector3(0,1,0));
      const hits=ts.map(t=>ray.intersectTriangle(...t.map(p=>new built.T.Vector3(...p)),true,new built.T.Vector3())).filter(Boolean);
      assert.ok(hits.some(p=>Math.abs(p.y-bottom)<.001),id+' has a downward-facing bottom, independently of DoubleSide rendering');
  });
  test('the thin bike-shed sheet closes its edges',()=>{
    const ts=triangles(built,feature('N1_roof'));
    assert.ok(ts.some(t=>Math.abs((t[1][2]-t[0][2])*(t[2][0]-t[0][0])-(t[1][0]-t[0][0])*(t[2][2]-t[0][2]))<1e-8),'vertical sheet edges close the four-centimetre skin');
  });
  test('G1 main roof covers the street edges of both tall pier copings',()=>{
    assert.ok(feature('G1_roof').eave>5.10);assert.equal(feature('G1_roof').ridge,E.G1.ridge);
    const q=E.G1,t=[Math.cos(q.facing_deg*Math.PI/180),Math.sin(q.facing_deg*Math.PI/180)],f=basis(q.point.map((v,i)=>v-t[i]*9.6),q.point.map((v,i)=>v+t[i]*9.6)),ray=rayScene(built);
    for(const u of [7.1,8.2,10.47,12.1])for(const v of [-.49,-.46,-.44]){
      const p=at(f,u,v),hit=ray([p[0],30,p[1]],[0,-1,0]);assert.ok(hit?.key.startsWith('tileFR|'),'tall pier coping must not protrude through the lower side canopy');
    }
  });
  test('every roof-layer connected component touches masonry, piers or a ceiling',()=>{
    const a=attachmentAudit(built);assert.deepEqual(a.unattached,[],JSON.stringify(a));
  });
  test('removing a D4 slope and detaching a tile are both detected',()=>{
    const f=feature('D4_roof'),r=f.ranges.find(r=>r.key.startsWith('tileFR|')),b=built.buffers.get(r.key),saved=b.i.slice(r.start,r.start+r.count);
    for(let i=r.start;i<r.start+r.count;i++)b.i[i]=saved[0];
    assert.ok(roofAudit(built).rows.find(r=>r.id==='D4').coverage<.995,'coverage is based on emitted triangles');
    b.i.splice(r.start,r.count,...saved);
    const oldP=b.p.length,oldN=b.n.length,oldC=b.c.length,oldU=b.u.length,oldI=b.i.length;
    for(const i of saved.slice(0,3)){b.p.push(b.p[i*3]+.2,b.p[i*3+1]+15,b.p[i*3+2]);b.n.push(...b.n.slice(i*3,i*3+3));b.c.push(...b.c.slice(i*3,i*3+3));b.u.push(...b.u.slice(i*2,i*2+2));b.i.push(b.p.length/3-1);}
    F.push({id:'D4_detached_tile',kind:'roof',ranges:[{key:r.key,start:oldI,count:3}]});
    assert.ok(attachmentAudit(built).unattached.some(c=>c.ids.includes('D4_detached_tile')),'floating roof triangles cannot seed their own support');
    F.pop();b.p.length=oldP;b.n.length=oldN;b.c.length=oldC;b.u.length=oldU;b.i.length=oldI;
  });
  test('roof clipping stays within the existing campus draw and triangle budgets',()=>{
    // INTEG2: NQFENCE1's private inward boundary material makes 7 calls; T1 cap = final measured 9565 + 150 (owner 19/11: campus shell integrity fixes).
    assert.equal(audit.summary.calls,8);assert.ok(audit.summary.triangles<=(built.k.tier<=1?15870:36145)); // +1 call and new caps: NQWIN2 opening atlas (final T1 12559 + 150, T3 32238 + 500).
    assert.equal(audit.summary.invalid,0);assert.equal(audit.summary.badNormals,0);
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
