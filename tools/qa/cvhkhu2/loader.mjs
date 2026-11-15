// Test-only root substitution includes transitive browser imports and Node stubs.
// It never changes the product or lets a BASE probe silently import final code.
import { pathToFileURL } from 'node:url';
let selected,checkout;
export function initialize(data){selected=pathToFileURL(data.root+'/').href;checkout=pathToFileURL(data.checkout+'/').href;}
export async function resolve(spec,ctx,next){
  if(spec==='three')return {url:new URL('lib/three.module.js',selected).href,shortCircuit:true};
  if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),selected).href,shortCircuit:true};
  const result=await next(spec,ctx);
  if(result.url.startsWith(checkout)){
    const rel=result.url.slice(checkout.length);
    if(/^(?:js\/|lib\/|content\/|tests\/net\/stubs\/)/.test(rel))return {...result,url:new URL(rel,selected).href};
  }
  return result;
}
