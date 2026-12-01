await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/probe.mjs');

if(process.env.NQCAMPUS_FUFU_CHILD!=='1'){
  for(const tier of [1,3])test('NQCAMPUS3FUFU arcade and closed stair T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS_FUFU_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:120000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await probe.buildTarget(),T=built.k.THREE;
  const materials=await import(pathToFileURL(built.root+'/js/lm/thptnq_campus_materials.js'));
  const faces=feature=>feature.ranges.flatMap(r=>{
    const b=built.buffers.get(r.key),out=[];
    for(let j=r.start;j<r.start+r.count;j+=3){
      const ids=b.i.slice(j,j+3);
      out.push({key:r.key,uv:ids.map(i=>b.u.slice(i*2,i*2+2)),normal:b.n.slice(ids[0]*3,ids[0]*3+3),points:ids.map(i=>b.p.slice(i*3,i*3+3))});
    }return out;
  });
  const isColour=(f,name)=>f.key==='sign_thptnq|core'&&f.uv.every(uv=>uv.every((v,i)=>Math.abs(v-materials.campusColourUV(name)[i])<1e-8));
  const rayHit=(feature,from,to)=>{
    const world=([u,y,v])=>{const p=built.site.toWorld(u,v);return new T.Vector3(p.x,built.k.F.y0+y,p.z);};
    const origin=world(from),target=world(to),ray=new T.Ray(origin,target.clone().sub(origin).normalize());
    return probe.triangles(built,feature).some(t=>{
      const hit=ray.intersectTriangle(...t.map(p=>new T.Vector3(...p)),false,new T.Vector3());
      return hit&&origin.distanceTo(hit)<=origin.distanceTo(target)+.001;
    });
  };
  test('N124 upper rear walls keep sampled ochre; cream arch returns leave the bays open',()=>{
    assert.equal(materials.CAMPUS_COLOURS.shadedOchre,'#d1b989','N124 original upper-wall patch median');
    for(const f of probe.featureOf(built,'inward').filter(f=>['D7_arcade','D8_arcade'].includes(f.id))){
      const fs=faces(f),walls=fs.filter(t=>isColour(t,'shadedOchre'));
      assert.ok(walls.length>=2,f.id+' emitted ochre rear wall');
      assert.ok(walls.every(t=>Math.abs(t.normal[1])<.01),f.id+' ochre belongs on a vertical wall');
      assert.ok(fs.some(t=>isColour(t,'soffit')&&t.normal[1]<-.9),f.id+' cream ceiling');
      // NQFINAL Stage 1(a): upper cream ceilings now belong to the roof shell.
      const roof=built.info.campus.features.find(r=>r.id===f.id.replace('_arcade','_roof_ceiling'));
      const ceiling=faces(roof).filter(t=>t.key==='stucco|core'&&t.normal[1]<-.999);
      const colour=new T.Color(0xf3edda).toArray().map(v=>v*.8),buf=built.buffers.get('stucco|core');
      for(const r of roof.ranges)for(const i of new Set(buf.i.slice(r.start,r.start+r.count)))assert.ok(buf.c.slice(i*3,i*3+3).every((v,k)=>Math.abs(v-colour[k])<1e-6),f.id+' cream underside colour retained');
      assert.ok(ceiling.some(t=>t.points.every(p=>Math.abs(p[1]-built.k.F.y0-(f.top-.22))<.001)),f.id+' cream ceiling is below the retained roof underside');
      assert.ok(!fs.some(t=>isColour(t,'soffit')&&Math.abs(t.normal[1])<.01),f.id+' no grey cream back wall');
      if(built.k.tier>1)assert.ok(fs.filter(t=>isColour(t,'soffit')&&t.normal[1]<-.5&&t.normal[1]>-.999).length>=f.bays*8,f.id+' real cream arch returns on both floors');
      assert.equal(f.floors,2);assert.ok(Math.abs(f.verandaWidth-2.17)<.001);
    }
    probe.accessGate(built);
  });
  test('N081/N086/N087 stair framing has a ceiling, tall far wall and closed slab perimeter',()=>{
    for(const id of ['S2','S8','S9']){
      const shell=built.info.campus.features.find(f=>f.id===id+'_shell'),fs=faces(shell);assert.ok(fs.some(t=>t.normal[1]<-.9),'stair ceiling '+id);assert.ok(fs.some(t=>Math.abs(t.normal[1])<.01&&Math.max(...t.points.map(p=>p[1]))>9),'tall enclosure '+id);
      for(const flight of built.info.campus.stairs.filter(s=>s.id.startsWith(id+'_'))){const c=flight.poly.reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0]),y=2+(flight.y0+flight.y1)/2-.16,origin=new T.Vector3(c[0],y-.1,c[1]),ray=new T.Ray(origin,new T.Vector3(0,1,0));assert.ok(probe.triangles(built,shell).some(t=>{const hit=ray.intersectTriangle(...t.map(p=>new T.Vector3(...p)),false,new T.Vector3());return hit&&origin.distanceTo(hit)<.3;}),'flight underside '+flight.id);}
    }
    assert.equal(probe.featureOf(built,'stair').length,15);assert.equal(probe.featureOf(built,'drum').length,1); // owner 20/11: D6 corridor section and central stair; two main flights + entrance threshold.
  });

  test('closure retains supported routes, all fifteen installed trees, seven calls and the whole-school cap',async()=>{
    probe.geometryGate(built);probe.accessGate(built);await probe.supportGate(built);
    const installed=await probe.installedInventory(built);
    assert.equal(installed.rows.length,15);assert.equal(probe.summary(built).calls,8); // INTEG2: +1 NQWIN2 opening atlas; // NQFENCE1 item 2: +1 private inward-face material. // Owner B3 N139/N027 corner tree.
    console.log('NQCAMPUS3FUFU_INSTALLED '+JSON.stringify(installed));
  });
}
