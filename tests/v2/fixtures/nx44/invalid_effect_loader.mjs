// Isolated fault injection: preserve every real shared export except the helper
// result. The consumer under test is still the unchanged production module.
const target=new URL('../../../../js/shared/talent/v2.js',import.meta.url).href;
export async function load(url,context,nextLoad){
 if(url===target)return {format:'module',shortCircuit:true,source:
  `export * from ${JSON.stringify(target+'?nx44-real')}; export const v2EffectText=()=>globalThis.__nx44EffectResult;`};
 return nextLoad(url,context);
}
