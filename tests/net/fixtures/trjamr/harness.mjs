import fs from 'node:fs';
import {createHash} from 'node:crypto';
const js=new URL('../../../../js/',import.meta.url);
const data=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const absolute=code=>code.replace(/from\s+(['"])\.\/([^'"]+)\1/g,(_all,_quote,file)=>'from '+JSON.stringify(new URL(file,js).href));
export async function instrumentedTraffic(baseline){
  const read=file=>fs.readFileSync(baseline?new URL(file+'.base.txt',import.meta.url):new URL(file,js),'utf8');
  const control=data(absolute(read('traffic_control.js')));
  let source=absolute(read('traffic.js'));
  source=source.replace(JSON.stringify(new URL('traffic_control.js',js).href),JSON.stringify(control));
  source=source.replace('const rnd = () => {','let trjamRngCalls=0;\nconst rnd = () => { trjamRngCalls++;');
  source+='\nexport const trjamRng=()=>[_seed,trjamRngCalls];\n';
  return import(data(source+'\n// independent TRJAMR module '+baseline));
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
