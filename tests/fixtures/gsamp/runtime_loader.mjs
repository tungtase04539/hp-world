export async function load(url,context,next){
 const result=await next(url,context);
 if(url.endsWith('/js/gfx/kits/runtime.js?gsamp-test'))return {...result,source:result.source+'\nexport {activateKits as gsampActivate,startFade as gsampStartFade,visibleAt as gsampVisibleAt}; export const gsampSession=value=>{session=value;};\n'+(String(result.source).includes('function completeStreetFront(')?'export {completeStreetFront as gsampCompleteStreetFront};\n':'export const gsampCompleteStreetFront=undefined;\n')};
 if(url.endsWith('/js/gfx/kits/lod1.js?gsamp-test'))return {...result,source:result.source+(String(result.source).includes('function clipCardOutline(')?'\nexport {clipCardOutline as gsampClip};\n':'\nexport const gsampClip=undefined;\n')};
 return result;
}
