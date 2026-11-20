await import('../../../tests/net/register.mjs');
const {writeFileSync}=await import('node:fs');
const {buildTarget,summary}=await import('../nqcampus/probe.mjs');
const {geometryAudit}=await import('../nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../nqcampus/copla_probe.mjs');
const {canonical,digest,nonFlag}=await import('../integ2/census.mjs');
const {preservedCampus}=await import('../nqfence/audit.mjs');
const b=await buildTarget(),C=b.info.campus;
const collision={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t)},full={...collision,stairs:C.stairs};
const ordered=[...b.buffers].map(([key,a])=>[key,a.i.map(i=>[...a.p.slice(i*3,i*3+3),...a.n.slice(i*3,i*3+3),...a.c.slice(i*3,i*3+3),...a.u.slice(i*2,i*2+2)])]);
const r={...summary(b),geometryHash:digest(canonical(ordered)),preserved:digest(canonical(preservedCampus(b))),rest:digest(canonical(nonFlag(b))),
  collisionHash:digest(canonical(collision)),
  fullCollision:digest(canonical(full)),physical:digest(canonical({...full,terraces:full.terraces.map(({roofs,...t})=>t)})),
  walking:digest(canonical({...full,terraces:full.terraces.map(({roofs,walls,...t})=>t)})),
  geometry:geometryAudit(b),overlaps:overlapAudit(b),openings:C.openings.length,d6:C.openings.filter(o=>o.host==='D6'),
  features:C.features.filter(f=>f.id.startsWith('D6_')),stairs:C.stairs};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');
console.log(JSON.stringify({...r,d6:undefined,features:undefined,stairs:undefined}));
