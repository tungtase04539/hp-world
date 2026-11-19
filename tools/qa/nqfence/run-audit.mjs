await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const {buildLayout,geometryAudit}=await import('../nqcampus/layout_probe.mjs');
const {perimeterRaster,summary,perimeterSvg}=await import('./audit.mjs');
const out=process.argv[2]||'E/fence-audit';fs.mkdirSync(out,{recursive:true});
const b=await buildLayout();fs.writeFileSync(out+'/geometry.json',JSON.stringify(geometryAudit(b)));
for(const side of ['inside','street']){const r=perimeterRaster(b,{side});fs.writeFileSync(out+'/'+side+'.json',JSON.stringify(summary(r)));fs.writeFileSync(out+'/'+side+'.svg',perimeterSvg(r,{elements:b.info.campus.elements}));fs.writeFileSync(out+'/'+side+'-closures.svg',perimeterSvg(r,{closures:true,elements:b.info.campus.elements}));console.log(side,r.leakingMetres.length,r.edges.map(e=>({edge:e.edge,metres:e.L,closures:e.closureMetres}))); }
