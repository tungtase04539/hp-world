// Test-only geometry gate, keeping the production fabric implementation intact.
export async function load(url,ctx,next){
 if(url.endsWith('/js/gfx/kits/runtime.js'))return {format:'module',shortCircuit:true,source:`export function kitsLegacyVertex(){}export function kitsLegacyGeometry(){}export function kitsOn(){return process.env.XB2C_SKIP==='1';}export function kitsSkip(b){globalThis.__selected.push(b);return b%2===0;}`};
 return next(url,ctx);
}
