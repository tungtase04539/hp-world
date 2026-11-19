await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
if(process.argv.includes('--ref')){const {register}=await import('node:module');register(new URL('./ref-loader.mjs',import.meta.url),{data:{ref:process.argv[process.argv.indexOf('--ref')+1]}});}
const {buildTarget,summary}=await import('../nqcampus/probe.mjs');
const {digest,canonical,nonFlag}=await import('./census.mjs');
const b=await buildTarget(),rest=nonFlag(b);
// STAIRCAM1: stairCameras and stairHall walls are camera-only payload (same exclusion as tests/nq/flaggame).
const physicalTerraces=structuredClone(b.pend.terraces);for(const t of physicalTerraces){delete t.stairCameras;if(t.walls)t.walls=t.walls.filter(w=>!w.stairHall);}
const collision=[b.pend.colliders,b.pend.solids,physicalTerraces];
const {preservedCampus}=await import('../nqfence/audit.mjs');
const junction={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t),stairs:b.info.campus.stairs};
const shellHashes=Object.fromEntries(['S2_shell','S8_shell'].map(id=>{const f=b.info.campus.features.find(f=>f.id===id);return [id,digest(f.ranges.flatMap(r=>{const b0=b.buffers.get(r.key),rows=[];for(let j=r.start;j<r.start+r.count;j+=3)rows.push(b0.i.slice(j,j+3).map(i=>b0.p.slice(i*3,i*3+3)));return rows;}))];}));
const r={preserved:digest(preservedCampus(b)),junctionPin:digest(junction),physicalPin:digest({...junction,terraces:junction.terraces.map(({roofs,...t})=>t)}),walkingPin:digest({...junction,terraces:junction.terraces.map(({roofs,walls,...t})=>t)}),shellHashes,tier:b.k.tier,...summary(b),rest:digest(canonical(rest)),rawRest:digest(rest),collision:digest(canonical(collision)),rawCollision:digest(collision),junctionCollision:digest([b.pend.colliders,b.pend.solids,b.pend.terraces,b.info.campus.playerSolids]),features:b.info.campus.features.map(f=>({id:f.id,kind:f.kind,triangles:f.ranges.reduce((n,r)=>n+r.count/3,0)}))};
if(process.argv.includes('--raw')){r.attributes=rest;r.collisionRecords=collision;}
fs.writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({...r,features:undefined,attributes:undefined,collisionRecords:undefined}));
