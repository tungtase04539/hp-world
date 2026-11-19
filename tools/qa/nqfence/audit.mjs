// NQFENCE1: triangle rasterisation of emitted geometry. No ray intersection is
// used: clipping, winding/back-face culling and covered pixel centres decide.
export function perimeterRaster(b,{pixelsPerMetre=32,rows=96,side='inside',top=2.595}={}){
 const C=b.info.campus,P=C.lot,E=C.elements,Y=C.Y0,sgn=side==='inside'?1:-1,out=[];
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const clip=(P,axis,value,sign)=>{const Q=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],fa=(a[axis]-value)*sign,fb=(b[axis]-value)*sign;if(fa>=0)Q.push(a);if(fa*fb<0)Q.push(a.map((v,k)=>v+(b[k]-v)*fa/(fa-fb)));}return Q;};
 const tags=new Map();for(const f of C.features)for(const r of f.ranges)for(let i=r.start;i<r.start+r.count;i+=3)tags.set(r.key+':'+i,{id:f.id,kind:f.kind});
 const all=[];for(const [key,buf]of b.buffers)for(let j=0;j<buf.i.length;j+=3){const p=buf.i.slice(j,j+3).map(i=>buf.p.slice(i*3,i*3+3));all.push({feature:tags.get(key+':'+j)||{id:'unlabelled',kind:'building'},p,n:cross(sub(p[1],p[0]),sub(p[2],p[0])),double:b.pend.builders.some(B=>B.custom.get(key.split('|')[0])?.m.side===2)});}
 const area=P.reduce((s,a,i)=>{const c=P[(i+1)%P.length];return s+a[0]*c[1]-a[1]*c[0];},0);
 for(let edge=0;edge<P.length;edge++){
  const a=P[edge],z=P[(edge+1)%P.length],L=Math.hypot(z[0]-a[0],z[1]-a[1]),u=[(z[0]-a[0])/L,(z[1]-a[1])/L],n=[Math.sign(area)*u[1],-Math.sign(area)*u[0]],w=Math.ceil(L*pixelsPerMetre),mask=new Uint8Array(w*rows),depth=new Float32Array(w*rows).fill(Infinity),owners=new Array(w*rows);
  const projected=p=>[(p[0]-a[0])*u[0]+(p[2]-a[1])*u[1],p[1]-Y,2+sgn*((p[0]-a[0])*n[0]+(p[2]-a[1])*n[1])];
  const draw=(t,feature)=>{const den=(t[1][1]-t[2][1])*(t[0][0]-t[2][0])+(t[2][0]-t[1][0])*(t[0][1]-t[2][1]);if(Math.abs(den)<1e-12)return;
   const x0=Math.max(0,Math.floor(Math.min(...t.map(p=>p[0]))/L*w)),x1=Math.min(w-1,Math.ceil(Math.max(...t.map(p=>p[0]))/L*w));
   const y0=Math.max(0,Math.floor((Math.min(...t.map(p=>p[1]))-.09)/(top-.09)*rows)),y1=Math.min(rows-1,Math.ceil((Math.max(...t.map(p=>p[1]))-.09)/(top-.09)*rows));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const xx=(x+.5)/w*L,yy=.09+(y+.5)/rows*(top-.09),A=((t[1][1]-t[2][1])*(xx-t[2][0])+(t[2][0]-t[1][0])*(yy-t[2][1]))/den,B=((t[2][1]-t[0][1])*(xx-t[2][0])+(t[0][0]-t[2][0])*(yy-t[2][1]))/den;if(A>=-1e-9&&B>=-1e-9&&A+B<=1+1e-9){const i=y*w+x,z=A*t[0][2]+B*t[1][2]+(1-A-B)*t[2][2];if(z<depth[i]){mask[i]=1;depth[i]=z;owners[i]=feature;}}}
  };
  for(const t of all){if(!t.double&&sgn*(t.n[0]*n[0]+t.n[2]*n[1])>=0)continue;let q=t.p.map(projected);if(q.every(p=>p[0]<0)||q.every(p=>p[0]>L)||q.every(p=>p[1]<.09)||q.every(p=>p[1]>top))continue;q=clip(clip(q,2,.01,1),2,4,-1);for(let k=1;k<q.length-1;k++)draw([q[0],q[k],q[k+1]],t.feature);}
  const gates=Array.from({length:w},(_,x)=>{const p=[a[0]+u[0]*(x+.5)/w*L,a[1]+u[1]*(x+.5)/w*L];return ['G1','G2'].some(id=>{const g=E[id],t=g.facing_deg*Math.PI/180,d=[Math.cos(t),Math.sin(t)],v=(p[0]-g.point[0])*d[0]+(p[1]-g.point[1])*d[1],depth=Math.abs((p[0]-g.point[0])*-d[1]+(p[1]-g.point[1])*d[0]);return depth<2&&(Math.abs(v)<g.passage/2||(g.pedestrianWidth&&Math.abs(Math.abs(v)-g.pedestrianOffset)<g.pedestrianWidth/2));});});
  const metres=Array.from({length:Math.ceil(L)},(_,i)=>({edge,metre:i,length:Math.min(1,L-i),outsidePixels:0,gatePixels:0,samples:0,closures:{},features:[],p:[a[0]+u[0]*Math.min(L,i+.5),a[1]+u[1]*Math.min(L,i+.5)]}));
  for(let x=0;x<w;x++){const m=metres[Math.min(metres.length-1,Math.floor((x+.5)/w*L))];for(let y=0;y<rows;y++){if(gates[x])m.gatePixels++;else{m.samples++;if(!mask[y*w+x])m.outsidePixels++;}}}
  const closureMetres={};
  for(let x=0;x<w;x++){
    const m=metres[Math.min(metres.length-1,Math.floor((x+.5)/w*L))],feature=owners[Math.floor((1.6-.09)/(top-.09)*rows)*w+x];
    let leaking=false;for(let y=0;y<rows;y++)if(!mask[y*w+x])leaking=true;
    const type=gates[x]?'gate-opening':leaking?'unclosed':feature?.kind==='boundary-wall'||feature?.id==='rear_boundary'?'boundary-wall':/^W[123]$/.test(feature?.id)?'retained-fence':/^G[12]/.test(feature?.id)?'gate-pier':'building-wall';
    closureMetres[type]=(closureMetres[type]||0)+L/w;m.closures[type]=(m.closures[type]||0)+L/w;
    if(feature&&!m.features.includes(feature.id))m.features.push(feature.id);
  }
  out.push({edge,a,z,L,u,n,width:w,rows,metres,mask,gates,closureMetres});
 }
 return {side,top,pixelsPerMetre,rows,perimeter:out.reduce((s,e)=>s+e.L,0),leakingMetres:out.flatMap(e=>e.metres).filter(m=>m.outsidePixels>0),edges:out};
}
export function summary(r){return {...r,edges:r.edges.map(({mask,gates,...e})=>e)};}
// Preserve every existing feature outside the replaced perimeter. Hash inputs
// use vertex data, not shifted batch offsets or collider insertion order.
export function preservedCampus(b){
 const features=b.info.campus.features.filter(f=>f.id!=='rear_boundary'&&!/^W[123]$/.test(f.id)&&!f.id.startsWith('boundary_')).map(f=>[f.id,f.kind,f.ranges.map(r=>{
  const buf=b.buffers.get(r.key);return [r.key,buf.i.slice(r.start,r.start+r.count).map(i=>[...buf.p.slice(i*3,i*3+3),...buf.n.slice(i*3,i*3+3),...buf.c.slice(i*3,i*3+3),...buf.u.slice(i*2,i*2+2)])];
 })]);
 return {features,colliders:b.pend.colliders.filter(c=>c[2]!==.29),plants:b.pend.plants};
}
export function perimeterSvg(r,{closures=false,elements={}}={}){
 const P=r.edges.map(e=>e.a),minX=Math.min(...P.map(p=>p[0]))-8,minZ=Math.min(...P.map(p=>p[1]))-8,pos=p=>[(p[0]-minX)*5,(p[1]-minZ)*5];
 const colours={'unclosed':'#dc3e42','closed':'#2e8660','gate-opening':'#2385d1','gate-pier':'#7463b7','boundary-wall':'#d29d32','retained-fence':'#19846d','building-wall':'#636d79'};
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="620" height="720" viewBox="0 0 620 720"><rect width="620" height="720" fill="#fcfaf4"/><g font-family="sans-serif">';
 svg+=`<text x="18" y="20" font-size="13">NQFENCE1 · ${r.side==='inside'?'Trong / Inside':'Ngoài / Street'} · ${r.perimeter.toFixed(3)} m</text>`;
 for(const [id,q]of Object.entries(elements))if(q.poly&&['building','shed','gatehouse','gate'].includes(q.kind)){
  const points=q.poly.map(pos),c=points.reduce((a,p)=>a.map((v,k)=>v+p[k]/points.length),[0,0]);
  svg+=`<polygon points="${points.join(' ')}" fill="#e5e3dc" stroke="#b9b7b0" stroke-width=".5"/><text x="${c[0]}" y="${c[1]}" font-size="8" text-anchor="middle" fill="#666">${id}</text>`;
 }
 for(const e of r.edges){
  const c=pos([(e.a[0]+e.z[0])/2+e.n[0]*3,(e.a[1]+e.z[1])/2+e.n[1]*3]);
  svg+=`<text x="${c[0]}" y="${c[1]}" font-size="9" text-anchor="middle">${['N/0','N/1','N/2','W/3','S/4','E/5'][e.edge]} · ${e.L.toFixed(1)} m</text>`;
  for(const m of e.metres){
   const a=pos([e.a[0]+e.u[0]*m.metre,e.a[1]+e.u[1]*m.metre]),b=pos([e.a[0]+e.u[0]*(m.metre+m.length),e.a[1]+e.u[1]*(m.metre+m.length)]),type=Object.entries(m.closures).sort((a,b)=>b[1]-a[1])[0]?.[0],colour=closures?colours[type]:m.outsidePixels?colours.unclosed:m.gatePixels?colours['gate-opening']:'#2e8660';
   svg+=`<path d="M${a} L${b}" fill="none" stroke="${colour}" stroke-width="5"><title>edge ${m.edge}, metre ${m.metre}: ${m.outsidePixels} uncovered pixels; gate ${m.gatePixels}; ${JSON.stringify(m.closures)}; ${m.features.join(', ')}</title></path>`;
  }
 }
 const labels=closures?{'unclosed':'Hở / Leak','gate-opening':'Lối cổng / Gate opening','gate-pier':'Trụ cổng / Gate pier','boundary-wall':'Tường rào / Boundary wall','retained-fence':'Rào giữ lại / Retained fence','building-wall':'Tường nhà / Building wall'}:{'unclosed':'Hở / Leak','closed':'Khép kín / Closed','gate-opening':'Lối cổng / Gate opening'};
 Object.entries(labels).forEach(([key,label],i)=>{const x=18+i%2*300,y=654+Math.floor(i/2)*22;svg+=`<rect x="${x}" y="${y-9}" width="12" height="12" fill="${colours[key]}"/><text x="${x+18}" y="${y}" font-size="11">${label}</text>`;});
 return svg+'</g></svg>';
}
