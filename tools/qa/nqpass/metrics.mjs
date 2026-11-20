await import('../../../tests/net/register.mjs');
await import('./base.mjs');
const {buildLayout}=await import('../nqcampus/layout_probe.mjs');
const {createHash}=await import('node:crypto');
const fs=await import('node:fs');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const b=await buildLayout(),t=b.pend.terraces.find(t=>t.id==='ground_yard');
const r={tier:b.k.tier,triangles:[...b.buffers.values()].reduce((s,b)=>s+b.i.length/3,0),drawCalls:b.buffers.size,
  geometry:hash([...b.buffers].map(([k,b])=>[k,b.p,b.i,b.n,b.u,b.c])),
  solids:b.pend.solids,colliders:b.pend.colliders,playerSolids:t.playerSolids,
  cameraVolumes:t.stairCameras.map(h=>({id:h.id,ring:h.ring,y0:h.y0,y1:h.y1,transition:h.transition,allowed:h.allowed,faces:h.faces.length})),
  heights:b.pend.terraces.map(({walls,roofs,stairCameras,playerSolids,playerSafePoints,...t})=>t)};
fs.writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');
console.log(JSON.stringify({tier:r.tier,triangles:r.triangles,drawCalls:r.drawCalls,playerSolids:r.playerSolids.length,cameraVolumes:r.cameraVolumes.length,geometry:r.geometry}));
