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

// A clear collider route alone can pass while a facade cuts through its body
// or its named portico floor lies elsewhere. Measure actual published faces.
export function exteriorCorridor({pend,info},route,{floorY=2.02,height=1.65,radius=.35,clearance=.45,sample=.25}={}) {
  const B=pend.builders[0],triangles=[];
  for(const part of info.exterior.parts)for(const range of part.ranges){
    const b=B.bufs.get(range.key);
    for(let i=range.from;i<range.to;i+=3)triangles.push(b.i.slice(i,i+3).map(n=>b.p.slice(n*3,n*3+3)));
  }
  const clip=(points,y,above)=>{
    const out=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],inside=p=>above?p[1]>=y:p[1]<=y;
      if(inside(a))out.push(a);
      if(inside(a)!==inside(b)){const f=(y-a[1])/(b[1]-a[1]);out.push(a.map((n,j)=>n+(b[j]-n)*f));}
    }return out;
  };
  const obstacles=triangles.map(p=>clip(clip(p,floorY+.1,true),floorY+height,false).map(p=>[p[0],p[2]])).filter(p=>p.length);
  const floors=triangles.filter(p=>p.every(v=>Math.abs(v[1]-floorY)<.04));
  const onTriangle=(x,z,[a,b,c])=>{
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(det)<1e-10)return false;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
    return u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7;
  };
  let minimum=Infinity,samples=0,floorMisses=0;const witnesses=[];
  for(let j=1;j<route.length;j++){
    const a=route[j-1],b=route[j],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/sample);
    for(let i=0;i<=n;i++){
      const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;samples++;
      const distance=Math.min(...obstacles.map(p=>distanceToPolygon(x,z,p)))-radius;
      minimum=Math.min(minimum,distance);
      const floor=floors.some(p=>onTriangle(x,z,p));if(!floor)floorMisses++;
      if((!floor||distance<clearance)&&witnesses.length<12)witnesses.push({x,z,floor,clearance:distance});
    }
  }
  return {minimum,samples,floorMisses,floorY,height,radius,clearance,pass:minimum>=clearance&&floorMisses===0,witnesses,
    method:'Actual exterior triangle slices over the full standing height; 0.25 m route samples; authored floor coverage. World colliders are independently probed in the live-world audit.'};
}

// Every published .5 m slot, both feet and both standing/seated torso poses.
// CPU triangles are used directly: neither a descriptor hash nor a sparse
// sample can establish that a newly added facade intersects no seated body.
export function footSeatSweep({pend,k,info},seats,decks) {
  const T=k.THREE,all=[],added=[],B=pend.builders[0];
  for(const [key,b]of B.bufs)for(let i=0;i<b.i.length;i+=3){
    const p=b.i.slice(i,i+3).map(n=>new T.Vector3(...b.p.slice(n*3,n*3+3)));
    const tri=new T.Triangle(...p),box=new T.Box3().setFromPoints(p),record={tri,box,key,index:i};all.push(record);
    const exterior=info.exterior.parts.some(part=>part.ranges.some(r=>r.key===key&&i>=r.from&&i<r.to));
    // Include relocated roof ribs too: they are outside exterior part ranges.
    const rib=key.startsWith('flat|')&&box.min.y>15.3&&box.max.y<16.14;
    if(exterior||rib)added.push(record);
  }
  const grid=triangles=>{
    const g=new Map();for(const t of triangles)for(let x=Math.floor((t.box.min.x-.2)/4);x<=Math.floor((t.box.max.x+.2)/4);x++)for(let z=Math.floor((t.box.min.z-.2)/4);z<=Math.floor((t.box.max.z+.2)/4);z++){
      const key=x+','+z;if(!g.has(key))g.set(key,[]);g.get(key).push(t);
    }return (x,z)=>g.get(Math.floor(x/4)+','+Math.floor(z/4))||[];
  };
  const floors=grid(all),newGeometry=grid(added),stands={},witnesses=[];let slots=0,feet=0,poses=0,footMisses=0,bodyClips=0,maxFootError=0;
  let footMissHash=2166136261;
  const hashMiss=value=>{for(const c of value)footMissHash=Math.imul(footMissHash^c.charCodeAt(0),16777619)>>>0;};
  const closest=new T.Vector3(),p=new T.Vector3();
  for(const row of seats){
    const dx=row.b[0]-row.a[0],dz=row.b[1]-row.a[1],length=Math.hypot(dx,dz),n=Math.floor((length+1e-8)/row.pitch);
    const forward=[Math.sin(row.yaw),Math.cos(row.yaw)],side=[forward[1],-forward[0]];
    for(let i=0;i<=n;i++){
      const f=length?i*row.pitch/length:0,x=row.a[0]+dx*f,z=row.a[1]+dz*f;slots++;stands[row.stand]=(stands[row.stand]||0)+1;
      for(const sign of [-1,1]){
        const fx=x+forward[0]*.24+side[0]*.07*sign,fz=z+forward[1]*.24+side[1]*.07*sign;
        const y=decks.yAt(fx,fz,row.y);maxFootError=Math.max(maxFootError,Math.abs(y-row.y));feet++;
        const covered=floors(fx,fz).some(({tri,box})=>{
          if(Math.abs(box.min.y-row.y)>.02||Math.abs(box.max.y-row.y)>.02)return false;
          // Barycentric X/Z containment, independent of deck implementation.
          const {a,b,c}=tri,det=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(det)<1e-12)return false;
          const u=((b.z-c.z)*(fx-c.x)+(c.x-b.x)*(fz-c.z))/det,v=((c.z-a.z)*(fx-c.x)+(a.x-c.x)*(fz-c.z))/det;
          return u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7;
        });
        if(!covered||Math.abs(y-row.y)>.02){footMisses++;hashMiss([row.stand,fx.toFixed(6),fz.toFixed(6),row.y,sign].join(','));if(witnesses.length<12)witnesses.push({kind:'foot',stand:row.stand,x:fx,z:fz,y,rowY:row.y,covered});}
      }
      for(const seated of [false,true]){
        poses++;let clipped=false;
        for(const record of newGeometry(x,z)){
          const low=row.y+(seated?.6:.22),high=row.y+(seated?1.21:1.65);
          if(record.box.max.y<low-.18||record.box.min.y>high+.18)continue;
          // A .18 m torso/head envelope, sampled every <= .08 m vertically.
          const n=Math.ceil((high-low)/.08);
          for(let j=0;j<=n;j++){
            p.set(x,low+(high-low)*j/n,z);record.tri.closestPointToPoint(p,closest);
            if(p.distanceToSquared(closest)<.18**2){clipped=true;break;}
          }
          if(clipped){if(witnesses.length<12)witnesses.push({kind:'body',stand:row.stand,x,z,y:row.y,seated,key:record.key,triangle:record.index});break;}
        }
        if(clipped)bodyClips++;
      }
    }
  }
  return {tier:k.tier,slots,feet,poses,stands,maxFootError,footMisses,footMissSignature:footMissHash.toString(16),bodyClips,witnesses,pass:footMisses===0&&bodyClips===0,
    method:'All descriptor slots; two .24 m forward/.07 m lateral foot points with deck and triangle coverage; .18 m standing/seated torso envelope against every exterior triangle and exposed roof rib. No avatar asset or GPU timing claim.'};
}
