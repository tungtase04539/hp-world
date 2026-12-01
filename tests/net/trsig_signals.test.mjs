await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {fileURLToPath}=await import('node:url');
const path=await import('node:path');
const {buildRoadNet}=await import('../../js/roadnet.js');
const {ROADS_DT}=await import('../../js/mapdata.js');
const marks=await import('../../js/roadmarks.js');
const presentation=await import('../../js/traffic_signals.js');
const THREE=await import('three');
const {OPERA,isOpera,canonicalPlan,auditVisibility,auditVehicle,visibleFrom}=await import('../../tools/qa/trsig/rays.mjs');
const deps={groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE};
const net=buildRoadNet(ROADS_DT,deps);
const baseline=JSON.parse(fs.readFileSync(new URL('../../tools/qa/trsig/base_junctions.json',import.meta.url)));

test('TRSIG Opera ring junctions are signalised',()=>{
  for (const [x,z] of OPERA) {
    const J = net.junctions.find(j => Math.hypot(j.x-x,j.z-z) < 3);
    assert.ok(J?.signal === true, 'TRSIG ' + x + ',' + z + ' signal=' + J?.signal);
  }
});

test('TRSIG owner evidence changes exactly three junctions and preserves all other plans and zebras',()=>{
  assert.deepEqual(marks.OWNER_SIGNALS,OPERA);
  const property=Object.getOwnPropertyDescriptor(marks.OSM_SIGNALS,'owner');
  assert.equal(property?.enumerable,false);assert.equal(property?.value,marks.OWNER_SIGNALS);
  const without=JSON.parse(JSON.stringify(marks.OSM_SIGNALS));
  assert.deepEqual(marks.OSM_SIGNALS,without,'OSM array identity and enumerable data remain compatible');
  assert.equal(marks.OSM_SIGNALS.length,88);
  assert.equal(net.junctions.length,baseline.length);
  const changed=[];
  for(let i=0;i<baseline.length;i++){
    const before=baseline[i],after=net.junctions[i];
    assert.equal(after.x,before.x);assert.equal(after.z,before.z);
    if(isOpera(after)){
      assert.equal(before.signal,false);assert.equal(after.signal,true);assert.equal(after.zebra,true);
      assert.equal(after.sigSrc,'owner');changed.push([after.x,after.z]);
    }else{
      assert.equal(after.signal,before.signal,`signal ${after.x},${after.z}`);
      assert.equal(after.zebra,before.zebra,`zebra ${after.x},${after.z}`);
      assert.deepEqual(canonicalPlan(after.plan),before.plan,`plan ${after.x},${after.z}`);
      assert.deepEqual(after.arms.map(a=>a.zebra),before.arms.map(a=>a.zebra));
    }
    if(after.signal)assert.ok(['osm','owner','pano'].includes(after.sigSrc));
  }
  assert.equal(changed.length,3);assert.equal(net.stats.sigOwner,3);
  const override=buildRoadNet(ROADS_DT,{...deps,OWNER_SIGNALS:[]});
  for(const [x,z]of OPERA)assert.equal(override.junctions.find(j=>Math.hypot(j.x-x,j.z-z)<3).signal,false,'explicit deps override attached evidence');
  for(const s of net.signals){const one=ROADS_DT[s.ri].traffic?.oneway||0;assert.ok(!one||one===(s.dir>0?2:1),'inbound arms only');}
});

