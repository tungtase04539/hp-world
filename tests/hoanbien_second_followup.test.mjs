await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {fixture,buffers,partVertices}=await import('./hoanbien_geometry.test.mjs');
const {calibrationGate,photoCamera}=await import('../docs/hoanbien/calibrate.mjs');
const {photoVisibleMasks,visibleModuleMasks}=await import('../docs/hoanbien/visible_masks.mjs');

test('globe is round and self-lit, with a 12 cm shaft and isolated emissive atlas UVs',async()=>{
  const c=await fixture(),B=c.pend.builders[0],weather=B.custom.get('hoanbien_weather').m;
  assert.ok(weather.emissiveMap,'globe emits through its own UV island');
  assert.equal(weather.emissive.getHex(),0xffffff);assert.ok(weather.emissiveIntensity>=1);
  for(const lamp of c.plan.lamps) {
    const v=partVertices(c,lamp.id),white=v.filter(v=>v.c.every(x=>x>.8));
    assert.ok(white.length>=60);
    const spans=[0,1,2].map(j=>Math.max(...white.map(v=>v.p[j]))-Math.min(...white.map(v=>v.p[j])));
    assert.ok(Math.max(...spans)/Math.min(...spans)<1.07,'round sphere, not an egg');
    assert.ok(white.every(v=>v.uv[0]>.8&&v.uv[0]<.95),'globe emission is isolated from wood/stone');
    const r=c.info.parts.find(p=>p.id===lamp.id).ranges.find(r=>r.key==='flat|core'),b=B.bufs.get(r.key),section=[];
    for(let j=r.from;j<r.to;j+=3) {
      const q=b.i.slice(j,j+3).map(i=>b.p.slice(i*3,i*3+3));
      for(let k=0;k<3;k++){const a=q[k],d=q[(k+1)%3];if((a[1]<4.2)!==(d[1]<4.2))section.push(a[0]+(d[0]-a[0])*(4.2-a[1])/(d[1]-a[1]));}
    }
    assert.ok(section.length>8);assert.ok(Math.max(...section)-Math.min(...section)<=.121);
  }
  const weatherBuffer=buffers(c).find(b=>b.mk==='hoanbien_weather');
  assert.ok(weatherBuffer.u.some((u,i)=>i%2===0&&u<.7),'non-emitting material region remains in use');
});

test('oleander woody supports end below the crown and leave an open splayed upper silhouette',async()=>{
  const c=await fixture();
  for(const p of c.plan.plants.filter(p=>p.kind==='oleander')) {
    const v=partVertices(c,p.id),dark=v.filter(v=>v.c.every(x=>x<.35));
    assert.ok(dark.length>0);
    assert.ok(dark.every(v=>v.p[1]<=2.35+p.height*.51),'no woody spike through the crown top');
    const leaves=v.filter(v=>v.c[1]>v.c[0]*1.6&&v.c[1]>v.c[2]*1.5);
    assert.ok(leaves.some(v=>Math.hypot(v.p[0]-p.point[0],v.p[2]-p.point[1])>.8),'splayed shoots');
    const part=c.info.parts.find(q=>q.id===p.id),vegetation=buffers(c).find(b=>b.mk==='hoanbien_vegetation');
    const r=part.ranges.find(r=>r.key.startsWith('hoanbien_vegetation|'));
    const g=new c.THREE.BufferGeometry();g.setAttribute('position',new c.THREE.Float32BufferAttribute(vegetation.p,3));g.setIndex(vegetation.i.slice(r.from,r.to));
    const mesh=new c.THREE.Mesh(g,new c.THREE.MeshBasicMaterial({side:c.THREE.DoubleSide}));mesh.updateMatrixWorld(true);
    let hits=0,total=0;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++) {
      const ray=new c.THREE.Raycaster(new c.THREE.Vector3(p.point[0]-.7+x*.2,2.35+p.height*(.60+y*.05),p.point[1]-2),new c.THREE.Vector3(0,0,1),0,4);
      hits+=ray.intersectObject(mesh).length>0?1:0;total++;
    }
    assert.ok(hits>total*.1&&hits<total*.85,`upper crown has both foliage and open gaps: ${hits}/${total}`);
    g.dispose();mesh.material.dispose();
  }
});

