await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const path=await import('node:path');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');

if(!process.env.NQCAMPUS4M_CHILD){
  for(const tier of [1,3])test('merged campus integration T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS4M_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),E=b.info.campus.elements;
  const {basis,signedArea,at}=await import(pathToFileURL(path.join(b.root,'js/lm/thptnq_geometry.js')));
  test('every D1 north shutter is visible ahead of any opaque wall at all four rows',()=>{
    const P=signedArea(E.D1.poly)<0?E.D1.poly:E.D1.poly.slice().reverse();
    const north=P.map((a,i)=>basis(a,P[(i+1)%P.length])).sort((a,c)=>a.n[1]-c.n[1])[0];
    const host=b.info.campus.features.find(f=>f.id==='D1'),bays=Math.max(3,Math.round(north.L/4.3));let checked=0;
    for(const y of [.8,3.5,6.75,9.65])for(let bay=0;bay<bays;bay++){
      const p=at(north,(bay+.5)*north.L/bays,1),origin=new b.T.Vector3(p[0],2+y+.9,p[1]),ray=new b.T.Ray(origin,new b.T.Vector3(-north.n[0],0,-north.n[1])),hits=[];
      for(const r of host.ranges){const buf=b.buffers.get(r.key);
        for(let j=r.start;j<r.start+r.count;j+=3){const ids=buf.i.slice(j,j+3),tri=ids.map(i=>new b.T.Vector3(...buf.p.slice(i*3,i*3+3))),hit=ray.intersectTriangle(...tri,false,new b.T.Vector3());
          if(hit&&hit.distanceTo(origin)<1.5)hits.push({material:buf.mk,distance:hit.distanceTo(origin),normal:buf.n.slice(ids[0]*3,ids[0]*3+3)});
        }
      }
      // owner 19/11: windows per photos (NQWIN1 survey row "D1 | north street | 9 bays | 4 rows | tall rectangular green shuttered/glazed windows", N146 N147).
      // The surveyed shutter leaf is drawn in the shared opening atlas; it must still be the first thing a street ray meets, and no old louvre card may remain behind it.
      hits.sort((a,c)=>a.distance-c.distance);assert.equal(hits[0]?.material,'nq_opening_frames',`row ${y} bay ${bay}: street ray first meets the surveyed shutter`);assert.ok(!hits.some(h=>h.material==='nq_louvres'),`row ${y} bay ${bay}: no old shutter card behind the new opening`);
      assert.ok(hits[0].normal[0]*north.n[0]+hits[0].normal[2]*north.n[1]>.99,'front side faces the street');
      for(const hit of hits.filter(h=>h.material==='stucco'))assert.ok(hit.distance-hits[0].distance>=.01,'no wall/card z-fight');
      checked++;
    }
    assert.equal(checked,36);
  });
  test('Q1-Q3 and T7 use bright diffusers and four world-aligned night pools through the material codec',()=>{
    const B=b.pend.builders[0],m=B.custom.get('nq_paving').m,map=m.emissiveMap;
    assert.equal(map?.name,'nq_local_night_pools','BASE has no local night map');
    assert.ok(m.emissive.r>=1&&m.emissive.g>=.8,'lamp diffusers are brighter than the inherited .3 atlas');
    assert.equal(m.emissiveIntensity,0,'unlit by day');assert.ok(b.k.world.facadeMats.includes(m));
    assert.deepEqual([map.image.width,map.image.height],[256,256],'soft pools fit the merged-tree texture allowance at both tiers');
    const ops=map.image.nqPaintOps,gradients=ops.filter(o=>o.method==='createRadialGradient');assert.equal(gradients.length,4);
    const P=b.info.campus.lot,x0=Math.min(...P.map(p=>p[0])),z0=Math.min(...P.map(p=>p[1])),dx=Math.max(...P.map(p=>p[0]))-x0,dz=Math.max(...P.map(p=>p[1]))-z0;
    const translations=ops.filter(o=>o.method==='translate');
    for(const [i,id]of ['Q1','Q2','Q3','T7'].entries()){
      const p=E[id].point,expected=[(p[0]-x0)/dx*map.image.width,(p[1]-z0)/dz*map.image.height];
      assert.ok(expected.every((v,k)=>Math.abs(v-translations[i].args[k])<1e-7),id+' pool follows its plan point');
      assert.ok(gradients[i].args[5]>=3.8,'visible pool radius');
      if(id==='T7')continue;
      const f=b.info.campus.features.find(f=>f.id==='detail_'+id+'_globe');assert.equal(f.nightMaterial,'nq_paving');
      for(const r of f.ranges){assert.equal(r.key,'nq_paving|core');const buf=b.buffers.get(r.key);for(const j of buf.i.slice(r.start,r.start+r.count)){
        assert.ok(m.userData.nqLampUV.every((v,k)=>Math.abs(v-buf.u[j*2+k])<1e-7),'diffuser samples the reserved bright texels');
        if(Math.abs(buf.n[j*3+1])<.5)assert.ok(buf.n[j*3]*(buf.p[j*3]-p[0])+buf.n[j*3+2]*(buf.p[j*3+2]-p[1])>0,'opaque diffuser front faces point outward');
      }}
    }
    const copy=m.clone();copy.map=copy.emissiveMap=null;const hydrated=new b.T.MaterialLoader().parse(copy.toJSON());
    assert.equal(hydrated.emissive.getHex(),m.emissive.getHex());assert.deepEqual(hydrated.userData,m.userData);assert.equal(hydrated.emissiveIntensity,0);
    assert.equal(b.buffers.size,8,'reuse the paving draw call'); // INTEG2: +1 NQWIN2 opening atlas; // NQFENCE1 item 2: +1 inward-face material; paving stays shared.
  });
}
