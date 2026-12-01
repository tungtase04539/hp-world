// Geometry, stable identity, per-street assignment and global repetition audit.
// Pure data only: road arrays and normalized kits are supplied by the caller.
import {hash32,sample,variantOf,signature,visualDistance} from './variant.js';
export const compareId=(a,b)=>a<b?-1:a>b?1:0;
export function centroid(P){let twice=0,x=0,z=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],c=a[0]*b[1]-b[0]*a[1];twice+=c;x+=(a[0]+b[0])*c;z+=(a[1]+b[1])*c;}return Math.abs(twice)>1e-8?[x/(3*twice),z/(3*twice)]:[P.reduce((s,p)=>s+p[0],0)/P.length,P.reduce((s,p)=>s+p[1],0)/P.length];}
export function areaOf(P){let a=0;for(let i=0;i<P.length;i++){const b=P[(i+1)%P.length];a+=P[i][0]*b[1]-b[0]*P[i][1];}return Math.abs(a)/2;}
export function stableId(src,seed16,P,id){if(id)return id;const [x,z]=centroid(P);return (src==='rb'||src==='band'?'rb:':'cx:')+seed16+':'+Math.round(x*10)+':'+Math.round(z*10);}
export const variantSeed=id=>hash32('xd2:'+id);
export const streetName=name=>String(name||'').normalize('NFC').replace(/^(Phố|Đường)\s+/iu,'').trim().toLowerCase();
export function pointSegment(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz,t=L2?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L2)):0;return {distance:Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz),t,length:Math.sqrt(L2)};}
export function roadIndex(roads,cell=60){
 const grid=new Map(),segments=[];
 for(let ri=0;ri<roads.length;ri++){const road=roads[ri];let start=0;for(let i=1;i<road.pts.length;i++){const a=road.pts[i-1],b=road.pts[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!len)continue;const index=segments.length;segments.push({a,b,road,start,ri,i});start+=len;
  for(let x=Math.floor((Math.min(a[0],b[0])-30)/cell);x<=Math.floor((Math.max(a[0],b[0])+30)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-30)/cell);z<=Math.floor((Math.max(a[1],b[1])+30)/cell);z++){const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(index);}
 }}return {grid,segments,cell};
}
export function nearestRoad(p,index){
 let best=null;for(const i of index.grid.get(Math.floor(p[0]/index.cell)+','+Math.floor(p[1]/index.cell))||[]){const s=index.segments[i],q=pointSegment(p,s.a,s.b);if(q.distance>30)continue;
  if(!best||q.distance<best.distance-1e-9||(Math.abs(q.distance-best.distance)<1e-9&&compareId(String(s.road.id),String(best.road.id))<0))best={...s,...q,along:s.start+q.t*q.length};
 }return best;
}
export function frontage(rec,index){
 const P=rec.footprint,edges=P.map((a,i)=>{const b=P[(i+1)%P.length];return {edge:i,length:Math.hypot(b[0]-a[0],b[1]-a[1]),point:[(a[0]+b[0])/2,(a[1]+b[1])/2]};});
 let candidates=edges.filter(e=>rec.edgeRoles?.[e.edge]==='front'),front;
 if(rec.src==='cityx'||rec.src==='hlod'||rec.src==='ring'){
  const all=edges.map(e=>({...e,road:nearestRoad(e.point,index)}));all.sort((a,b)=>(a.road?.distance??Infinity)-(b.road?.distance??Infinity)||b.length-a.length||a.edge-b.edge);front=all[0];
 }else{if(!candidates.length)candidates=edges.filter(e=>!(rec.edgeCover?.[e.edge]||0));if(!candidates.length)candidates=edges;front=candidates.slice().sort((a,b)=>b.length-a.length||a.edge-b.edge)[0];}
 const road=front.road||nearestRoad(front.point,index),key=road?(streetName(road.road.name)||'way:'+road.road.id):'blk:'+Math.floor(front.point[0]/300)+','+Math.floor(front.point[1]/300);
 return {front:front.point,frontEdge:front.edge,frontage:front.length,streetKey:key,streetName:road?.road.name||'',streetClass:road?.road.c||'',frontDistance:road?.distance??Infinity,along:road?.along??front.point[0],roadId:road?.road.id??null};
}
function box(P){return [Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];}
function sharing(P,Q){
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<1)continue;
  for(let j=0;j<Q.length;j++){const c=Q[j],d=Q[(j+1)%Q.length];if(Math.abs(dx*(c[1]-a[1])-dz*(c[0]-a[0]))/len>.3||Math.abs(dx*(d[1]-a[1])-dz*(d[0]-a[0]))/len>.3)continue;
   const u=((c[0]-a[0])*dx+(c[1]-a[1])*dz)/len,v=((d[0]-a[0])*dx+(d[1]-a[1])*dz)/len;if(Math.min(len,Math.max(u,v))-Math.max(0,Math.min(u,v))>=1-1e-8)return true;
  }
 }return false;
}
export function adjacent(a,b){if(a.streetKey===b.streetKey&&Math.hypot(a.front[0]-b.front[0],a.front[1]-b.front[1])<=(a.frontage+b.frontage)/2+2)return true;return sharing(a.footprint,b.footprint)||sharing(b.footprint,a.footprint);}
function candidatePairs(buildings,pad,pointOnly=false){
 const grid=new Map(),cell=60,out=[];for(let i=0;i<buildings.length;i++){const b=buildings[i];if(!b.type?.kitted)continue;const bb=pointOnly?[...b.front,...b.front]:box(b.footprint),seen=new Set();
  for(let x=Math.floor((bb[0]-pad)/cell);x<=Math.floor((bb[2]+pad)/cell);x++)for(let z=Math.floor((bb[1]-pad)/cell);z<=Math.floor((bb[3]+pad)/cell);z++)for(const j of grid.get(x+','+z)||[])seen.add(j);
  for(const j of seen)out.push([j,i]);
  for(let x=Math.floor(bb[0]/cell);x<=Math.floor(bb[2]/cell);x++)for(let z=Math.floor(bb[1]/cell);z<=Math.floor(bb[3]/cell);z++){const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(i);}
 }return out;
}
function frontagePairs(buildings){
 const grid=new Map(),pairs=[],cell=60;
 for(let i=0;i<buildings.length;i++){const b=buildings[i];if(!b.type?.kitted)continue;const radius=b.frontage/2+1,bb=[b.front[0]-radius,b.front[1]-radius,b.front[0]+radius,b.front[1]+radius],seen=new Set();
  for(let x=Math.floor(bb[0]/cell);x<=Math.floor(bb[2]/cell);x++)for(let z=Math.floor(bb[1]/cell);z<=Math.floor(bb[3]/cell);z++){const key=b.streetKey+':'+x+','+z;for(const j of grid.get(key)||[])seen.add(j);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(i);}
  for(const j of seen)pairs.push([j,i]);
 }return pairs;
}
export function relationships(buildings){
 const near=buildings.map(()=>new Set()),adj=buildings.map(()=>new Set());
 const wide=buildings.some(b=>b.strictNeighbour)?buildings.map(()=>new Set()):null;
 for(const [i,j]of candidatePairs(buildings,60,true)){const a=buildings[i],b=buildings[j],distance=Math.hypot(a.front[0]-b.front[0],a.front[1]-b.front[1]);
  if(distance<=60){if(wide){wide[i].add(j);wide[j].add(i);}if(a.streetKey===b.streetKey){near[i].add(j);near[j].add(i);}}
 }
 for(const [i,j]of frontagePairs(buildings)){const a=buildings[i],b=buildings[j];if(Math.hypot(a.front[0]-b.front[0],a.front[1]-b.front[1])<=(a.frontage+b.frontage)/2+2){adj[i].add(j);adj[j].add(i);}}
 for(const [i,j]of candidatePairs(buildings,.3)){if(adj[i].has(j))continue;const a=buildings[i],b=buildings[j];if(sharing(a.footprint,b.footprint)||sharing(b.footprint,a.footprint)){adj[i].add(j);adj[j].add(i);}}
 return {near,adj,...(wide?{wide}:{})};
}
const emptyResult=b=>({family:b.type.family,kit:b.type.kit,k:null,sig:null,forced:false,dist:99});
export function assignPass1(buildings,kits,rel=relationships(buildings)){
 const out=buildings.map(emptyResult),P=new Array(buildings.length),streets=new Map();
 buildings.forEach((b,i)=>{if(b.type.kitted){if(!streets.has(b.streetKey))streets.set(b.streetKey,[]);streets.get(b.streetKey).push(i);}});
 for(const key of [...streets.keys()].sort(compareId)){
  const ids=streets.get(key).sort((i,j)=>buildings[i].along-buildings[j].along||compareId(buildings[i].id,buildings[j].id));
  for(const i of ids){const b=buildings[i],kit=kits[b.type.kit],near={sigs:new Set([...rel.near[i]].filter(j=>P[j]).map(j=>out[j].sig)),adj:[...rel.adj[i]].filter(j=>P[j]&&buildings[j].streetKey===key).map(j=>P[j])};
   const sampled=sample(kit,b.variantSeed,b.ctx,near);let k=sampled.tries-1,p=sampled.params;
   // Keep an assignment replayable with variantOf. A force-flipped draw has no
   // index; continue the exact deterministic stream instead of hiding overrides.
   if(sampled.forced){
    const last=variantOf(kit,b.variantSeed,k,b.ctx);
    if(signature(kit,last)!==sampled.sig){
     // Offline assignments use numeric replay only. Continue the stream until
     // it realizes the forced tuple; f1 reference exhaustion uses k='x'.
     if(kit.neighbour.force.length){
      const forceKeys=kit.neighbour.force.filter(key=>!(key in b.ctx));let matched=false;
      for(k=kit.neighbour.tries;k<10000;k++){const draw=variantOf(kit,b.variantSeed,k,b.ctx);if(forceKeys.every(key=>JSON.stringify(draw[key])===JSON.stringify(sampled.params[key]))&&!near.sigs.has(signature(kit,draw))){p=draw;matched=true;break;}}
      if(!matched)throw Error('Cannot replay forced tuple: '+b.id);
     }else{k='x';p=variantOf(kit,b.variantSeed,k,b.ctx);}
    }
   }
   P[i]=p;out[i]={family:b.type.family,kit:b.type.kit,k,sig:signature(kit,p),forced:!!sampled.forced,dist:sampled.dist};
  }
 }return out;
}
export function finishAssignment(buildings,kits,initial,rel=relationships(buildings)){
 const out=initial.map(x=>({...x})),params=new Array(buildings.length),tuples=rel.wide?new Array(buildings.length):null,order=buildings.map((_,i)=>i).sort((i,j)=>compareId(buildings[i].id,buildings[j].id)),done=new Set();
 const getP=i=>params[i]||(params[i]=variantOf(kits[out[i].kit],buildings[i].variantSeed,out[i].k,buildings[i].ctx));
 for(const i of order){const b=buildings[i];if(!b.type.kitted)continue;const kit=kits[out[i].kit],prev=[...new Set([...rel.near[i],...rel.adj[i]])].filter(j=>done.has(j));let k=typeof out[i].k==='number'?out[i].k+1:(kit.neighbour?.tries||12),p=getP(i),sig=out[i].sig;
  // Keep the original pass when no strict building is present (notably core RB).
  if(!rel.wide){
   while(prev.some(j=>out[j].sig===sig)){if(k>10000)throw Error('Variant space exhausted: '+b.id);p=variantOf(kit,b.variantSeed,k,b.ctx);sig=signature(kit,p);out[i].k=k++;out[i].forced=true;params[i]=p;}
   out[i].sig=sig;const neighbours=[...rel.adj[i]].filter(j=>done.has(j));out[i].dist=neighbours.length?Math.min(...neighbours.map(j=>visualDistance(kit,p,getP(j)))):99;done.add(i);continue;
  }
  // Strict path priority per house: (1) sig/G and tuple (W1) conflicts are always rerolled;
  // (2) W2 (min visual distance to strict same-kit adjacent houses) is best-effort within kit.neighbour.tries.
  // `best` keeps the largest distance to ALL same-kit adjacent houses (not only strict ones) when the budget runs out;
  // `forced` is set only if the final k differs from the pass-1 k (initial).
  const strictPair=j=>b.strictNeighbour||buildings[j].strictNeighbour;
  const wide=[...rel.wide[i]].filter(j=>done.has(j)&&strictPair(j)&&out[j].kit===out[i].kit);
  const neighbours=[...rel.adj[i]].filter(j=>done.has(j)),sameKit=neighbours.filter(j=>out[j].kit===out[i].kit),strictAdj=sameKit.filter(strictPair);
  const tuple=p=>JSON.stringify(kit.neighbour.keys.map(key=>p[key]));
  const conflict=(p,sig)=>{if(prev.some(j=>out[j].sig===sig))return true;if(!wide.length)return false;const key=tuple(p);return wide.some(j=>tuples[j]===key);};
  while(conflict(p,sig)){if(k>10000)throw Error('Variant space exhausted: '+b.id);p=variantOf(kit,b.variantSeed,k,b.ctx);sig=signature(kit,p);out[i].k=k++;}
  const distance=(p,ids)=>ids.length?Math.min(...ids.map(j=>visualDistance(kit,p,getP(j)))):99;
  if(strictAdj.length&&distance(p,strictAdj)<kit.neighbour.minDistance){
   let best={p,sig,k:out[i].k,d:distance(p,sameKit)};
   // The mandatory rules always win. Optional draws have a finite budget;
   // only clear draws compete, including the first clear draw above.
   for(let tries=0;tries<kit.neighbour.tries&&k<=10000;tries++){
    const nextK=k++,draw=variantOf(kit,b.variantSeed,nextK,b.ctx),nextSig=signature(kit,draw);if(conflict(draw,nextSig))continue;
    const d=distance(draw,sameKit),candidate={p:draw,sig:nextSig,k:nextK,d};
    if(distance(draw,strictAdj)>=kit.neighbour.minDistance){best=candidate;break;}
    if(d>best.d||(d===best.d&&nextK<(typeof best.k==='number'?best.k:Infinity)))best=candidate;
   }
   p=best.p;sig=best.sig;out[i].k=best.k;
  }
  if(out[i].k!==initial[i].k)out[i].forced=true;
  params[i]=p;tuples[i]=tuple(p);
  out[i].sig=sig;out[i].dist=neighbours.length?Math.min(...neighbours.map(j=>visualDistance(kit,p,getP(j)))):99;done.add(i);
 }return out;
}
export function assign(buildings,kits){const rel=relationships(buildings);return finishAssignment(buildings,kits,assignPass1(buildings,kits,rel),rel);}
const quantile=(values,p)=>values.length?values.slice().sort((a,b)=>a-b)[Math.floor((values.length-1)*p)]:null;
export function gate(buildings,result,kits){
 const rel=relationships(buildings),families={},streets=new Map(),ps=new Array(buildings.length),tuples=new Array(buildings.length);let G1=0,G2=0;
 const getP=i=>ps[i]||(ps[i]=variantOf(kits[result[i].kit],buildings[i].variantSeed,result[i].k,buildings[i].ctx));
 for(let i=0;i<buildings.length;i++){const b=buildings[i],r=result[i];if(!b.type.kitted)continue;const kit=kits[r.kit],keys=kit.neighbour.keys;tuples[i]=r.kit+':'+JSON.stringify(keys.map(k=>getP(i)[k]));
  const f=families[r.family]||(families[r.family]={buildings:0,forced:0,adjacentBelowMin:0,identicalKeyWithin60:0,keyTuples:new Set()});f.buildings++;f.forced+=+r.forced;f.keyTuples.add(tuples[i]);
  if(!streets.has(b.streetKey))streets.set(b.streetKey,[]);streets.get(b.streetKey).push(r.sig);
 }
 for(let i=0;i<buildings.length;i++){const r=result[i];if(!buildings[i].type.kitted)continue;const kit=kits[r.kit],f=families[r.family];for(const j of rel.near[i])if(j>i){G1+=+(r.sig===result[j].sig);if(tuples[i]===tuples[j])f.identicalKeyWithin60++;}
  for(const j of rel.adj[i])if(j>i){G2+=+(r.sig===result[j].sig);if(result[j].kit===r.kit&&visualDistance(kit,getP(i),getP(j))<kit.neighbour.minDistance)f.adjacentBelowMin++;}
 }
 for(const f of Object.values(families)){f.uniqueKeyShare=f.keyTuples.size/f.buildings;delete f.keyTuples;}
 const entropy=[];for(const [key,sigs]of streets){if(sigs.length<5)continue;const counts=new Map();sigs.forEach(s=>counts.set(s,(counts.get(s)||0)+1));let h=0;for(const n of counts.values()){const p=n/sigs.length;h-=p*Math.log2(p);}entropy.push({key,n:sigs.length,entropy:h/Math.log2(sigs.length)});}
 const values=entropy.map(x=>x.entropy);return {G1,G2,families,streetCount:streets.size,entropy:{min:quantile(values,0),p5:quantile(values,.05),p50:quantile(values,.5),streets:entropy}};
}
