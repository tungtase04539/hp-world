// B2 massing. All world positions come from the generated v2b plan.
import {buildCampusDetail} from './thptnq_detail.js';
import {finishCampusMesh} from './thptnq_mesh.js';
import {NQ_PLAN} from './thptnq_plan.js';
import {HI,clockFace,flagpole,holePoly} from './kit.js';
import {campusColourUV,campusPavingMaterial} from './thptnq_campus_materials.js';
import {add,sub,mul,dot,unit,centre,signedArea,inside,clip,triangles,difference,basis,at,uv,rect} from './thptnq_geometry.js';

const E=NQ_PLAN.elements,LOT=NQ_PLAN.lot;
const C={wall:0xe8c97c,trim:0xf3edda,roof:0xd29f91,green:0x275a49,iron:0x303b32,red:0x924c42,paving:0xb2b0a5};
export function campusPlan(){return {...NQ_PLAN,yard:{poly:E.Y1.poly,court:{width:14.68,length:27.06,lineWidth:.05}},clock:{...E.C1,eave:E.D6.eave},pole:E.F1};}
export function campusFeature(B,id,kind,draw,measurements={}){
  const before=new Map([...B.bufs].map(([key,b])=>[key,b.i.length]));
  draw();const ranges=[];
  for(const [key,b]of B.bufs){const start=before.get(key)||0;if(b.i.length>start)ranges.push({key,start,count:b.i.length-start});}
  const f={id,kind,ranges,...Object.fromEntries(Object.entries(measurements).filter(([,v])=>v!==undefined))};(B.nqCampusFeatures||=[]).push(f);return f;
}
const wallRing=P=>signedArea(P)<0?P:P.slice().reverse();
const frameOf=q=>{let P=q.yard_face??[q.poly[0],q.poly[1]],f=basis(...P);if(q.yard_face&&uv(f,centre(q.poly))[1]>0)f=basis(P[1],P[0]);return f;};
const boxOf=P=>({u0:Math.min(...P.map(p=>p[0])),u1:Math.max(...P.map(p=>p[0])),v0:Math.min(...P.map(p=>p[1])),v1:Math.max(...P.map(p=>p[1]))});
const point=p=>({x:p[0],z:p[1]});

