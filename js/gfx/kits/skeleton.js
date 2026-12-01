// Exact equal-speed inward wavefront for convex footprints. Each original edge
// sweeps one plane; pairwise plane intersections are the straight-skeleton arcs.
// Reflex vertices need split events; return null explicitly instead of claiming
// that finite-edge-distance samples solve those events.
export function convexSkeleton(P,tolerance=1e-8){
 const signed=P.reduce((s,p,i)=>s+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0),sign=Math.sign(signed);
 if(!sign)return null;
 const edges=[];
 for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],c=P[(i+2)%P.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<tolerance||sign*(dx*(c[1]-b[1])-dy*(c[0]-b[0]))<-tolerance)return null;
  const n=[-sign*dy/length,sign*dx/length],c0=-n[0]*a[0]-n[1]*a[1];
  // Surveyed outlines may retain several collinear segments. They sweep one
  // plane; giving each segment a region would duplicate that roof facet.
  if(!edges.some(e=>Math.hypot(e.n[0]-n[0],e.n[1]-n[1])<=tolerance&&Math.abs(e.c-c0)<=tolerance))edges.push({n,c:c0,edge:i});
 }
 const distance=(e,p)=>e.n[0]*p[0]+e.n[1]*p[1]+e.c,polygons=[];
 for(const e of edges){
  let polygon=P.map(p=>[...p]);
  for(const other of edges){if(e===other)continue;const out=[];
   for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(other,a)-distance(e,a),db=distance(other,b)-distance(e,b);
    if(da>=-tolerance)out.push(a);
    if(da>tolerance&&db<-tolerance||da<-tolerance&&db>tolerance){const t=da/(da-db);out.push(a.map((x,j)=>x+t*(b[j]-x)));}
   }polygon=out;
  }
  polygon=polygon.filter((p,i)=>Math.hypot(p[0]-polygon[(i+1)%polygon.length][0],p[1]-polygon[(i+1)%polygon.length][1])>tolerance);
  if(polygon.length>=3)polygons.push(polygon);
 }
 return {method:'straight-skeleton-convex',polygons,height:p=>Math.max(0,Math.min(...edges.map(e=>distance(e,p))))};
}
