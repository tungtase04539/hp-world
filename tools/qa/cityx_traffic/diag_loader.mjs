// Intercept ONLY the original diagnostic's platform launch module.
import {pathToFileURL} from 'node:url';
import path from 'node:path';
export async function resolve(specifier,context,next){
  const r=await next(specifier,context);
  if(r.url===pathToFileURL(path.join(process.env.E5_DIAG_ROOT,'tools/qa/launch.mjs')).href)
    return {url:new URL('./diag_adapter.mjs',import.meta.url).href,shortCircuit:true};
  return r;
}
