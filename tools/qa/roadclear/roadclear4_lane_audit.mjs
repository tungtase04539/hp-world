// Diagnostic only: keep the original movement denominator and every hit.
// A kerb-edge vehicle disc can reach a tree whose entire collider is off asphalt.
await import('../../../tests/net/register.mjs');
const fs = await import('node:fs');
const {gunzipSync} = await import('node:zlib');
const {fullWorld} = await import('../centralstrip/world_fixture.mjs');
const args = process.argv.slice(2), arg = key => args[args.indexOf('--' + key) + 1];
if (!args.includes('--input') || !args.includes('--out')) throw Error('--input and --out are required');
const data = JSON.parse(gunzipSync(fs.readFileSync(arg('input'))));
const log = console.log; console.log = console.warn = console.info = () => {};
const {scene, world, T} = await fullWorld();
if (data.tier !== +(process.env.HP_TIER || 3)) throw Error('input and world tiers must match');
scene.updateMatrixWorld(true);
const grid = new Map(), cell = 16;
let triangles = 0;
scene.traverse(mesh => {
  if (!mesh.isMesh || !mesh.name.startsWith('roads_')) return;
  const g = mesh.geometry, p = g.attributes.position, surf = g.attributes.aSurf;
  if (!surf) return;
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
    const ids = [0,1,2].map(j => g.index ? g.index.getX(i+j) : i+j);
    if (surf.getX(ids[0]) > 1) continue;
    const t = ids.map(id => new T.Vector3().fromBufferAttribute(p,id).applyMatrix4(mesh.matrixWorld));
    const [a,b,c] = t, area = (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
    if (Math.abs(area) < 1e-8) continue;
    const row = {t, minY:Math.min(...t.map(v=>v.y)), maxY:Math.max(...t.map(v=>v.y))};
    for (let x = Math.floor(Math.min(...t.map(v=>v.x))/cell); x <= Math.floor(Math.max(...t.map(v=>v.x))/cell); x++)
      for (let z = Math.floor(Math.min(...t.map(v=>v.z))/cell); z <= Math.floor(Math.max(...t.map(v=>v.z))/cell); z++) {
        const k = x + ',' + z; if (!grid.has(k)) grid.set(k,[]); grid.get(k).push(row);
      }
    triangles++;
  }
});
const segmentDistance = (x,z,a,b) => {
  const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
};
function roadDistance(x,z,y,r) {
  const near = new Set();
  for (let ix=Math.floor((x-r)/cell); ix<=Math.floor((x+r)/cell); ix++)
    for (let iz=Math.floor((z-r)/cell); iz<=Math.floor((z+r)/cell); iz++)
      for (const row of grid.get(ix+','+iz)||[]) near.add(row);
  let distance=Infinity;
  for (const {t,minY,maxY} of near) {
    if (maxY<y-1 || minY>y+1) continue;
    const sides=t.map((a,i)=>{const b=t[(i+1)%3];return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);});
    if (sides.every(v=>v>=-1e-8)||sides.every(v=>v<=1e-8)) return 0;
    distance=Math.min(distance,...t.map((a,i)=>segmentDistance(x,z,a,t[(i+1)%3])));
  }
  return distance;
}
const trees = new Map();
for (const object of data.objects) {
  if (object.visible?.kind !== 'tree' || !object.source.includes('plantStreetTrees')) continue;
  const record=world.trees.recs[object.visible.record];
  if (!record || Math.hypot(record.x-object.x,record.z-object.z)>.003) throw Error('tree record mismatch');
  const distance=roadDistance(object.x,object.z,record.y,object.r+.02);
  const surface=world.roadNet.surfaceAt(object.x,object.z);
  if (surface>=.2 && distance>object.r+.01) trees.set(object.id,{id:object.id,x:object.x,z:object.z,r:object.r,record:object.visible.record,surface,roadDistance:distance});
}
const modes=[];
for (const mode of ['bike','car']) {
  const witnesses=[],objects=new Set();
  for (const step of data.blocked) {
    if (step.mode!==mode || step.shift===0) continue;
    const hits=[];
    for (const hit of step.hits) {
      const tree=trees.get(hit.id); if (!tree) continue;
      const distance=Math.hypot(tree.x-step.x,tree.z-step.z);
      if (distance>.001 && distance<step.r-.04) { hits.push({...tree,distance,pointOnlyDeflection:step.r-distance}); objects.add(tree.id); }
    }
    if (hits.length) witnesses.push({edge:step.edge,ri:step.ri,direction:step.direction,legalDirection:step.legalDirection,shift:step.shift,x:step.x,z:step.z,hits});
  }
  modes.push({mode,original:data.counters[mode],stepsReachingOffRoadTreeOrigins:witnesses.length,treeObjects:objects.size,witnesses});
}
const result={tier:data.tier,triangles,offRoadStreetTreeColliders:trees.size,modes,
  interpretation:'Diagnostic witnesses, not a replacement acceptance metric. Each original offset vehicle disc reaches an exact tree origin on sidewalk while the entire existing tree collider clears every nearby rendered roadnet carriageway triangle by at least 1 cm. A point-radius tree alone would deflect that sample by more than 4 cm. Runtime colliders and the original sweep are unchanged.',
  limitations:['This does not certify complete tree mesh clearance or the legitimacy of every remaining collision.','It does not alter the requested 90 percent raw-count target.']};
fs.writeFileSync(arg('out'),JSON.stringify(result));
log('ROADCLEAR4_LANE_AUDIT '+JSON.stringify({...result,modes:modes.map(({witnesses,...summary})=>summary)}));
process.exit(0);
