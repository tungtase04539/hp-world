// NQROOMS1: plan-derived contents; the shell, stairs and their guards remain owned by NQFINAL.
import {NQ_PLAN} from './thptnq_plan.js';
import {basis,at,uv,centre,signedArea} from './thptnq_geometry.js';

export const ROOM_STAGE = 1;
export const ROOM_LIMITS = Object.freeze({high:22000,low:6000,calls:3,aisle:1.4});
export function roomFrame(q) {
  let f=basis(...(q.yard_face??q.poly.slice(0,2)));
  if(uv(f,centre(q.poly))[1]>0)f=basis(at(f,f.L,0),f.a);
  return f;
}
export function roomPoint(room,x,z,y=0) {
  const p=at(room.frame,room.u0+x,room.front-z);
  return [p[0],room.floor+y,p[1]];
}
function backAt(q,f,u) {
  const P=q.poly.map(p=>uv(f,p)),hits=[];
  for(let i=0;i<P.length;i++){
    const a=P[i],b=P[(i+1)%P.length];
    if(Math.abs(a[0]-b[0])<1e-8)continue;
    const t=(u-a[0])/(b[0]-a[0]);
    if(t>=0&&t<=1)hits.push(a[1]+t*(b[1]-a[1]));
  }
  return Math.min(...hits);
}
const edgeFrame=(q,predicate)=>{
  const P=signedArea(q.poly)<0?q.poly:q.poly.slice().reverse();
  return P.map((a,i)=>basis(a,P[(i+1)%P.length])).filter(predicate);
};

// These are the openings of the pinned facade, NOT invented doors through masonry.
// Stair portals and the L1 interaction approach are deliberately excluded.
export function closedPortals(plan=NQ_PLAN) {
  const E=plan.elements,doors=[];
  const add=(id,f,u,w,front,y,h)=>doors.push({id,frame:f,u0:u-w/2,width:w,front,floor:plan.Y0+y,height:h});
  for(const id of ['D7','D8']){
    const q=E[id],f=roomFrame(q),bw=f.L/q.bays;
    for(let i=0;i<q.bays;i++)if(i%3===1)for(const floor of [0,1])
      add(id+'_'+floor+'_bay'+i,f,bw*(i+.5),1.4,-q.verandaDepth-.025,floor*q.upperFloor+.08,2.92);
  }
  // Junctions have open arcades rather than a classroom facade. Put the closure
  // at the room boundary, behind the continuous veranda and the A3 stair lane.
  for(const id of ['J1','J2']){
    const q=E[id],f=roomFrame(q);
    // Upper junctions are part of the existing A3 stair route, not room doors.
    add(id+'_0',f,f.L/2,f.L-.4,-3.65,.08,2.95);
  }
  for(const f of edgeFrame(E.D1,f=>f.n[1]>.5&&f.L>25))for(let j=2;j<7;j++)
    add('D1_bay'+j,f,(j+.5)*f.L/9,f.L/9-.5,-.025,.08,5.22);
  const south=edgeFrame(E.D3,()=>true).sort((a,b)=>centre([b.a,at(b,b.L,0)])[1]-centre([a.a,at(a,a.L,0)])[1])[0];
  add('D3_south',south,south.L/2,2.8,-1.55,.48,2.8);
  // D2 and D4 are already fully enclosed by real walls and their existing doors.
  return doors;
}

export function deriveRooms(plan=NQ_PLAN) {
  const q=plan.elements.D6,f=roomFrame(q),lobbyWidth=q.stageWidth+.4,left=(f.L-lobbyWidth)/2;
  // Insets at the junctions preserve the capsule clearance of the A3 steps.
  const spans=[[.85,left/2],[left/2,left],[left+lobbyWidth,left+lobbyWidth+left/2],[left+lobbyWidth+left/2,f.L-.85]];
  const rooms=[];
  for(let level=0;level<2;level++)for(let i=0;i<4;i++){
    const [lo,hi]=spans[i],u0=lo+.09,width=hi-lo-.18,front=-2.2;
    const depth=front-Math.max(backAt(q,f,u0),backAt(q,f,u0+width))-.28;
    // Follow the room-map chain from D8/P5 (south) toward J1/D7/P10 (north).
    rooms.push({id:'D6_'+level+'_'+i,block:'D6',number:level?27-i:6+i,level,
      status:level?'deferred':'furnished',frame:f,u0,width,depth,front,
      floor:plan.Y0+level*q.upperFloor+.085,height:(level?q.eave-q.upperFloor:q.upperFloor)-.28,
      door:{x:width/2,width:1.6,height:2.95},inUse:i%2===0,rows:5,aisle:ROOM_LIMITS.aisle});
  }
  const lobby={id:'D6_lobby',frame:f,u0:left-.09,width:lobbyWidth+.18,front:0,
    depth:-Math.max(backAt(q,f,left+.1),backAt(q,f,left+lobbyWidth-.1))-.28,
    floor:plan.Y0+.085,height:q.upperFloor-.28};
  const corridor={id:'D6_corridor',frame:f,u0:.22,width:f.L-.44,front:-.22,depth:1.98,
    floor:plan.Y0+.085,height:q.upperFloor-.28};
  return {stage:ROOM_STAGE,rooms,lobby,corridor,closures:closedPortals(plan),
    deferred:{D6:'upper',D7:{ground:[10,16],upper:[23,17]},D8:{ground:[1,5],upper:[32,28]},J1:'junction',J2:'junction',D1:'hall',D2:'gym',D3:'gym',D4:'office'}};
}

// Two merged low desk banks leave an unobstructed central aisle and a cross aisle
// at BOTH ends. Identical furniture silhouettes/collision at every tier.
export function roomObstacles(room) {
  const W=room.width,D=room.depth,bank=1.85,aisle=room.aisle;
  const z0=1.45,z1=D-2.65;
  const out=[];
  for(const side of [-1,1]){
    const x=W/2+side*(aisle/2+bank/2);
    out.push({id:room.id+'_desks_'+side,x0:x-bank/2,x1:x+bank/2,z0,z1,height:.83});
  }
  out.push({id:room.id+'_teacher',x0:W/2-.64,x1:W/2+.64,z0:D-1.72,z1:D-.85,height:1.07});
  return out;
}

export function floodRoom(room,{step=.18,radius=.45,extra=[]}={}) {
  const blocks=roomObstacles(room).concat(extra),W=room.width,D=room.depth;
  const cols=Math.floor((W-2*radius)/step)+1,rows=Math.floor((D-2*radius)/step)+1;
  const valid=new Set(),point=i=>[radius+(i%cols)*step,radius+Math.floor(i/cols)*step];
  for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
    const px=radius+x*step,pz=radius+z*step;
    if(!blocks.some(b=>px>b.x0-radius&&px<b.x1+radius&&pz>b.z0-radius&&pz<b.z1+radius))valid.add(z*cols+x);
  }
  const starts=[...valid].filter(i=>{const [x,z]=point(i);return z<radius+step&&Math.abs(x-room.door.x)<room.door.width/2-radius;});
  const visited=new Set(starts),queue=[...starts];
  for(let cursor=0;cursor<queue.length;cursor++){
    const i=queue[cursor],x=i%cols,z=Math.floor(i/cols);
    for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){
      const xx=x+dx,zz=z+dz,j=zz*cols+xx;
      if(xx>=0&&xx<cols&&zz>=0&&zz<rows&&valid.has(j)&&!visited.has(j)){visited.add(j);queue.push(j);}
    }
  }
  return {cells:valid.size,reachable:visited.size,starts:starts.length,pass:starts.length>0&&visited.size===valid.size};
}
