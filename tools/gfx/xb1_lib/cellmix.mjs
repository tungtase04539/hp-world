// Offline policy and audits. Geometry/variation stay shared with browser callers.
import policy from '../../../content/gfx/cell_mix.json' with {type:'json'};
import {rules,matches} from '../../../js/gfx/kits/types.js';
import {relationships,compareId} from '../../../js/gfx/kits/signature.js';
import {variantOf,visualDistance} from '../../../js/gfx/kits/variant.js';

const footprintRule=rules.rules.find(r=>r.id===policy.smallHouseWaiver.footprintRule);
if(!footprintRule)throw Error('Missing small-house footprint rule: '+policy.smallHouseWaiver.footprintRule);
if(footprintRule.then.family!==policy.smallHouseWaiver.family)throw Error('Small-house footprint rule family mismatch');
export function smallHouse(rec){return rec.type?.family===policy.smallHouseWaiver.family&&matches(footprintRule.when,rec);}

export function cellMix(buildings,policy){
 const cells=new Map();
 for(const b of buildings)for(const cell of new Set(b.cells||[])){
  if(!cells.has(cell))cells.set(cell,[]);cells.get(cell).push(b);
 }
 return [...cells].sort(([a],[b])=>compareId(a,b)).map(([cell,members])=>{
  const counts=new Map();let smallCount=0;
  for(const b of members){const f=b.type.family;counts.set(f,(counts.get(f)||0)+1);smallCount+=+smallHouse(b);}
  const n=members.length,[family,count]=[...counts].sort((a,b)=>b[1]-a[1]||compareId(a[0],b[0]))[0],share=count/n,smallShare=smallCount/n;
  const overCap=n>=policy.familyCap.minBuildings&&share>policy.familyCap.maxShare;
  const waived=overCap&&family===policy.smallHouseWaiver.family&&smallShare>policy.familyCap.maxShare;
  // Only non-small members of the breaching family affect waiver transparency.
  const nonSmall=members.filter(b=>b.type.family===policy.smallHouseWaiver.family&&!smallHouse(b)).sort((a,b)=>compareId(a.id,b.id)).map(b=>({id:b.id,src:b.src,rule:b.type.rule,area:b.area,width:b.width}));
  return {cell,n,top:{family,count,share},smallCount,smallShare,overCap,waived,nonSmall};
 });
}

export function strictAudit(buildings,result,kits,scope){
 const rel=relationships(buildings),params=[],tuples=[],small=buildings.map(smallHouse),audit={G1:0,G2:0,W1:0,W2:0,W2SS:0,pairs:[]};
 const getP=i=>params[i]||(params[i]=variantOf(kits[result[i].kit],buildings[i].variantSeed,result[i].k,buildings[i].ctx));
 const tuple=i=>tuples[i]??(tuples[i]=JSON.stringify(kits[result[i].kit].neighbour.keys.map(k=>getP(i)[k])));
 const order=buildings.map((_,i)=>i).sort((i,j)=>compareId(buildings[i].id,buildings[j].id)),rank=new Map(order.map((i,j)=>[i,j]));
 for(const i of order){
  const a=buildings[i];if(!a.type.kitted)continue;
  const candidates=new Set([...rel.near[i],...rel.adj[i],...(rel.wide?.[i]||[])]);
  for(const j of [...candidates].filter(j=>rank.get(j)>rank.get(i)&&(scope.has(i)||scope.has(j))).sort((j,k)=>rank.get(j)-rank.get(k))){
   const b=buildings[j],sameKit=result[i].kit===result[j].kit,sameSig=result[i].sig===result[j].sig,strict=a.strictNeighbour||b.strictNeighbour,kit=kits[result[i].kit];
   const G1=rel.near[i].has(j)&&sameSig,G2=rel.adj[i].has(j)&&sameSig;
   const W1=!!(strict&&sameKit&&rel.wide?.[i].has(j)&&tuple(i)===tuple(j));
   const distance=sameKit&&rel.adj[i].has(j)?visualDistance(kit,getP(i),getP(j)):null;
   const W2=!!(strict&&sameKit&&rel.adj[i].has(j)&&distance<kit.neighbour.minDistance),W2SS=W2&&small[i]&&small[j];
   const flags={G1:!!G1,G2:!!G2,W1,W2,W2SS};for(const key of Object.keys(flags))audit[key]+=+flags[key];
   if(Object.values(flags).some(Boolean)&&audit.pairs.length<200)audit.pairs.push({a:a.id,b:b.id,...flags,visualDistance:distance});
  }
 }
 return audit;
}
