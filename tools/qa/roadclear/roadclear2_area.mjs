// ROADCLEAR2: upward-face area and vertical kerb-face area per clipped producer (regression ledger; CPU only).
await import('../../../tests/net/register.mjs');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
const {ZERO_GROUPS}=await import('./roadclear2_surfaces.mjs');
const log=console.log;console.log=()=>{};console.warn=()=>{};
const {T,scene}=await fullWorld();scene.updateMatrixWorld(true);
const rows=Object.fromEntries(ZERO_GROUPS.map(([n])=>[n,{meshes:0,triangles:0,topArea:0,sideArea:0}]));
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();
scene.traverse(m=>{
 if(!m.isMesh||!m.geometry?.attributes.position)return;
 const g=ZERO_GROUPS.find(([,p])=>p.test(m.name));if(!g)return;
 const r=rows[g[0]],p=m.geometry.attributes.position,ix=m.geometry.index;r.meshes++;
 for(let i=0;i<(ix?ix.count:p.count);i+=3){
  const id=k=>ix?ix.getX(i+k):i+k;
  a.fromBufferAttribute(p,id(0)).applyMatrix4(m.matrixWorld);b.fromBufferAttribute(p,id(1)).applyMatrix4(m.matrixWorld);c.fromBufferAttribute(p,id(2)).applyMatrix4(m.matrixWorld);
  n.subVectors(b,a).cross(c.sub(a));const area=n.length()/2;if(area<1e-9)continue;r.triangles++;
  if(n.y/(area*2)>.7)r.topArea+=area;else if(Math.abs(n.y)/(area*2)<.3)r.sideArea+=area;
 }
});
log('ROADCLEAR2_AREA '+JSON.stringify({tier:+(process.env.HP_TIER||3),rows}));
process.exit(0);
