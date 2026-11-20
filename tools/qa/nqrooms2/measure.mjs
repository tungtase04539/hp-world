await import('../../../tests/net/register.mjs');
const {default:fs}=await import('node:fs');
const {buildTarget,summary}=await import('../nqcampus/probe.mjs');
const {geometryAudit}=await import('../nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../nqcampus/copla_probe.mjs');
const {preservedCampus}=await import('../nqfence/audit.mjs');
const {canonical,digest,nonFlag}=await import('../integ2/census.mjs');
const b=await buildTarget(),C=b.info.campus;
const ordered=[...b.buffers].map(([key,a])=>[key,a.i.map(i=>[...a.p.slice(i*3,i*3+3),...a.n.slice(i*3,i*3+3),...a.c.slice(i*3,i*3+3),...a.u.slice(i*2,i*2+2)])]);
const r={...summary(b),geometryHash:digest(canonical(ordered)),preserved:digest(canonical(preservedCampus(b))),rest:digest(canonical(nonFlag(b))),
  collisionHash:digest(canonical({solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t)})),
  geometry:geometryAudit(b),overlaps:overlapAudit(b),roomTypes:{},rooms:[],atlas: b.pend.builders[0].custom.get('nq_opening_frames').m.userData.nqrooms2};
for(const o of C.openings.filter(o=>o.roomView)){
  r.roomTypes[o.roomView.type]=(r.roomTypes[o.roomView.type]||0)+1;
  r.rooms.push({opening:o.id,host:o.host,room:o.roomView,lit:o.lit});
}
fs.writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');
console.log(JSON.stringify({...r,rooms:undefined,atlas:undefined}));
