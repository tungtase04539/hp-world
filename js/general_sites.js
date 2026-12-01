// SENS1: public scenery only. No URL/quality switch can restore the replaced sites.
// Coordinates describe conservative replacement envelopes, never an internal layout.
const freeze = v => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
export const GENERAL_SITES = freeze([
  { id:'I036', kind:'compound', x:-617.4, z:-802.8, yaw:-.2014, w:68, d:40, h:7,
    annexes:[{x:-595,z:-758,yaw:-.7854,w:18,d:22,h:7}, {x:-487,z:-514,yaw:.552,w:58,d:18,h:7}] },
  { id:'I037', kind:'guesthouse', x:-104, z:-806, yaw:Math.PI/2, w:26, d:24, h:14 },
  { id:'I038', kind:'office', x:963.5, z:-462.7, yaw:-.0232, w:40, d:24, h:10 },
  { id:'I058', kind:'housing', x:-662.5, z:-147.4, yaw:.12, w:24, d:16, h:7 },
  { id:'I059', kind:'office', x:-755.2, z:30.1, yaw:-3.0376, w:40, d:28, h:10 },
  { id:'I061', kind:'guesthouse', x:525, z:-431, yaw:Math.PI, w:22, d:20, h:10 },
  { id:'I062', kind:'compound', x:633, z:-751, yaw:Math.PI/2, w:66, d:40, h:8 },
  { id:'I063', kind:'petrol', x:642, z:-802, yaw:Math.PI/2, w:24, d:22, h:4 },
  { id:'I072', kind:'compound', x:506, z:-409, yaw:-1.549, w:22, d:24, h:8 },
  { id:'I117', kind:'compound', x:-314, z:721, yaw:.2035, w:32, d:26, h:8 },
  { id:'P011', blocked:true, x:1671.751612903, z:3917.964742447 },
  { id:'P055', blocked:true, x:-550.659199429, z:-3842.044560988 },
  { id:'P061', blocked:true, x:-5319.929918564, z:4027.314944409 },
]);
export const GENERAL_ENVELOPES = freeze(GENERAL_SITES.filter(s => !s.blocked).flatMap(s =>
  [s, ...(s.annexes || [])].map(b => ({ id:s.id, ...b }))));
// Shrinking the replacement must not resurrect source buildings or lot gates
// in the vacated strip. This is a clearing mask only, never a rendered wall.
export const GENERAL_RETIRED_ENVELOPES = freeze([
  { id:'I036', x:-587, z:-765, yaw:-.7854, w:36, d:32 },
]);
const clearEnvelopes = [...GENERAL_ENVELOPES, ...GENERAL_RETIRED_ENVELOPES];
// The generated entrance at this frontage sits outside the old building's
// footprint. Suppress its pillars/rail as well, without clearing nearby houses.
export const GENERAL_FRONTAGES = freeze([
  { id:'I036', x:-616.9, z:-769.7, yaw:2.3615, w:14, d:8 },
]);
export function localSitePoint(b, x, z) {
  const dx=x-b.x, dz=z-b.z, c=Math.cos(b.yaw), s=Math.sin(b.yaw);
  return [dx*c-dz*s, dx*s+dz*c];
}
export function siteContains(b, x, z, margin=0) {
  const [u,v]=localSitePoint(b,x,z);
  return Math.abs(u)<=b.w/2+margin && Math.abs(v)<=b.d/2+margin;
}
export const generalizedAt = (x,z,margin=0) => clearEnvelopes.some(b => siteContains(b,x,z,margin));
export const siteRing = (b,margin=0) => {
  const c=Math.cos(b.yaw), s=Math.sin(b.yaw), w=b.w/2+margin, d=b.d/2+margin;
  return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v]) => [b.x+u*c+v*s,b.z-u*s+v*c]);
};
// Polygon/rectangle SAT: also catches a long footprint crossing a site with its
// centroid and every corner outside. Used before every fabric/kit build.
export function generalizedFootprint(P) {
  if (!P.length) return false;
  return clearEnvelopes.some(b => {
    const Q=P.map(([x,z])=>localSitePoint(b,x,z)), w=b.w/2, d=b.d/2;
    const axes=[[1,0],[0,1]];
    for(let i=0;i<Q.length;i++){const a=Q[i],c=Q[(i+1)%Q.length];axes.push([a[1]-c[1],c[0]-a[0]]);}
    return axes.every(([x,z])=>{
      const projected=Q.map(p=>p[0]*x+p[1]*z), r=Math.abs(x)*w+Math.abs(z)*d;
      return Math.min(...projected)<=r && Math.max(...projected)>=-r;
    });
  });
}

// Clip just the shared boundary fragments touching replacement scenery. Retain
// every other fragment and all gate metadata in the original order.
export function publicWallPieces(pieces, margin=3) {
  return pieces.flatMap(p => {
    let spans=[[0,1]];
    for(const b of clearEnvelopes) {
      const a=localSitePoint(b,p.ax,p.az), c=localSitePoint(b,p.bx,p.bz);
      let lo=0,hi=1;
      for(const [axis,half] of [[0,b.w/2+margin],[1,b.d/2+margin]]) {
        const d=c[axis]-a[axis];
        if(Math.abs(d)<1e-10) { if(Math.abs(a[axis])>half) {lo=1;hi=0;} }
        else { const t0=(-half-a[axis])/d,t1=(half-a[axis])/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1)); }
      }
      if(lo<hi) spans=spans.flatMap(([a,c])=>hi<=a||lo>=c?[[a,c]]:[...(lo>a?[[a,lo]]:[]),...(hi<c?[[hi,c]]:[])]);
    }
    if(spans.length===1&&spans[0][0]===0&&spans[0][1]===1)return [p];
    return spans.filter(([a,b])=>(b-a)*p.L>.01).map(([a,b])=>({...p,
      ax:p.ax+(p.bx-p.ax)*a,az:p.az+(p.bz-p.az)*a,
      bx:p.ax+(p.bx-p.ax)*b,bz:p.az+(p.bz-p.az)*b,L:p.L*(b-a),
      s0:p.s0+p.L*a,s1:p.s0+p.L*b,
      gateStart:a===0&&p.gateStart,gateEnd:b===1&&p.gateEnd}));
  });
}
