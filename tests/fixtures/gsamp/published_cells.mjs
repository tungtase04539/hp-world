// The 16-unit laptop admits two banks for both affected profiles. A cell that
// was published while distant must recover its legacy facade on approaching it
// if the requested detail has not arrived yet.
export const publishedCellCaps=Object.freeze({frag:16,vert:16,combined:32});
export const publishedCellProfiles=['T2M','T1'];
export const publicationCases=[
 {name:'near LOD0 still streaming',desired:0,available:[2],expected:null},
 {name:'near LOD1 still streaming',desired:1,available:[2],expected:null},
 {name:'LOD0 arrives without intermediate LOD1',desired:0,available:[0,2],expected:0},
 {name:'detailed facade remains safe without intermediate LOD1',desired:1,available:[0,2],expected:0}
];
export function publishedCellFixture(row){
 const index=3,entry={index,key:'0,0',initial:true,level:2,target:2,desired:row.desired,available:new Set(row.available)};
 const coverageBytes=new Uint8Array(8),fadeBytes=new Uint8Array(8);coverageBytes[index+1]=255;fadeBytes[index+1]=170;
 const updates=()=>({needsUpdate:false,addUpdateRange(){}});
 return {entry,state:{on:true,D:{dead:new Uint8Array(8)},table:{kitAt:()=>1},records:new Map([[index,entry]]),selected:new Set([index]),runnable:new Set([index]),fallback:new Map(),fades:new Set(),coverageBytes,coverage:updates(),fadeBytes,fade:updates()}};
}
