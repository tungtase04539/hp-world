export async function resolve(specifier,context,next) {
  const result=await next(specifier,context);
  if(result.url.endsWith('/js/ui/economy-preview.js'))return {url:new URL('./preview-port.mjs',import.meta.url).href,shortCircuit:true};
  return result;
}
