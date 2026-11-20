await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
const {production}=await import('../centralstrip/fixture.mjs');
const {auditSurfaces}=await import('./roadclear2_surfaces.mjs');
const log=console.log;console.log=console.info=console.warn=()=>{};
const f=await fullWorld(),{groundHeightNoDeck}=await production('js/terrain.js');
const parts=new Map();
auditSurfaces(f,{groundHeight:groundHeightNoDeck,onIntersection(m,t,area,poly){
 const name=['svd_lachtray','hoanbien'].find(n=>m.name.startsWith('lmp_'+n+'_'));if(!name)return;
 const info=f.world.lmProc.built[name],key=m.name.slice(('lmp_'+name+'_').length)+'|core';
 const owner=(info.exterior?.parts||info.parts||[]).filter(p=>p.ranges.some(r=>r.key===key&&t*3>=r.from&&t*3<r.to)).map(p=>p.id);
 const id=name+':'+owner.join(',');if(!parts.has(id))parts.set(id,{id,mesh:m.name,area:0,triangles:new Set(),witness:poly});
 const r=parts.get(id);r.area+=area;r.triangles.add(t);
}});
const result=[...parts.values()].map(r=>({...r,triangles:[...r.triangles]}));
const out=process.argv[process.argv.indexOf('--out')+1];fs.writeFileSync(out,JSON.stringify(result,null,2));
log(JSON.stringify(result.map(({witness,triangles,...r})=>({...r,triangles:triangles.length,y:witness[0][1]}))));
process.exit(0);
