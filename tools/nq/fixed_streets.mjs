// Public road geometry is fixed by A10. Compile only its intersection with
// the numeric campus lot; the shipped builder consumes the generated mask.
import {ROADS_DT,MEDIANS,PARKS} from '../../js/mapdata.js';
import {buildRoadNet} from '../../js/roadnet.js';
import {groundHeightNoDeck,isWater} from '../../js/terrain.js';
const area=P=>Math.abs(P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0];},0)/2);
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
export function fixedStreetTriangles(lot){
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck,isWater,LAND_H:2,R:1600,T:450,MEDIANS,PARKS}),B=[Math.min(...lot.map(p=>p[0])),Math.min(...lot.map(p=>p[1])),Math.max(...lot.map(p=>p[0])),Math.max(...lot.map(p=>p[1]))],out=[];
  for(const [key,tile]of net.tiles)for(const kind of ['roads','sidewalk']){
    const b=tile[kind];if(!b)continue;
    for(let i=0;i<b.index.length;i+=3){const P=[0,1,2].map(k=>{const j=b.index[i+k]*3;return [b.position[j],b.position[j+2]];});
      if(Math.max(...P.map(p=>p[0]))<B[0]||Math.min(...P.map(p=>p[0]))>B[2]||Math.max(...P.map(p=>p[1]))<B[1]||Math.min(...P.map(p=>p[1]))>B[3]||area(P)<1e-8)continue;
      out.push({name:kind+'_'+key,index:i/3,P});
    }
  }return out;
}
export function fixedStreetExclusions(lot){
  const sign=lot.reduce((s,p,i)=>{const q=lot[(i+1)%lot.length];return s+p[0]*q[1]-p[1]*q[0];},0)>0?1:-1;
  return fixedStreetTriangles(lot).flatMap(({P})=>{
    for(let i=0;i<lot.length&&P.length;i++){
      const a=lot[i],b=lot[(i+1)%lot.length],out=[],f=p=>sign*cross(a,b,p);
      for(let j=0;j<P.length;j++){const p=P[j],q=P[(j+1)%P.length],fp=f(p),fq=f(q);if(fp>=0)out.push(p);if((fp>=0)!==(fq>=0)){const t=fp/(fp-fq);out.push(p.map((v,k)=>v+(q[k]-v)*t));}}P=out;
    }return P.length>=3&&area(P)>1e-7?[P]:[];
  });
}
