export async function resolve(spec,context,next){
 const result=await next(spec,context);
 if(result.url.endsWith('/js/assets.js'))return {url:'data:text/javascript,export const assetURL = path => path;',shortCircuit:true};
 return result;
}
