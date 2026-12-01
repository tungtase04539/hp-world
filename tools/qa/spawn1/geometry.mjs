await import('../../../tests/net/register.mjs');
const {prepare} = await import('../nqcampus/collision_audit.mjs');
const {SITE, inYard} = await import('../../../js/nq/site.js');
const {groundHeight} = await import('../../../js/terrain.js');
const {createYardDecor, yardLayout} = await import('../../../js/nq/yard/decor.js');
const {createNqCrowd} = await import('../../../js/nq/world/crowd.js');
const {anchorsFrom} = await import('../../../js/nq/world/entrances.js');
const {colliderCircles, pushOut} = await import('../../../js/nq/glue/collision.js');

export async function geometry(tier) {
  const p = await prepare(), {THREE} = p.ctx;
  const decor = createYardDecor({tier, site:SITE, canvas:()=>document.createElement('canvas'), lang:'vi'});
  const paths = [];
  for (const on of [false,true]) {
    decor.update(on);
    const crowd = createNqCrowd({tier, anchors:anchorsFrom(SITE,{stalls:yardLayout(SITE).stalls}),
      parent:new THREE.Group(), makeBody:()=>({group:new THREE.Group()}), avoid:colliderCircles(decor.colliders())});
    crowd.update(0,SITE.yard.centre,{session:'spawn1',phase:'gather',tPhase:0});
    const starts=crowd.positions();
    crowd.update(0,SITE.yard.centre,{session:'spawn1',phase:'gather',tPhase:1});
    crowd.positions().forEach((end,i)=>paths.push([starts[i],end]));
    crowd.dispose();
  }
  decor.update(true);
  function clear(x,z,r=.7) {
    const y=p.ctx.surfaceY(x,z,2);
    if (!inYard(x,z,r) || Math.abs(groundHeight(x,z)-2)>.01 || Math.abs(y-2.08)>.01 ||
        p.ctx.block(x,z,r) || p.playerBlocked(x,z,y,r)) return false;
    const moved={x,z};pushOut(moved,decor.colliders(),r);
    if (Math.hypot(moved.x-x,moved.z-z)>1e-7) return false;
    for (const [a,b] of paths) {
      const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
      if (Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<r+.6) return false;
    }
    return true;
  }
  return {...p,clear,paths,dispose:()=>decor.dispose()};
}

if (process.argv.includes('--probe')) {
  const p=await geometry(Number(process.env.HP_TIER||1)),rows=[];
  for(let z=274;z<=301;z+=2.4)for(let x=-238;x<=-216;x+=2.4)if(p.clear(x,z))rows.push([+x.toFixed(1),+z.toFixed(1)]);
  console.log(JSON.stringify({count:rows.length,rows}));p.dispose();
}
