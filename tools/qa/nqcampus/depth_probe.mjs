import {points,ringDist,mid} from './layout_probe.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>a.map(v=>v/Math.hypot(...a));
export function fenceFrames(E,lot){
  return ['W1','W2','W3'].map(id=>{
    const q=E[id],[a,b]=q.line,u=unit(sub(b,a));let n=[-u[1],u[0]];
    if(dot(sub(mid(lot),a),n)<0)n=n.map(v=>-v);
    const half=Math.max(...q.poly.map(p=>Math.abs(dot(sub(p,a),n))));
    return {id,a,u,n,length:Math.hypot(...sub(b,a)),half,relief:q.relief??0};
  });
}
export function fenceClearance(b){
  const C=b.info.campus,E=C.elements,frames=fenceFrames(E,C.lot),rows=[],hits=[];
  const selected=C.features.filter(f=>/^(D[1-9]|J[12]|C[12]|N1|H[1-4]|P1)(?:_|$)/.test(f.id));
  for(const f of selected){
    const P=points(b,f).map(p=>[p[0],p[2]]);if(!P.length)continue;
    for(const F of frames){
      const overlapping=P.filter(p=>{const t=dot(sub(p,F.a),F.u);return t>=-1e-5&&t<=F.length+1e-5;});
      if(!overlapping.length)continue;
      const distances=overlapping.map(p=>dot(sub(p,F.a),F.n)-F.half-F.relief),minimum=Math.min(...distances);
      rows.push({id:f.id,fence:F.id,vertices:overlapping.length,minimum});
      if(minimum<.2-1e-5)hits.push({id:f.id,fence:F.id,minimum,point:overlapping[distances.indexOf(minimum)]});
    }
  }
  const outside=selected.flatMap(f=>points(b,f).filter(p=>ringDist([p[0],p[2]],C.lot)>.002).map(p=>({id:f.id,point:p})));
  return {tier:b.k.tier,vertices:rows.reduce((s,r)=>s+r.vertices,0),rows,hits,outside};
}
export function angleDegrees(a,b){const u=unit(sub(a[1],a[0])),v=unit(sub(b[1],b[0]));return Math.acos(Math.min(1,Math.abs(dot(u,v))))*180/Math.PI;}
export function vergeMeasure(b){
  const C=b.info.campus,f=C.features.find(f=>f.id==='C2_verge');if(!f)return null;
  const q=C.elements.C1,n=C.clock.normal,t=[n[1],-n[0]],P=points(b,f).map(p=>({u:dot(sub([p[0],p[2]],q.point),t),v:dot(sub([p[0],p[2]],q.point),n),y:p[1]-2}));
  const lo=Math.min(...P.map(p=>p.u)),hi=Math.max(...P.map(p=>p.u)),left=Math.max(...P.filter(p=>Math.abs(p.u-lo)<1e-5).map(p=>p.y)),right=Math.max(...P.filter(p=>Math.abs(p.u-hi)<1e-5).map(p=>p.y)),apex=Math.max(...P.map(p=>p.y)),base=(left+right)/2;
  return {span:hi-lo,base,apex,rise:apex-base,pitch:Math.atan2(apex-base,(hi-lo)/2)*180/Math.PI,forward:Math.min(...P.map(p=>p.v))+q.frontOffset-C.elements.D6.projection};
}
