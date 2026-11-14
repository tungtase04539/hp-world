await import('../../register.mjs');
const fs=await import('node:fs');
const {createHash}=await import('node:crypto');
const {pathToFileURL,fileURLToPath}=await import('node:url');
const {Scene,PerspectiveCamera}=await import('three');
const local=new URL('../../../../',import.meta.url);
let sequence=0;
export async function loadRuntime(label='probe',tree=fileURLToPath(local)){
  const js=pathToFileURL(tree.replace(/\/$/,'')+'/js/');
  let source=fs.readFileSync(new URL('traffic.js',js),'utf8');
  source=source.replace(/from\s+(['"])(\.[^'"]+)\1/g,(_all,_q,name)=>'from '+JSON.stringify(new URL(name,js).href));
  source=source.replace('const rnd = () => {','let trjamRngCalls=0;\nconst rnd = () => { trjamRngCalls++;');
  source=source.replace('update, graph: G, junctionControl,','trjamInspect:{nodeIn,noExit,terminal}, update, graph: G, junctionControl,');
  source+='\nexport const trjamRng=()=>[_seed,trjamRngCalls];\n// '+label+' '+sequence++;
  return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
export async function replay(x,z,label='probe',tree=fileURLToPath(local),roads=null,playRadius=1588){
  const js=pathToFileURL(tree.replace(/\/$/,'')+'/js/');
  const {buildRoadNet}=await import(new URL('roadnet.js',js));
  const {ROADS_DT}=await import(new URL('mapdata.js',js));
  const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(new URL('roadmarks.js',js));
  const {setTrafficClock}=await import(new URL('traffic_rules.js',js));
  const net=buildRoadNet(roads||ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  net.trafficContext=null;
  const module=await loadRuntime(label,tree);
  let now=0;setTrafficClock(()=>now*1000);
  const t=module.createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net,...(roads?{trafficRoads:()=>roads}:{})},{playRadius});
  const player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
  return {t,rng:module.trjamRng,step(tick){now=tick*.05;setTrafficClock(()=>now*1000);t.update(.05,now,player,camera.position,camera);}};
}

export function stateHash(t){
  const scalar=o=>Object.fromEntries(Object.entries(o).filter(([_k,v])=>v===null||['number','boolean','string'].includes(typeof v)));
  const next=n=>n&&({...scalar(n),chain:n.chain,follow:next(n.follow)});
  const movement=m=>m&&({...scalar(m),chain:m.chain,profile:m.profile,junction:m.junction&&[m.junction.x,m.junction.z]});
  const agents=t.agents.map(a=>({values:scalar(a),next:next(a.next),prev:a.prev,
    movement:movement(a.movement),controlMovement:movement(a.controlMovement),
    blockers:['leader','slotBlocker','rollbackBlocker','kinematicBlocker','conflictBlocker','yieldBlocker','pathBlocker','mergeBlocker','playerBlocker','parkedBlocker'].map(k=>a[k]?.audioId??null),
    controlPassed:a.controlPassed&&[a.controlPassed.j.x,a.controlPassed.j.z,a.controlPassed.stop],
    mergeOrders:a.mergeOrders?.map(o=>[o.leader.audioId,movement(o.movement),movement(o.leaderMovement)])}));
  const jc=t.junctionControl;
  const junctions=[...jc.state].map(([j,s])=>({box:[j.x,j.z],values:scalar(s),owner:s.owner?.audioId,
    owners:[...s.owners].map(a=>a.audioId),elected:s.elected&&[...s.elected].map(a=>a.audioId),
    movements:[...s.movements].map(([a,m])=>[a.audioId,movement(m)]),
    pedestrians:[...s.pedestrians].map(([a,arm])=>[a.audioId,arm?.ph])}));
  const pending=[...jc.pending].map(([a,m])=>[a.audioId,scalar(m)]);
  return createHash('sha256').update(JSON.stringify({agents,junctions,pending,reserved:[...jc.reserved]})).digest('hex');
}

// Independent separating-axis OBB oracle, including every interpolated body pose.
export function bodyOverlap(a,b){
  const shape=b=>({l:b.len?b.len/2:b.type==='walk'?.3:b.type==='car'?(b.kind==='van'||b.kind==='truck'?2.9:2.25):1.05,w:b.hw??(b.type==='walk'?.3:b.type==='car'?1:.48)});
  const A=shape(a),B=shape(b);
  const axes=[[Math.sin(a.h),Math.cos(a.h)],[Math.cos(a.h),-Math.sin(a.h)],
    [Math.sin(b.h),Math.cos(b.h)],[Math.cos(b.h),-Math.sin(b.h)]];
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const [x,z]of axes){
    const ar=A.l*Math.abs(x*Math.sin(a.h)+z*Math.cos(a.h))+A.w*Math.abs(x*Math.cos(a.h)-z*Math.sin(a.h));
    const br=B.l*Math.abs(x*Math.sin(b.h)+z*Math.cos(b.h))+B.w*Math.abs(x*Math.cos(b.h)-z*Math.sin(b.h));
    if(Math.abs(dx*x+dz*z)>=ar+br-1e-8)return false;
  }
  return true;
}


// Between each pair of 50 ms observations, inspect the complete interpolated
// centre/yaw sweep at eight subdivisions, independently of runtime collision code.
export function sweptOverlap(beforeA,a,beforeB,b){
  const pose=(before,after,t)=>{
    let dh=after.h-before.h;while(dh>Math.PI)dh-=2*Math.PI;while(dh< -Math.PI)dh+=2*Math.PI;
    return {...after,x:before.x+(after.x-before.x)*t,z:before.z+(after.z-before.z)*t,h:before.h+dh*t};
  };
  for(let i=0;i<=8;i++)if(bodyOverlap(pose(beforeA,a,i/8),pose(beforeB,b,i/8)))return true;
  return false;
}
