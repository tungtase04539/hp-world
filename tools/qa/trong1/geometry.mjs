await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),path=await import('node:path'),{createHash}=await import('node:crypto');
const {buildLayout,geometryAudit,tris}=await import('../nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../nqcampus/copla_probe.mjs');
const {accessGate}=await import('../nqcampus/probe.mjs');
const b=await buildLayout(),get=id=>b.info.campus.features.find(f=>f.id===id);
const hash=id=>createHash('sha256').update(JSON.stringify(tris(b,get(id)))).digest('hex');
const data={audit:geometryAudit(b),keys:[...b.buffers.keys()].sort(),overlaps:overlapAudit(b),routes:accessGate(b),
  features:Object.fromEntries(['R1','S9_rail','S2_lower','S2_upper','S2_landing','S2_shell','S8_lower','S8_upper','S8_landing','S8_shell'].filter(id=>get(id)).map(id=>[id,{triangles:tris(b,get(id)).length,hash:hash(id)}]))};
if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify(data));
