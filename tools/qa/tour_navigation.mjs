// Read-only route planning for real browser input; never changes player state.
export function withinInteractionRadius(position, point, radius){
 if(!position||!point||![position.x,position.z,point.x,point.z,radius].every(Number.isFinite)||radius<=0)return false;
 return Math.hypot(position.x-point.x,position.z-point.z)<=radius;
}
export function touchControlPoints({right,forward,scale,mounted,throttle,origin={x:95,y:600}}){
 const start=[{id:1,...origin}];
 if(mounted){if(!throttle)throw Error('Mounted touch throttle is not visible');start.push({id:2,x:throttle.x+throttle.width/2,y:throttle.y+throttle.height/2});}
 // Vehicle steering must reach the actual 60px joystick radius. The 40px
 // pedestrian walking gesture otherwise requests only two-thirds steering.
 const reach=mounted?60:scale;
 const move=[{id:1,x:origin.x+right*reach,y:origin.y-(mounted?0:forward*reach)}];
 if(mounted)move.push({...start[1],y:start[1].y-forward*throttle.height*.42});
 return {start,move};
}
export function planWalkingRoute(rough,hp){
 const origin={x:hp.pState.pos.x,z:hp.pState.pos.z};
  const radius=hp.pState.mounted?(hp.pState.mounted.r||(hp.pState.mounted.land?.8:1.6)):.65;
  const named=(hp.npc4?.actors||[]).map(a=>a.namedRef).filter(n=>n?.rig?.group?.visible);
  // Snapshot public diagnostic poses only. Calling traffic.pushOut would also
  // emit collision sounds while probing hypothetical points.
  const traffic=(hp.traffic?.agents||[]).flatMap(b=>Math.abs((b.y??hp.pState.pos.y)-hp.pState.pos.y)>2.5?[]:(b.type==='car'?[-1.5,0,1.5]:[0]).map(o=>({x:b.x+Math.sin(b.h)*o,z:b.z+Math.cos(b.h)*o,r:(b.type==='car'?.95:.55)+radius+.1})));
  const hulls=[...named.map(n=>({x:n.data.x,z:n.data.z,r:.7+radius+.1})),...traffic];
  const originProbe={...origin};hp.world.resolveCollisions(originProbe,radius);
  const originPush=Math.hypot(originProbe.x-origin.x,originProbe.z-origin.z);
  // A ride/correction may stop at a valid player pose inside our conservative
  // planning margin. Permit an escape that never approaches its hull centre;
  // the real input still passes through production collision handling.
  const clear=(x,z)=>{if(Math.hypot(x-origin.x,z-origin.z)<.1)return true;if(hp.gh(x,z)<.4||hp.footprints.blocked(x,z)||hulls.some(b=>{const d=Math.hypot(x-b.x,z-b.z),start=Math.hypot(origin.x-b.x,origin.z-b.z);return d<b.r&&!(start<b.r&&d>=start-.001);}))return false;const v={x,z};hp.world.resolveCollisions(v,radius);return Math.hypot(v.x-x,v.z-z)<=Math.max(.099,originPush+.001);};
  const line=(a,b)=>{const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.15);for(let k=1;k<=n;k++)if(!clear(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n))return false;return true;};
  let from={x:hp.pState.pos.x,z:hp.pState.pos.z};const out=[];
  for(let goal of rough){if(!clear(goal.x,goal.z)){let approach=null;for(const radius of [1,2,3]){for(let k=0;k<16;k++){const a=k*Math.PI/8,p={x:goal.x+Math.cos(a)*radius,z:goal.z+Math.sin(a)*radius};if(clear(p.x,p.z)){approach=p;break;}}if(approach)break;}if(approach)goal=approach;}if(line(from,goal)){out.push(goal);from=goal;continue;}
   const step=Math.hypot(goal.x-from.x,goal.z-from.z)<120?.75:2,key=(x,z)=>x+','+z,start={x:0,z:0,g:0},open=[start],seen=new Map([[key(0,0),start]]);let end=null;
   for(let iteration=0;open.length&&iteration<40000;iteration++){let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;const a=open.splice(best,1)[0],pos={x:from.x+a.x*step,z:from.z+a.z*step};if(Math.hypot(pos.x-goal.x,pos.z-goal.z)<1.5){end=a;break;}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=a.x+dx,z=a.z+dz,id=key(x,z),g=a.g+Math.hypot(dx,dz),p={x:from.x+x*step,z:from.z+z*step};if(seen.has(id)||Math.hypot(p.x-from.x,p.z-from.z)>Math.hypot(goal.x-from.x,goal.z-from.z)+100||!line(pos,p))continue;const b={x,z,g,f:g+Math.hypot(p.x-goal.x,p.z-goal.z)/step,parent:a};seen.set(id,b);open.push(b);}}
   if(!end)throw Error('No collision-free walking route '+JSON.stringify({from,goal,origin}));const nodes=[{x:from.x+end.x*step,z:from.z+end.z*step}];for(let a=end;a.parent;a=a.parent)nodes.unshift({x:from.x+a.x*step,z:from.z+a.z*step});let at=from;while(nodes.length){let i=nodes.length-1;while(i>0&&!line(at,nodes[i]))i--;at=nodes[i];out.push(at);nodes.splice(0,i+1);}from=at;
  }
  // Mounted steering has finite yaw and cannot make a stop-and-turn at every
  // dense public-route sample. Remove redundant corners only when the direct
  // segment remains collision-free; this changes bot input waypoints, never
  // production collision or authored destinations.
  const smooth=[];
  for(const point of out){
    if(smooth.length>=2&&line(smooth[smooth.length-2],point))smooth.pop();
    if(!smooth.length||Math.hypot(point.x-smooth.at(-1).x,point.z-smooth.at(-1).z)>.05)smooth.push(point);
  }
  return smooth;
}
