/** Worker-safe mirror of XD6 §5.1. Porosity is metadata on XD6 rows. */
const clamp=x=>Math.max(0,Math.min(1,x));
export function wetParams(tok){
 const w=tok.wet;
 if(!w||!Number.isFinite(w.albedoWetMul)||!Number.isFinite(w.roughWet))throw new TypeError('Invalid wet token');
 return {...w,source:tok.wetSource??'xd6'};
}
export function wetApply({albedoLin,rough},w,shelter=0,vertical=false,params){
 const t=clamp(w)*(1-clamp(shelter))*(vertical?.55:1),darkT=params.source==='xd1'?t*params.porosity:t;
 const a=albedoLin.map(v=>v*(1+(params.albedoWetMul-1)*darkT)),l=a[0]*.2126+a[1]*.7152+a[2]*.0722,s=1+(params.satWetMul-1)*t;
 return {albedoLin:a.map(v=>Math.max(0,l+(v-l)*s)),rough:rough+(params.roughWet-rough)*t};
}
