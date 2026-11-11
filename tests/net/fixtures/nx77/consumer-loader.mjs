// Instrument only node:test at the real consumer declarations. The original
// register.mjs loader still resolves all runtime code, maps and Three objects.
const consumers=new Set(['/tests/net/traffic16_sim.test.mjs','/tests/net/traffic_cd.test.mjs']);
export async function resolve(spec,ctx,next){
  if(spec==='node:test'&&ctx.parentURL&&[...consumers].some(p=>new URL(ctx.parentURL).pathname.endsWith(p)))
    return {url:new URL('./consumer-test.mjs',import.meta.url).href,shortCircuit:true};
  return next(spec,ctx);
}
