import {landOk} from '../../../js/shared/move.js';

// QA navigation only: every metre is checked against the real shared surface.
// Nothing here writes accepted positions or mission evidence on the server.
export function landRoute(from,to) {
  const clear=(a,b)=>{const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z));for(let i=0;i<=n;i++)if(!landOk(a.x+(b.x-a.x)*i/(n||1),a.z+(b.z-a.z)*i/(n||1)))return false;return true;};
  if(clear(from,to))return [to];
  const size=10,key=(x,z)=>`${x},${z}`,start={x:Math.round(from.x/size),z:Math.round(from.z/size)},goal={x:Math.round(to.x/size),z:Math.round(to.z/size)};
  const point=n=>({x:n.x*size,z:n.z*size});
  const first={...start,g:0,f:0},open=[first],best=new Map([[key(start.x,start.z),first]]);
  while(open.length){open.sort((a,b)=>b.f-a.f);const n=open.pop();if(n.closed)continue;n.closed=true;
    if(n.x===goal.x&&n.z===goal.z){const route=[to];let p=n;while(p){route.unshift(point(p));p=p.parent;}if(!clear(from,route[0]))throw Error('unsafe route start');return route;}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const x=n.x+dx,z=n.z+dz;if(Math.abs(x-start.x)>250||Math.abs(z-start.z)>150)continue;
      const g=n.g+Math.hypot(dx,dz),k=key(x,z),old=best.get(k);if(old&&old.g<=g)continue;
      const next={x,z};if(!clear(point(n),point(next)))continue;
      const row={x,z,g,f:g+Math.hypot(goal.x-x,goal.z-z),parent:n};best.set(k,row);open.push(row);
    }
  }
  throw Error('no land-valid route');
}
