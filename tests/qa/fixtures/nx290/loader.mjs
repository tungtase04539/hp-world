const assignment=new URL('../../../../tools/gfx/xb1_lib/assignment.mjs',import.meta.url).href;
let inject;
export function initialize(data){inject=data.inject;}
export async function resolve(specifier,context,next){
 if(inject&&specifier==='node:worker_threads'&&context.parentURL===assignment)
  return {url:new URL('./workers.mjs',import.meta.url).href,shortCircuit:true};
 // Load the repository's actual prepared-kit input without a browser/DOM stub.
 if(specifier==='three')return {url:new URL('../../../../lib/three.module.js',import.meta.url).href,shortCircuit:true};
 return next(specifier,context);
}
