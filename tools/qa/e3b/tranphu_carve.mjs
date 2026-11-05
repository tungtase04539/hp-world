// Hình học E3b C, dùng bởi process_buildings: chỉ gọi cho OSM 737465374.
// Không mang tên/brand của công trình; trục lấy từ way có tên Phố Trần Phú.
import { facadeLine } from '../../../js/xsection.js';
import { centroid, absArea, segDist, clipHalf, clipStrip } from '../../bgeom.mjs';
import { planRowCuts, splitPolyAtCuts } from '../../row_split.mjs';
export function tranPhuCarve(P,roads,FP,per=[]) {
  const c=centroid(P),streets=roads.filter(r=>r.name==='Phố Trần Phú'),segments=[];
  for(const r of streets)for(let i=0;i+1<r.pts.length;i++){
    const a=r.pts[i],b=r.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<10)continue;
    const d=segDist(...c,...a,...b);if(d<110)segments.push({r,a,b,L,d});
  }
  segments.sort((a,b)=>a.d-b.d||b.L-a.L);const s=segments[0];if(!s)throw new Error('OSM 737465374: thiếu trục Trần Phú');
  const u=[(s.b[0]-s.a[0])/s.L,(s.b[1]-s.a[1])/s.L],n=[-u[1],u[0]];
  if((c[0]-s.a[0])*n[0]+(c[1]-s.a[1])*n[1]<0){n[0]*=-1;n[1]*=-1;}
  const base=s.a[0]*n[0]+s.a[1]*n[1]+facadeLine(s.r),depth=15;
  const strips=clipStrip(P,...n,base,base+depth),bodies=clipHalf(P,...n,base+depth);
  if(strips.length!==1||bodies.length!==1||absArea(bodies[0])<3000)throw new Error('OSM 737465374: carve không giữ được thân');
  const strip=strips[0],body=bodies[0],along=p=>p[0]*u[0]+p[1]*u[1],min=Math.min(...strip.map(along)),max=Math.max(...strip.map(along)),L=max-min;
  const origin=[u[0]*min,u[1]*min],C=Object.fromEntries(FP.cols.map((k,i)=>[k,i]));
  const valid=(o)=>['pano_230','pano_231'].includes(FP.panos[o[C.pano]][0])&&['tube','tube_old','colonial'].includes(FP.enums.style[o[C.style]])&&o[C.depth]<=1&&o[C.floors]>=2&&o[C.floors]<=5;
  const all=FP.obs.map((o,oi)=>({o,oi})).filter(({o})=>valid(o)),widths=all.map(({o})=>o[C.widthM]).filter(w=>w>=5&&w<=8).sort((a,b)=>a-b);
  if(!widths.length)throw new Error('Trần Phú: thiếu bề rộng ảnh');const width=widths[(widths.length-1)>>1];
  const obs=[];
  for(const e of per){const o=FP.obs[e.oi];if(!valid(o))continue;const ss=(e.pts||[]).map(p=>along(p)-min).filter(v=>v>=0&&v<=L);if(!ss.length)continue;
    obs.push({id:e.oi,s0:Math.min(...ss),s1:Math.max(...ss),w:e.w,wall:o[C.wall],floors:o[C.floors],ground:o[C.ground],widthM:Math.max(5,Math.min(8,o[C.widthM]))});}
  const plan=planRowCuts(L,obs,{minLot:4.5,minSep:4.5,extra:1,snap:0});
  // Giữ biên ảnh khi chia được, chia phần dư >8 m bằng trung vị bề rộng 5–8 m (như A3d).
  let bounds=[0,...(plan?.cuts||[]),L],cuts=[];
  for(let i=0;i+1<bounds.length;i++){const a=bounds[i],b=bounds[i+1],count=Math.max(1,Math.ceil((b-a)/8),Math.round((b-a)/width));for(let j=1;j<=count;j++)if(i+1<bounds.length-1||j<count)cuts.push(a+(b-a)*j/count);}
  // Một biên ảnh quá gần đầu tạo lô <4.5 m: gộp về phân bố đều theo cùng bề rộng đo được.
  if([0,...cuts,L].some((v,i,a)=>i&&v-a[i-1]<4.5)){const count=Math.max(5,Math.round(L/width));cuts=Array.from({length:count-1},(_,i)=>L*(i+1)/count);}
  const lots=splitPolyAtCuts(strip,origin,u,cuts);if(!lots||lots.some(p=>absArea(p)<8))throw new Error('Trần Phú: lô rìa quá nhỏ');
  return {body,lots,axis:u,normal:n,origin,base,depth,road:s.r.id,span:L,width,cuts,widths:[0,...cuts,L].slice(1).map((v,i)=>v-[0,...cuts,L][i]),observations:obs.map(o=>o.id),allReadings:all.map(o=>o.oi)};
}
