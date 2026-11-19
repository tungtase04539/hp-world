import {rayScene} from './audit.mjs';
import {ringDist} from '../nqcampus/layout_probe.mjs';

// Probe the height step independently of wall feature ranges. A neighbouring
// footprint can hide the lower wall, but cannot close the taller wing above it.
export function junctionAudit(built){
  const E=built.info.campus.elements,ids=['D6','D7','D8','J1','J2'],ray=rayScene(built),rows=[];
  for(const id of ids){
    const q=E[id];
    for(let edge=0;edge<q.poly.length;edge++){
      const a=q.poly[edge],b=q.poly[(edge+1)%q.poly.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
      let n=[-u[1],u[0]];
      const middle=a.map((v,i)=>(v+b[i])/2);
      if(ringDist(middle.map((v,i)=>v+n[i]*.05),q.poly)<0)n=n.map(v=>-v);
      for(let along=.15;along<L-.15;along+=.3){
        const p=a.map((v,i)=>v+u[i]*along),neighbours=ids.filter(other=>other!==id&&ringDist(p,E[other].poly)<.025);
        if(!neighbours.length)continue;
        const low=Math.max(...neighbours.map(other=>E[other].eave));
        if(low>=q.eave-.001)continue;
        // Include the strip between the lower ceiling and its eave.
        for(let y=low-.20;y<q.eave-.25;y+=.20)for(const yaw of [-.2,0,.2]){
          const eye=[p[0]-n[0]*.30,2+y,p[1]-n[1]*.30],direction=[n[0]+u[0]*yaw,0,n[1]+u[1]*yaw];
          const hit=ray(eye,direction,.6);rows.push({id,edge,neighbours,eye,direction,hit});
        }
      }
    }
  }
  return {tested:rows.length,failures:rows.filter(row=>!row.hit),rows};
}
