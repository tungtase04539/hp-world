/** Pure mirror of XD6 §5.1. Exposure is explicit; windward/leeward belongs to XB4. */
const clamp=x=>Math.min(1,Math.max(0,x));
export function wetParams(tok){
 if(!tok?.wet)throw new TypeError('Token needs wet response');
 return {...tok.wet,source:tok.wetSource??'xd6'};
}
export function wetApply({albedoLin,rough},w,shelter=0,vertical=false,params){
 const f=clamp(w)*(1-clamp(shelter))*(vertical?.55:1);
 const darkF=f*(params.darkPorosity?params.porosity:1);
 const a=albedoLin.map(c=>c*(1+(params.albedoWetMul-1)*darkF));
 const lum=a[0]*.2126+a[1]*.7152+a[2]*.0722,sat=1+(params.satWetMul-1)*f;
 return {albedoLin:a.map(c=>Math.max(0,lum+(c-lum)*sat)),rough:rough+(params.roughWet-rough)*f};
}
