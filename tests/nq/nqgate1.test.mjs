await import('../net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const path=await import('node:path');
const fs=await import('node:fs');
const {buildTarget,summary}=await import('../../tools/qa/nqcampus/probe.mjs');
const {points,routeAudit}=await import('../../tools/qa/nqcampus/layout_probe.mjs');
const {buildRoutes}=await import('../../tools/nq/campus4af_routes.mjs');

if(!process.env.NQGATE1_CHILD){
  test('NQGATE1FU real sign-atlas pixels keep Ề and N together at both texture sizes',()=>{
    const env={...process.env};delete env.NODE_TEST_CONTEXT;
    const deadline=Date.now()+20*60*1000;let r;
    do{
      r=spawnSync(process.execPath,['tools/qa/gpulock.mjs','run','--',process.execPath,'tools/qa/nqgate/sign_pixels.mjs'],{env,encoding:'utf8',timeout:Math.max(1,deadline-Date.now()),maxBuffer:2<<20});
      // The shared Mac adapter limits each reservation attempt to 3 minutes.
      // Retry only a lease rejection, before any browser/pixel assertion ran.
      if(r.status===0||!/^GPU lock timeout:/m.test(r.stderr)||Date.now()>=deadline)break;
      console.log('NQGATE1_GPU_WAIT reservation timed out; rejoining the shared queue');
    }while(Date.now()<deadline);
    assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
  for(const tier of [0,1,2,3])test('NQGATE1 production leaves T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQGATE1_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),tier=b.k.tier,features=b.info.campus.features,leafs=features.filter(f=>f.kind==='gate-leaf'),find=id=>features.find(f=>f.id===id);
  const materials=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_campus_materials.js')));
  const triangleCount=f=>f.ranges.reduce((n,r)=>n+r.count/3,0);
  test('four separate big/small leaves have the measured counts and tier geometry',()=>{
    assert.equal(leafs.length,4,'BASE has four unornamented shared rectangular cards');
    assert.deepEqual(leafs.map(f=>f.design),['big','big','small','small']);
    for(const f of leafs){
      const big=f.design==='big',bars=big?14:10,finials=big?15:11,rosettes=big?7:5;
      assert.deepEqual([f.bars,f.finials,f.rosettes,f.collars,f.knuckles,f.buds,f.swags],[bars,finials,rosettes,bars,bars,big?7:5,big?5:3]);
      if(tier<2){assert.equal(triangleCount(f),2);assert.equal(find(f.id+'_bars'),undefined);}
      else{
        assert.equal(triangleCount(find(f.id+'_bars')),bars*8,'actual square-bar sides');
        assert.equal(find(f.id+'_frame').segments,tier===3?16:10);
        for(const [part,count,tris]of [['finials',finials,8],['rosettes',rosettes,12],['collars',bars,8],['knuckles',bars,32],['buds',big?7:5,12]]){
          const p=find(f.id+'_'+part);
          if(tier===3){assert.equal(p.count,count);assert.equal(triangleCount(p),count*tris,part+' actual emitted triangles');}
          else assert.equal(p,undefined,'T2 ornament stays on the alpha card');
        }
      }
    }
  });
  test('emitted cards and collision rings open inward 65 degrees with mirrored small hinges',()=>{
    assert.equal(leafs.length,4);
    const gate=b.info.campus.elements.G1,t=gate.facing_deg*Math.PI/180,U=[Math.cos(t),Math.sin(t)],V=[-U[1],U[0]];
    for(const f of leafs){
      const card={ranges:f.ranges.filter(r=>r.key==='sign_thptnq|core')},P=points(b,card),bottom=[...new Map(P.filter(p=>Math.abs(p[1]-2.08)<1e-6).map(p=>[p.join(','),p])).values()];
      assert.equal(bottom.length,2);const [a,c]=bottom,dx=c[0]-a[0],dz=c[2]-a[2],du=dx*U[0]+dz*U[1],dv=dx*V[0]+dz*V[1];
      assert.ok(Math.abs(Math.atan2(Math.abs(dv),Math.abs(du))*180/Math.PI-65)<1e-7,'geometry, not only the angle metadata');
      assert.ok(Math.abs(Math.hypot(du,dv)-f.width)<1e-6);assert.equal(f.openDeg,65);
      const ring=b.pend.solids[f.solidStart].ring;
      const c0=ring[0].map((v,i)=>(v+ring[3][i])/2),c1=ring[1].map((v,i)=>(v+ring[2][i])/2);
      assert.ok(Math.abs(Math.hypot(c1[0]-c0[0],c1[1]-c0[1])-f.width)<1e-6,'collision width matches the leaf');
      assert.ok(Math.abs(Math.atan2(Math.abs((c1[0]-c0[0])*V[0]+(c1[1]-c0[1])*V[1]),Math.abs((c1[0]-c0[0])*U[0]+(c1[1]-c0[1])*U[1]))*180/Math.PI-65)<1e-7);
    }
    assert.equal(find('G1_leaf_small_n').direction,-1);assert.equal(find('G1_leaf_small_s').direction,1);
    assert.ok(find('G1_leaf_small_n').hingeU>9.6-gate.pedestrianOffset,'north hinge adjoins banner pier as in photo');
  });
  test('arched top rails have distinct big/small profiles and correct finial headroom',()=>{
    assert.equal(typeof materials.gateRailHeight,'function');
    for(const [kind,w,hinge,crown]of [['big',2.06,2.35,2.74],['small',1.61,1.96,2.12]]){
      const h=x=>materials.gateRailHeight(kind,x);assert.ok(Math.abs(h(0)-hinge)<1e-8);assert.ok(Math.abs(h(kind==='big'?w:w/2)-crown)<1e-8);
      if(kind==='small')assert.ok(Math.abs(h(w)-hinge)<1e-8);
      assert.ok(crown+materials.GATE_DESIGNS[kind].finial<materials.GATE_DESIGNS[kind].height);
    }
    const g=find('G1');assert.equal(g.archCrown,3.5);assert.equal(g.pedestrianArchCrown,2.75);assert.equal(g.pedestrianArchRise,.24);
  });
  test('all three keystone fronts face the street for the opaque masonry material',()=>{
    const gate=b.info.campus.elements.G1,t=gate.facing_deg*Math.PI/180,U=[Math.cos(t),Math.sin(t)],V=[-U[1],U[0]],fronts=[0,0,0];
    for(const r of find('G1').ranges.filter(r=>r.key==='stucco|core')){
      const a=b.buffers.get(r.key);for(const i of a.i.slice(r.start,r.start+r.count)){
        const x=a.p[i*3]-gate.point[0],z=a.p[i*3+2]-gate.point[1],u=x*U[0]+z*U[1],v=x*V[0]+z*V[1];
        if(Math.abs(v+.585)>1e-7)continue;
        const k=[0,-gate.pedestrianOffset,gate.pedestrianOffset].findIndex(cu=>Math.abs(u-cu)<.10);if(k<0)continue;
        const facing=a.n[i*3]*V[0]+a.n[i*3+2]*V[1];if(Math.abs(facing)<.99)continue; // omit the extrusion's side edges
        assert.ok(facing<-.99,'a keystone must not disappear through back-face culling');fronts[k]++;
      }
    }
    assert.ok(fronts.every(n=>n>=6),'main and both small keystones have street-facing triangles');
  });
  test('gate artwork occupies two isolated islands in the existing sign atlas',()=>{
    assert.ok(materials.GATE_CELLS,'BASE reuses one green island');
    const cells=Object.values(materials.GATE_CELLS);
    for(const [x,y,w,h]of cells)assert.ok(x>0&&x+w<.415&&y>2&&y+h<2.85);
    assert.ok(cells[0][0]+cells[0][2]<cells[1][0]);
    for(const f of leafs){
      const [x,y,w,h]=materials.GATE_CELLS[f.design];
      for(const r of f.ranges.filter(r=>r.key==='sign_thptnq|core')){
        const a=b.buffers.get(r.key);for(const i of a.i.slice(r.start,r.start+r.count)){
          const u=a.u[i*2],v=3*(1-a.u[i*2+1]);assert.ok(u>=x-1e-7&&u<=x+w+1e-7&&v>=y-1e-7&&v<=y+h+1e-7,'leaf UV stays in its own island');
        }
      }
    }
    const source=fs.readFileSync(path.join(b.root,'js/lm/thptnq_campus_materials.js'),'utf8');
    // NQROOMS2 A: the night atlas copies only its own procedural canvas; external image inputs remain forbidden.
    const selfCopy='m.e.drawImage(m.g.canvas,';assert.equal(source.split(selfCopy).length,2,'one procedural diffuse-to-emission copy');
    const roomCopy='m.e.drawImage(g.canvas,';assert.equal(source.split(roomCopy).length,2,'NQROOMS3: one authored room-atlas emission copy');
    assert.doesNotMatch(source.replace(selfCopy,'m.e.copyOwnCanvas(').replace(roomCopy,'m.e.copyOwnCanvas('),/drawImage|\.jpg|new Image\(/);
    assert.deepEqual(b.atlasSize,tier<2?[512,1536]:[1024,3072],'no extra texture allocation');
  });
  test('shared material has black leaf emission texels after every warm-window write',async()=>{
    assert.ok(materials.GATE_CELLS);
    const m=b.pend.builders[0].custom.get('sign_thptnq').m,ops=m.emissiveMap.image.nqPaintOps,W=m.emissiveMap.image.width;
    const lastWarm=ops.findLastIndex(o=>o.method==='fillRect'&&o.fillStyle==='#ffe1a4');assert.ok(lastWarm>=0);
    for(const [x,y,w,h]of Object.values(materials.GATE_CELLS))assert.ok(ops.slice(lastWarm+1).some(o=>{
      if(o.method!=='fillRect'||o.fillStyle!=='#000000')return false;
      const [a,c,d,e]=o.args;return a<=x*W&&c<=y*W&&a+d>=(x+w)*W&&c+e>=(y+h)*W;
    }),'all visible leaf/ornament texels are black in the emission map, including gutters');
    const {material}=await import(pathToFileURL(path.join(b.root,'js/lm/kit.js')));assert.equal(material('flat').emissive.getHex(),0,'real ironwork does not emit');
    assert.ok(b.k.world.facadeMats.includes(m),'retain the existing sign/window night switch');
  });
  test('sign renders three approved UiText lines in teal/maroon, without a phone number',()=>{
    const text=[];
    for(const op of b.paintOps.filter(o=>o.method==='fillText')){
      const previous=text.at(-1);
      if(previous&&previous.args[2]===op.args[2])previous.args[0]+=op.args[0];
      else{if(text.length===3)break;text.push({...op,args:[...op.args]});}
    }
    assert.deepEqual(text.map(o=>o.args[0]),['TRƯỜNG TRUNG HỌC PHỔ THÔNG','NGÔ QUYỀN','ĐC: SỐ 2 - MÊ LINH - LÊ CHÂN - HP']);
    // GATESIGN1 (19/11): ink deepened, field → ivory (owner: name board sank below the 20/11 banner); was #2e5550/#7a3a4c.
    assert.deepEqual(text.map(o=>o.fillStyle),['#1f4a45','#7a1a2a','#1f4a45']);
    assert.ok(text.every(o=>!/[0-9](?:[\s.-]*[0-9]){5}/.test(o.args[0])));
    assert.equal(b.paintOps.filter(o=>o.method==='strokeRect'&&o.strokeStyle==='#1f4a45').length,2);
  });
  test('T0/1 painted bars and bronze keep contrast against the opaque gaps',()=>{
    if(tier>=2)return;
    const ops=[];
    const ctx=new Proxy({},{get(t,key){if(key in t)return t[key];return (...args)=>ops.push({method:key,args,ink:key==='stroke'?t.strokeStyle:t.fillStyle,width:t.lineWidth});},set(t,key,value){t[key]=value;return true;}});
    for(const kind of ['big','small']){
      ops.length=0;materials.paintGateLeaf(ctx,512,kind);
      const luminance=hex=>{const rgb=hex.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16));return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
      const backing=ops.find(o=>o.method==='fill').ink,rims=ops.filter(o=>o.method==='stroke'&&o.width>=.012&&o.width<=.017);
      assert.ok(rims.some(o=>luminance(o.ink)>=3*luminance(backing)),'bar/scroll rims remain visible after T1 minification');
      assert.ok(ops.some(o=>o.method==='stroke'&&o.width>=.023&&o.width<=.08&&luminance(o.ink)>=5*luminance(backing)),'bronze raised without emission or another texture');
    }
  });
  test('lower main-pier bands stop at both leaf hinge faces',()=>{
    const gate=b.info.campus.elements.G1,t=gate.facing_deg*Math.PI/180,U=[Math.cos(t),Math.sin(t)],V=[-U[1],U[0]];
    const P=points(b,find('G1')).map(([x,y,z])=>{x-=gate.point[0];z-=gate.point[1];return [x*U[0]+z*U[1],y-2,x*V[0]+z*V[1]];});
    for(const sign of [-1,1])for(const [lo,hi]of [[.37,.41],[.58,.66]]){
      const centre=sign*(gate.passage+gate.pierWidth)/2;
      const band=P.filter(([u,y,v])=>Math.abs(u-centre)<.6&&y>=lo-1e-7&&y<=hi+1e-7&&Math.abs(v+.47)<1e-7);
      assert.ok(band.length>=4,'real front vertices at the surveyed band heights');
      assert.ok(band.every(([u])=>Math.abs(u-centre)<=gate.pierWidth/2+1e-7),'band return must not cross the hinge side of its pier');
    }
  });
  test('campus budget and all three gate routes retain capsule clearance',()=>{
    const s=summary(b);assert.ok(s.triangles<=(tier<2?15870:36145),JSON.stringify(s));assert.equal(s.calls,8); // NQFENCE1 items 2/4: +549 low-tier triangles, one private inner-face material. INTEG2: caps = final measured T1 12559 + 150 and T3 32238 + 500 (owner 19/11: campus shell integrity fixes, incl. NQWIN2 windows and its shared atlas batch).
    const {routes}=buildRoutes(b),audit=routeAudit(b,Object.fromEntries(['G1_0','G1_1','G1_central'].map(id=>[id,routes[id]])));
    assert.ok(audit.every(r=>r.clearance>=.45));console.log('NQGATE1_BUDGET '+JSON.stringify({...s,leaves:leafs.map(f=>({id:f.id,tris:triangleCount(f)})),routes:audit}));
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
