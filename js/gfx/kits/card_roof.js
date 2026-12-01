// Remove internal coplanar tessellation without changing the surveyed roof surface.
// A concave tube_old roof is deliberately kept as its surveyed boundary: the
// wall-card edge ids and party clipping use that same boundary. The core audit
// records the remaining whole-building >16 cases instead of replacing them by
// a convex hull that would invent roof over a rear step.
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const key=point=>point.map(x=>Math.round(x*1e6)).join(',');

/** A failed boundary/area proof keeps the original faces. Holes are never filled. */
export function mergeCoplanarRoofFaces(faces){
 const groups=new Map();
 for(const face of faces){
  if(!face.surface){const id='single:'+groups.size;groups.set(id,[face]);continue;}
  const n=cross(sub(face.vertices[1],face.vertices[0]),sub(face.vertices[2],face.vertices[0]));
  const length=Math.hypot(...n);if(length<1e-10)continue;
  const normal=n.map(x=>x/length),plane=dot(normal,face.vertices[0]);
  const id=[...normal.map(x=>Math.round(x*1e6)),Math.round(plane*1e6),face.matRef,face.texRef,face.colourRef].join('|');
  const list=groups.get(id)??[];list.push(face);groups.set(id,list);
 }
 const result=[];
 for(const group of groups.values()){
  if(group.length===1){result.push(...group);continue;}
  const edges=new Map(),points=new Map();let valid=true;
  for(const face of group)for(let i=0;i<face.vertices.length;i++){
   const a=face.vertices[i],b=face.vertices[(i+1)%face.vertices.length],ka=key(a),kb=key(b);
   points.set(ka,a);points.set(kb,b);
   if(edges.has(kb+'|'+ka))edges.delete(kb+'|'+ka);
   else if(edges.has(ka+'|'+kb))valid=false;
   else edges.set(ka+'|'+kb,[ka,kb]);
  }
  const next=new Map();
  for(const [a,b]of edges.values()){if(next.has(a))valid=false;next.set(a,b);}
  const polygons=[];
  while(valid&&next.size){
   const first=next.keys().next().value,polygon=[];let current=first;
   do{
    const after=next.get(current);if(after==null){valid=false;break;}
    polygon.push(points.get(current));next.delete(current);current=after;
   }while(current!==first);
   if(polygon.length<3)valid=false;
   polygons.push(polygon);
  }
  const normal=cross(sub(group[0].vertices[1],group[0].vertices[0]),sub(group[0].vertices[2],group[0].vertices[0]));
  const unit=normal.map(x=>x/Math.hypot(...normal));
  const area=polygon=>{
   let sum=0;for(let i=1;i<polygon.length-1;i++)sum+=dot(cross(sub(polygon[i],polygon[0]),sub(polygon[i+1],polygon[0])),unit)/2;
   return sum;
  };
  const expected=group.reduce((n,face)=>n+area(face.vertices),0);
  const actual=polygons.reduce((n,polygon)=>n+Math.abs(area(polygon)),0);
  if(!valid||Math.abs(actual-expected)>Math.max(1e-6,Math.abs(expected)*1e-7)){
   result.push(...group);continue;
  }
  for(const polygon of polygons){
   const vertices=polygon.filter((p,i)=>{
    const a=polygon[(i+polygon.length-1)%polygon.length],b=polygon[(i+1)%polygon.length];
    return Math.hypot(...cross(sub(p,a),sub(b,p)))>1e-7;
   });
   result.push({...group[0],vertices});
  }
 }
 return result;
}
