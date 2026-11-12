import {toSide} from '../site.js';

const COUNTS=Object.freeze([8,12,16,24]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const finitePoint=p=>p && Number.isFinite(p.x) && Number.isFinite(p.z);
function randomFor(seed) {
  let value=2166136261;
  for(const c of String(seed)) {value^=c.charCodeAt(0);value=Math.imul(value,16777619);}
  return()=>{value^=value<<13;value^=value>>>17;value^=value<<5;return(value>>>0)/4294967296;};
}
function segmentDistance(p,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz;
  const t=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/length)):0;
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
}
function yardFrame(yard) {
  if (['u0','u1','v0','v1'].every(k=>Number.isFinite(yard?.[k]))) return {
    width:yard.u1-yard.u0,depth:yard.v1-yard.v0,
    contains(p) {const q=toSide(p.x,p.z,yard.side);return q.u>=yard.u0+.5 && q.u<=yard.u1-.5 && q.v>=yard.v0+.5 && q.v<=yard.v1-.5;}
  };
  if (['x0','x1','z0','z1'].every(k=>Number.isFinite(yard?.[k]))) return {
    width:yard.x1-yard.x0,depth:yard.z1-yard.z0,
    contains:p=>p.x>=yard.x0+.5 && p.x<=yard.x1-.5 && p.z>=yard.z0+.5 && p.z<=yard.z1-.5
  };
  throw new TypeError('nq_crowd_yard');
}
function makePaths(anchors,frame,count,seed,avoid) {
  const random=randomFor(seed),centre=anchors.centre,flag=anchors.flag;
  const flagDistance=distance(centre,flag);
  if (!flagDistance) throw new TypeError('nq_crowd_flag_direction');
  const forward={x:(flag.x-centre.x)/flagDistance,z:(flag.z-centre.z)/flagDistance};
  const right={x:forward.z,z:-forward.x};
  const gate=anchors.gates.reduce((p,g)=>({x:p.x+g.x/anchors.gates.length,z:p.z+g.z/anchors.gates.length}),{x:0,z:0});
  const gateDistance=distance(gate,centre);
  if (!gateDistance) throw new TypeError('nq_crowd_gate_direction');
  const gateward={x:(gate.x-centre.x)/gateDistance,z:(gate.z-centre.z)/gateDistance};
  const obstacles=[flag,anchors.d1,...anchors.gates].map(p=>({...p,r:1.5}));
  obstacles.push(...avoid.map(p=>({...p,r:p.r+.5})));
  const paths=[],span=Math.ceil((frame.width+frame.depth)/1.2);
  // Rows share a heading; seeded scatter stays on their gate side. Validate
  // the entire linear path and relative paths, so clearance holds for all t.
  for(let row=0;row<=span*2 && paths.length<count;row++) {
    const r=row<=span?row:span-row;
    for(let column=0;column<span*2 && paths.length<count;column++) {
      const c=(Math.floor(column/2)+.5)*(column%2?1:-1);
      const end={x:centre.x+right.x*c*1.2-forward.x*(2+r*1.4),z:centre.z+right.z*c*1.2-forward.z*(2+r*1.4)};
      if(!frame.contains(end))continue;
      const travel=6+random()*.4,jitter=(random()-.5)*.2;
      const start={x:end.x+gateward.x*travel+right.x*jitter,z:end.z+gateward.z*travel+right.z*jitter};
      if(!frame.contains(start) || obstacles.some(p=>segmentDistance(p,start,end)<p.r))continue;
      if(paths.some(p=>segmentDistance({x:0,z:0},{x:start.x-p.start.x,z:start.z-p.start.z},{x:end.x-p.end.x,z:end.z-p.end.z})<.6))continue;
      paths.push({start,end,scheme:{shirt:0xffffff,shorts:0x182b4a,hat:null,cap:null,backpack:null,
        skin:[0xe2b48c,0xc9956b,0xd8a77d,0xb9825b][Math.floor(random()*4)],
        hair:[0x241b16,0x30231d,0x171514][Math.floor(random()*3)],longHair:random()<.35}});
    }
  }
  if(paths.length!==count)throw new RangeError('nq_crowd_layout_unavailable');
  return paths;
}
function releaseRigs(rigs,parent) {
  const geometries=new Set(),skeletons=new Set(),materials=new Set();
  for(const rig of rigs) {
    parent.remove(rig.group);
    rig.group.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.skeleton)skeletons.add(node.skeleton);});
    // The body and depth materials belong to the shared humanoid module.
    // Only the per-rig blob material belongs to this crowd.
    for(const material of [].concat(rig.blob?.material ?? []))if(material.name!=='hp_humanoid')materials.add(material);
  }
  for(const geometry of geometries)geometry.dispose();
  for(const skeleton of skeletons)skeleton.dispose?.();
  for(const material of materials)material.dispose();
}

