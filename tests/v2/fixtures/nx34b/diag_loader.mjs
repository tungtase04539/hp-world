const root=new URL('../../../../',import.meta.url);
export async function resolve(spec,context,next){
  const result=await next(spec,context);
  if(context.parentURL===new URL('tools/diag.mjs',root).href&&result.url===new URL('tools/qa/launch.mjs',root).href)
    return {url:new URL('./diag_launch.mjs',import.meta.url).href,shortCircuit:true};
  return result;
}
