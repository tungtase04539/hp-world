await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const {buildTarget}=await import('../nqcampus/probe.mjs');
const {roofAudit,attachmentAudit,auditRegions}=await import('./audit.mjs');
const b=await buildTarget(),audit=roofAudit(b);audit.attachments=attachmentAudit(b);
fs.writeFileSync(process.argv[2],JSON.stringify(audit,null,2)+'\n');
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({tier:b.k.tier,regions:auditRegions(b),features:b.info.campus.features,buffers:[...b.buffers].map(([key,v])=>({key,twoSided:b.pend.builders.flatMap(B=>[...B.custom]).find(([mk])=>mk===v.mk)?.[1]?.m.side===b.T.DoubleSide,p:v.p,n:v.n,i:v.i,c:v.c,u:v.u}))}));
console.log('NQROOF1_AUDIT',JSON.stringify(audit));
