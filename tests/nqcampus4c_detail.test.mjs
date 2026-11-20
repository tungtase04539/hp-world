await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {buildRoutes,clearanceAt}=await import('../tools/nq/campus4af_routes.mjs');
const {overlapAudit}=await import('../tools/qa/nqcampus/copla_probe.mjs');
const {integrityAudit}=await import('../tools/qa/nqcampus/integrity.mjs');

if(!process.env.NQCAMPUS4C_CHILD){
  for(const tier of [1,3])test('4C actual plan-derived detail T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS4C_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await probe.buildLayout(),C=b.info.campus,E=C.elements;
  const get=id=>C.features.find(f=>f.id===id),pts=id=>probe.points(b,get(id));
  test('ten numbered door plates sit on supported corridors and retain PC13 order',()=>{
    const rooms=C.features.filter(f=>f.kind==='room-plate');assert.equal(rooms.length,10,'BASE has no 4C door plates');
    const ground=rooms.filter(f=>f.host==='D7'&&f.row===0).sort((a,b)=>Number(a.key.slice(4))-Number(b.key.slice(4)));
    assert.equal(ground.length,6);assert.deepEqual(ground.map(f=>f.key),['room10','room11','room12','room13','room14','room15']);
    for(let i=1;i<ground.length;i++)assert.ok(ground[i].position[0]>ground[i-1].position[0],'numbers increase east');
    assert.deepEqual(get('detail_room22').position,get('detail_room11').position);
    assert.deepEqual(get('detail_room19').position,get('detail_room14').position);
    // owner 19/11: windows per photos (NQWIN1 survey rows "D7,veranda,1,3,21 wide-arch" and "D7,veranda,1,4,21 arch-door" in OPENING_BY_BAY.csv; room map = content/nq/entries.json P21).
    // Room 21 spans the two bays east of S2 and its door is the second one, so the plate moved from the old shutter bay (S2.bay+1) to the door bay (S2.bay+2).
    assert.equal(get('detail_room21').bay,E.S2.bay+2,'door bay of room 21, second bay east of S2');
    {const entries=JSON.parse(fs.readFileSync(new URL('../content/nq/entries.json',import.meta.url),'utf8')).rooms;
      for(const f of rooms){const room=entries.find(r=>r.id==='P'+f.key.slice(4));assert.ok(room,f.key+' is in the room map');
        assert.ok(Math.hypot(f.position[0]-room.door.x,f.position[1]-room.door.z)<.35,f.key+' plate sits on its own room door (NQENTER1 anchor)');
        const o=C.openings.find(o=>o.door&&o.host===room.host&&o.row===f.row&&Math.hypot(o.frame.a[0]+o.frame.u[0]*(o.u0+o.u1)/2-room.door.x,o.frame.a[1]+o.frame.u[1]*(o.u0+o.u1)/2-room.door.z)<.01);
        assert.ok(o,f.key+' plate belongs to a surveyed door opening');assert.equal(o.room,Number(f.key.slice(4)),f.key+' opening carries the same room number');}}
    for(const f of rooms){
      // owner 19/11: windows per photos — the door itself is now the surveyed arch-door screen (checked above), so a plate is the number quad alone (6 indices) instead of an opaque door skin plus number (12).
      assert.ok(f.plateGap>=.003);assert.ok(f.ranges.length&&probe.points(b,f).length>=6);
      const floor=C.surfaces.filter(s=>s.id.startsWith(f.host==='D7'?f.veranda:'J1_deck')&&Math.abs(s.y-(f.row*E[f.host].upperFloor+.08))<.02);
      // owner 19/11: windows per photos (survey "D7 | veranda | wide arch / door screen", N124 N047): the plate is on the door screen, which is set back
      // by the 0.225 m wall reveal behind the veranda's rear edge; it must still face that veranda floor (reveal + the old 0.03 m).
      assert.ok(floor.some(s=>probe.ringDist(f.position,s.poly)<.225+.03),f.key+' faces an actual supported corridor');
      for(const r of f.ranges)assert.equal(b.buffers.get(r.key).bk,'core','plates share the always-visible inherited atlas');
    }
    assert.equal(get('detail_A2').bayFromEast,2);assert.ok(!get('detail_room27'));
    const key='sign_thptnq|core',atlas=b.buffers.get(key);
    assert.equal(atlas.bk,'core','inherited doors, tiles and archivolts must not acquire farHide');
    for(const id of ['D7_arcade','D8_arcade'])assert.ok(get(id).ranges.some(r=>r.key===key),'inherited '+id+' uses the shared atlas');
    const original=b.pend.builders[0],copy=new original.constructor({...original.f});copy.custom=new Map(original.custom);
    copy.bufs.set(key,Object.fromEntries(Object.entries(atlas).map(([k,v])=>[k,Array.isArray(v)?v.slice():v])));
    const flushed=copy.flush(new b.T.Group(),'atlas_visibility');
    assert.equal(flushed.meshes.length,1);assert.equal(flushed.meshes[0].userData.farHide,undefined,'production flush keeps inherited faces visible beyond 240 m');
  });
  test('yard props extend U1-U4 and existing lamps, without duplicating R1 or stairs',()=>{
    assert.equal(C.features.filter(f=>f.kind==='basketball').length,2);
    for(const f of C.features.filter(f=>f.kind==='basketball')){
      const centre=probe.mid(E.K1.poly),toward=centre.map((v,i)=>v-f.post[i]);
      const braces=probe.tris(b,f).filter(P=>Math.abs(Math.max(...P.map(p=>p[1]))-5.18)<.001&&Math.abs(Math.min(...P.map(p=>p[1]))-2.08)<.001);
      assert.ok(braces.filter(P=>{const a=P[1].map((v,i)=>v-P[0][i]),c=P[2].map((v,i)=>v-P[0][i]);return (a[1]*c[2]-a[2]*c[1])*toward[0]+(a[0]*c[1]-a[1]*c[0])*toward[1]>0;}).length>=2,'both braces face the court even at T1');
    }
    assert.equal(C.features.filter(f=>f.kind==='badminton').length,2);
    assert.equal(C.features.filter(f=>f.kind==='drum').length,1);
    for(const id of ['U1','U2','U3','U4']){
      assert.equal(C.features.filter(f=>f.id===id).length,1);assert.equal(get(id).roundDisc.gap,.003);
      assert.ok(pts(id).some(p=>Math.abs(p[1]-2-.086)<1e-7));
    }
    for(const id of ['Q1','Q2','Q3']){
      const shell=get('detail_'+id+'_globe');assert.equal(shell?.nightMaterial,'nq_paving');assert.equal(shell.shellGap,.03);
      const P=probe.points(b,shell);assert.ok(P.some(p=>Math.abs(Math.hypot(p[0]-E[id].point[0],p[2]-E[id].point[1])-.27)<1e-6));
    }
    assert.ok(get('detail_T7').cards>=10);assert.ok(get('detail_T7').bulbs>=8);assert.equal(get('detail_T7').text,false);
    const materials=b.pend.builders[0].custom,atlas=materials.get('sign_thptnq').m,paving=materials.get('nq_paving').m;
    assert.ok(atlas.emissive.r>.28,'stronger globe/cell emission uses the existing atlas');
    assert.deepEqual(paving.emissive.toArray(),[1.75,1.4,.9],'4M task 1b: final night tuning from c7c0ec7b8 uses the existing night switch');
    assert.ok(b.k.world.facadeMats.includes(atlas)&&b.k.world.facadeMats.includes(paving));
    assert.equal(paving.emissiveMap.name,'nq_local_night_pools','one baked map supplies Q1-Q3 and T7 without another draw call');
  });
  test('G2 name faces the street and the inward D1 cassette has a visible wall pocket',async()=>{
    const {basis,uv,at,centre,signedArea}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_geometry.js')));
    const theta=E.G2.facing_deg*Math.PI/180,t=[Math.cos(theta),Math.sin(theta)],g=basis(E.G2.point.map((v,i)=>v-t[i]*4.27),E.G2.point.map((v,i)=>v+t[i]*4.27));
    const sign=get('detail_G2');assert.equal(sign.side,'street');assert.ok(sign.clearanceFromPanel>=.003);
    for(const p of pts(sign.id))assert.ok(Math.abs(uv(g,[p[0],p[2]])[1]+.526)<1e-6,'name is outside the street wall at -0.5 m');
    const R=signedArea(E.D1.poly)<0?E.D1.poly:E.D1.poly.slice().reverse(),north=R.map((p,i)=>basis(p,R[(i+1)%R.length])).sort((a,c)=>a.n[1]-c.n[1])[0];
    const awning=get('detail_D1_awning');assert.ok(awning.recesses.length>=2);
    for(const pocket of awning.recesses){
      const u=centre(pocket)[0],a=at(north,u,.6),z=at(north,u,-.065),origin=new b.T.Vector3(a[0],2+3.18,a[1]),end=new b.T.Vector3(z[0],2+3.18,z[1]),ray=new b.T.Ray(origin,end.clone().sub(origin).normalize());
      assert.ok(!probe.tris(b,get('D1')).some(tri=>{const p=ray.intersectTriangle(...tri.map(p=>new b.T.Vector3(...p)),false,new b.T.Vector3());return p&&p.distanceTo(origin)<origin.distanceTo(end)-.003;}),'retracted roller is visible through its shallow pocket');
    }
    for(const p of pts(awning.id))assert.ok(probe.ringDist([p[0],p[2]],b.k.poly)<.001,'cassette remains inside lot');
  });
  test('WC remains a fitting; awning stays inward; all eleven routes and clear clock rays remain',()=>{
    const wc=get('detail_Y5_WC');assert.equal(wc?.kind,'fitting');assert.equal(wc.facing,'east');assert.equal(wc.footprint,undefined);
    let stuccoWalls=0;
    for(const r of wc.ranges){const buf=b.buffers.get(r.key);for(const i of buf.i.slice(r.start,r.start+r.count)){
      if(buf.mk==='stucco'&&Math.abs(buf.n[i*3+1])<.1)stuccoWalls++;
      if(buf.mk==='sign_thptnq')assert.ok(buf.u[i*2+1]>1/3&&buf.u[i*2+1]<2/3,'WC atlas faces are only middle-page doors and plates');
    }}
    assert.ok(stuccoWalls>=18,'three WC walls use non-emissive stucco');
    assert.ok(!Object.keys(C.footprints).some(id=>/WC/.test(id)));assert.ok(!Object.keys(C.buildings).some(id=>/WC/.test(id)));
    assert.equal(get('detail_Y5_floor').steps,2);assert.ok(get('detail_D1_awning').outerProjection<=0);
    const {routes}=buildRoutes(b),audit=probe.routeAudit(b,routes);assert.equal(audit.length,11);
    for(const [id,door]of Object.entries(C.doors)){
      const p=[door.x,door.z];
      for(const f of C.features.filter(f=>f.id.startsWith('detail_')))for(const s of b.pend.solids.slice(f.solidStart,f.solidStart+f.solidCount))assert.ok(probe.ringDist(p,s.ring)>=.45,id+' remains clear of new solid fittings');
      for(const [x,z,r]of b.pend.colliders.slice(1))assert.ok(Math.hypot(p[0]-x,p[1]-z)-r>=.45,id+' remains clear of new prop posts');
    }
    assert.equal(wc.doorApproaches.length,2);
    for(const p of wc.doorApproaches.flat())for(const f of C.features.filter(f=>f.id.startsWith('detail_')))for(const s of b.pend.solids.slice(f.solidStart,f.solidStart+f.solidCount))assert.ok(probe.ringDist(p,s.ring)>=.45,'both WC door approaches remain clear, including the tree box');
    const gate=E.G1,theta=gate.facing_deg*Math.PI/180,t=[Math.cos(theta),Math.sin(theta)],target=[...E.C1.point],n=target.map((v,i)=>v-gate.point[i]),len=Math.hypot(...n);
    const eyes=[0,-3.6,3.6].map(u=>[gate.point[0]+t[0]*u+n[0]*2/len,3.65,gate.point[1]+t[1]*u+n[1]*2/len]);
    assert.deepEqual(probe.campusRay(b,eyes,[target[0],2+E.C1.centre,target[1]]).hits,[]);
    const barrierPoints=[...[-9,-4.9,4.9,9].map(u=>({id:'G1_panel_'+u,point:gate.point.map((v,i)=>v+t[i]*u)})),
      ...['G1a','G1b'].map(id=>({id,point:probe.mid(E[id].poly.slice(2,4))})),
      ...['D2','B1'].map(id=>({id,point:probe.mid(E[id].poly.slice(0,2))})),
      {id:'P1_edge',point:E.P1.poly[1].map((v,i)=>v+(E.P1.poly[2][i]-v)*.92)}];
    const negatives=barrierPoints.map(({id,point})=>({id,clearance:clearanceAt(b,point)}));
    assert.equal(negatives.length,9);for(const row of negatives)assert.ok(row.clearance<.05,row.id+' keeps its wall/bed barrier');
    assert.ok(clearanceAt(b,E.G1.point)>=.45,'10b central passage is open');
    console.log('NQCAMPUS4C_NEGATIVES '+JSON.stringify(negatives));
    console.log('NQCAMPUS4C_ROUTES '+JSON.stringify(audit));
  });
  test('actual indices stay inside the lot, unique and within the private 4C share',()=>{
    // 4M task 1b opens D1's 36 street shutters at T1 (+444). That inherited
    // geometry is independent of the original private 4C detail allocation.
    const a=probe.geometryAudit(b),delta=a.triangles-(b.k.tier===1?8015:15275);
    assert.deepEqual([a.invalid,a.badNormals,a.degenerate,a.duplicates,a.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);
    assert.ok(integrityAudit(b,E,b.k.poly).groundErrorShare<=.0005,'ground error stays below 0.05 percent of lot area');
    assert.equal(a.calls,8);assert.ok(a.triangles<=(b.k.tier===1?15870:36145));assert.equal(a.triangles,b.k.tier===1?15720:35645);assert.equal(delta,b.k.tier===1?7705:20370,JSON.stringify({a,delta})); // NQGATE1 decisions 1/4. RIDGE1 (owner 19/11: a bar floating over the main gate roof): ridge caps are drawn only where the tiles reach ridge height, so the 9 pyramid hips (G1, G1 sides x2, G1a, G1b, J2, D2, D4, D6) lose their floating cap: -36 triangles T3 (8851+... 23621->23585), -4 T1 (D6 only: 8851->8847); deltas 8346->8310, 836->832. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): the two-storey D7-J1-D6 corridor link (D7 end arches, floor seam, corner soffit, six approach treads per connector, J1/J2 parapet inner faces) adds +51 T1 / +123 T3 (8847->8898, 23585->23708); deltas 832->883, 8310->8433; calls stay 6. At the NQLINK1 checkpoint, T1 headroom under the old 8900 cap was 2 triangles.
    console.log('NQCAMPUS4C_BUDGET '+JSON.stringify({...a,delta,gpu:'Node geometry; no GPU claim'}));
  });
  test('every atlas cell is middle-page only and Proxy painting balances state without clipping',async()=>{
    const f=path.join(b.root,'js/lm/thptnq_detail.js');assert.ok(fs.existsSync(f),'BASE lacks the 4C atlas painter');
    const {DETAIL_CELLS,paintDetailAtlas}=await import(pathToFileURL(f));
    const cells=Object.entries(DETAIL_CELLS);for(const [id,[x,y,w,h]]of cells){assert.ok(x>=0&&y>1&&x+w<=1&&y+h<2,id);}
    for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){
      const [x,y,w,h]=cells[i][1],[a,c,d,e]=cells[j][1];assert.ok(x+w<=a||a+d<=x||y+h<=c||c+e<=y,cells[i][0]+' overlaps '+cells[j][0]);
    }
    let balance=0,clips=0;const g=new Proxy({},{get(t,k){if(k in t)return t[k];if(k==='save')return ()=>balance++;if(k==='restore')return ()=>balance--;if(k==='clip')return ()=>clips++;return ()=>undefined;},set(t,k,v){t[k]=v;return true;}});
    paintDetailAtlas(g,512);assert.equal(balance,0);assert.equal(clips,0);
    const signs=JSON.parse(fs.readFileSync(path.join(b.root,'content/lm/thptnq_signs.json'),'utf8'));
    const written=[],capture=new Proxy({},{get(t,k){if(k in t)return t[k];if(k==='fillText')return text=>written.push(text);return ()=>undefined;},set(t,k,v){t[k]=v;return true;}});
    paintDetailAtlas(capture,512);
    const expected=Object.entries(signs).filter(([key])=>Object.hasOwn(DETAIL_CELLS,key)).flatMap(([key,pair])=>key==='name'?[pair.vi.slice(0,26),pair.vi.slice(27)]:[pair.vi]); // NQGATE1 decision 3: gate lines use the top page, tested separately.
    assert.deepEqual(written,expected,'every rendered atlas string is the registered content or an explicit name slice');
    for(const f of C.features.filter(f=>f.id.startsWith('detail_')))for(const key of [...(f.key?[f.key]:[]),...(f.keys||[])])assert.ok(signs[key],f.id+' text resolves to the sole sign table');
    const {compileRules,checkContent,releaseText}=await import('../tools/build_pages.mjs'),s=fs.readFileSync(f,'utf8');
    const rules=compileRules(JSON.parse(fs.readFileSync(new URL('../tools/pages_manifest.json',new URL('file://'+b.root+'/tests/')))));
    assert.deepEqual(checkContent('js/lm/thptnq_detail.js',releaseText('js/lm/thptnq_detail.js',s).check,rules,s).errors,[]);
  });
  test('D2 and D4 details follow changed runtime plan faces, including rotation',async()=>{
    const file=path.join(b.root,'js/lm/thptnq_detail.js');assert.ok(fs.existsSync(file),'BASE lacks runtime 4C anchoring');
    const {buildCampusDetail}=await import(pathToFileURL(file)),{campusFeature}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_campus.js')));
    const run=(elements,metadata=false)=>{
      const original=b.pend.builders[0],B=new original.constructor({ox:0,oz:0,th:0,y0:2});B.custom=new Map(original.custom);
      B.nqCampusFeatures=['U1','U2','U3','U4'].map(id=>({id,kind:'manhole',ranges:[]}));
      if(metadata)for(const name of ['poly','quad','flatPoly','box','box2','prism','lathe','cyl','sweep','tube','loft','wall','flatPolyZ'])B[name]=function(){return this;};
      buildCampusDetail(B,elements,{k:{solid(){},collider(){}},feature:(...args)=>campusFeature(B,...args),colour:()=>B.mat('stucco').color(0xffffff),surface(){},footprints:{},doors:{},stairs:[]});
      return {B,centre:id=>{const f=B.nqCampusFeatures.find(f=>f.id===id),p=f.ranges.flatMap(r=>{const bb=B.bufs.get(r.key);return bb.i.slice(r.start,r.start+r.count).map(i=>bb.p.slice(i*3,i*3+3));});return [0,1,2].map(i=>p.reduce((s,p)=>s+p[i],0)/p.length);}};
    };
    const metadata=run(structuredClone(E),true);assert.equal(metadata.B.bufs.size,0,'worker metadata must not require a tessellated atlas bucket');assert.deepEqual(metadata.B.f,{ox:0,oz:0,th:0,y0:2});
    const a=run(structuredClone(E)),next=structuredClone(E),d=[2.5,-1.5];
    for(const id of ['D2','D4'])for(const key of ['poly','loggia'])if(next[id][key])next[id][key]=next[id][key].map(p=>p.map((v,i)=>v+d[i]));
    const c=run(next);for(const id of ['detail_D2','detail_D4_door']){const p=a.centre(id),q=c.centre(id);assert.ok(Math.abs(q[0]-p[0]-d[0])<1e-7);assert.ok(Math.abs(q[2]-p[2]-d[1])<1e-7);}
    const rotate=structuredClone(E),origin=probe.mid(E.D4.poly),angle=.07;
    for(const key of ['poly','loggia'])rotate.D4[key]=rotate.D4[key].map(([x,z])=>[origin[0]+Math.cos(angle)*(x-origin[0])-Math.sin(angle)*(z-origin[1]),origin[1]+Math.sin(angle)*(x-origin[0])+Math.cos(angle)*(z-origin[1])]);
    const p=a.centre('detail_D4_door'),q=run(rotate).centre('detail_D4_door');assert.ok(Math.hypot(q[0]-p[0],q[2]-p[2])>.05);
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
