import fs from 'node:fs';
import {createHash} from 'node:crypto';
const js=new URL('../../../../js/',import.meta.url);
const data=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const absolute=code=>code.replace(/from\s+(['"])\.\/([^'"]+)\1/g,(_all,_quote,file)=>'from '+JSON.stringify(new URL(file,js).href));
export async function instrumentedTraffic(baseline){
  const read=file=>fs.readFileSync(new URL(file,js),'utf8');
  let controlSource=baseline?baseRegion(read('traffic_control.js'),'exitRoom'):read('traffic_control.js');
  controlSource=controlSource.replace('  function exitRoom(a,next=a.next) {','  const trjameGrants=[];\n  function exitRoom(a,next=a.next) {');
  controlSource=controlSource.replace('exitRoom.stats.granted++;','(exitRoom.stats.granted++,trjameGrants.push({a,ref,lat,need,t:trafficNow()}));');
  controlSource=controlSource.replace('return { controls, walkControls,','return { trjameGrants, controls, walkControls,');
  const control=data(absolute(controlSource));
  let source=absolute(baseline?baseRegion(read('traffic.js'),'replan'):read('traffic.js'));
  source=source.replace(JSON.stringify(new URL('traffic_control.js',js).href),JSON.stringify(control));
  source=source.replace('const rnd = () => {','let trjamRngCalls=0;\nconst rnd = () => { trjamRngCalls++;');
  source+='\nexport const trjamRng=()=>[_seed,trjamRngCalls];\n';
  return import(data(source+'\n// independent TRJAME module '+baseline));
}
export function baseRegion(source,kind){
  const anchors=kind==='exitRoom'?['  function exitRoom(a,next=a.next) {','  function spawnAllowed(a) {']:['    const replanDue=','    const frozenSeconds='];
  const start=source.indexOf(anchors[0]),end=source.indexOf(anchors[1],start);
  if(start<0||end<=start||source.indexOf(anchors[0],start+1)>=0||source.indexOf(anchors[1],end+1)>=0)throw Error('TRJAME missing or duplicate '+kind+' carve anchor');
  const original=fs.readFileSync(new URL(kind+'.base.txt',import.meta.url),'utf8');
  if(!original.startsWith(anchors[0])||!original.endsWith('\n'))throw Error('TRJAME invalid '+kind+' BASE region');
  return source.slice(0,start)+original+source.slice(end);
}
export async function controlFor(baseline){
  const code=fs.readFileSync(new URL('traffic_control.js',js),'utf8');
  return import(data(absolute(baseline?baseRegion(code,'exitRoom'):code)));
}

// Match the frozen CD10 runner, including its inherited owner-signal topology.
export async function replayWorld(){
  const {buildRoadNet}=await import('../../../../js/roadnet.js');
  const {ROADS_DT}=await import('../../../../js/mapdata.js');
  const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import('../../../../js/roadmarks.js');
  const roadNet=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  roadNet.trafficContext=null;
  return {groundHeight:()=>2,footSurfaceY:()=>2,roadNet};
}

export async function shortStorageReplay(tier){
  const assert=(await import('node:assert/strict')).default;
  const {Scene,PerspectiveCamera}=await import('three');
  const {setTrafficClock}=await import('../../../../js/traffic_rules.js');
  const {insideBox}=await import('../../../../js/traffic_boxes.js');
  const mod=await instrumentedTraffic(false),world=await replayWorld();
  let now=0;setTrafficClock(()=>now*1000);
  const t=mod.createTraffic(new Scene(),world),jc=t.junctionControl;
  const approach=t.graph.edges.findIndex(e=>Math.abs(e.L-120.27609252929688)<1e-6);
  const next=t.graph.edges.findIndex(e=>Math.abs(e.L-20.954496383666992)<1e-6);
  assert.equal(approach,411,'runner approach geometry');assert.equal(next,660,'runner next geometry');
  const player={x:1271,z:-489,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
  let pinned,grants=0,overlaps=0;const crossed=new Set(),granted=new Set(),before=new Map(),boxWait=new Map();
  const violations=[];
  for(let tick=0;tick<=10000;tick++){
    now=tick*.05;t.update(.05,now,player,camera.position,camera);
    if(tick===4000){pinned=t.agents.filter(a=>a.e===approach&&a.next?.e===next&&a.holdReason==='exitFull');assert.ok(pinned.length>=1,'tick4000 must pin exitFull vehicles');}
    for(const grant of jc.trjameGrants.slice(grants))granted.add(grant.a);
    grants=jc.trjameGrants.length;
    if(pinned)for(const a of pinned)if(a.e===next&&!a.kill)crossed.add(a);
    for(const a of granted){
      if(a.kill)continue;
      const old=before.get(a);
      for(const b of t.agents){if(b===a||b.kill||Math.hypot(a.x-b.x,a.z-b.z)>40)continue;const prev=before.get(b);if(old&&prev&&sweptOverlap(old,a,prev,b))overlaps++;}
      const box=a.movement?.junction;
      const rearX=a.x-Math.sin(a.h)*(a.type==='car'?2.25:1.05),rearZ=a.z-Math.cos(a.h)*(a.type==='car'?2.25:1.05);
      if(box&&insideBox(box,rearX,rearZ,(box.members?.length||0)>1?2:0)&&(a.v||0)<.05){const start=boxWait.get(a)??now;boxWait.set(a,start);if(now-start>10)violations.push({id:a.audioId,t:now});}else boxWait.delete(a);
    }
    before.clear();for(const a of t.agents)before.set(a,{...a});
  }
  const result={tier,pinned:pinned.map(a=>({id:a.audioId,e:a.e,alive:!a.kill,crossed:crossed.has(a)})),grants,grantedVehicles:granted.size,overlaps,boxWaitViolations:violations.length,stats:jc.exitRoom.stats};
  console.log('TRJAME_SHORT '+JSON.stringify(result));
  assert.ok(pinned.every(a=>crossed.has(a)&&!a.kill),'every pinned e411 vehicle must leave ONTO e660 alive by tick10000');
  assert.equal(overlaps,0,'50 ms swept bodies against every vehicle within 40 m');
  assert.equal(violations.length,0,'no F1-granted vehicle stationary >10 s with rear in box');
  return result;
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
