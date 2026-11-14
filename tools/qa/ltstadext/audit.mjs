// Independent CPU measurements of the production Builder buffers.
export function distanceToPolygon(x,z,P) {
  let inside=false,distance=Infinity;
  for(let i=0,j=P.length-1;i<P.length;j=i++){
    const [ax,az]=P[j],[bx,bz]=P[i],dx=bx-ax,dz=bz-az;
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    distance=Math.min(distance,Math.hypot(x-ax-t*dx,z-az-t*dz));
  }
  return inside?0:distance;
}

export function partVertices(B,part) {
  const vertices=[];
  for(const range of part.ranges){
    const b=B.bufs.get(range.key);
    if(!b||range.from<0||range.to>b.i.length||range.from%3||range.to%3)throw Error('missing geometry for '+part.id);
    for(let at=range.from;at<range.to;at++){
      const index=b.i[at]*3;
      vertices.push(b.p.slice(index,index+3));
    }
  }
  return vertices;
}
export function bounds(vertices) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of vertices)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
  return {min,max,size:max.map((n,i)=>n-min[i])};
}

export function auditProduction({pend,info,k},survey) {
  const issues=[],parts=info.exterior?.parts||[],B=pend.builders[0];
  const requirePart=(id)=>{
    const found=parts.filter(p=>p.id===id);
    if(found.length!==1){issues.push(id+': expected exactly one production part');return [];}
    try {const points=partVertices(B,found[0]);if(points.length<3)issues.push(id+': empty production geometry');return points;}
    catch(error){issues.push(error.message);return [];}
  };
  for(const id of ['gate.piers','gate.arch','gate.name','plaza.paving','service.road','facade.portico','facade.lobby','facade.tunnel','practice.pitch','practice.poles','track.lanes','dugout.0','dugout.1'])requirePart(id);
  for(let i=0;i<8;i++)requirePart('gate.brace.'+i);
  for(let i=0;i<2;i++)for(const kind of ['gate.leaf.','plaza.lamp.','plaza.billboard.','plaza.treeWell.'])requirePart(kind+i);
  for(let i=0;i<10;i++){
    const points=requirePart('facade.V.'+i);
    if(points.length){
      const box=bounds(points);
      if(box.size[1]<12||box.size[0]<2||box.size[2]<2)issues.push('V-support collapsed: '+i);
      // Measure in the independently frozen street frame, not a producer count.
      const f=survey.frame,local=points.map(([x,y,z])=>[(x-f.origin[0])*f.along[0]+(z-f.origin[1])*f.along[1],y,(x-f.origin[0])*f.inward[0]+(z-f.origin[1])*f.inward[1]]);
      const m=bounds(local);if(m.size[2]<.4)issues.push('V-support lacks depth: '+i);
      const lower=local.filter(p=>p[1]<2.5);
      if(!lower.some(p=>p[0]<134+i*12)||!lower.some(p=>p[0]>134+i*12))issues.push('V-support needs two legs: '+i);
    }
  }
  for(let i=0;i<3;i++){
    const points=requirePart('practice.net.'+i);
    if(points.length&&bounds(points).size[1]<5)issues.push('practice net too low: '+i);
  }
  for(let i=0;i<2;i++){
    const points=requirePart('plaza.lamp.'+i);
    if(points.length&&bounds(points).size[1]<5)issues.push('plaza lamp too low: '+i);
  }
  let triangles=0,calls=0,nan=0,badIndices=0,badNormals=0,degenerates=0,maxDistance=0,outside=0;
  const polygons=Object.values(survey.polygons);
  for(const builder of pend.builders)for(const b of builder.bufs.values()){
    if(!b.i.length)continue;calls++;triangles+=b.i.length/3;
    for(const array of [b.p,b.n,b.u,b.c])for(const value of array)if(!Number.isFinite(value))nan++;
    for(let i=0;i<b.p.length;i+=3){
      const x=b.p[i],z=b.p[i+2];
      maxDistance=Math.max(maxDistance,distanceToPolygon(x,z,survey.polygons.site));
      if(polygons.every(P=>distanceToPolygon(x,z,P)>.05))outside++;
      if(Math.abs(Math.hypot(...b.n.slice(i,i+3))-1)>.02)badNormals++;
    }
    for(let i=0;i<b.i.length;i+=3){
      const ids=b.i.slice(i,i+3);if(ids.some(n=>!Number.isInteger(n)||n<0||n>=b.p.length/3)){badIndices++;continue;}
      const [a,c,d]=ids.map(n=>b.p.slice(n*3,n*3+3)),u=c.map((v,j)=>v-a[j]),v=d.map((n,j)=>n-a[j]);
      if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-8)degenerates++;
    }
  }
  for(const [name,value] of Object.entries({nan,badIndices,badNormals,degenerates,outside}))if(value)issues.push(name+'='+value);
  if(triangles!==(k.hi?14899:3577))issues.push('raw triangle ledger changed: '+triangles);
  if(triangles>(k.hi?15535:3647)||calls>5)issues.push('stadium budget exceeded');
  if(pend.builders.length!==1)issues.push('off-ledger stadium Builder');
  if(pend.solids.length!==12)issues.push('expected eight roof columns plus two piers and two parked leaves');
  return {issues,triangles,calls,nan,badIndices,badNormals,degenerates,outside,maxDistance,requiredMargin:Math.ceil(maxDistance)+1,
    parts:parts.length};
}

export function capsuleClearance(route,solids,{radius=.35,sample=.25}={}) {
  let minimum=Infinity,samples=0;
  for(let j=1;j<route.length;j++){
    const a=route[j-1],b=route[j],count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/sample);
    for(let i=0;i<=count;i++){
      const x=a[0]+(b[0]-a[0])*i/count,z=a[1]+(b[1]-a[1])*i/count;
      for(const solid of solids)minimum=Math.min(minimum,distanceToPolygon(x,z,solid.ring)-radius);
      samples++;
    }
  }
  return {minimum,samples,pass:minimum>=.45};
}
