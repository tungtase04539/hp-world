// Optional CITYX extension of the existing traffic instance. Import has no IO.
import * as THREE from 'three';
import {edgePoint,edgeY} from './roadgraph.js';
import {createJunctionControl} from './traffic_control.js';
import {directionAllowed,signalState,trafficNow,vehicleHalfLength} from './traffic_rules.js';
import {createTrafficSignals,SIGNAL_SLOTS} from './traffic_signals.js';

export const CITYX_TRAFFIC_BUDGETS = Object.freeze([
  Object.freeze({bikes:140,cars:26,vehicles:166,walkers:70,legacyFleetCalls:13,addedSignalCalls:2}),
  Object.freeze({bikes:140,cars:26,vehicles:166,walkers:70,legacyFleetCalls:13,addedSignalCalls:2}),
  Object.freeze({bikes:380,cars:70,vehicles:450,walkers:200,legacyFleetCalls:13,addedSignalCalls:2}),
  Object.freeze({bikes:520,cars:90,vehicles:610,walkers:260,legacyFleetCalls:13,addedSignalCalls:2}),
]);
const installs=new WeakMap(),disposedInstances=new WeakSet();
const schema='hp.cityx.traffic/1',encoder=new TextEncoder();
const requireValue=(ok,message)=>{if(!ok)throw Error(`CITYX traffic: ${message}`);};
const finite=Number.isFinite;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Rebuilding a control in another JS engine can differ at the last bit.
// This absolute metre tolerance does not relax IDs, topology or signal plans.
const metricEqual=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=1e-9;
const metricVectorEqual=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>metricEqual(v,b[i]));
async function digest(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(value))))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function allFinite(value,depth=0) {
  requireValue(depth<80,'payload nesting');
  if(typeof value==='number')requireValue(finite(value),'nonfinite payload');
  else if(value&&typeof value==='object')for(const v of Object.values(value))allFinite(v,depth+1);
}
function graphValid(g,label){
  requireValue(Array.isArray(g?.nodes)&&g.nodes.length>0&&g.nodes.length<20000,`${label} nodes`);
  requireValue(Array.isArray(g.edges)&&g.edges.length>0&&g.edges.length<30000,`${label} edges`);
  const keys=new Set();
  g.nodes.forEach((n,i)=>{requireValue(n.id===i&&[n.x,n.z,n.y].every(finite)&&Array.isArray(n.out),`${label} node ${i}`);
    for(const ref of n.out)requireValue(Number.isInteger(ref)&&ref>=0&&ref<g.edges.length*2,`${label} node ref ${i}`);});
  g.edges.forEach((e,i)=>{
    requireValue(e.id===i&&typeof e.key==='string'&&!keys.has(e.key),`${label} edge identity ${i}`);keys.add(e.key);
    requireValue(Number.isInteger(e.a)&&Number.isInteger(e.b)&&g.nodes[e.a]&&g.nodes[e.b]&&e.L>0,`${label} endpoints ${i}`);
    requireValue(['p','s','t','r'].includes(e.c)&&e.hw>0&&e.sw>=0&&[0,1,2].includes(e.oneway),`${label} metadata ${i}`);
    const len=e.xs?.length;requireValue(len>=2&&len<10000,`${label} polyline ${i}`);
    for(const k of ['xs','zs','cum','sourceArclength'])requireValue(Array.isArray(e[k])&&e[k].length===len&&e[k].every(finite),`${label} ${k} ${i}`);
    requireValue(e.ys===null||Array.isArray(e.ys)&&e.ys.length===len&&e.ys.every(finite),`${label} levels ${i}`);
    requireValue(e.cum[0]===0&&Math.abs(e.cum.at(-1)-e.L)<.001,`${label} length ${i}`);
    for(let k=1;k<len;k++)requireValue(e.cum[k]>e.cum[k-1],`${label} arclength ${i}`);
    requireValue(g.nodes[e.a].out.includes(i*2)&&g.nodes[e.b].out.includes(i*2+1),`${label} adjacency ${i}`);
  });
  g.nodes.forEach((n,i)=>{for(const ref of n.out){const e=g.edges[ref>>1];requireValue((ref&1?e.b:e.a)===i,`${label} reverse adjacency ${i}`);}});
}
async function validate(data,liveGraph,liveControl){
  requireValue(data?.schema===schema,'unsupported schema');allFinite(data);
  for(const k of ['junctions','crossings','seamPorts'])requireValue(Array.isArray(data[k]),`missing ${k}`);
  requireValue(Array.isArray(data.signals?.renderers)&&Array.isArray(data.signals?.evidence),'signals arrays');
  requireValue(data.parameters?.coreRadius===1600&&data.parameters.roadSeam===1849&&data.parameters.tileSize===450,'parameters');
  graphValid(data.core?.graph,'core');graphValid(data.graph,'extension');
  const core=data.core;
  requireValue(await digest({graph:core.graph,junctions:core.junctions,controls:core.controls,parameters:core.parameters})===core.semanticSha256,'core fingerprint');
  requireValue(await digest(data.graph)===data.audit?.graphSha256,'graph fingerprint');
  requireValue(await digest(data.cellEdges)===data.audit?.cellEdgesSha256,'cell fingerprint');
  requireValue(core.graph.edges.length===liveGraph.edges.length&&core.graph.nodes.length===liveGraph.nodes.length,'core topology mismatch');
  core.graph.nodes.forEach(({id,...n},i)=>requireValue(equal(n,liveGraph.nodes[i]),`core node mismatch ${i}`));
  core.graph.edges.forEach((e,i)=>{
    const live=liveGraph.edges[i];
    for(const k of ['a','b','L','c','hw','sw','mx','mz','ri','kind','lv','oneway'])requireValue(equal(e[k],live[k]),`core edge mismatch ${i}.${k}`);
    // createTraffic applies these bridge-only derived fields after graph creation.
    requireValue((live.elev?0:e.partner)===live.partner,`core partner mismatch ${i}`);
    requireValue(e.vehicleLeft===(live.vehicleLeft??null),`core lane mismatch ${i}`);
    requireValue(e.osmId===(live.osmId==null?null:Number.parseInt(live.osmId))&&e.osmPart===(String(live.osmId??'').split(':')[1]??null),`core stable way mismatch ${i}`);
    for(const k of ['xs','zs','cum','ys'])requireValue(equal(e[k],live[k]?Array.from(live[k]):null),`core geometry mismatch ${i}.${k}`);
  });
  requireValue(core.controls.length===liveControl.controls.size,'core control count');
  for(const c of core.controls){const live=liveControl.controls.get(c.ref);
    requireValue(live&&metricEqual(live.stop,c.stop)&&live.phase===c.phase&&metricEqual(live.jx,c.jx)&&metricEqual(live.jz,c.jz)&&!!live.j.signal===c.signal,`core control fingerprint ref ${c.ref}`);
    requireValue(metricVectorEqual(c.arm.d,live.a.d)&&metricVectorEqual(c.arm.O,live.a.O)&&metricEqual(c.arm.hw,live.a.hw),`core arm fingerprint ref ${c.ref}`);
    requireValue(equal(c.plan,live.plan?{C:live.plan.C,off:live.plan.off,phases:live.plan.phases.map(p=>({g0:p.g0,g:p.g})),amber:live.plan.amber,allRed:live.plan.allRed,walk:live.plan.walk}:null),'core plan fingerprint');
  }
  const jkeys=new Set(),armIds=new Set();
  for(const j of data.junctions){requireValue(typeof j.key==='string'&&!jkeys.has(j.key)&&Array.isArray(j.arms),'junction identity');jkeys.add(j.key);
    for(const a of j.arms){requireValue(Number.isInteger(a.id)&&!armIds.has(a.id)&&[a.dx,a.dz,a.ox,a.oz,a.hw].every(finite),'arm geometry');armIds.add(a.id);}
    if(j.plan)requireValue(j.plan.C>0&&Array.isArray(j.plan.phases)&&j.plan.phases.length>0&&Array.isArray(j.plan.walk),'signal plan');
    if(j.region!=='core'&&j.signal)requireValue(data.signals.evidence.some(r=>r.disposition==='matched'&&r.junction===j.key),'unauthorized signal');
  }
  for(const j of data.junctions)for(const p of j.plan?.phases||[])requireValue(p.g>=0&&p.g0>=0&&p.g0+p.g<=j.plan.C&&p.arms.every(a=>armIds.has(a)),'phase arms');
  for(const port of data.seamPorts){requireValue(core.graph.edges[port.coreEdge]&&[0,1].includes(port.dir)&&port.intervals.length,'seam port');let cursor=port.from;
    for(const m of port.intervals){requireValue(data.graph.edges[m.edge]&&m.coreFrom<=cursor+1e-5&&m.maxError<=.5+1e-9,'seam interval');cursor=m.coreTo;
      for(const sample of m.samples){requireValue(Math.hypot(...sample.core.map((v,i)=>v-sample.extended[i]))<=.5+1e-9,'seam sample mismatch');}}
    requireValue(Math.abs(cursor-port.to)<1e-5,'seam coverage');
  }
  for(const r of data.signals.renderers)requireValue(data.graph.edges[r.edge]&&r.ref===r.edge*2+r.dir&&jkeys.has(r.junction)&&r.s>=0&&r.s<=data.graph.edges[r.edge].L,'signal renderer index');
  for(const c of data.crossings)for(const q of c.locations)requireValue(data.graph.edges[q.edge]&&[0,1].includes(q.dir)&&q.s>=0&&q.s<=data.graph.edges[q.edge].L,'crossing index');
}
function hydrate(g){return {nodes:g.nodes.map(({id,...n})=>({...n,out:[...n.out]})),edges:g.edges.map(e=>({...e,
  xs:Float32Array.from(e.xs),zs:Float32Array.from(e.zs),cum:Float32Array.from(e.cum),ys:e.ys?Float32Array.from(e.ys):null,
  elev:e.kind==='span'||e.kind==='ramp',partner:e.kind==='span'||e.kind==='ramp'?0:e.partner})),ms:0};}
