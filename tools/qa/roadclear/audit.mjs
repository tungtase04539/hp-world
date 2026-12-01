// ROADCLEAR1: offline production-world census. No browser or server required.
await import('../../../tests/net/register.mjs');
const fs = await import('node:fs');
const path = await import('node:path');
const { fullWorld } = await import('../centralstrip/world_fixture.mjs');
const { production, ROOT } = await import('../centralstrip/fixture.mjs');
const { pathToFileURL } = await import('node:url');
const { BRIDGE_WAYS, ROADS_DT } = await production('js/mapdata.js');
const { roadHW, sidewalkW } = await production('js/xsection.js');
const { propFootprint } = await production('js/clearance.js');
const log = console.log; let f;
console.log = () => {}; console.warn = () => {};
f = await fullWorld();
const { T, scene, world } = f;
const wm = await import(pathToFileURL(ROOT + '/js/world.js').href + '?centralstrip-world');
const surf = world.roadNet.surfaceAt;
const onRoad = (x, z) => { const s = surf(x, z); return s > .05 && s < .2; };
const core = (x, z) => Math.hypot(x, z) <= 1750;
const counts = {}, records = [], surfaces = [], meshNames = [];
function record(kind, x, z, points, extra = {}) {
  if (!core(x, z)) return;
  const hits = points.filter(p => onRoad(p[0], p[1]));
  const cls = onRoad(x, z) ? 'ON_CARRIAGEWAY' : hits.length ? 'KERB_OVERLAP_CANDIDATE' : 'NO_ROAD_HIT';
  const row = counts[kind] ||= {}; row[cls] = (row[cls] || 0) + 1;
  records.push({ kind, x, z, cls, footprint: points, ...extra });
}
for (const r of world.trees.recs) {
  const radius = r.sp === 5 ? .45 : .55;
  record('tree:' + r.kit, r.x, r.z, Array.from({length:16}, (_,i) => [r.x + Math.cos(i*Math.PI/8)*radius, r.z + Math.sin(i*Math.PI/8)*radius]));
}
scene.updateMatrixWorld(true);
const matrix = new T.Matrix4(), full = new T.Matrix4(), v = new T.Vector3();
scene.traverse(m => {
  if (!m.isMesh || !m.geometry?.attributes.position) return;
  meshNames.push({ name:m.name, count:m.isInstancedMesh ? m.count : 1, vertices:m.geometry.attributes.position.count });
  // Only physical near-LOD instances; distant duplicates and luminous attachments
  // do not describe additional placed objects. Other meshes remain unclassified.
  if (!m.isInstancedMesh || !/^(props_|night_parks_(posts|edges|wash)_)/.test(m.name) || /far|_mid|glow|pool|people|flags|produce/.test(m.name)) return;
  for (let i=0; i<m.count; i++) {
    m.getMatrixAt(i,matrix); full.multiplyMatrices(m.matrixWorld,matrix);
    v.set(0,0,0).applyMatrix4(full); const x=v.x,z=v.z;
    if(!core(x,z)) continue;
    const variant=Math.round(m.geometry.attributes.iVar?.getX(i)||0);
    const foot=propFootprint(m.geometry,variant).map(([a,b]) => {v.set(a,0,b).applyMatrix4(full);return [v.x,v.z];});
    record(m.name+':'+variant,x,z,foot,{instance:i});
  }
});
// Independent 3-D barycentric sample audit of emitted sidewalk surfaces against
// all surveyed bridge approaches. High decks do not erase sidewalks below them.
const ramps = BRIDGE_WAYS.filter(w=>w.kind==='ramp');
function rampAt(x,z,y) {
  for(const w of ramps) for(let i=1;i<w.pts.length;i++) {
    const a=w.pts[i-1],b=w.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
    const t=((x-a[0])*dx+(z-a[1])*dz)/l2;
    if(t<0||t>1)continue;
    const d=Math.abs((x-a[0])*dz-(z-a[1])*dx)/Math.sqrt(l2), h=a[2]+(b[2]-a[2])*t;
    // 1 mm tolerance at the height cut avoids counting Float32 roundoff on
    // the buried edge (4 cm below the deck) as a visible overlap.
    if(d<w.w/2-.15 && y>=h-.039 && y<=h+.499) return {way:w.id,depth:w.w/2-d,deckY:h};
  }
  return null;
}
scene.traverse(m=>{
  if(!/^sidewalk_/.test(m.name)) return;
  const g=m.geometry,p=g.attributes.position,idx=g.index;
  for(let j=0;j<(idx?.count??p.count);j+=3) {
    const a=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,idx?idx.getX(j+k):j+k).applyMatrix4(m.matrixWorld));
    if(new T.Vector3().subVectors(a[1],a[0]).cross(new T.Vector3().subVectors(a[2],a[0])).y<=1e-8)continue;
    const span=Math.max(a[0].distanceTo(a[1]),a[1].distanceTo(a[2]),a[2].distanceTo(a[0]));
    const n=Math.ceil(span/.15); let hits=0, first=null;
    // Only triangles near a ramp, before rasterising at <=15 cm.
    if(!ramps.some(w=>w.pts.some(q=>Math.hypot(q[0]-a[0].x,q[1]-a[0].z)<span+w.w)))continue;
    for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){
      const p=a[0].clone().multiplyScalar(1-(u+v)/n).addScaledVector(a[1],u/n).addScaledVector(a[2],v/n);
      const hit=rampAt(p.x,p.z,p.y); if(hit){hits++;first ||= {x:p.x,z:p.z,y:p.y,...hit};}
    }
    if(hits)surfaces.push({name:m.name,triangle:j/3,hits,...first});
  }
});
const movement={samples:0,blocked:[],scope:'ground street lanes and both sidewalk centrelines; 2 m steps'};
if(process.argv.includes('--movement')) {
  const {footprintIndex}=await production('js/footprints.js');footprintIndex(world);
  const source=fs.readFileSync(ROOT+'/js/main.js','utf8');
  const resolve=Function('world','groundHeight','pushOutNPCs','_trafficRef',source.slice(source.indexOf('const onHighDeck ='),source.indexOf('let _vehRefY ='))+';return resolveAll;')(world,wm.groundHeight,()=>{},null);
  const state={pos:{x:0,z:0,y:2}};
  const can=Function('world','surfaceY','pState','WORLD_BOUNDS',source.slice(source.indexOf('function tryMove('),source.indexOf('function updatePlayerOnFoot('))+';return tryMove;')(world,wm.surfaceY,state,wm.WORLD_BOUNDS);
  for(let ri=0;ri<ROADS_DT.length;ri++){
    const r=ROADS_DT[ri];if(!'pstr'.includes(r.c))continue;
    const hw=roadHW(r),sw=sidewalkW(r);
    for(let i=1;i<r.pts.length;i++){
      const a=r.pts[i-1],b=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(!l)continue;
      for(const radius of [.45,.8,1.25])for(const side of [-1,1])for(const dir of [-1,1]){
        const offset=side*(radius===.45?hw+sw/2:hw/2),n=Math.ceil(l/2);
        for(let j=1;j<n;j++){
          const t=j/n,x=a[0]+dx*t-dz/l*offset,z=a[1]+dz*t+dx/l*offset;
          if(!core(x,z))continue;
          if(radius!==.45&&!onRoad(x,z))continue;
          if(radius===.45&&surf(x,z)<.2)continue;
          const prev={x:x-dx/l*.4*dir,z:z-dz/l*.4*dir};prev.y=wm.surfaceY(prev.x,prev.z);
          state.pos=prev;const allowed=can(x,z),actual={x,z,y:wm.surfaceY(x,z)};resolve(actual,radius);
          const drift=Math.hypot(actual.x-x,actual.z-z);movement.samples++;
          if(!allowed||drift>.04){
            const nearby=(world.colliders||[]).filter(c=>Math.hypot(c.x-x,c.z-z)<c.r+radius+.1).map(c=>({x:c.x,z:c.z,r:c.r}));
            movement.blocked.push({ri,segment:i-1,radius,side,dir,x,z,allowed,drift,colliders:nearby});
          }
        }
      }
    }
  }
}
const out=process.argv[process.argv.indexOf('--out')+1]||'E/roadclear-baseline';
fs.mkdirSync(out,{recursive:true});
const result={tier:+(process.env.HP_TIER||3),scope:'core 1750 m; production fullWorld fixture, NQ/v2 off',limitations:['connected landmark/building meshes not yet classified','crossing and minimum sidewalk width not yet classified','kerb overlap is a candidate without 10 cm penetration measurement','prop green shader deformation not yet applied','ground movement only; lanes use half-width centres'],counts,records,surfaces,meshNames,movement};
fs.writeFileSync(path.join(out,'inventory.json'),JSON.stringify(result));
const xml=s=>s.replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const roads=ROADS_DT.map(r=>'<polyline points="'+r.pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#aab6c4" stroke-width="'+roadHW(r)*2+'"/>').join('');
const dots=records.filter(r=>r.cls!=='NO_ROAD_HIT').map(r=>'<circle cx="'+r.x+'" cy="'+r.z+'" r="4" fill="#c43b32"><title>'+xml(r.kind+' '+r.cls)+'</title></circle>').join('');
fs.writeFileSync(path.join(out,'offenders.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1750 -1750 3500 3500"><rect x="-1750" y="-1750" width="3500" height="3500" fill="#f5f7fa"/>'+roads+dots+'</svg>');
log('ROADCLEAR1_AUDIT '+JSON.stringify({tier:result.tier,counts,bridgeSurfaceTriangles:surfaces.length,movementSamples:movement.samples,blocked:movement.blocked.length,out}));
