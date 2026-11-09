// Only the launcher is wrapped. tools/diag.mjs and all its assertions stay real.
export async function resolve(specifier,context,next) {
  const result=await next(specifier,context),url=new URL(result.url);
  if(url.pathname.endsWith('/tools/qa/launch.mjs')&&!url.search)return {url:new URL('./diag-launch.mjs',import.meta.url).href,shortCircuit:true};
  return result;
}
