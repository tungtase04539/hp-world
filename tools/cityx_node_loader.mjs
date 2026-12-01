// Browser import-map equivalent for the offline CITYX generator, no world stubs.
export async function resolve(spec,ctx,next) {
  if(spec==='three')return {url:new URL('../lib/three.module.js',import.meta.url).href,shortCircuit:true};
  if(spec.startsWith('three/addons/'))return {url:new URL('../lib/jsm/'+spec.slice(13),import.meta.url).href,shortCircuit:true};
  return next(spec,ctx);
}