test('TRSIG every arm tip is over the carriageway, including the mirrored Lac Long poles',()=>{
  const arm=presentation.SIGNAL_GEOMETRY?.arm??3.4;let mirrored=0;
  for(const s of net.signals){
    const line=net.signalLines.find(l=>l.ref===s.entry),dot=(line.x-s.x)*s.nx+(line.z-s.z)*s.nz;
    const side=s.side??1;if(side<0)mirrored++;
    const tip={x:s.x+side*arm*s.nx,z:s.z+side*arm*s.nz},surface=net.surfaceAt(tip.x,tip.z);
    assert.ok(surface>.10&&surface<.20,`TRSIG arm misses carriageway J(${s.jx},${s.jz}) side=${side} surface=${surface}`);
    assert.equal(side,Math.sign(dot));
  }
  assert.ok(mirrored>=2);assert.ok(net.signals.filter(s=>Math.hypot(s.jx+541,s.jz+470)<3).some(s=>s.side===-1));
  const heads=presentation.createTrafficSignals(net.signals),m=new THREE.Matrix4(),meshes=[];
  heads.poles.traverse(o=>{if(o.isInstancedMesh)meshes.push(o);});
  assert.ok(meshes.length<=2);assert.ok(meshes.some(o=>o.name==='traffic_signal_poles_mirrored'));
  for(const mesh of meshes)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);assert.ok(m.determinant()>.999,'det +1 instance basis');}
  for(const s of net.signals){
    let transform;
    for(const mesh of meshes)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);if(Math.hypot(m.elements[12]-s.x,m.elements[14]-s.z)<.001)transform=m.clone();}
    assert.ok(transform);
    const tip=new THREE.Vector3((s.side??1)*arm,presentation.SIGNAL_GEOMETRY.height,0).applyMatrix4(transform);
    const surface=net.surfaceAt(tip.x,tip.z);assert.ok(surface>.10&&surface<.20,'built arm tip is over road geometry');
  }
});

test('TRSIG actual merged housings hide both pedestrian figures from every own-arm driver lane',()=>{
  const heads=presentation.createTrafficSignals(net.signals),result=auditVisibility(net,heads);
  console.log('TRSIG_RAYS '+JSON.stringify(result));
  assert.ok(result.driver.rays>20000);
  assert.equal(result.driver.visible,0,JSON.stringify(result.driver.examples));
  assert.ok(result.pedestrian.worst>=.8,JSON.stringify(result.pedestrian.examples));
});

test('TRSIG drivers 15 to 60 metres upstream see their own vehicle aspect on at least one head',()=>{
  const heads=presentation.createTrafficSignals(net.signals,{readPhase:(_s,t)=>({vehicle:Math.floor(t)%3,pedestrian:false,remaining:10,walkRemaining:0})});
  const result=auditVehicle(net,heads);console.log('TRSIG_VEHICLE_RAYS '+JSON.stringify(result));
  assert.equal(result.blocked,0,JSON.stringify(result.examples));
  assert.equal(heads.lamps.castShadow,false);
  const dims=presentation.SIGNAL_GEOMETRY;assert.ok(dims);assert.ok(dims.pedestrian.depth<=.35);assert.ok(dims.pedestrian.scale<=1.5);
});