export function buildCampus(k,{atlas,louvres}){
  k.frame(0,0,0,NQ_PLAN.Y0);
  const B=k.builder();B.custom.set('nq_paving',{m:campusPavingMaterial(k.THREE),tile:1,raw:false});B.custom.set('sign_thptnq',{m:atlas,tile:1,raw:true});B.custom.set('nq_louvres',{m:louvres,tile:.5,raw:false});
  // The ground renderer has a 5 cm skin. Keep ground objects seated on the
  // paving without changing the surveyed elevations of eaves or podium.
  const boundaryPoint=p=>{
    let inside=false,best={d:Infinity};
    for(let i=0,j=LOT.length-1;i<LOT.length;j=i++){
      const a=LOT[j],b=LOT[i],v=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),v)/dot(v,v))),q=add(a,mul(v,t)),d=Math.hypot(...sub(p,q));
      if(d<best.d)best={d,q};
      if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return !inside&&best.d<.07?add(best.q,mul(unit(sub(centre(LOT),best.q)),.001)):p;
  };
  const emit=B._emitFlat;
  B._emitFlat=function(W,n,uvs){
    const card=this.nqFlagCard&&this.mk==='flat'&&this.c[0]>.5&&this.c[1]<.08&&this.c[2]<.08;
    const seated=W.map(p=>{if(card)p=p.map((v,i)=>v+n[i]*.002);const q=boundaryPoint([p[0],p[2]]);return [q[0],Math.abs(p[1]-NQ_PLAN.Y0)<1e-7?p[1]+.04:p[1],q[1]];});
    const a=seated[1].map((v,i)=>v-seated[0][i]),b=seated[2].map((v,i)=>v-seated[0][i]),nn=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    if(Math.hypot(...nn)<1e-10)return this;
    const flip=nn.reduce((s,v,i)=>s+v*n[i],0)<0;
    return emit.call(this,flip?seated.reverse():seated,n,uvs?(flip?uvs.slice().reverse():uvs):(this.campusUV?seated.map(()=>this.campusUV):null));
  };
  const footprints={},doors={},surfaces=[],stairs=[],buildingInfo={},treeInfo=[];
  const originalSolid=k.solid;let solidCount=0;k.solid=(ring,...args)=>{solidCount++;return originalSolid(ring.map(boundaryPoint),...args);};
  const feature=(id,kind,draw,meta={})=>{
    const start=solidCount,f=campusFeature(B,id,kind,draw,meta);
    f.solidStart=start;f.solidCount=solidCount-start;return f;
  };
  const flat=(P,y,colour=C.paving,mat='stucco')=>B.mat(mat).color(colour).flatPoly(P,y);
  const material=B.mat;B.mat=function(...args){this.campusUV=null;return material.apply(this,args);};
  const colour=name=>{B.mat('sign_thptnq').color(0xffffff);B.campusUV=campusColourUV(name);return B;};
  const panel=(x0,y0,x1,y1,z=0)=>B.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]);
  const stripSolid=(f,u0,u1,v0,v1,h)=>{if(u1-u0>.001&&v1-v0>.001)k.solid(rect(f,u0,u1,v0,v1),h,{local:false});};
  // Both portal elevations and the street archivolt are real geometry.
  function portal(L,H,hole,depth){
    B.mat('stucco').color(C.wall).wall(L,0,H,[hole],{depth,revealColor:C.trim});
    B.push().translate(L,0,-depth).rotateY(Math.PI);B.mat('stucco').color(C.wall).wall(L,0,H,[{...hole,u0:L-hole.u1,u1:L-hole.u0}],{depth:0});B.pop();
    B.mat('stucco').color(C.trim);const arc=holePoly(hole).slice(2);
    for(let i=1;i<arc.length;i++){const a=arc[i-1],b=arc[i];B.quad([a[0],a[1],-depth-.012],[b[0],b[1],-depth-.012],[b[0],b[1]+.12,-depth-.012],[a[0],a[1]+.12,-depth-.012]);}
  }
  function surface(id,P,y,{solidBelow=false,frame,rows}={}){
    P=P.map(boundaryPoint);const f=frame??basis(P[0],P[1]),b=boxOf(P.map(p=>uv(f,p)));
    const t=k.terrace({id,kind:'straight',frame:{ox:f.a[0],oz:f.a[1],th:Math.atan2(f.n[0],f.n[1]),y0:0},ring:P,u0:b.u0,u1:b.u1,rows:rows??[{d0:b.v0,d1:b.v1,y}],stairs:[],solidBelow});
    surfaces.push({id,poly:P,y});return t;
  }
  function prism(P,y0,y1,colour,{top=true}={}){
    B.mat('stucco').color(colour);const R=wallRing(P);
    for(let i=0;i<R.length;i++){const a=R[i],b=R[(i+1)%R.length];B.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]);}
    if(top)flat(P,y1,colour);
  }
  function wallEdge(a,b,H,{holes=[],colour=C.wall,collision=true,exterior=null}={}){
    if(exterior){
      const v=sub(b,a),L=Math.hypot(...v),cross=(a,b)=>a[0]*b[1]-a[1]*b[0],ts=[0,1],others=['D6','D7','D8','J1','J2'].filter(id=>id!==exterior).map(id=>E[id].poly);
      for(const P of others)for(let i=0;i<P.length;i++){const c=P[i],w=sub(P[(i+1)%P.length],c),den=cross(v,w);if(Math.abs(den)<1e-8)continue;const t=cross(sub(c,a),w)/den,u=cross(sub(c,a),v)/den;if(t>0&&t<1&&u>=-.001&&u<=1.001)ts.push(t);}
      const near=(p,P)=>P.some((a,i)=>{const b=P[(i+1)%P.length],w=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),w)/dot(w,w)));return Math.hypot(...sub(p,add(a,mul(w,t))))<.03;});
      ts.sort((a,b)=>a-b);for(let i=1;i<ts.length;i++){const t0=ts[i-1],t1=ts[i];if((t1-t0)*L<.01)continue;const m=add(a,mul(v,(t0+t1)/2));if(others.some(P=>inside(m,P)||near(m,P)))continue;wallEdge(add(a,mul(v,t0)),add(a,mul(v,t1)),H,{holes:holes.map(h=>({...h,u0:Math.max(0,h.u0-t0*L),u1:Math.min((t1-t0)*L,h.u1-t0*L)})).filter(h=>h.u1>h.u0),colour,collision});}return basis(a,b);
    }
    const f=basis(a,b);B.push();B.onWall(a,b);B.mat('stucco').color(colour);
    B.wall(f.L,0,H,holes.map(h=>({...h,depth:HI?.18:0,cap:false})),{depth:HI?.18:0,revealColor:C.trim});
    if(collision){const ground=holes.filter(h=>h.v0<=.05).sort((a,b)=>a.u0-b.u0);let x=0;
      for(const h of ground){stripSolid(f,x,h.u0,-.18,0,H);x=h.u1;}stripSolid(f,x,f.L,-.18,0,H);
    }B.pop();return f;
  }
  function windows(f,H,rows,bays,{openBay=-1,openBays=[],openRows=1}={}){
    B.push();B.onWall(f.a,at(f,f.L,0));B.mat('nq_louvres').color(0x73b58b);const bw=f.L/bays;
    for(let row=0;row<rows.length;row++)for(let i=0;i<bays;i++){
      if((i===openBay||openBays.includes(i))&&row<openRows)continue;
      const w=Math.min(1.65,bw*.58),x=bw*(i+.5),y=rows[row];panel(x-w/2,y,x+w/2,Math.min(y+1.9,H-.3),.012);
    }B.pop();
  }
  function shell(q,{height=q.eave,portalEdge=-1,portalWidth=1.5,skipEdge=-1,rows,id=q.id}={}){
    const R=wallRing(q.poly);
    feature(id,'building',()=>R.forEach((a,i)=>{
      if(i===skipEdge)return;const b=R[(i+1)%R.length],L=Math.hypot(...sub(b,a));
      const holes=i===portalEdge?[{u0:L/2-portalWidth/2,u1:L/2+portalWidth/2,v0:0,v1:2.9}]:[];
      const f=wallEdge(a,b,height,{holes});if(rows&&L>3)windows(f,height,rows,Math.max(1,Math.round(L/4)),{openBay:i===portalEdge?Math.floor(L/8):-1});
    }),{footprint:q.poly,storeys:q.storeys,eave:height});
    footprints[q.id]=q.poly;buildingInfo[q.id]={storeys:q.storeys,eave:height,ridge:q.ridge,roof:q.roof};
  }
  function roof(q,{P=q.poly,eave=q.eave,ridge=q.ridge,kind=q.roof,f=frameOf(q),id=q.id+'_roof',holes=[],reference=null}={}){
    const lp=P.map(p=>uv(f,p)),b=reference??boxOf(lp),du=b.u1-b.u0,dv=b.v1-b.v0;
    feature(id,q.id==='D6'?'clock-roof':'roof',()=>{
      if(kind===0){flat(P,eave,0xc6c4b7);return;}
      const alongU=du>=dv,mid=alongU?(b.v0+b.v1)/2:(b.u0+b.u1)/2;
      const planes=kind===3?[p=>(p[1]-b.v0)/dv]:kind===2?[
        p=>(p[0]-b.u0)/((q.southGable?Math.min(du,dv):du)/2),...(!q.southGable?[p=>(b.u1-p[0])/(du/2)]:[]),p=>(p[1]-b.v0)/(dv/2),p=>(b.v1-p[1])/(dv/2)
      ]:[p=>(p[alongU?1:0]-(alongU?b.v0:b.u0))/((alongU?dv:du)/2),p=>((alongU?b.v1:b.u1)-p[alongU?1:0])/((alongU?dv:du)/2)];
      if(q.eastEnd===2&&kind===1)planes.push(p=>(b.u1-p[0])/(dv/2));
      for(const world of difference(triangles(P),holes))for(const t of triangles(world.map(p=>uv(f,p))))for(let i=0;i<planes.length;i++){
        let part=t;for(let j=0;j<planes.length;j++)if(i!==j)part=clip(part,p=>planes[j](p)-planes[i](p));
        if(part.length<3||Math.abs(signedArea(part))<1e-8)continue;
        const points=part.map(p=>{const w=at(f,...p);return [w[0],eave+(ridge-eave)*planes[i](p),w[1]];});
        B.mat(kind===3?'flat':'tileFR').color(kind===3?0x71372d:C.roof);if(signedArea(part)>0)points.reverse();B.poly(points);if(kind===3)B.poly(points.map(p=>[p[0],p[1]-.04,p[2]]).reverse());
      }
      if(kind===1){B.mat('stucco').color(C.wall);
        for(const end of (q.eastEnd===2?[alongU?b.u0:b.v0]:[alongU?b.u0:b.v0,alongU?b.u1:b.v1])){
          const v0=alongU?[end,b.v0]:[b.u0,end],v1=alongU?[end,b.v1]:[b.u1,end],vm=alongU?[end,mid]:[mid,end];
          const a=at(f,...v0),c=at(f,...v1),m=at(f,...vm);B.poly([[a[0],eave,a[1]],[m[0],ridge,m[1]],[c[0],eave,c[1]]]);
        }
      }
    },{eave,ridge,storeys:q.storeys,roofKind:kind,slopes:kind===2?(q.southGable?3:4):kind===0?0:2,hipEnds:kind===2?(q.southGable?1:2):0});
  }
  function arcade(q,{P=q.poly,face=q.yard_face,bays=q.bays??3,depth=q.verandaDepth??2.2,upper=q.upperFloor??4.05,eave=q.eave,backWall=true,id=q.id,collision=true}={}){
    let [a,b]=face,f=basis(a,b);
    if(centre(P.map(p=>uv(f,p)))[1]>0){[a,b]=[b,a];f=basis(a,b);}
    const L=f.L,bw=L/bays,pier=.34,n=HI?8:4;
    feature(id+'_arcade','inward',()=>{
      B.push();B.onWall(a,b);B.mat('stucco').color(C.wall);
      for(const y of [0,upper]){
        const ceiling=y===0?upper:eave,rise=(bw-pier)/2,spring=ceiling-rise-.24;
        for(let i=0;i<bays;i++){
          const left=i*bw+pier/2,right=(i+1)*bw-pier/2,span=right-left;
          for(let j=0;j<n;j++){
            const x0=left+span*j/n,x1=left+span*(j+1)/n,y0=spring+rise*Math.sin(Math.PI*j/n),y1=spring+rise*Math.sin(Math.PI*(j+1)/n);
            B.poly([[x0,y0,0],[x1,y1,0],[x1,ceiling,0],[x0,ceiling,0]]);
            if(HI){colour('soffit');B.quad([x1,y1,.002],[x0,y0,.002],[x0,y0,-.18],[x1,y1,-.18]);B.mat('stucco').color(C.wall);}
          }
          if(y>0){B.color(C.trim);panel(left,y+.12,right,y+.95,-.03);B.color(C.wall);}
        }
        for(let i=0;i<=bays;i++){const x=Math.min(L-pier/2,Math.max(pier/2,i*bw));panel(x-pier/2,y,x+pier/2,ceiling,.004);}
        B.color(C.trim);panel(0,ceiling-.14,L,ceiling+.005,.009);B.color(C.wall);
      }B.pop();
      if(collision)for(let i=0;i<=bays;i++){const x=Math.min(L-pier/2,Math.max(pier/2,i*bw));stripSolid(f,x-pier/2,x+pier/2,-.18,0,eave);}
      if(backWall){
        const ra=at(f,0,-depth),rb=at(f,L,-depth),rf=basis(ra,rb),holes=[];
        for(let i=0;i<bays;i++){
          const x=bw*(i+.5),isStair=(q.id==='D7'&&(i===2||i===bays-1))||(q.id==='D8'&&i===0);
          if(isStair||i%3===1){const w=isStair?bw/2-.18:.7;holes.push({u0:x-w,u1:x+w,v0:0,v1:3.0});if(isStair)holes.push({u0:x-w,u1:x+w,v0:upper,v1:upper+2.8});}
        }
        wallEdge(ra,rb,eave,{holes});
        B.push();B.onWall(ra,rb);colour('shadedOchre');panel(0,upper+.12,L,eave-.25,.003);B.pop();
        windows(rf,eave,[1.05,upper+.8],bays,{openBays:holes.map(h=>Math.floor((h.u0+h.u1)/2/bw))});
        for(const [row,y]of [[0,0],[1,upper]]){
          const ring=rect(f,0,L,-depth,-.03);feature(id+'_floor_'+row,'corridor',()=>flat(ring,y+.08,0xbfae95));surface(id+'_veranda_'+row,ring,y+.08);
        }
      }
      for(const y of [upper-.22,eave-.22]){
        const soffit=rect(f,0,L,-depth,-.18);colour('soffit');B.flatPoly(soffit,y,{up:false});
      }
    },{footprint:P,floors:2,bays,span:bw-pier,riseSpan:.18,verandaWidth:depth-.03,doorWidth:1.4,top:eave});return f;
  }
  function flight(id,P,y0,y1,{steps=12,solidBelow=false}={}){
    const f=basis(P[0],P[1]),b=boxOf(P.map(p=>uv(f,p))),len=b.v1-b.v0,rows=[];
    feature(id,'stair',()=>{
      for(let i=0;i<steps;i++){
        const d0=b.v0+len*i/steps,d1=b.v0+len*(i+1)/steps,h=y0+(y1-y0)*(i+1)/steps;
        flat(rect(f,b.u0,b.u1,d0,d1),h,C.red);
        const a=at(f,b.u0,d0),c=at(f,b.u1,d0),prev=y0+(y1-y0)*i/steps;B.mat('stucco').color(C.red);B.quad([a[0],prev,a[1]],[c[0],prev,c[1]],[c[0],h,c[1]],[a[0],h,a[1]]);
        rows.push({d0,d1,y:h});
      }
    },{footprint:P,treads:steps,width:b.u1-b.u0,rise:(y1-y0)/steps,motifs:2});surface(id,P,y1,{frame:f,rows,solidBelow});stairs.push({id,poly:P,y0,y1,steps});
  }
  function stairwell(q,host){
    const f=frameOf(host),b=boxOf(q.poly.map(p=>uv(f,p))),w=b.u1-b.u0,um=(b.u0+b.u1)/2,vb=b.v0+1.4;
    const a=[at(f,um-.12,b.v1),at(f,b.u0+.12,b.v1),at(f,b.u0+.12,vb),at(f,um-.12,vb)];
    // PC12: the bay-3 passage continues to Y5 below the upper flight.
    // Its half landing needs enough underside clearance above the paving.
    const upperLeft=um+(q.id==='S2'?-.08:.12),c=rect(f,upperLeft,b.u1-.12,vb,b.v1),half=q.id==='S2'?2.35:(host.upperFloor+.08)/2;
    flight(q.id+'_lower',a,.08,half,{steps:12});
    flight(q.id+'_upper',c,half,host.upperFloor+.08,{steps:12});
    const landing=rect(f,b.u0+.12,b.u1-.12,b.v0,vb);
    feature(q.id+'_landing','landing',()=>flat(landing,half,C.red));surface(q.id+'_landing',landing,half);
    feature(q.id+'_shell','stair-shell',()=>{
      for(const [P,y0,y1]of [[a,.08,half],[c,half,host.upperFloor+.08]]){
        const ff=basis(P[0],P[1]),bb=boxOf(P.map(p=>uv(ff,p))),L=bb.v1-bb.v0,verts=P.map(p=>[p[0],y0+(y1-y0)*(uv(ff,p)[1]-bb.v0)/L-.16,p[1]]);
        B.mat('stucco').color(C.trim);B.poly(verts.slice().reverse());
        for(const side of [[0,3],[1,2]]){const [i,j]=side;B.quad(verts[i],verts[j],[verts[j][0],verts[j][1]+.16,verts[j][2]],[verts[i][0],verts[i][1]+.16,verts[i][2]]);}
      }
      B.mat('stucco').color(C.trim).flatPoly(landing,half-.16,{up:false});
      for(let i=0;i<landing.length;i++){const a=landing[i],b=landing[(i+1)%landing.length];B.quad([a[0],half-.16,a[1]],[b[0],half-.16,b[1]],[b[0],half,b[1]],[a[0],half,a[1]]);}
      if(q.id==='S2')wallEdge(at(f,b.u0+.02,b.v0),at(f,b.u1-.02,b.v0),host.eave-.22,{holes:[{u0:upperLeft-b.u0-.02,u1:b.u1-.12-b.u0-.02,v0:0,v1:2.3}],collision:false});
      else prism(rect(f,b.u0+.02,b.u1-.02,b.v0-.16,b.v0),0,host.eave-.22,C.wall,{top:false});
      colour('soffit');B.flatPoly(q.poly,host.eave-.22,{up:false});
    },{footprint:q.poly});
  }

  for(const id of ['D1','D2','D3','D4','D6','D7','D8','D9','J1','J2','G1a','G1b','N1','P1'])footprints[id]=E[id].poly;
  const holes=Object.values(footprints).concat([E.D4.loggia],['H1','H2','H3','H4'].map(id=>E[id].poly),NQ_PLAN.publicSurfaceExclusions);
  const ground=difference(triangles(LOT),holes);
  feature('Y1','yard',()=>{for(const P of ground)flat(P,.08,0xcacbc3,'nq_paving');},{polygons:ground,footprint:E.Y1.poly});
  surface('ground_yard',LOT,.08);
  for(const [id,P]of Object.entries(footprints)){
    feature('ground_'+id,'room-floor',()=>flat(P,.08,C.paving),{footprint:P});surface('ground_'+id,P,.08);
  }

  for(const id of ['D7','D8']){
    const q=E[id],front=frameOf(q),R=wallRing(q.poly);
    feature(id,'building',()=>R.forEach((a,i)=>{
      const b=R[(i+1)%R.length],m=centre([a,b]);if(Math.abs(uv(front,m)[1])<.12)return;
      const eastEnd=Math.abs(a[0]-b[0])<5&&m[0]>centre(q.poly)[0];
      if(eastEnd){const L=Math.hypot(...sub(b,a));wallEdge(a,b,q.eave,{holes:[{u0:.55,u1:L-.55,v0:0,v1:3.1},{u0:.55,u1:L-.55,v0:q.upperFloor+.95,v1:q.eave-.3}]});}
      else {
        const holes=[];
        if(id==='D7'&&uv(front,m)[1]<-4&&Math.abs(dot(unit(sub(b,a)),front.u))>.9){
          const box=boxOf(E.S2.poly.map(p=>uv(front,p))),middle=(box.u0+box.u1)/2,edge=basis(a,b),us=[middle-.08,box.u1-.12].map(u=>uv(edge,at(front,u,0))[0]).sort((a,b)=>a-b);
          holes.push({u0:us[0],u1:us[1],v0:0,v1:2.3});
        }
        wallEdge(a,b,q.eave,{exterior:id,holes});
      }
    }),{storeys:2,eave:q.eave,footprint:q.poly});
    const f=arcade(q);roof(q);
    const room=clip(q.poly,p=>uv(f,p)[1]+q.verandaDepth,false),cuts=id==='D7'?[E.S2.poly,E.S8.poly]:[E.S9.poly];
    for(const [i,P]of difference(triangles(room),cuts).entries()){feature(id+'_room_'+i,'room-floor',()=>flat(P,q.upperFloor+.08,0xc3ac94));surface(id+'_room_'+i,P,q.upperFloor+.08);}
    buildingInfo[id]={storeys:2,bays:q.bays,eave:q.eave,ridge:q.ridge,arcadeFloors:2,eastEnd:id==='D7'?'loggia':'gable'};
  }
  const d6=E.D6,cf=frameOf(d6),R6=wallRing(d6.poly);
  feature('D6','building',()=>{
    for(let i=0;i<R6.length;i++){const a=R6[i],b=R6[(i+1)%R6.length];if(Math.abs(uv(cf,centre([a,b]))[1])<.12)continue;wallEdge(a,b,d6.eave,{exterior:'D6'});}
    const L=cf.L,bw=L/9;B.push();B.onWall(cf.a,at(cf,L,0));
    for(let i=0;i<9;i++){
      const x0=i*bw,x1=(i+1)*bw,projection=i>=3&&i<=5?d6.projection:0;B.push().translate(x0,0,projection);B.mat('stucco').color(C.wall);
      const open=i===4?{u0:(bw-3.2)/2,u1:(bw+3.2)/2,v0:0,v1:3.5}:null;
      B.wall(bw,0,d6.eave,open?[{...open,cap:false,depth:.18}]:[],{depth:.18});
      B.mat('nq_louvres').color(0x73b58b);if(!open)panel(bw*.22,.85,bw*.78,3.6,.014);panel(bw*.22,5.7,bw*.78,8.55,.014);
      B.mat('stucco').color(C.trim);panel(.03,0,.20,d6.eave,.025);panel(.20,4.65,bw-.03,4.82,.025);
      if(i===3||i===5){const x=i===3?0:bw;B.color(C.wall);B.quad([x,0,0],[x,0,-projection],[x,d6.eave,-projection],[x,d6.eave,0]);}B.pop();
      if(open){stripSolid(cf,x0,x0+open.u0,-.18,projection,d6.eave);stripSolid(cf,x0+open.u1,x1,-.18,projection,d6.eave);}else stripSolid(cf,x0,x1,-.18,projection,d6.eave);
    }B.pop();
  },{footprint:d6.poly,storeys:2,bays:9,projectingBays:3,eave:d6.eave});roof(d6);
  const clockCentre=E.C1.point,clockNormal=unit(sub(E.G1.point,clockCentre)),clockT=[clockNormal[1],-clockNormal[0]],clockA=add(clockCentre,mul(clockT,-3));
  feature('C2','clock',()=>{
    B.push();B.onWall(clockA,add(clockA,mul(clockT,6)));colour('ochre');B.poly([[0,E.C2.base,0],[6,E.C2.base,0],[3,E.C2.top,0]]);
    B.mat('tileFR').color(C.roof);B.quad([0,E.C2.base,-2.3],[0,E.C2.base,0],[3,E.C2.top,0],[3,E.C2.top,-2.3]);B.quad([3,E.C2.top,-2.3],[3,E.C2.top,0],[6,E.C2.base,0],[6,E.C2.base,-2.3]);
    feature('C1','round-clock',()=>clockFace(B,3,E.C1.centre,E.C1.radius,{z0:.012}));B.pop();
  },{centre:[clockCentre[0],NQ_PLAN.Y0+E.C1.centre,clockCentre[1]],normal:clockNormal,radius:E.C1.radius});
  for(const u of [0,cf.L-.3])feature('D6_parapet_'+u,'parapet',()=>prism(rect(cf,u,u+.3,-5.8,0),d6.eave,d6.eave+1.1,C.wall));
  feature('D6_upper_floor','corridor',()=>flat(d6.poly,d6.upperFloor+.08,C.red));surface('D6_upper_floor',d6.poly,d6.upperFloor+.08);
  feature('D6_braces','eave-braces',()=>{B.push();B.onWall(cf.a,at(cf,cf.L,0));B.mat('stucco').color(C.trim);for(const u of [1,cf.L-1])B.poly([[u-.25,d6.eave-.8,.04],[u+.25,d6.eave-.1,.04],[u-.25,d6.eave-.1,.04]]);B.pop();});
  buildingInfo.D6={storeys:2,bays:9,projectingBays:3,eave:d6.eave,ridge:d6.ridge,upperFloor:d6.upperFloor};

  for(const id of ['J1','J2']){
    const q=E[id],R=wallRing(q.poly),ff=frameOf(q);
    feature(id,'building',()=>{for(let i=0;i<R.length;i++){const a=R[i],b=R[(i+1)%R.length];if(Math.abs(uv(ff,centre([a,b]))[1])<.5)continue;wallEdge(a,b,q.eave,{exterior:id});}},{footprint:q.poly,storeys:2,eave:q.eave});
    arcade(q,{face:q.yard_face,bays:2,depth:2.2,backWall:false});
    const well=id==='J1'?rect(ff,.7,Math.min(ff.L-.5,3.7),-10.2,-2.2):[],terrace=id==='J2'?rect(cf,...q.terraceBox):[];
    for(const [i,P]of difference(triangles(q.poly),well.length?[well]:[]).entries()){feature(id+'_deck_'+i,'corridor',()=>flat(P,q.upperFloor+.08,C.red));surface(id+'_deck_'+i,P,q.upperFloor+.08);}
    roof(q,{holes:well.length?[well]:terrace.length?[terrace]:[],...(id==='J1'?{f:frameOf(E.D7),reference:boxOf(E.D7.poly.map(p=>uv(frameOf(E.D7),p)))}:{})});
    if(id==='J2'){feature('J2_terrace_rail','balustrade',()=>{B.mat('stucco').color(C.trim);const a=terrace[0],b=terrace[1];if(a&&b)prism(rect(basis(a,b),0,Math.hypot(...sub(b,a)),-.08,.08),q.upperFloor+.08,q.upperFloor+1.0,C.trim);});}
    const u=id==='J1'?cf.L-1.9:0;flight(id+'_A3_steps',rect(cf,u,u+1.9,-3.5,-1.7),q.upperFloor,d6.upperFloor,{steps:6});
    buildingInfo[id]={storeys:2,eave:q.eave,ridge:q.ridge,upperFloor:q.upperFloor,lightWell:id==='J1'?[3,8]:null};
  }
  const d1=E.D1,r1=wallRing(d1.poly);
  feature('D1','building',()=>{for(let i=0;i<r1.length;i++){
    const a=r1[i],b=r1[(i+1)%r1.length],f=basis(a,b),south=f.n[1]>.5,holes=[];
    if(south&&f.L>25)for(let j=2;j<7;j++)holes.push({u0:j*f.L/9+.25,u1:(j+1)*f.L/9-.25,v0:0,v1:5.3});
    wallEdge(a,b,d1.eave,{holes});windows(f,d1.eave,[.8,3.5,6.75,9.65],Math.max(3,Math.round(f.L/4.3)),{openBays:south&&f.L>25?[2,3,4,5,6]:[],openRows:2});
  }},{footprint:d1.poly,storeys:3,windowRows:4,groundFloor:d1.groundFloor,eave:d1.eave});roof(d1);
  const d1f=frameOf(d1),d1b=boxOf(d1.poly.map(p=>uv(d1f,p))),crossU=d1b.u0+(d1b.u1-d1b.u0)*(1-d1.crossGableFraction),crossP=rect(d1f,crossU-4.5,crossU+4.5,d1b.v1-4.5,d1b.v1);
  roof(d1,{P:crossP,eave:d1.eave,ridge:d1.ridge+.12,kind:1,id:'D1_street_cross_gable',f:basis(crossP[0],crossP[3])});
  buildingInfo.D1={storeys:3,windowRows:4,groundFloor:6.1,eave:d1.eave,ridge:d1.ridge,crossGables:1,crossGableFraction:.49};
  shell(E.D2,{rows:[1.1,5.4]});roof(E.D2);feature('D2_parapet','parapet',()=>prism(E.D2.poly,E.D2.eave,E.D2.ridge,C.trim,{top:false}));
  const d3=E.D3,d3f=frameOf(d3),d3ring=wallRing(d3.poly),south=d3ring.map((a,i)=>[a,d3ring[(i+1)%d3ring.length]]).sort((a,b)=>centre(b)[1]-centre(a)[1])[0],sface=basis(...south),doorWidth=2.8;
  feature('D3','building',()=>{
    for(let i=0;i<d3ring.length;i++){
      const a=d3ring[i],b=d3ring[(i+1)%d3ring.length],f=basis(a,b),isSouth=a===south[0],west=f.n[0]<-.5;
      wallEdge(a,b,d3.eave,{holes:isSouth?[{u0:(f.L-doorWidth)/2,u1:(f.L+doorWidth)/2,v0:0,v1:3.28}]:[]});
      if(!isSouth&&!west)windows(f,d3.eave,[1.05,5.4],Math.max(2,Math.round(f.L/4)));
      if(west){
        windows(f,d3.eave,[1.05],5);
        B.push();B.onWall(a,b);B.mat('nq_louvres').color(0x73b58b);B.flatPolyZ([[f.L*.32,5.3],[f.L*.68,5.3],[f.L*.68,6.9],[f.L*.62,7.3],[f.L*.5,7.5],[f.L*.38,7.3],[f.L*.32,6.9]],.015);B.pop();
      }
    }
  },{footprint:d3.poly,storeys:2,eave:d3.eave,windowRows:2});roof(d3);
  feature('D3_south_facade','facade',()=>{
    B.push();B.onWall(...south);B.mat('nq_louvres').color(0x73b58b);
    for(const u of [sface.L*.19,sface.L*.81])panel(u-.85,.9,u+.85,2.8,.02);
    // Four green leaves including the transom: 2.8 m above the top red step.
    for(let i=0;i<4;i++)panel((sface.L-doorWidth)/2+i*doorWidth/4+.025,.48,(sface.L-doorWidth)/2+(i+1)*doorWidth/4-.025,3.28,.022);
    const m=sface.L/2;B.flatPolyZ([[m-1.15,6.0],[m+1.15,6.0],[m+1.15,7.1],[m+.8,7.5],[m,7.75],[m-.8,7.5],[m-1.15,7.1]],.022);
    B.mat('stucco').color(C.trim);panel(0,3.38,sface.L,3.58,.045);panel(0,8.42,sface.L,8.6,.045);B.pop();
  },{doorLeaves:4,doorHeight:2.8,cornice:3.48,upperArchedWindows:1});
  feature('D3_south_pediment','pediment',()=>{
    B.push();B.onWall(...south);B.mat('stucco').color(C.wall);B.poly([[0,d3.eave,0],[sface.L,d3.eave,0],[sface.L/2,d3.ridge,0]]);
    B.color(C.trim);for(const [a,b]of [[[0,d3.eave],[sface.L/2,d3.ridge]],[[sface.L/2,d3.ridge],[sface.L,d3.eave]]])B.quad([a[0],a[1]-.16,.035],[b[0],b[1]-.16,.035],[b[0],b[1],.035],[a[0],a[1],.035]);B.pop();
  });
  // Actual step support permits the original Y4 -> south-door route.
  {const P=rect(sface,(sface.L-doorWidth)/2-.35,(sface.L+doorWidth)/2+.35,1.05,0);flight('D3_south_steps',[P[1],P[0],P[3],P[2]],.08,.48,{steps:3});}
  doors.D3=point(centre(south));buildingInfo.D3={storeys:2,eave:d3.eave,ridge:d3.ridge,windowRows:2,southGable:true};
  shell(E.D4,{rows:[1.2,5.7]});roof(E.D4);
  const d4ring=wallRing(E.D4.poly),d4north=d4ring.map((a,i)=>[a,d4ring[(i+1)%d4ring.length]]).sort((a,b)=>centre(a)[1]-centre(b)[1])[0],d4end=basis(...d4north);
  feature('D4_north_pediment','pediment',()=>{B.push();B.onWall(...d4north);B.mat('stucco').color(C.trim);B.poly([[0,E.D4.eave,.015],[d4end.L,E.D4.eave,.015],[d4end.L/2,E.D4.ridge,.015]]);B.pop();});
  const lg=E.D4.loggia;arcade(E.D4,{P:lg,face:[lg[3],lg[2]],bays:8,depth:3,backWall:false,id:'D4_east'});feature('D4_loggia_roof','roof',()=>flat(lg,E.D4.eave,0xb8b6ab));
  for(const y of [.08,4.58]){feature('D4_loggia_'+y,'corridor',()=>flat(lg,y,0xc3ac94));surface('D4_loggia_'+y,lg,y);}
  buildingInfo.D4={storeys:2,eave:9,ridge:11.66,westArcade:false,eastArcadeFloors:2};

  const ramp=E.D9,rf=basis(ramp.poly[0],ramp.poly[1]),rb=boxOf(ramp.poly.map(p=>uv(rf,p))),rows=[];
  feature('D9','ramp',()=>{
    B.mat('stucco').color(0xa9aaa3);const aa=ramp.poly.map(p=>{const u=uv(rf,p)[0];return [p[0],ramp.rise*u/rf.L,p[1]];});if(signedArea(ramp.poly)>0)aa.reverse();B.poly(aa);
    const south=[ramp.poly[2],ramp.poly[3]];B.color(C.wall);B.quad([south[0][0],3.2,south[0][1]],[south[1][0],0,south[1][1]],[south[1][0],.9,south[1][1]],[south[0][0],4.1,south[0][1]]);
    for(let u=5;u<rf.L;u+=5){const p=at(rf,u,(rb.v0+rb.v1)/2),h=ramp.rise*u/rf.L;if(h>=2)B.box(p[0],h/2,p[1],.24,h,.24,{skip:['bottom','top']});}
    for(let u=0;u<rf.L;u+=.25)rows.push({d0:u,d1:Math.min(rf.L,u+.25),y:ramp.rise*Math.min(rf.L,u+.125)/rf.L});
  },{footprint:ramp.poly,rise:ramp.rise,maxSlope:ramp.rise/rf.L});
  feature('D9_west_parapet','parapet',()=>{const [a,b]=[ramp.poly[1],ramp.poly[2]];B.mat('stucco').color(C.wall);B.quad([a[0],ramp.rise,a[1]],[b[0],ramp.rise,b[1]],[b[0],ramp.rise+ramp.parapet,b[1]],[a[0],ramp.rise+ramp.parapet,a[1]]);});
  surface('D9',ramp.poly,3.2,{frame:basis(ramp.poly[0],ramp.poly[3]),rows});buildingInfo.D9={rise:3.2,length:rf.L,maxSlope:3.2/rf.L};
  for(const id of ['S2','S8','S9'])stairwell(E[id],E[id==='S9'?'D8':'D7']);
  feature('P1','podium',()=>{
    prism(E.P1.poly,0,.8,0xd8ceaf);
    // The shared deck step-up is 1.2 m. Thin perimeter solids keep this 0.8 m
    // podium accessible through its three real flights, including at ground.
    for(let j=0;j<E.P1.poly.length;j++){
      const a=E.P1.poly[j],b=E.P1.poly[(j+1)%E.P1.poly.length],f=basis(a,b),N=Math.ceil(f.L/.2);let run=null;
      for(let i=0;i<=N;i++){
        const u=Math.min(f.L,i*f.L/N),sample=Math.min(f.L,u+f.L/N/2),open=['S1','S6','S7'].some(id=>{const P=E[id].poly.map(p=>uv(f,p));return Math.min(...P.map(p=>Math.abs(p[1])))<.25&&sample>=Math.min(...P.map(p=>p[0]))-.08&&sample<=Math.max(...P.map(p=>p[0]))+.08;});
        if(i<N&&!open){if(run===null)run=u;}else if(run!==null){stripSolid(f,run,u,-.04,.04,.8);run=null;}
      }
    }
  });surface('P1',E.P1.poly,.8,{solidBelow:true});
  for(const id of ['S1','S6','S7']){
    const Q=E[id].poly,c=centre(E.P1.poly),inner=Q.reduce((best,a,i)=>Math.hypot(...sub(centre([a,Q[(i+1)%4]]),c))<Math.hypot(...sub(centre([Q[best],Q[(best+1)%4]]),c))?i:best,0),o=(inner+2)%4;
    let P=Array.from({length:4},(_,i)=>Q[(o+i)%4]);if(uv(basis(P[0],P[1]),centre(P))[1]<0)P=[P[1],P[0],P[3],P[2]];
    flight(id,P,.08,.8,{steps:5,solidBelow:true});
  }
  for(const id of ['S3','S4','S5','S11','S12','S13','S14','S15','S16','S17','S18','S19'])feature(id,'door-pad',()=>flat(E[id].poly,.09,C.red));
  for(const id of ['B1','B2','B3','B4','B5','B6','B7','B8']){
    const q=E[id],h=q.height_m.top;feature(id,id==='B4'||id==='B5'?'front-planter':id==='B3'||id==='B8'?'corner-bed':'bed',()=>{
      prism(q.poly,0,h,C.wall,{top:false});const c=centre(q.poly),inner=q.poly.map(p=>add(c,mul(sub(p,c),.91)));
      B.mat('stucco').color(C.trim).flatPoly(q.poly,h,{holes:[inner]});flat(inner,h-.08,0x5e6744);
    },{footprint:q.poly,height:h});k.solid(q.poly,h,{local:false});
  }
  for(const q of Object.values(E).filter(q=>q.kind==='paving_band'))feature(q.id,'band',()=>flat(q.poly,.082,0x9a5546,'nq_paving'),{colour:'#9a5546',authoredJoints:true});
  for(const q of Object.values(E).filter(q=>q.kind==='court_line'))feature(q.id,'court-line',()=>{
    const paths=[...(q.poly?[q.poly.concat([q.poly[0]])]:[]),...(q.poly2?[q.poly2.concat([q.poly2[0]])]:[]),...(q.line?[q.line]:[])];
    for(const P of paths)for(let i=0;i<P.length-1;i++){const f=basis(P[i],P[i+1]);flat(rect(f,0,f.L,-.025,.025),.086,0xeae4d3,'flat');}
  },{lineWidth:.05,size:q.size_m});
  const x=E.X1;feature('X1','ground-emblem',()=>{
    const n=HI?48:24;for(const r of [x.diameter_m/2,x.diameter_m/2-.32])for(let i=0;i<n;i++){
      const p=(radius,j)=>add(x.point,[Math.cos(j*Math.PI*2/n)*radius,Math.sin(j*Math.PI*2/n)*radius]);
      flat([p(r,i),p(r,i+1),p(r-.12,i+1),p(r-.12,i)],.088,0x875348,'nq_paving');
    }
  },{diameter:x.diameter_m,rings:2,lineWidth:.12,fillOpacity:0});
  for(const id of ['Q1','Q2','Q3']){const q=E[id];feature(id,'lamp',()=>{B.mat('flat').color(C.iron);B.cyl(...q.point,.04,q.height_m.top_est,.065,.04,HI?8:4);B.color(0xf8edcf);B.cyl(...q.point,4.15,4.5,.24,.18,HI?8:4);});}
  for(const q of Object.values(E).filter(q=>q.kind==='manhole'))feature(q.id,'manhole',()=>flat(rect(basis(q.point,add(q.point,[1,0])),-.3,.3,-.3,.3),.083,0x737873));
  feature('R1','drum',()=>{const p=E.R1.point;B.mat('flat').color(0xac3530);B.cyl(...p,.75,1.55,.43,.43,HI?14:8);B.color(0xcbb98e);B.cyl(...p,1.55,1.58,.44,.44,HI?14:8);B.color(C.iron);B.box(p[0],.4,p[1],.6,.8,.5);},{diameter:.86});
  feature('N1','shed',()=>{const q=E.N1,f=frameOf(q),b=boxOf(q.poly.map(p=>uv(f,p)));for(let i=0;i<=8;i++)for(const v of [b.v0+.06,b.v1-.06]){const p=at(f,.06+(f.L-.12)*i/8,v);B.mat('flat').color(C.iron);B.box(p[0],1.3,p[1],.09,2.6,.09);k.solid(rect(f,.06+(f.L-.12)*i/8-.045,.06+(f.L-.12)*i/8+.045,v-.045,v+.045),2.6,{local:false});}},{footprint:E.N1.poly,corrugations:HI?32:8});roof({...E.N1,eave:2.5,ridge:2.83},{kind:3});
  for(const id of ['H1','H2','H3','H4']){const q={...E[id],eave:E[id].height_m.top,ridge:E[id].height_m.top+.6};shell(q);roof(q);}
  for(const id of ['W1','W2','W3'])feature(id,'fence',()=>{
    prism(E[id].poly,0,2.6,C.wall);const P=E[id].line,f=basis(...P),count=Math.round(f.L/2.6);B.push();B.onWall(...P);B.mat('stucco').color(C.trim);
    for(let i=0;i<=count;i++)panel(Math.max(0,i*f.L/count-.06),0,Math.min(f.L,i*f.L/count+.06),2.65,.008);B.pop();k.solid(E[id].poly,2.6,{local:false});
  },{panelPitch:2.6});
  // The plan specifies W1–W3. Keep only the south rear wall supporting N1;
  // an invented west wall would cross the fixed lane inside the lot outline.
  const lot=wallRing(LOT);feature('rear_boundary','rear-wall',()=>{for(let i=0;i<lot.length;i++){const a=lot[i],b=lot[(i+1)%lot.length];if(centre([a,b])[1]>320)wallEdge(a,b,2.4,{colour:C.wall});}});

  const gate=E.G1,gt=[Math.cos(gate.facing_deg*Math.PI/180),Math.sin(gate.facing_deg*Math.PI/180)],gf=basis(add(gate.point,mul(gt,-9.6)),add(gate.point,mul(gt,9.6)));
  feature('G1','gate',()=>{
    B.push();B.onWall(gf.a,at(gf,gf.L,0));B.mat('stucco').color(C.wall);
    for(const u of [7.25,11.95]){
      B.box(u,2.525,0,.5,5.05,.8,{skip:['bottom']});stripSolid(gf,u-.25,u+.25,-.4,.4,5.05);
      B.color(C.trim);for(const [y,h,w]of [[.16,.32,.66],[3.1,.16,.62],[4.14,.2,.68],[4.96,.18,.7]])B.box(u,y,0,w,h,.94,{skip:['bottom']});B.color(C.wall);
    }
    B.push().translate(7.5,0,0);portal(4.2,5.05,{u0:0,u1:4.2,v0:0,v1:4.1,arch:'seg',rise:1.1,cap:false},.5);B.pop();
    // The cream street board samples only the two-line original name island.
    B.mat('sign_thptnq').color(0xffffff);B.quad([7.5,4.2,-.525],[11.7,4.2,-.525],[11.7,4.93,-.525],[7.5,4.93,-.525],[[1,11/12],[0,11/12],[0,1],[1,1]]);
    B.mat('stucco').color(C.trim);B.box(9.6,5.02,0,5.3,.16,1.0,{skip:['bottom']});
    B.mat('flat').color(C.iron);for(const u of [7.15,12.05])B.poly([[u-.12,5.05,.55],[u+.12,5.05,.55],[u+.12,4.45,.1]]);
    // Open inward: the two cards and their thin solids lie along the piers.
    for(const u of [7.54,11.66]){
      B.mat('sign_thptnq').color(0xffffff);B.quad([u,.08,.02],[u,.08,2.07],[u,2.95,2.07],[u,2.95,.02],[[0,2/3],[.5,2/3],[.5,11/12],[0,11/12]]);
      stripSolid(gf,u-.035,u+.035,0,2.07,2.95);
    }
    // Continuous street wall: only the three photographed arch apertures pass.
    for(const [lo,hi,cu]of [[0,7,6],[12.2,19.2,13.2]]){
      B.push().translate(lo,0,0);B.mat('stucco').color(C.wall);portal(hi-lo,3.25,{u0:cu-.9-lo,u1:cu+.9-lo,v0:0,v1:3.05,arch:'seg',rise:.85,cap:false},.5);B.pop();
      stripSolid(gf,lo,cu-.9,-.5,.03,3.25);stripSolid(gf,cu+.9,hi,-.5,.03,3.25);
      B.mat('stucco').color(C.trim);B.box(cu,3.32,0,2.45,.18,.7,{skip:['bottom']});B.poly([[cu-1.15,3.41,-.53],[cu,3.82,-.53],[cu+1.15,3.41,-.53]]);
      const u=cu-.87;B.mat('sign_thptnq').color(0xffffff);B.quad([u,.08,0],[u,.08,1.7],[u,2.25,1.7],[u,2.25,0],[[0,2/3],[.5,2/3],[.5,11/12],[0,11/12]]);stripSolid(gf,u-.025,u+.025,0,1.7,2.25);
    }B.pop();
  },{centre:gate.point,passage:4.2,pedestrianWidth:1.8,archSpring:3,archCrown:4.1,leavesOpen:true});
  const gateRoof=rect(gf,6.1,13.1,-.3,2.4);roof({id:'G1',poly:gateRoof,roof:2,eave:gate.eave,ridge:gate.ridge,storeys:1});
  for(const cu of [6,13.2])roof({id:'G1_side_'+cu,poly:rect(gf,cu-1.3,cu+1.3,-.6,.65),roof:2,eave:3.85,ridge:4.15,storeys:1});
  for(const id of ['G1a','G1b']){shell(E[id],{portalEdge:0,portalWidth:1.3});roof(E[id]);}
  const g2=E.G2,g2dir=[Math.cos(g2.facing_deg*Math.PI/180),Math.sin(g2.facing_deg*Math.PI/180)],g2f=basis(add(g2.point,mul(g2dir,-4.27)),add(g2.point,mul(g2dir,4.27)));
  feature('G2','gate',()=>{B.push();B.onWall(g2f.a,at(g2f,g2f.L,0));B.mat('stucco').color(C.wall);portal(8.54,g2.eave,{u0:1.47,u1:7.07,v0:0,v1:3.95,arch:'seg',rise:1.05,cap:false},.5);B.color(C.trim);panel(1.55,4.05,6.99,4.55,.02);B.pop();stripSolid(g2f,0,1.47,-.45,.45,g2.eave);stripSolid(g2f,7.07,8.54,-.45,.45,g2.eave);},{centre:g2.point,passage:5.6,archSpring:2.9,archCrown:3.95,blankBoard:true});roof({...g2,poly:rect(g2f,0,8.54,-.7,.7)});
  for(const q of Object.values(E).filter(q=>q.kind==='tree'&&q.include!==0)){
    k.plant(q.id==='T7'?'bang':'park',...q.point,{h:q.height_m.top_est,r:q.height_m.crown_radius,exact:1,seed:Number(q.id.slice(1))},{local:false});treeInfo.push({id:q.id,point:q.point,h:q.height_m.top_est,r:q.height_m.crown_radius});
  }
  const pole=E.F1;
  const l1=E.L1,f1=frameOf(E.D7),l1c=centre(l1.poly),door=at(f1,uv(f1,l1c)[0],-2.2);doors.L1={...point(door),bay:2,yaw:Math.atan2(f1.n[0],f1.n[1])*180/Math.PI};
  feature('L1_furniture','classroom',()=>{
    const b=boxOf(l1.poly.map(p=>uv(f1,p)));
    B.push();B.onWall(f1.a,at(f1,f1.L,0));B.mat('flat').color(0x503927);
    for(let row=0;row<3;row++)for(let col=0;col<2;col++){
      const u=b.u0+.6+col*1.8,v=b.v0+1.7+row*1.7;B.box(u,.76,v,1.35,.12,.6);B.box(u,.36,v+.64,1.3,.12,.32);
    }
    B.color(0x28563f);B.quad([b.u0+.35,1.1,b.v0+.03],[b.u1-.35,1.1,b.v0+.03],[b.u1-.35,2.5,b.v0+.03],[b.u0+.35,2.5,b.v0+.03]);
    const u=(b.u0+b.u1)/2,v=(b.v0+b.v1)/2;B.color(0xd0c9b5);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3,x=Math.cos(a),z=Math.sin(a);B.quad([u,3.3,v],[u+x*1.15,3.3,v+z*1.15],[u+x*1.15-z*.15,3.3,v+z*1.15+x*.15],[u-z*.15,3.3,v+x*.15]);}
    B.pop();
  },{places:12,boards:1,fans:1});
  feature('F1','pole',()=>{
    let best;for(let i=0;i<LOT.length;i++){const a=LOT[i],b=LOT[(i+1)%LOT.length],u=unit(sub(b,a)),n=[-u[1],u[0]],U=LOT.map(p=>dot(p,u)),V=LOT.map(p=>dot(p,n)),w=Math.max(...U)-Math.min(...U),d=Math.max(...V)-Math.min(...V);if(!best||w*d<best.area)best={area:w*d,t:w>=d?u:n};}
    const t=best.t[1]>0?mul(best.t,-1):best.t;B.push();B.onWall(pole.point,add(pole.point,t));B.nqFlagCard=true;flagpole(B,0,0,pole.base,pole.top-pole.base);B.nqFlagCard=false;B.pop();
  },{height:pole.top,base:pole.base,radius:.4});k.collider(...pole.point,.4,{local:false});
  const campus={...campusPlan(),features:B.nqCampusFeatures,footprints,buildings:buildingInfo,doors,treeInfo,surfaces,stairs,clock:{side:'W',point:E.C1.point,y:E.C1.centre,r:E.C1.radius,eave:d6.eave,normal:clockNormal},classroom:{poly:l1.poly,bay:2}};
  buildCampusDetail(B,E,{k,feature,colour,surface,footprints,doors,stairs});
  finishCampusMesh(B,B.nqCampusFeatures);
  k.solid=originalSolid;
  return {layout:{version:4,KV_YARD:NQ_PLAN.KV_YARD,footprints,buildings:buildingInfo,doors,gate:{point:gate.point,pedestrian:gate.pedestrian,facing_deg:gate.facing_deg},sideGate:{point:g2.point,facing_deg:g2.facing_deg},yard:E.Y1.poly,podium:E.P1.poly,flagpole:{...point(pole.point),base:pole.base,h:pole.top,r:.4},clock:{side:'W',point:E.C1.point,centre:E.C1.centre,normal:clockNormal},solids:solidCount},campus};
}