test('crown silhouette uses rounder rings without zero-area tips and stays inside both budgets',async()=>{
  const c=await fixture();
  for(const p of c.plan.plants.filter(p=>p.kind==='umbrella')) {
    const v=partVertices(c,p.id).filter(v=>Math.abs(v.p[1]-4.10)<.001);
    const angles=new Set(v.filter(v=>Math.hypot(v.p[0]-p.point[0],v.p[2]-p.point[1])>.9).map(v=>Math.atan2(v.p[2]-p.point[1],v.p[0]-p.point[0]).toFixed(3)));
    assert.ok(angles.size>=(c.k.tier>=2?24:12));
  }
  for(const b of buffers(c))for(let i=0;i<b.i.length;i+=3) {
    const [a,d,e]=b.i.slice(i,i+3).map(i=>new c.THREE.Vector3(...b.p.slice(i*3,i*3+3)));
    assert.ok(d.sub(a).cross(e.sub(a)).length()>1e-10,'no degenerate axial triangle charged to budget');
  }
  assert.equal(buffers(c).length,6);assert.ok(buffers(c).reduce((n,b)=>n+b.i.length/3,0)<=(c.k.tier>=2?14000:5000));
  assert.ok(c.info.textureBytesWithMips<=(c.k.tier>=2?12:4)*1024*1024);
  const m=c.pend.builders[0].custom.get('hoanbien_brick').m;
  assert.ok(m.emissiveMap&&m.emissiveMap!==m.map,'separate night albedo preserves joints without brightening daylight');
  assert.equal(m.emissiveIntensity,0);assert.ok(c.world.facadeMats.includes(m),'existing night controller drives the floor in fallback and worker packets');
});

test('camera acceptance refuses ambiguous repeated pillars and all numerical gate violations',()=>{
  const good={ties:[0,1,2].map(pier=>({pier})).concat({anchor:'surveyed-lamp',verified:true}),association:{verified:true},fov:60,eyeAbovePaving:1.6,residuals:{rmsPixels:2}};
  assert.equal(calibrationGate(good).qualified,true);
  for(const v of [{...good,association:{verified:false}},{...good,fov:75},{...good,eyeAbovePaving:1.49},{...good,eyeAbovePaving:6.01},{...good,residuals:{rmsPixels:8}},{...good,ties:good.ties.slice(0,2)}])assert.equal(calibrationGate(v).qualified,false);
});

test('visible masks retain grass in 100/103 and remove actual occluding module geometry',async()=>{
  const masks=JSON.parse(fs.readFileSync(new URL('../docs/hoanbien/photo_masks.json',import.meta.url)));
  for(const id of ['100','103']) {
    const v=masks.views.find(v=>v.id===id),m=photoVisibleMasks(v);
    assert.ok(m.grass.reduce((a,b)=>a+b,0)>1000,id+' visible planted island');
  }
  const c=await fixture(),p=c.plan.plants.find(p=>p.kind==='umbrella');
  const camera=photoCamera({eye:[p.point[0],12,p.point[1]],target:[p.point[0],2.35,p.point[1]-.01],fov:50});
  const all=visibleModuleMasks({buffers:buffers(c),parts:c.info.parts,camera,W:160,H:120,railImage:{width:1,height:1,data:[255,255,255,0]}});
  const ground=buffers(c).map(b=>({...b,i:b.i.filter((_,j)=>b.i.slice(Math.floor(j/3)*3,Math.floor(j/3)*3+3).every(i=>Math.abs(b.p[i*3+1]-2.35)<1e-6))}));
  const bare=visibleModuleMasks({buffers:ground,parts:c.info.parts,camera,W:160,H:120,railImage:{width:1,height:1,data:[255,255,255,0]}});
  assert.ok(bare.grass.reduce((a,b)=>a+b,0)>all.grass.reduce((a,b)=>a+b,0)+100,'crown depth removes genuinely hidden ground pixels');
});