test('TRSIG vehicle cheeks cut off cross-street views and countdown offsets mirror with the housing',()=>{
  const slots=presentation.SIGNAL_SLOTS,m=new THREE.Matrix4(),digitPositions=[];
  for(const side of [1,-1]){
    const heads=presentation.createTrafficSignals([{x:0,y:2,z:0,dx:0,dz:1,nx:-1,nz:0,side,jx:0,jz:0,phase:0}],
      {readPhase:()=>({vehicle:0,pedestrian:false,remaining:25,walkRemaining:0})});
    heads.poles.updateMatrixWorld(true);
    for(const start of [slots.high,slots.low]){
      heads.lamps.getMatrixAt(start,m);
      const target={point:new THREE.Vector3().setFromMatrixPosition(m),normal:new THREE.Vector3(0,0,-1).transformDirection(m)};
      for(const angle of [-80,-60,-50,50,60,80]){
        const direction=target.normal.clone().applyAxisAngle(new THREE.Vector3(0,1,0),angle*Math.PI/180);
        assert.equal(visibleFrom(heads.poles,target.point.clone().addScaledVector(direction,20),target),false,`head side=${side}, angle=${angle}`);
      }
    }
    const centers=[0,1].map(d=>{
      const sum=new THREE.Vector3();for(let k=0;k<7;k++){heads.lamps.getMatrixAt(slots.digits+d*7+k,m);sum.add(new THREE.Vector3().setFromMatrixPosition(m));}return sum.divideScalar(7);
    });
    // TRAFDIGIT1: the fixture's face normal is world +Z, so the driver looks along -Z with world +X on the RIGHT.
    // Tens digit on the left and units on the right, for both housing sides (remaining=25 -> '2','5').
    assert.ok(centers[1].clone().sub(centers[0]).dot(new THREE.Vector3(1,0,0))>.26,`side=${side}: tens digit reads on the driver's left`);
    // '2' lights segment b (top right, k=1) and e (bottom left, k=4): they must sit right / left of the digit centre for the driver.
    {const at=k=>{heads.lamps.getMatrixAt(slots.digits+k,m);return new THREE.Vector3().setFromMatrixPosition(m);};
     assert.ok(at(1).x>centers[0].x+.05,`side=${side}: top-right segment is on the driver's right`);assert.ok(at(4).x<centers[0].x-.05,`side=${side}: bottom-left segment is on the driver's left`);}
    digitPositions.push(Array.from({length:14},(_,k)=>{
      heads.lamps.getMatrixAt(slots.digits+k,m);return new THREE.Vector3().setFromMatrixPosition(m);
    }));
  }
  // TRAFDIGIT1: only the housing moves with the pole side; the glyph itself is identical (not mirrored).
  {const shift=digitPositions[1][0].clone().sub(digitPositions[0][0]);assert.ok(Math.abs(shift.x)>1&&Math.abs(shift.y)<1e-6&&Math.abs(shift.z)<1e-6,'the mirrored housing sits on the other side of the pole');
   for(let k=0;k<14;k++)assert.ok(digitPositions[0][k].clone().add(shift).distanceTo(digitPositions[1][k])<1e-6,'each countdown segment keeps its place inside the housing');}
});

test('TRSIG nearby or same-facing poles never disagree about their vehicle phase',()=>{
  for(let i=0;i<net.signals.length;i++)for(let k=i+1;k<net.signals.length;k++){
    const a=net.signals[i],b=net.signals[k],distance=Math.hypot(a.x-b.x,a.z-b.z),dot=a.dx*b.dx+a.dz*b.dz;
    if(distance<4 || (a.jx===b.jx && a.jz===b.jz && dot>.9)){
      assert.equal(a.phase,b.phase,`TRSIG incompatible poles ${a.entry}/${b.entry} distance=${distance}`);
      assert.deepEqual(canonicalPlan(a.plan),canonicalPlan(b.plan));
    }
  }
});

test('TRSIG no static decorative signal palette or w4Traffic helper survives outside the signal renderer',()=>{
  const root=new URL('../../js/',import.meta.url),findings=[];
  const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,e.name);if(e.isDirectory())walk(file);else if(e.name.endsWith('.js')&&e.name!=='traffic_signals.js'){
    const text=fs.readFileSync(file,'utf8');text.split('\n').forEach((line,i)=>{if(/0xd8342b|0xe6b422|0x33a852|w4Traffic\(/i.test(line))findings.push(`${file}:${i+1}`);});
  }}};walk(fileURLToPath(root));
  assert.deepEqual(findings,[]);
});

test('TRSIGFU QA captures a 12 metre lane view past the parked car with coach disabled',async()=>{
  const {execFileSync}=await import('node:child_process');
  const runner=fileURLToPath(new URL('../../tools/qa/trsig/shots_regression.mjs',import.meta.url));
  const output=execFileSync(process.execPath,['--experimental-vm-modules',runner,
    ...(process.env.TRSIGFU_SHOTS_SOURCE?[process.env.TRSIGFU_SHOTS_SOURCE]:[])],
  {cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']});
  assert.match(output,/TRSIGFU_SHOTS_REGRESSION .* PASS/);
});
