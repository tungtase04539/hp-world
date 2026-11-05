// Exact segment distances after clipping to the chain's 60 m capsules and
// subtracting every local junction-control disc. No traffic runtime mutation.
export const CHAINS={b7:[[-1410,457],[-1495,483],[-1525.333374,479.333344],[-1399,457],[-1529,501]],b9:[[1285,302],[1334,289],[1396,263],[1416,255]]};
const clamp=x=>Math.max(0,Math.min(1,x));
export function project(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1));const q=[a[0]+dx*t,a[1]+dz*t];return {d:Math.hypot(p[0]-q[0],p[1]-q[1]),p,q,t};}
export function segmentDistance(a,b,c,d){
 const x=b[0]-a[0],z=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],den=x*v-z*u;
 if(Math.abs(den)>1e-12){const t=((c[0]-a[0])*v-(c[1]-a[1])*u)/den,s=((c[0]-a[0])*z-(c[1]-a[1])*x)/den;if(t>=0&&t<=1&&s>=0&&s<=1){const p=[a[0]+t*x,a[1]+t*z];return {d:0,p,q:p};}}
 const candidates=[project(a,c,d),project(b,c,d),...[project(c,a,b),project(d,a,b)].map(x=>({...x,p:x.q,q:x.p}))];return candidates.reduce((a,b)=>a.d<b.d?a:b);
}
function circle(a,b,c,r){const dx=b[0]-a[0],dz=b[1]-a[1],x=a[0]-c[0],z=a[1]-c[1],A=dx*dx+dz*dz,B=2*(x*dx+z*dz),C=x*x+z*z-r*r,D=B*B-4*A*C;if(A<1e-12)return C<=0?[0,1]:null;if(D<0)return null;const lo=Math.max(0,(-B-Math.sqrt(D))/(2*A)),hi=Math.min(1,(-B+Math.sqrt(D))/(2*A));return hi>=lo?[lo,hi]:null;}
function rect(a,b,c,d,r){const L=Math.hypot(d[0]-c[0],d[1]-c[1]);if(L<1e-9)return null;const tx=(d[0]-c[0])/L,tz=(d[1]-c[1])/L,dx=b[0]-a[0],dz=b[1]-a[1],x=a[0]-c[0],z=a[1]-c[1];let lo=0,hi=1;for(const [p,v,mn,mx]of [[x*tx+z*tz,dx*tx+dz*tz,0,L],[-x*tz+z*tx,-dx*tz+dz*tx,-r,r]]){if(Math.abs(v)<1e-12){if(p<mn||p>mx)return null;}else{const u=(mn-p)/v,w=(mx-p)/v;lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));}}return hi>=lo?[lo,hi]:null;}
function merge(xs){const out=[];for(const x of xs.filter(Boolean).sort((a,b)=>a[0]-b[0])){if(out.length&&x[0]<=out.at(-1)[1])out.at(-1)[1]=Math.max(out.at(-1)[1],x[1]);else out.push([...x]);}return out;}
function subtract(xs,ys){for(const [lo,hi]of ys)xs=xs.flatMap(([a,b])=>hi<=a||lo>=b?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([a,b])=>b-a>1e-8));return xs;}
function clipped(a,b,chain,discs,buffer){const include=[];for(const p of chain)include.push(circle(a,b,p,buffer));for(let i=1;i<chain.length;i++)include.push(rect(a,b,chain[i-1],chain[i],buffer));const cut=discs.map(j=>circle(a,b,[j.x,j.z],j.rad));return subtract(merge(include),merge(cut)).map(([u,v])=>[u,v].map(t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]));}
export function scan(graph,jc,chain,buffer=60){
 const discs=[...new Set([...jc.controls.values()].map(c=>c.j))].flatMap(j=>j.members?.length?j.members:[j]);
 // Include the enclosing control discs too, as specified by the regression.
 discs.push(...new Set([...jc.controls.values()].map(c=>c.j)));
 const rows=graph.edges.map((e,id)=>({id,ri:e.ri,osm:e.osmId,oneway:e.oneway,hw:e.hw,a:e.a,b:e.b,L:e.L,parts:Array.from(e.xs).slice(1).flatMap((x,i)=>clipped([e.xs[i],e.zs[i]],[x,e.zs[i+1]],chain,discs,buffer))})).filter(e=>e.parts.length);
 const pairs=[];
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const a=rows[i],b=rows[j];let min={d:Infinity};for(const [p,q]of a.parts)for(const [r,s]of b.parts){const d=segmentDistance(p,q,r,s);if(d.d<min.d)min=d;}
  pairs.push({edges:[a.id,b.id],roads:[a.ri,b.ri],osm:[a.osm,b.osm],adjacent:[a.a,a.b].some(n=>n===b.a||n===b.b),twoWay:!a.oneway&&!b.oneway,separation:min.d,halfWidths:a.hw+b.hw,overlap:a.hw+b.hw-min.d,points:[min.p,min.q]});
 }
 const violations=pairs.filter(p=>p.twoWay&&!p.adjacent&&p.overlap>.5);
 const nearby=graph.edges.map((e,id)=>({e,id})).filter(({e})=>Array.from(e.xs).some((x,i)=>chain.slice(1).some((q,k)=>project([x,e.zs[i]],chain[k],q).d<=buffer)));
 const shortConnectors=nearby.filter(({e})=>e.L<5).map(({e,id})=>{
  const neighbours=[e.a,e.b].map(n=>graph.nodes[n].out.map(ref=>ref>>1).filter(x=>x!==id));
  const parallel=[];for(const x of neighbours[0])for(const y of neighbours[1]){const a=graph.edges[x],b=graph.edges[y];if(a.ri===b.ri||a.oneway||b.oneway)continue;const ax=a.xs.at(-1)-a.xs[0],az=a.zs.at(-1)-a.zs[0],bx=b.xs.at(-1)-b.xs[0],bz=b.zs.at(-1)-b.zs[0];const cos=Math.abs((ax*bx+az*bz)/(Math.hypot(ax,az)*Math.hypot(bx,bz)));if(cos>.95)parallel.push({edges:[x,y],roads:[a.ri,b.ri],cos});}
  return {edge:id,ri:e.ri,L:e.L,parallel};
 }).filter(e=>e.parallel.length);
 return {buffer,chain,edges:rows.map(({parts,...x})=>x),pairs,violations,shortConnectors};
}
