let spots,life2;
export function initialize(data){({spots,life2}=data);}
export async function resolve(specifier,context,next){
  if(context.parentURL===spots&&specifier==='./life2.js')return {url:life2,shortCircuit:true};
  return next(specifier,context);
}
