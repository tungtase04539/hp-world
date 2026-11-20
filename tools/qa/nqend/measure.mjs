await import('../../../tests/net/register.mjs');
import fs from 'node:fs';
const {buildTarget,summary}=await import('../nqcampus/probe.mjs');
const {geometryAudit}=await import('../nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../nqcampus/copla_probe.mjs');
const {preservedCampus}=await import('../nqfence/audit.mjs');
const {canonical,digest,nonFlag}=await import('../integ2/census.mjs');
const b=await buildTarget(),r={...summary(b),preserved:digest(canonical(preservedCampus(b))),rest:digest(canonical(nonFlag(b))),geometry:geometryAudit(b),overlaps:overlapAudit(b)};
fs.writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(r));