export function createNqCrowd({tier=1,anchors,parent,makeBody,seed=2011,avoid=[]}={}) {
  if(!Number.isInteger(tier) || tier<0 || tier>3)throw new TypeError('nq_crowd_tier');
  if(!parent || typeof parent.add!=='function' || typeof parent.remove!=='function')throw new TypeError('nq_crowd_parent');
  for(const p of [anchors?.centre,anchors?.flag,anchors?.d1,...(anchors?.gates ?? [])])if(!finitePoint(p))throw new TypeError('nq_crowd_anchor');
  if(anchors.gates.length!==2 || !Array.isArray(avoid) || avoid.some(p=>!finitePoint(p) || !Number.isFinite(p.r) || p.r<0))throw new TypeError('nq_crowd_avoid');
  if(makeBody!==undefined && typeof makeBody!=='function')throw new TypeError('nq_crowd_body');
  const frame=yardFrame(anchors.yard);
  if(!(frame.width>1 && frame.depth>1))throw new TypeError('nq_crowd_yard');
  // Copy caller-owned circles: a changed collider requires a new crowd.
  const keepOut=avoid.map(p=>({x:p.x,z:p.z,r:p.r}));
  let disposed=false,rigs=[],paths=null,factory=makeBody,loading=null,generation=0,latest=null;
  let progress=NaN,walking=false,walkTime=0,loadError=null;
  function despawn() {
    generation++;latest=null;
    if(rigs.length)releaseRigs(rigs,parent);
    rigs=[];progress=NaN;walking=false;
  }
  function spawn() {
    paths ??= makePaths(anchors,frame,COUNTS[tier],seed,keepOut);
    try {
      for(const path of paths) {
        const rig=factory({...path.scheme});
        if(!rig?.group?.position || !rig.group.rotation || typeof rig.group.traverse!=='function')throw new TypeError('nq_crowd_body');
        if(rig.blob)rig.blob.visible=tier>=2;
        rigs.push(rig);parent.add(rig.group);
      }
    } catch(error) {despawn();throw error;}
  }
  function pose(dt,state,playerDistance) {
    const gathering=state.phase==='gather',t=gathering?Math.max(0,Math.min(1,Number.isFinite(state.tPhase)?state.tPhase:0)):1;
    const moved=t!==progress;
    if(moved)for(let i=0;i<rigs.length;i++) {
      const path=paths[i],group=rigs[i].group;
      group.position.set(path.start.x+(path.end.x-path.start.x)*t,0,path.start.z+(path.end.z-path.start.z)*t);
      group.rotation.y=Math.atan2(anchors.flag.x-group.position.x,anchors.flag.z-group.position.z);
    }
    const animate=gathering && t<1 && playerDistance<=80 && moved && Number.isFinite(progress);
    if(animate) {
      walkTime+=Number.isFinite(dt)?Math.max(0,dt):0;
      for(const rig of rigs)rig.animate?.(dt,1,walkTime,1);
      walking=true;
    } else if(walking && playerDistance<=80) {
      for(const rig of rigs)rig.animate?.(0,0,walkTime,0);
      walking=false;
    }
    progress=t;
  }
  function update(dt,pos,state) {
    if(disposed)return;
    if(!finitePoint(pos) || distance(pos,anchors.centre)>170) {if(rigs.length || latest)despawn();return;}
    if(!state?.session) {if(rigs.length || latest)despawn();return;}
    const d=distance(pos,anchors.centre);
    if(d>150) {latest=null;return;}
    latest={pos:{x:pos.x,z:pos.z},state:{phase:state.phase,tPhase:state.tPhase,session:state.session}};
    if(!factory) {
      if(!loading) {
        const version=generation;
        loading=import('../../character.js').then(module=>{
          factory=module.makeHumanoid;loading=null;
          if(!disposed && version===generation && latest)return update(0,latest.pos,latest.state);
        }).catch(error=>{loading=null;loadError=String(error.message);});
      }
      return loading;
    }
    if(!rigs.length)spawn();
    pose(dt,state,d);
  }
  function stats() {
    let calls=0,triangles=0;
    for(const rig of rigs)rig.group.traverseVisible(node=>{
      if(!node.isMesh)return;
      calls++;triangles+=(node.geometry.index?.count ?? node.geometry.attributes.position.count)/3*(node.isInstancedMesh?node.count:1);
    });
    return {count:rigs.length,calls,triangles,...(loadError?{loadError}:{} )};
  }
  return {update,count:()=>rigs.length,positions:()=>rigs.map(rig=>({x:rig.group.position.x,z:rig.group.position.z})),stats,
    dispose(){if(disposed)return;disposed=true;despawn();paths=null;}};
}