function interpolate(xs,ys,x){let i=0;while(i<xs.length-2&&xs[i+1]<x)i++;return ys[i]+(ys[i+1]-ys[i])*(x-xs[i])/(xs[i+1]-xs[i]||1);}
function remapper(data,graph){
  const groups=new Map();for(const e of data.graph.edges){const key=`${e.ri}:${e.osmId}:${e.osmPart}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  return (index,dir,s)=>{
    const e=data.core.graph.edges[index];requireValue(e&&[0,1].includes(dir)&&finite(s)&&s>=-1e-6&&s<=e.L+1e-6,`remap edge ${index} dir ${dir} arc ${s}`);
    const u=dir?e.L-s:s,source=interpolate(e.cum,e.sourceArclength,u),original=edgePoint(e,dir,s,{});
    const matches=[];
    for(const f of groups.get(`${e.ri}:${e.osmId}:${e.osmPart}`)||[])for(let k=0;k<f.cum.length-1;k++) {
      const x=f.sourceArclength[k],y=f.sourceArclength[k+1];
      // Closed ways can wrap their source coordinate. Match individual directed
      // segments and resolve repeated source arcs by position and deck height.
      if(source<Math.min(x,y)-1e-4||source>Math.max(x,y)+1e-4)continue;
      const t=Math.max(0,Math.min(1,(source-x)/(y-x||1))),fs=f.cum[k]+t*(f.cum[k+1]-f.cum[k]),ns=dir?f.L-fs:fs,p=edgePoint(graph.edges[f.id],dir,ns,{});
      matches.push({e:f.id,dir,s:ns,error:Math.hypot(p.x-original.x,p.z-original.z,(edgeY(graph.edges[f.id],dir,ns)??2.11)-(edgeY(e,dir,s)??2.11))});
    }
    matches.sort((a,b)=>a.error-b.error||a.e-b.e);const best=matches[0];requireValue(best&&best.error<=.5+1e-6,`remap geometry edge ${index} arc ${s} error ${best?.error}`);return best;
  };
}
function derived(graph){
  const {edges,nodes}=graph,noExit=edges.map((e,i)=>[0,1].map(d=>!nodes[d?e.a:e.b].out.some(r=>(r>>1)!==i&&directionAllowed(edges[r>>1],r&1))));
  const terminal=edges.map((e,i)=>[0,1].map(d=>noExit[i][d]&&!directionAllowed(e,d^1)&&!e.elev));
  for(let pass=0;pass<edges.length*2;pass++){let changed=false;edges.forEach((e,i)=>{for(const d of [0,1]){
    const n=nodes[d?e.a:e.b];if(terminal[i][d]||!directionAllowed(e,d)||e.elev||n.out.length===1&&directionAllowed(e,d^1))continue;
    if(!n.out.some(r=>(r>>1)!==i&&directionAllowed(edges[r>>1],r&1)&&!terminal[r>>1][r&1])){terminal[i][d]=true;changed=true;}
  }});if(!changed)break;}
  return {nodeIn:nodes.map(()=>true),noExit,terminal};
}
function stagePopulation(data,graph,control,info){
  const map=remapper(data,graph),patches=[];
  const remapLink=(link,atEnd=false)=>{if(!link)return link;const old=data.core.graph.edges[link.e];requireValue(old,'remap route edge');const q=map(link.e,link.dir,atEnd?old.L:0);return {...link,e:q.e,dir:q.dir,...(link.follow?{follow:remapLink(link.follow)}:{})};};
  for(const a of info.agents){const q=map(a.e,a.dir,a.s),patch={e:q.e,dir:q.dir,s:q.s,prev:remapLink(a.prev,true),next:remapLink(a.next)};
    // Before the first update these are normally absent. Reject any reference
    // that cannot be migrated rather than publishing an incomplete controller.
    for(const k of ['movement','controlMovement','exitSlot','mouthCross','crossing'])requireValue(a[k]==null,`remap pre-update ${k} is already active`);
    if(a.controlPassed){const c=control.controls.get(q.e*2+q.dir);requireValue(c&&Math.abs(c.stop-q.s)<100,'remap passed control');patch.controlPassed=c;}
    if(a.progressEdge!=null){const p=map(a.progressEdge,a.progressDir,a.progressS);Object.assign(patch,{progressEdge:p.e,progressDir:p.dir,progressS:p.s});}
    if(a.retire?.anchor){const r=a.retire.anchor,m=map(r.e,r.dir,r.s);patch.retire={...a.retire,anchor:{...r,e:m.e,dir:m.dir,s:m.s}};}
    for(const k of ['rollback','renderPose'])if(a[k]?.e!=null){const r=a[k],m=map(r.e,r.dir,r.s);patch[k]={...r,e:m.e,dir:m.dir,s:m.s,prev:remapLink(r.prev,true),next:remapLink(r.next)};}
    if(a.renderPose?.ref!=null){const r=a.renderPose,m=map(r.ref>>1,r.ref&1,r.s);patch.renderPose={...r,s:m.s,ref:m.e*2+m.dir};}
    patches.push(patch);
  }
  // Reindex authored parking spans through the same stable-way projection.
  let spans=0;for(let i=0;i<info.graph.edges.length;i++)for(const p of info.graph.edges[i].park||[]){
    const e=info.graph.edges[i],lo=Math.max(0,p[1]),hi=Math.min(e.L,p[2]);if(hi<lo)continue;
    let last=map(i,0,lo);for(let s=lo;s<hi;){const next=Math.min(hi,s+1),q=map(i,0,next);const dest=graph.edges[last.e];
      (dest.park??=[]).push([p[0],last.s,q.e===last.e?q.s:dest.L,p[3]]);spans++;last=q;s=next;}
  }
  const hmap=new Map(),wmap=new Map(),hk=(x,z)=>(Math.floor(x/8)+4096)*8192+(Math.floor(z/8)+4096);
  info.agents.forEach((a,i)=>{if(a.type!=='walk'){const k=hk(a.x,a.z);if(!hmap.has(k))hmap.set(k,[]);hmap.get(k).push(a);patches[i].hashKey=k;}
    else {
      const p=patches[i],r=p.retire?.anchor??a.retire?.anchor;
      const inW=r?r.inW:a.crossing||p.s<(p.prev?a.prevRb:0)+2||p.next&&p.s>graph.edges[p.e].L-a.rb-2;
      if(inW){const k=hk(r?.x??a.x,r?.z??a.z);if(!wmap.has(k))wmap.set(k,[]);wmap.get(k).push(a);}
    }});
  return {graph,junctionControl:control,patches,...derived(graph),hmap,wmap,bubEdges:[],
    parkStats:{...info.parkStats,edges:graph.edges.filter(e=>e.park).length,spans},levelStats:{lvSkip:info.levelStats.lvSkip,deckEdges:graph.edges.filter(e=>e.ys).length}};
}
function makeContext({data,graph,control,cityx,scene,tier,traffic}){
  const intervals=new Map(),retiring=new Map(),crossings=new Map(),crossState=new Map(),crossDone=new WeakMap();
  const counts={seamErrors:0,residencyViolations:0,residencyBodyRejects:0,rejectedSteps:0,retired:0,removed:0,inViewVanishes:0,spawns:0,blockedHits:0,crossingStarts:0,crossingCompleted:0,redEntries:0,maxWalkerWait:0};
  const known=new WeakSet(traffic.agents),blockedIds=new Set();
  let keys=new Set(),retiringKeys=new Set(),dead=false,signals=null,info=null,signalVisible=0,frame=0,peakSlots=0;
  for(const [key,rows]of Object.entries(data.cellEdges))for(const r of rows){
    requireValue(/^-?\d+,-?\d+$/.test(key)&&graph.edges[r.edge]&&[0,1].includes(r.dir)&&r.from>=0&&r.to<=graph.edges[r.edge].L+1e-5&&r.to>=r.from&&['coreOnly','cityx','outOfBounds'].includes(r.owner),'cell interval');
    const ref=r.edge*2+r.dir;if(!intervals.has(ref))intervals.set(ref,[]);intervals.get(ref).push({...r,key});
  }
  graph.edges.forEach((e,i)=>{for(const dir of [0,1]){
    const ref=i*2+dir;if(!intervals.has(ref))intervals.set(ref,(intervals.get(ref^1)||[]).map(r=>({...r,dir,from:e.L-r.to,to:e.L-r.from})));
    const rows=intervals.get(ref).sort((a,b)=>a.from-b.from);let at=0;
    for(const r of rows){requireValue(Math.abs(r.from-at)<1e-4,'incomplete cell intervals');at=r.to;}
    requireValue(Math.abs(at-e.L)<1e-4,'missing cell interval tail');
  }});
  for(const c of data.crossings)if(c.disposition==='matched')for(const q of c.locations){const ref=q.edge*2+q.dir;if(!crossings.has(ref))crossings.set(ref,[]);crossings.get(ref).push({...q,id:c.id});}
  for(const a of crossings.values())a.sort((a,b)=>a.s-b.s);
  function refresh(){const s=cityx.stats();keys=new Set(s.keys||[]);retiringKeys=new Set(s.retiringKeys||[]);if(s.disabled||s.disposed)dead=true;}
  function allowed(edge,dir,from,to,admission=true){
    const e=graph.edges[edge];if(!e||!finite(from)||!finite(to))return false;
    const lo=Math.max(0,Math.min(from,to)),hi=Math.min(e.L,Math.max(from,to));
    for(const r of intervals.get(edge*2+dir)||[]){if(r.to<lo-1e-7||r.from>hi+1e-7)continue;
      if(r.owner==='coreOnly')continue;
      if(r.owner!=='cityx'||dead||!keys.has(r.key)||admission&&retiringKeys.has(r.key))return false;
    }return true;
  }
  function cellAt(a){const rows=intervals.get(a.e*2+a.dir)||[];return rows.find(r=>a.s>=r.from-1e-7&&a.s<=r.to+1e-7)?.key??'unknown';}
  function touchesExtension(a){const e=graph.edges[a.e],pad=a.type==='walk'?.45:vehicleHalfLength(a)+.2;
    return (intervals.get(a.e*2+a.dir)||[]).some(r=>r.owner!=='coreOnly'&&r.to>=a.s-pad&&r.from<=a.s+pad)||Math.hypot(a.x,a.z)>=1590;
  }
  function bodyAllowed(a){const half=a.type==='walk'?.45:vehicleHalfLength(a)+.2;return allowed(a.e,a.dir,a.s-half,a.s+half,true);}
  function blocked(a,x,z,h=a.h){
    if(Math.hypot(x,z)<1588)return false;
    const half=a.type==='walk'?.35:vehicleHalfLength(a),radius=a.type==='walk'?.35:a.type==='car'?1.05:.5;
    const probes=[[-half,-radius],[-half,0],[-half,radius],[0,-radius],[0,0],[0,radius],[half,-radius],[half,0],[half,radius]];
    for(const [along,lateral] of probes){
      const p={x:x+Math.sin(h)*along+Math.cos(h)*lateral,z:z+Math.cos(h)*along-Math.sin(h)*lateral,y:edgeY(graph.edges[a.e],a.dir,a.s)??a.y??2.11};
      if(Math.hypot(p.x,p.z)>=1600){const key=`${Math.floor(p.x/450)},${Math.floor(p.z/450)}`;
        if(dead||!keys.has(key)||retiringKeys.has(key)){counts.residencyBodyRejects++;return true;}}
      if(p.y>4&&typeof cityx.topAt==='function'&&cityx.topAt(p.x,p.z)<p.y-.3)continue;
      const bx=p.x,bz=p.z;cityx.collide(p,radius+.1);
      if(Math.hypot(p.x-bx,p.z-bz)>1e-7){counts.blockedHits++;blockedIds.add(a.audioId);return true;}
    }return false;
  }
  function sweep(a,old){const distance=Math.hypot(a.x-old.x,a.z-old.z),steps=Math.max(1,Math.ceil(distance/.35));let dh=a.h-old.h;while(dh>Math.PI)dh-=Math.PI*2;while(dh< -Math.PI)dh+=Math.PI*2;
    for(let i=0;i<=steps;i++){const t=i/steps;if(blocked(a,old.x+(a.x-old.x)*t,old.z+(a.z-old.z)*t,old.h+dh*t))return false;}
    if(!bodyAllowed(a))return false;
    if(a.e===old.e&&a.dir===old.dir&&!allowed(a.e,a.dir,old.s,a.s,true))return false;
    if(a.e!==old.e&&(!allowed(old.e,old.dir,old.s,graph.edges[old.e].L,true)||!allowed(a.e,a.dir,0,a.s,true)))return false;
    return true;
  }
  function retire(a,reason,jc=control){
    if(retiring.has(a))return;retiring.set(a,{reason:`cityx-cell-${a.type}:${reason}`,cell:cellAt(a),since:trafficNow()});counts.retired++;
    a.v=0;a.lim=0;clearControl(a,jc);crossState.delete(a);
  }
  function clearControl(a,jc){jc.release(a);for(const s of jc.state.values()){if(s.owner===a)s.owner=null;s.owners.delete(a);s.movements.delete(a);s.pedestrians.delete(a);}a.movement=null;a.controlMovement=null;a.exitSlot=null;}
  function midCross(a,dt){
    if(a.type!=='walk'||!touchesExtension(a))return false;
    let state=crossState.get(a),done=crossDone.get(a);if(!done)crossDone.set(a,done=new Set());
    if(!state){const row=(crossings.get(a.e*2+a.dir)||[]).find(q=>!done.has(q.id)&&q.s>=a.s-.12&&q.s<=a.s+a.walkV*dt+.12);
      if(!row||a.lat01<.55)return false;
      const c=control.walkControls.get(a.e*2+a.dir)||control.controls.get(a.e*2+a.dir)||control.walkControls.get((a.e*2+a.dir)^1);
      state={row,c,waiting:trafficNow(),start:a.latCur,end:-a.latCur,progress:0,active:false};crossState.set(a,state);
    }
    const {row,c}=state;
    if(!state.active){
      const age=trafficNow()-state.waiting;counts.maxWalkerWait=Math.max(counts.maxWalkerWait,age);
      const duration=Math.abs(state.end-state.start)/a.walkV,phase=c?.j.signal?signalState(c):null;
      const safe=c?c.j.signal?phase.walk&&phase.walkRemaining>=duration+1&&!control.ownersTowards(c,c.a):control.safeToCross(c,traffic.agents):!traffic.agents.some(b=>b.type!=='walk'&&Math.hypot(b.x-a.x,b.z-a.z)<10+b.v*4);
      if(!safe){a.v=0;if(age>=85){done.add(row.id);crossState.delete(a);a.dir^=1;a.s=graph.edges[a.e].L-a.s;a.side=-a.side;a.latCur=-a.latCur;a.prev=null;a.next=null;}return true;}
      state.active=true;counts.crossingStarts++;if(c)control.state.get(c.j)?.pedestrians.set(a,c.a);
    }
    const old={...a},duration=Math.abs(state.end-state.start)/a.walkV;
    const progress=Math.min(1,state.progress+dt/duration),lat=state.start+(state.end-state.start)*progress,p=edgePoint(graph.edges[a.e],a.dir,row.s,{});
    a.s=row.s;a.latCur=lat;a.x=p.x-p.tz*lat;a.z=p.z+p.tx*lat;a.h=Math.atan2(-p.tz*(state.end-state.start),p.tx*(state.end-state.start));a.v=a.walkV;
    if(!sweep(a,old)){Object.assign(a,old);a.v=0;counts.rejectedSteps++;retire(a,'unsafe-crossing');return true;}
    state.progress=progress;
    if(progress===1){a.side=-a.side;a.crossDone=true;done.add(row.id);crossState.delete(a);if(c)control.state.get(c.j)?.pedestrians.delete(a);counts.crossingCompleted++;}
    return true;
  }
  const signalRecords=data.signals.renderers.map(r=>{
    const c=control.controls.get(r.ref),e=graph.edges[r.edge];requireValue(c&&Math.abs(c.stop-r.s)<1e-7,'signal/control stop mismatch');
    const dx=c.a.d[0],dz=c.a.d[1],nx=-dz,nz=dx,pad=e.hw+Math.min(1.2,(c.a.sw??2)*.5);
    return {...r,x:r.x+nx*pad,z:r.z+nz*pad,y:r.y,dx,dz,nx,nz,phase:c.phase,plan:c.plan,jx:c.jx,jz:c.jz,inbound:c.a.inbound!==false,entry:r.ref};
  });
  function updateSignals(time){
    if(!signals)return;signals.update(time);signalVisible=0;
    for(let i=0;i<signalRecords.length;i++){
      const r=signalRecords[i],visible=allowed(r.edge,r.dir,r.s,r.s,true);if(visible)signalVisible++;
      const M=new THREE.Matrix4();M.makeBasis(new THREE.Vector3(r.nx,0,r.nz),new THREE.Vector3(0,1,0),new THREE.Vector3(-r.dx,0,-r.dz));M.setPosition(r.x,r.y,r.z);
      if(!visible)M.scale(new THREE.Vector3(0,0,0));signals.poles.setMatrixAt(i,M);
      if(!visible){for(let j=0;j<SIGNAL_SLOTS.count;j++){M.makeScale(0,0,0);signals.lamps.setMatrixAt(i*SIGNAL_SLOTS.count+j,M);}signals.signals[i].on=-1;signals.signals[i].pedestrian=null;}
    }
    signals.poles.instanceMatrix.needsUpdate=true;signals.lamps.instanceMatrix.needsUpdate=true;
    signals.poles.visible=signals.lamps.visible=signalVisible>0;
  }
  function signalDispose(){if(!signals)return;for(const mesh of [signals.poles,signals.lamps]){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}signals=null;signalVisible=0;}
  return {
    stage(stagingInfo){info=stagingInfo;const b=CITYX_TRAFFIC_BUDGETS[tier];requireValue(b&&info.caps.bike===b.bikes&&info.caps.car===b.cars&&info.caps.walk===b.walkers,'shared CAP mismatch');
      requireValue(Object.keys(info.groups).length===(info.groups.bike_skin_far?16:12),'fleet group baseline');
      return stagePopulation(data,graph,control,info);},
    prepareSignals(){refresh();signals=createTrafficSignals(signalRecords,{readPhase:signalState,lite:tier<=1});if(signals){signals.poles.userData.noCull=true;signals.poles.name='cityx_traffic_poles';signals.lamps.name='cityx_traffic_lamps';updateSignals(trafficNow());scene.add(signals.poles,signals.lamps);}},
    routeAllowed(a,e,d){return !retiring.has(a)&&allowed(e,d,0,graph.edges[e].L,true);},
    spawnAllowed(a,p){const ok=bodyAllowed(a)&&!blocked(a,p.x,p.z,Math.atan2(p.tx,p.tz));return ok;},
    beforeUpdate(agents,{removeAgent,canRemove,junctionControl,time}){
      refresh();frame++;peakSlots=Math.max(peakSlots,agents.length);
      for(const a of agents){if(!known.has(a)){known.add(a);counts.spawns++;}}
      for(const a of agents)if(!retiring.has(a)){if(!bodyAllowed(a))retire(a,dead?'disposed':'unpublished',junctionControl);else if(touchesExtension(a)&&blocked(a,a.x,a.z,a.h))retire(a,'unsafe-footprint',junctionControl);}
      for(const [a]of retiring)if(canRemove(a))removeAgent(a);
      updateSignals(trafficNow());
    },
    step(a,dt,step,jc){
      if(retiring.has(a)){a.v=0;return;}
      const edge=graph.edges[a.e],reach=Math.max(a.vmax||0,a.walkV||0)*dt+vehicleHalfLength(a)+1;
      const crosses=(intervals.get(a.e*2+a.dir)||[]).some(r=>r.owner!=='coreOnly'&&r.to>=a.s-reach&&r.from<=a.s+reach);
      if(!touchesExtension(a)&&!crosses&&!(a.next&&edge.L-a.s<reach+(a.rb||0))){step();return;}
      if(midCross(a,dt))return;
      if(a.type==='walk'&&a.retire?.anchor){retire(a,'impossible-signal-window',jc);return;}
      const old={...a},oldNext=a.next?{...a.next}:null;
      const approachBefore=control.controls.get(a.e*2+a.dir),stopBefore=approachBefore?approachBefore.stop-vehicleHalfLength(a):Infinity;
      const phaseBefore=approachBefore?.j.signal?signalState(approachBefore):null;
      step();
      if(a.type!=='walk'&&phaseBefore?.vehicle===0&&old.e===a.e&&old.dir===a.dir&&old.s<=stopBefore&&a.s>stopBefore&&!a.controlPassed){Object.assign(a,old);a.next=oldNext;a.v=0;clearControl(a,jc);counts.rejectedSteps++;counts.redEntries++;a.replanRequest=true;return;}
      const travelled=Math.hypot(a.x-old.x,a.z-old.z),maxTravel=(a.vmax||a.walkV||0)*dt+.5;
      if(travelled>maxTravel){Object.assign(a,old);a.next=oldNext;a.v=0;clearControl(a,jc);counts.rejectedSteps++;if(!bodyAllowed(a))retire(a,'displacement-limit',jc);else{a.next=null;a.replanRequest=true;}return;}
      if(a.type==='walk'&&a.retire?.anchor){Object.assign(a,old);a.retire=null;retire(a,'impossible-signal-window',jc);return;}
      if(!sweep(a,old)){
        Object.assign(a,old);a.next=oldNext;a.v=0;clearControl(a,jc);counts.rejectedSteps++;
        if(!bodyAllowed(a)||blocked(a,a.x,a.z,a.h))retire(a,'lost-residency-or-footprint',jc);
        else {a.next=null;a.replanRequest=true;}
      }
      if(a.type==='walk'&&a.v<.05){a.cityxWaitSince??=trafficNow();counts.maxWalkerWait=Math.max(counts.maxWalkerWait,trafficNow()-a.cityxWaitSince);
        if(trafficNow()-a.cityxWaitSince>=85&&!a.crossing&&!a.mouthCross){a.dir^=1;a.s=graph.edges[a.e].L-a.s;a.side=-a.side;a.latCur=-a.latCur;a.prev=null;a.next=null;a.retire=null;a.cityxWaitSince=null;}}
      else a.cityxWaitSince=null;
    },
    isRetiring:a=>retiring.has(a),retire,
    removed(a){retiring.delete(a);crossState.delete(a);counts.removed++;},
    validRegion:a=>retiring.has(a)||bodyAllowed(a),
    dispose(){dead=true;keys.clear();retiringKeys.clear();signalDispose();for(const a of traffic.agents)if(touchesExtension(a))retire(a,'disposed');},
    cleanup:signalDispose,
    stats(){const byCell={},active={bike:0,car:0,walk:0},draining={bike:0,car:0,walk:0};let violations=0;
      for(const a of traffic.agents){const r=retiring.get(a),cell=r?.cell??cellAt(a),type=a.type;const row=byCell[cell]??={active:{bike:0,car:0,walk:0},retiring:{bike:0,car:0,walk:0}};
        (r?draining:active)[type]++;row[r?'retiring':'active'][type]++;if(!r&&!bodyAllowed(a))violations++;}
      const fleet=info?Object.values(info.groups).filter(g=>g.mesh.visible&&g.mesh.count>0).length:0;
      return {...counts,residencyViolations:violations,active,retiring:draining,byCell,frame,peakSlots,keys:[...keys],retiringKeys:[...retiringKeys],
        lifecycle:dead?'disposed':'installed',signals:signalRecords.length,visibleSignals:signalVisible,signalCalls:signals&&signalVisible?2:0,
        signalCapacity:signals?2:0,addedFleetGroups:0,fleetAllocatedCalls:info?Object.keys(info.groups).length+1:0,nonemptyFleetCalls:fleet+(scene.children.some(m=>m.name==='traffic_shadow'&&m.count>0)?1:0),
        budgets:{...CITYX_TRAFFIC_BUDGETS[tier],walkCap:info?.walkCap},radii:info?.radii,matchedCrossings:data.crossings.filter(c=>c.disposition==='matched').length,
        openWalkerWaits:[...crossState].filter(([,s])=>!s.active).map(([a,s])=>({id:a.audioId,seconds:trafficNow()-s.waiting})),
        blockedIds:[...blockedIds],agents:traffic.agents.map(a=>({id:a.audioId,type:a.type,cell:cellAt(a),state:retiring.has(a)?'retiring':'active',reason:retiring.get(a)?.reason})),coreFingerprint:data.core.semanticSha256,graphFingerprint:data.audit.graphSha256};
    },
  };
}
async function readBounded(response,signal,maximum){
  requireValue(response?.ok,`sidecar HTTP ${response?.status??'missing'}`);
  const reader=response.body?.getReader();
  if(!reader){const b=new Uint8Array(await response.arrayBuffer());requireValue(b.length<=maximum,'sidecar size limit');return b;}
  const abort=()=>{reader.cancel(signal.reason).catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
  try{const chunks=[];let size=0;for(;;){signal.throwIfAborted();const {value,done}=await reader.read();if(done)break;size+=value.length;requireValue(size<=maximum,'sidecar size limit');chunks.push(value);}
    const bytes=new Uint8Array(size);let off=0;for(const b of chunks){bytes.set(b,off);off+=b.length;}return bytes;
  }catch(error){reader.cancel(error).catch(()=>{});throw error;
  }finally{signal.removeEventListener('abort',abort);reader.releaseLock();}
}

export async function installCityxTraffic({scene,world,traffic,cityx,tier,fetchImpl=globalThis.fetch,timeoutMs=15000,signal:externalSignal}={}) {
  if(!cityx||typeof cityx.stats!=='function')return {enabled:false,reason:'CITYX instance unavailable',dispose(){},stats:()=>({lifecycle:'disabled'})};
  if(installs.has(cityx))return installs.get(cityx);
  const controller=new AbortController(),signal=controller.signal,originalDispose=cityx.dispose;
  let context=null,result=null,stage='fetch',timer;
  const deadline=performance.now()+Math.max(1,Math.min(timeoutMs,30000));
  const checkpoint=()=>{if(performance.now()>deadline)controller.abort(Error(`CITYX ${stage} timeout`));signal.throwIfAborted();};
  const disabled=reason=>({enabled:false,reason,dispose(){controller.abort();},stats:()=>({enabled:false,reason,lifecycle:disposedInstances.has(cityx)?'disposed':'disabled',stage,signalCalls:0,addedFleetGroups:0})});
  const wrapper=function(...args){disposedInstances.add(cityx);controller.abort(Error('CITYX disposed'));context?.dispose();if(result)result.enabled=false;restore();return originalDispose?.apply(this,args);};
  function restore(){if(cityx.dispose===wrapper)cityx.dispose=originalDispose;}
  const abort=()=>controller.abort(externalSignal?.reason??Error('CITYX install cancelled'));
  if(externalSignal?.aborted)abort();else externalSignal?.addEventListener('abort',abort,{once:true});
  cityx.dispose=wrapper;
  const promise=(async()=>{
    try{
      requireValue(!disposedInstances.has(cityx)&&!cityx.stats().disposed,'CITYX disposed');
      requireValue(traffic&&typeof traffic.installCityx==='function','missing traffic.installCityx API');
      requireValue(typeof fetchImpl==='function','fetch unavailable');
      const work=(async()=>{
        const response=await fetchImpl('./content/cityx/traffic.json.gz',{signal});if(signal.aborted){response?.body?.cancel().catch(()=>{});checkpoint();}
        let bytes=await readBounded(response,signal,24*1024*1024);checkpoint();stage='decode';
        if(bytes[0]===31&&bytes[1]===139){requireValue(typeof DecompressionStream==='function','gzip decoder unavailable');
          bytes=await readBounded(new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))),signal,24*1024*1024);}
        checkpoint();const data=JSON.parse(new TextDecoder().decode(bytes));bytes=null;stage='validate';
        await validate(data,traffic.graph,traffic.junctionControl);checkpoint();
        await new Promise(r=>setTimeout(r,0));checkpoint();stage='stage';
        const graph=hydrate(data.graph),control=createJunctionControl(graph,{junctions:data.junctions});checkpoint();
        context=makeContext({data,graph,control,cityx,scene,tier,traffic});context.prepareSignals();checkpoint();
        stage='install';traffic.installCityx(context);stage='installed';
        result={enabled:true,reason:'installed',dispose(){context.dispose();restore();disposedInstances.add(cityx);result.enabled=false;},stats:()=>context.stats()};
        world.cityxTraffic=result;return result;
      })();
      const cancelled=new Promise((_,reject)=>{
        signal.addEventListener('abort',()=>reject(signal.reason??Error('CITYX install cancelled')),{once:true});
        timer=setTimeout(()=>controller.abort(Error(`CITYX ${stage} timeout`)),Math.max(1,Math.min(timeoutMs,30000)));
        if(signal.aborted)reject(signal.reason);
      });
      return await Promise.race([work,cancelled]);
    }catch(error){controller.abort(error);context?.cleanup();restore();result=disabled(error?.message??String(error));if(world)world.cityxTraffic=result;return result;}
    finally{clearTimeout(timer);externalSignal?.removeEventListener('abort',abort);}
  })();
  installs.set(cityx,promise);return promise;
}
