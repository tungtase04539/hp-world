// FNV-1a, UTF-8 of parts joined with U+001F; sfc32 warmed for 12 rounds.
// Each slot owns a stream: adding a later pass never changes an earlier decision.
const encoder = new TextEncoder();
export function hash32(...parts) {
 let h = 0x811c9dc5;
 for (const b of encoder.encode(parts.map(String).join('\x1f'))) h = Math.imul(h ^ b, 0x01000193);
 return h >>> 0;
}
export function sfc32(a,b,c,d) {
 return () => { a|=0;b|=0;c|=0;d|=0;const t=((a+b|0)+d|0);d=d+1|0;a=b^b>>>9;b=c+(c<<3)|0;c=(c<<21|c>>>11);c=c+t|0;return (t>>>0)/4294967296; };
}
export function rng(sideId, slot, pass) {
 const h=hash32(sideId,slot,pass,'xd3'), r=sfc32(h,h^0x9e3779b9,h^0x243f6a88,h^0xb7e15162);
 for(let i=0;i<12;i++)r();return r;
}
export const sideId = S => `${S.ri}:${S.si}:${S.side}`;
export const uniform = (r, range) => range[0]+r()*(range[1]-range[0]);
export function weighted(r, weights, exclude) {
 const entries=Object.entries(weights).filter(([k,w])=>k!==exclude&&w>0);
 let x=r()*entries.reduce((s,[,w])=>s+w,0);
 for(const [id,w]of entries) {x-=w;if(x<0)return id;}
 return entries.at(-1)?.[0];
}
