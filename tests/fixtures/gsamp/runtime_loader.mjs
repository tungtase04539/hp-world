export async function load(url,context,next){
 const result=await next(url,context);
 if(url.endsWith('/js/gfx/kits/runtime.js?gsamp-test'))return {...result,source:result.source+'\nexport {activateKits as gsampActivate}; export const gsampSession=value=>{session=value;};\n'};
 if(url.endsWith('/js/gfx/kits/lod1.js?gsamp-test'))return {...result,source:result.source+(String(result.source).includes('function clipCardOutline(')?'\nexport {clipCardOutline as gsampClip};\n':'\nexport const gsampClip=undefined;\n')};
 return result;
}
