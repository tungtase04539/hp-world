import { buildRoadGraph } from '../../js/roadgraph.js';
import { ROADS_DT } from '../../js/mapdata.js';
export function navigation(g, timing) {
let navigationTarget=null;
const wait=ms=>g.pg.waitForTimeout(ms);
async function input(x,y){await g.pg.evaluate(async ([x,y])=>(await import('./js/input.js')).setJoystick(x,y),[x,y]);}
async function pos(){return g.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z,yaw:__hp.camYaw()}));}
async function detour(target){return g.pg.evaluate(async target=>{
 const {groundHeight}=await import('./js/terrain.js');const start=__hp.pState.pos,cell=2;
 const x0=Math.floor((Math.min(start.x,target.x)-80)/cell)*cell,z0=Math.floor((Math.min(start.z,target.z)-80)/cell)*cell;
 const width=Math.ceil((Math.abs(start.x-target.x)+160)/cell),height=Math.ceil((Math.abs(start.z-target.z)+160)/cell);
 const point=id=>({x:x0+(id%width)*cell,z:z0+Math.floor(id/width)*cell});
 const idOf=p=>Math.round((p.x-x0)/cell)+Math.round((p.z-z0)/cell)*width;
 const source=idOf(start),goal=idOf(target),cache=new Map();
 function free(id){if(cache.has(id))return cache.get(id);const p=point(id);if(id<0||id>=width*height)return false;
  const q={...p,y:groundHeight(p.x,p.z)};const valid=q.y>1.2&&!__hp.footprints.blocked(p.x,p.z);if(valid)__hp.world.resolveCollisions(q,1.0);
  const yes=valid&&Math.hypot(q.x-p.x,q.z-p.z)<.05;cache.set(id,yes);return yes;}
 const distance=id=>{const p=point(id);return Math.hypot(p.x-target.x,p.z-target.z);};
 const costs=new Map([[source,0]]),prev=new Map(),open=new Set([source]);let final=null;
 for(let count=0;open.size&&count<15000;count++){
  let current;let best=Infinity;for(const n of open){const f=costs.get(n)+distance(n);if(f<best){best=f;current=n;}}
  open.delete(current);if(distance(current)<(target.stopAt??1.5)){final=current;break;}
  const cx=current%width,cz=Math.floor(current/width);
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   if(cx+dx<0||cx+dx>=width||cz+dz<0||cz+dz>=height)continue;const n=current+dx+dz*width;
   if(!free(n)||(dx&&dz&&(!free(current+dx)||!free(current+dz*width))))continue;
   const value=costs.get(current)+cell*Math.hypot(dx,dz);if(value<(costs.get(n)??Infinity)){costs.set(n,value);prev.set(n,current);open.add(n);}
  }
 }
 if(final===null)throw new Error('No collider-free pedestrian path');
 const path=[];for(let n=final;n!==source;n=prev.get(n))path.push(point(n));path.reverse();
 const compressed=[];let from={x:start.x,z:start.z},i=0;
 function clear(a,b){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.8);for(let k=1;k<=n;k++){const p={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n};const q={...p,y:2};__hp.world.resolveCollisions(q,1.0);if(Math.hypot(q.x-p.x,q.z-p.z)>.05||__hp.footprints.blocked(p.x,p.z))return false;}return true;}
 while(i<path.length){let j=i;while(j+1<path.length&&clear(from,path[j+1]))j++;compressed.push(path[j]);from=path[j];i=j+1;}return compressed;
 },target);}
async function move(target,run=false,replan=true){navigationTarget={x:target.x,z:target.z};
 if(await g.pg.evaluate(()=>!!__hp.pState.sit)){await g.pg.keyboard.press('KeyE');await wait(700);}
 let stuck=0,bestRemaining=Infinity,last=await pos(),started=Date.now();
 try{while(Date.now()-started<600000){const p=await pos(),dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);if(d<(target.stopAt??1.7))return;
   const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=-fz,rz=fx,m=run?1:.8;
   await input((dx*rx+dz*rz)/d*m,(dx*fx+dz*fz)/d*m);const movingAt=Date.now();await wait(run&&d<10?150:500);timing.movementMs+=Date.now()-movingAt;
   const q=await pos();const remaining=Math.hypot(target.x-q.x,target.z-q.z);if(remaining<bestRemaining-.3){bestRemaining=remaining;stuck=0;}else stuck++;last=q;
   if(stuck>=10){if(replan){await input(0,0);const path=await detour(target);console.log('DETOUR',path.length,target.x,target.z);for(const point of path)await move(point,run,false);await move(target,run,false);return;}throw new Error('Collider/path blocked '+JSON.stringify({target,position:q}));}
 }throw new Error('Navigation exceeded 600 seconds');}finally{await input(0,0);}}
const graph=buildRoadGraph(ROADS_DT);
async function roadMove(target){
 const start=await pos(), nearest=p=>graph.nodes.reduce((best,n,i)=>Math.hypot(n.x-p.x,n.z-p.z)<best.d?{i,d:Math.hypot(n.x-p.x,n.z-p.z)}:best,{i:0,d:Infinity}).i;
 const from=nearest(start),to=nearest(target),cost=new Map([[from,0]]),previous=new Map(),open=new Set([from]);
 while(open.size){let node=[...open].reduce((a,b)=>cost.get(a)<cost.get(b)?a:b);open.delete(node);if(node===to)break;
  for(const code of graph.nodes[node].out){const edge=graph.edges[code>>1],next=code&1?edge.a:edge.b,value=cost.get(node)+edge.L;
   if(value<(cost.get(next)??Infinity)){cost.set(next,value);previous.set(next,{node,code});open.add(next);}}
 }
 if(from!==to&&!previous.has(to))throw new Error('No public road route');
 const edges=[];let node=to;while(node!==from){const p=previous.get(node);edges.push(p.code);node=p.node;}edges.reverse();
 await move(graph.nodes[from],true);
 for(const code of edges){const e=graph.edges[code>>1],reverse=code&1;for(let j=1;j<e.xs.length;j++){const k=reverse?e.xs.length-1-j:j;await move({x:e.xs[k],z:e.zs[k]},true);}}
 await move(target,true);
}

return {move, roadMove, pos, input, target:()=>navigationTarget};
}
