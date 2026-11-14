await import('../../../tests/net/register.mjs');
const {fullWorld}=await import('./world_fixture.mjs');
const F=await import('./fixture.mjs');
const {default:fs}=await import('node:fs');
const {world:w}=await fullWorld(),c=await F.landmarks(),q=c.quanhoa,rows=[];
function inspect(id,x,z){const p={x,z,y:w.groundHeightNoDeck(x,z)};w.resolveCollisions(p,.35);const push=Math.hypot(p.x-x,p.z-z);if(push>1e-6)rows.push({id,x,z,push,local:q.k.toLocal(x,z),nearest:w.colliders.filter(c=>Math.hypot(c.x-x,c.z-z)<c.r+1).map(c=>({...c})),masses:w.lmMasses.filter(m=>m.ring?.some(p=>Math.hypot(p[0]-x,p[1]-z)<15)).map(m=>({key:m.key,ring:m.ring,h:m.h}))});}
const segment=(id,a,b)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/.25)),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;for(let i=0;i<=n;i++)for(const s of [-.4,0,.4])inspect(id,...q.k.toWorld(a[0]+(b[0]-a[0])*i/n+nx*s,a[1]+(b[1]-a[1])*i/n+nz*s));};
for(const K of q.info.flowerKiosks){const front=K.z+K.D/2+1.3,gap=K.x+K.L/2+1;segment('front-'+K.x,[K.x,q.k.obb.hv+1],[K.x,front]);segment('rear-'+K.x,[gap,-q.k.obb.hv-1],[gap,front]);segment('turn-'+K.x,[gap,front],[K.x,front]);}
const s=w.centralstrip.shelter;for(let x=-3;x<=3;x+=.25)for(const z of [.95,1.35,1.75])inspect('shelter',s.x+x*Math.cos(s.yaw)+z*Math.sin(s.yaw),s.z-x*Math.sin(s.yaw)+z*Math.cos(s.yaw));
const out=process.argv[process.argv.indexOf('--out')+1];fs.writeFileSync(out,JSON.stringify({frame:q.k.F,obb:q.k.obb,failures:rows},null,2));console.log('CENTRALSTRIP_ROUTE_BLOCKS '+rows.length);
