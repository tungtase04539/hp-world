// R1 is entirely procedural; photographs are measurement references only.
import {R1_SURVEY as D,drumPose,s9Layout,r1At,r1UV} from './thptnq_r1_pose.js';
export {drumPose,s9Layout};
export const DRUM_CELLS=Object.freeze({drumHead:Object.freeze([.83,1.72,.15,.15]),drumRim:Object.freeze([.83,1.90,.15,.03])});
export const S9_GRANITE=Object.freeze([.83,1.94,.15,.03]);
// Feature-local diffuse calibration; every channel stays within physical albedo.
export const R1_COLOURS=Object.freeze({barrel:0xec0a1c,stand:0xff4b57,s9:0xee6557,s9Tread:0xd62c2c,s9TreadLite:0x542d29});
const TAU=Math.PI*2, GUTTER=3/512;
export const drumRadius=s=>.51+.10*(1-(2*s/D.length)**2);
const sampleUV=(key,u,v)=>{const [x,y,w,h]=DRUM_CELLS[key];return [x+w*u,1-(y+h*v)/3];};

export function buildDrumR1(B,E,{k,feature,surfaces=[]}) {
  const pose=drumPose({elements:E,surfaces}),tier=k.tier,segments=[12,12,24,32][tier],rings=[3,3,6,8][tier];
  const footprint=[[-.61,-D.length/2],[.61,-D.length/2],[.61,D.length/2],[-.61,D.length/2]].map(([u,n])=>[pose.centre.x+Math.cos(pose.yaw)*u+pose.axis[0]*n,pose.centre.z-Math.sin(pose.yaw)*u+pose.axis[1]*n]);
  const profile=Array.from({length:rings},(_,i)=>{const s=i===Math.floor(rings/2)?0:-D.length/2+D.length*i/(rings-1);return [drumRadius(s),s];}).sort((a,b)=>a[1]-b[1]);
  const emittedRadius=s=>{const j=profile.findIndex((p,i)=>i>0&&s<=p[1]+1e-9),a=profile[j-1],b=profile[j];return a[0]+(b[0]-a[0])*(s-a[1])/(b[1]-a[1]);};
  const yokeRadius=(emittedRadius(.35)+emittedRadius(.40))/2;
  // This instrument uses scene lighting and the authored satin term, without
  // the kit's generic height/underside darkening baked into its lacquer.
  const originalColour=B._col;B._col=function(){return this.c;};
  try{return feature('R1','drum',()=>{
    B.push().translate(pose.centre.x,pose.floorY,pose.centre.z).rotateY(pose.yaw);
    B.mat('flat').color(R1_COLOURS.barrel);
    const bb=B._buf(),begin=bb.p.length/3;
    B.push().translate(0,D.axisHeight,0).rotateX(Math.PI/2).lathe(0,0,profile,segments,{smooth:true});B.pop();
    // Satin sky reflection, capped at 35%; the scene supplies directional shading.
    const sheen=[.93,.12,.10];
    for(let i=begin;i<bb.p.length/3;i++){const t=Math.max(0,bb.n[i*3+1])*.35;for(let c=0;c<3;c++)bb.c[i*3+c]+=(sheen[c]-bb.c[i*3+c])*t;}
    const headR=.51;
    for(const side of [-1,1]){
      B.mat('sign_thptnq').color(0xffffff);const z=side*(D.length/2-.002);
      for(let i=0;i<segments;i++){
        const a=i*TAU/segments,b=(i+1)*TAU/segments,q=Math.floor((i+.1)/(segments/4)),local=t=>t-q*Math.PI/2;
        const at=t=>[Math.cos(t)*headR,D.axisHeight+Math.sin(t)*headR,z];
        const uv=t=>{const r=DRUM_CELLS.drumHead[2]-2*GUTTER,[x,y]=DRUM_CELLS.drumHead;return [x+GUTTER+r*Math.cos(local(t)),1-(y+GUTTER+r*Math.sin(local(t)))/3];};
        const centre=sampleUV('drumHead',GUTTER/.15,GUTTER/.15),P=[[0,D.axisHeight,z],at(a),at(b)],U=[centre,uv(a),uv(b)];
        B.poly(side<0?P.slice().reverse():P,side<0?U.slice().reverse():U);
      }
      if(tier>=2)for(let i=0;i<segments;i++){
        const a=i*TAU/segments,b=(i+1)*TAU/segments,s0=side*(D.length/2),s1=side*(D.length/2-.04);
        const p=(s,t)=>[(drumRadius(s)+.004)*Math.cos(t),D.axisHeight+(drumRadius(s)+.004)*Math.sin(t),s];
        const P=[p(s0,a),p(s0,b),p(s1,b),p(s1,a)];if(side>0)P.reverse();
        const span=TAU*drumRadius((s0+s1)/2)/segments/.15;
        B.poly(P,[[0,0],[span,0],[span,1],[0,1]].map(([u,v])=>sampleUV('drumRim',u,v)));
      }
    }
    B.mat('flat').color(R1_COLOURS.barrel);
    if(tier>=2)for(const s of [D.length/2-.10,D.length/2-.14]){
      const n=tier===3?24:12;
      for(let i=0;i<n;i++){
        const a=i*TAU/n,b=(i+1)*TAU/n,p=(t,z)=>[(drumRadius(z)+.005)*Math.cos(t),D.axisHeight+(drumRadius(z)+.005)*Math.sin(t),z];
        B.quad(p(a,s-.01),p(b,s-.01),p(b,s+.01),p(a,s+.01));
      }
    }
    B.color(R1_COLOURS.stand);
    for(const x of [-D.legEW/2,D.legEW/2])for(const z of [-D.legNS/2,D.legNS/2])B.box(x,.425,z,.08,.85,.08,{skip:['top','bottom']});
    for(const x of [-D.legEW/2-.02,D.legEW/2+.02])for(const [h,depth]of (tier===0?[[.755,.07]]:[[.755,.07],[.14,.06]]))B.box(x,h,0,.04,depth,D.legNS,{skip:['pz','nz','bottom']});
    if(tier>0)for(const z of [-D.legNS/2,D.legNS/2])B.box(0,.115,z,D.legEW,.09,.04,{skip:['px','nx','bottom']});
    for(const z of [-D.yokeNS/2,D.yokeNS/2]){
      if(tier<=1){B.box(0,D.axisHeight-yokeRadius-.035,z,1.08,.07,.05,{skip:['bottom']});continue;}
      const count=tier===3?12:8,outlines=[-1,1].map(side=>{
        const radius=emittedRadius(z+side*.025),top=[];
        for(let i=0;i<=count;i++){const x=-.34+.68*i/count;top.push([x,D.axisHeight-Math.sqrt(radius*radius-x*x)]);}
        return [[-.54,1.09],[-.49,1.075],[-.43,1.01],...top,[.43,1.01],[.49,1.075],[.54,1.09],[.53,.97],[.42,.94],[.32,.85],[-.32,.85],[-.42,.94],[-.53,.97]];
      });
      // Concave cradle, triangulated in its own plane, with exposed ogee edges.
      for(const [j,side]of [-1,1].entries()){const outline=outlines[j],indices=k.THREE.ShapeUtils.triangulateShape(outline.map(p=>new k.THREE.Vector2(...p)),[]);for(const t of indices){const P=t.map(i=>[outline[i][0],outline[i][1],z+side*.025]);B.poly(side<0?P.slice().reverse():P);}}
      for(let i=0;i<outlines[0].length;i++){const j=(i+1)%outlines[0].length,a=outlines[0][i],b=outlines[0][j],c=outlines[1][j],d=outlines[1][i];B.quad([a[0],a[1],z-.025],[b[0],b[1],z-.025],[c[0],c[1],z+.025],[d[0],d[1],z+.025]);}
    }
    B.pop();k.solid(footprint,pose.axisY+.61,{local:false});
  },{headDiameter:D.headDiameter,bulgeDiameter:D.bulgeDiameter,length:D.length,axisHeight:D.axisHeight,
    facingDeg:E.R1.facing_deg,axis:pose.axis,frontHead:pose.frontHead,centre:pose.centre,floorY:pose.floorY,
    standFootprint:[1.08,D.legNS+.08],legCentres:[D.legEW,D.legNS],yokePlanes:[-.375,.375],yokeRadius,footprint});
  }finally{B._col=originalColour;}
}

// Opaque quadrant, with continued edge pixels. No text, gradients, clipping or photo pixels.
export function paintDrumCells(g,W,cells=DRUM_CELLS,{night=false}={}) {
  for(const [key,c]of Object.entries(cells)){
    const [x,y,w,h]=c.map(v=>v*W);g.save();g.translate(x,y);
    g.fillStyle=night?'#9E9FA1':'#FAF5F5';g.fillRect(0,0,w,h);
    if(key==='drumRim'){
      g.fillStyle='#CFCAC2';const pitch=W*.014;
      for(let row=0;row<2;row++)for(let x=-pitch;x<w+pitch;x+=pitch){g.beginPath();g.arc(x+(row?pitch/2:0),h*(.30+row*.4),Math.max(.55,W*.0008),0,TAU);g.fill();}
    }else if(key==='drumHead'){
      const pad=GUTTER*W,R=Math.min(w,h)-2*pad;g.translate(pad,pad);
      const disk=(r,colour)=>{const edge=Math.asin(Math.min(1,pad/r));g.fillStyle=colour;g.fillRect(-pad,-pad,r+pad,pad);g.fillRect(-pad,-pad,pad,r+pad);g.beginPath();g.moveTo(0,0);g.arc(0,0,r,-edge,Math.PI/2+edge);g.closePath();g.fill();};
      disk(R*.93,night?'#5C403C':'#E08E78');
      for(let i=24;i>=0;i--){const t=i/24,r=R*(.15+.62*t),mix=Math.max(0,1-t);const a=night?[92,64,60]:[224,142,120],b=night?[123,85,73]:[226,174,157];disk(r,'rgb('+a.map((v,k)=>Math.round(v+(b[k]-v)*mix)).join(',')+')');}
      let seed=0x524431;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      g.lineWidth=Math.max(.4,W*.00045);
      for(let i=0;i<130;i++){g.strokeStyle=i%3?'rgba(255,236,214,.075)':'rgba(88,45,32,.065)';const a=random()*Math.PI/2,r=(.10+random()*.68)*R;g.beginPath();g.moveTo(Math.cos(a)*r,Math.sin(a)*r);g.lineTo(Math.cos(a)*Math.min(.76*R,r+.10*R),Math.sin(a)*Math.min(.76*R,r+.10*R));g.stroke();}
      // Small concentric wear arcs remain safe under the quadrant rotations.
      g.strokeStyle='rgba(255,235,215,.065)';g.lineWidth=R*.012;
      for(let i=0;i<18;i++){const a=random()*Math.PI/2,r=R*(.18+random()*.5);g.beginPath();g.arc(0,0,r,a,Math.min(Math.PI/2,a+.12));g.stroke();}
      g.fillStyle=night?'#463535':'#977771';
      for(const [a,b]of [[0,40*Math.PI/180],[50*Math.PI/180,Math.PI/2]]){
        const p=(r,t)=>[Math.cos(t)*R*r,Math.sin(t)*R*r];g.beginPath();g.moveTo(...p(.785,a));g.lineTo(...p(.915,a));g.lineTo(...p(.915,b-.025));g.lineTo(...p(.85,b));g.lineTo(...p(.785,b-.025));g.closePath();g.fill();
      }
      g.strokeStyle=night?'#E6E1E4':'#FFFFFF';g.lineWidth=R*(.01/.51);
      for(const r of [.77,.93]){const edge=Math.asin(pad/(R*r));g.beginPath();g.arc(0,0,R*r,-edge,Math.PI/2+edge);g.stroke();}
      const sep=Math.PI/4,p=(r,t)=>[Math.cos(t)*R*r,Math.sin(t)*R*r];g.lineWidth=R*(.015/.51);
      for(const sign of [-1,1]){g.beginPath();g.moveTo(...p(.77,sep+sign*.088));g.lineTo(...p(.85,sep-sign*.012));g.lineTo(...p(.93,sep-sign*.080));g.stroke();}
      // Half of a mirror-symmetric linked scroll at each straight quadrant edge.
      g.lineWidth=R*(.015/.51);
      for(const edge of [0,Math.PI/2]){
        g.save();g.rotate(edge);
        for(let i=0;i<3;i++){
          const t=(i+.25)*.10,sgn=edge===0?1:-1,xx=.85*R*Math.cos(t),yy=sgn*.85*R*Math.sin(t);
          g.beginPath();g.arc(xx,yy,R*.037,edge===0?0:Math.PI,edge===0?Math.PI*1.65:Math.PI*2.65);g.stroke();
        }g.restore();
      }
      g.fillStyle='#CFCAC2';const count=Math.round((Math.PI/2*.51)/.014);
      for(let row=0;row<2;row++)for(let i=0;i<=count;i++){const a=(i+(row?.5:0))*Math.PI/2/count;if(a>Math.PI/2)continue;g.beginPath();g.arc(Math.cos(a)*R*(.95+row*.03),Math.sin(a)*R*(.95+row*.03),Math.max(.5,R*.003),0,TAU);g.fill();}
    }g.restore();
  }
}

export function paintS9Granite(g,W,w,h){
  g.fillStyle='#FFFFFF';g.fillRect(0,0,w,h);
  // Two authored tones, repeating only inside the new granite atlas island.
  let seed=0x533947;const step=Math.max(1,W*.0018);
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){seed=(Math.imul(seed,1664525)+1013904223)>>>0;g.fillStyle=(seed>>>28)<6?'#E5E5E5':'#FAFAFA';g.fillRect(x,y,step*.55,step*.55);}
}

export function buildS9Rails(B,E,{k,feature,surfaces=[]}) {
  const pose=drumPose({elements:E,surfaces}),L=s9Layout(E.D8,E.S9,{floorY:pose.floorY}),f=L.frame;
  // Turn the existing inward risers out without changing their walk geometry.
  const reverseFaces=(id,selected)=>{for(const r of B.nqCampusFeatures.find(q=>q.id===id).ranges){const b=B.bufs.get(r.key),flipped=new Set();for(let j=r.start;j<r.start+r.count;j+=3){const ids=b.i.slice(j,j+3);if(ids.every(i=>selected(b.n.slice(i*3,i*3+3)))){[b.i[j+1],b.i[j+2]]=[b.i[j+2],b.i[j+1]];for(const i of ids)flipped.add(i);}}for(const i of flipped)for(let c=0;c<3;c++)b.n[i*3+c]*=-1;}};
  // All stair-shell soffits now face down in the common enclosure builder.
  // WALLGAME: every enclosed hall needs outward risers, including S2/S8.
  for(const q of Object.values(E).filter(q=>q.kind==='stair'))for(const part of ['lower','upper'])reverseFaces(q.id+'_'+part,n=>Math.abs(n[1])<.01);
  const pt=(u,y,n)=>{const p=r1At(f,u,n);return [p[0],pose.floorY+y,p[1]];};
  feature('S9_rail','stair-rail',()=>{
    B.mat('flat').color(0xd7ae52);
    const beam=(a,b,w,d=w)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);B.push().translate(...a).rotateY(Math.atan2(dx,dz)).rotateX(-Math.atan2(dy,Math.hypot(dx,dz)));
      if(w>.1&&k.tier>=2){const P=[[-w/2,-d/2],[w/2,-d/2],[w/2,d*.15],[w*.35,d/2],[0,d*.6],[-w*.35,d/2],[-w/2,d*.15]];for(let i=1;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];B.quad([a[0],a[1],0],[a[0],a[1],len],[b[0],b[1],len],[b[0],b[1],0]);}}
      else B.box(0,0,len/2,w,d,len,{skip:['pz','nz','bottom']});B.pop();};
    const u=L.westFlight+.05,west=L.u0+.12,upperInner=(L.u0+L.u1)/2-.17,h=L.half-pose.floorY;
    const newel=pt(u,.67,L.n0+.08);B.push().translate(...newel).rotateY(pose.yaw);B.box(0,0,0,.14,1.34,.14,{skip:['bottom']});B.pop();
    beam(pt(u,1.25,L.n0+.08),pt(u,h+1.04,L.landingStart),.13,.15);
    beam(pt(u,h+1.04,L.landingStart),pt(u,h+1.04,L.n1-.18),.13,.15);
    beam(pt(u,h+1.04,L.n1-.18),pt(upperInner,h+1.04,L.n1-.18),.13,.15);
    beam(pt(upperInner,h+1.04,L.n1-.18),pt(upperInner,h+1.04,L.landingStart),.13,.15);
    beam(pt(upperInner,h+1.04,L.landingStart),pt(upperInner,E.D8.upperFloor+1.04,L.n0+.05),.13,.15);
    if(k.tier>=2){
      B.color(0x858281);
      for(let i=0;i<L.steps;i++){
        const n0=L.n0+(L.landingStart-L.n0)*i/L.steps,n1=L.n0+(L.landingStart-L.n0)*(i+1)/L.steps,top=h*(i+1)/L.steps;
        B.quad(pt(L.westFlight-.003,Math.max(0,h*i/L.steps-.16),n0),pt(L.westFlight-.003,Math.max(0,top-.16),n1),pt(L.westFlight-.003,top,n1),pt(L.westFlight-.003,top,n0));
      }
      B.color(0x244e3d);
      for(const upper of [false,true])for(let i=0;i<L.steps;i++){
        const t=(i+.5)/L.steps,n=upper?L.landingStart-(L.landingStart-L.n0)*t:L.n0+(L.landingStart-L.n0)*t;
        const base=upper?h+(E.D8.upperFloor+pose.floorY-L.half)*(i+1)/L.steps:h*(i+1)/L.steps;
        const x=upper?upperInner:u;
        beam(pt(x,base+.02,n),pt(x,base+.95,n),.018);
        for(const offset of [-.075,.075])beam(pt(x,base+.20,n+offset),pt(x,base+.83,n+offset),.014);
        for(const y of [.20,.83])beam(pt(x,base+y,n-.075),pt(x,base+y,n+.075),.014);
      }
      const n=L.n1-.025,mid=(west+upperInner)/2,height=Math.min(2.1,L.half-pose.floorY-.26);
      const P=[pt(mid-.45,0,n),pt(mid+.45,0,n),pt(mid+.45,height,n),pt(mid-.45,height,n)];
      B.mat('sign_thptnq').color(0xffffff);const c=[.73,1.81,.09,.16],U=[[0,1],[1,1],[1,0],[0,0]].map(([a,b])=>[c[0]+c[2]*a,1-(c[1]+c[3]*b)/3]);B.poly(P.slice().reverse(),U.slice().reverse());
    }
  },{footprint:E.S9.poly,steps:L.steps,pitchDeferred:true,newelSize:.14,newelHeight:1.34});
  // Recolour existing tread/riser quads; no extra T1 tessellation or new surface.
  for(const feat of B.nqCampusFeatures.filter(q=>/^S9_(lower|upper|landing)$/.test(q.id)))for(const r of feat.ranges){const b=B.bufs.get(r.key);for(const i of new Set(b.i.slice(r.start,r.start+r.count))){
    const [u,n]=r1UV(f,[b.p[i*3],b.p[i*3+2]]),grey=feat.id==='S9_landing'?n>L.n1-.24||u<L.u0+.34||u>L.u1-.34:feat.id==='S9_lower'?u<L.westFlight+.22:u>(L.u0+L.u1)/2-.34;
    // T0/T1 have no real shadow map; their lower tread value compensates for it.
    const colour=new k.THREE.Color(grey?0xa6a2a1:b.n[i*3+1]>.5?(k.tier>=2?R1_COLOURS.s9Tread:R1_COLOURS.s9TreadLite):R1_COLOURS.s9);for(let c=0;c<3;c++)b.c[i*3+c]=colour.toArray()[c];
  }}
  if(k.tier>=2)splitS9Colours(B,L,pose,k.THREE);
}

// Cut only the S9 finish triangles. T0/T1 retain the original index topology.
function splitS9Colours(B,L,pose,T) {
  const targets=new Set(['S9_lower','S9_upper','S9_landing']),features=B.nqCampusFeatures;
  const red=new T.Color(R1_COLOURS.s9).toArray(),tread=new T.Color(R1_COLOURS.s9Tread).toArray();
  const transfers=new Map();
  const clip=(P,fn,sign)=>{const Q=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],fa=fn(a)*sign,fb=fn(b)*sign;if(fa>=-1e-9)Q.push(a);if(fa*fb<0){const t=fa/(fa-fb);Q.push({p:a.p.map((v,k)=>v+(b.p[k]-v)*t),uv:a.uv.map((v,k)=>v+(b.uv[k]-v)*t),n:a.n});}}return Q;};
  for(const [key,b]of B.bufs){
    const owner=new Map();for(const f of features.filter(f=>targets.has(f.id)))for(const r of f.ranges.filter(r=>r.key===key))for(let j=r.start;j<r.start+r.count;j+=3)owner.set(j,f.id);
    if(!owner.size)continue;const old=b.i,out=[],offsets=new Map();
    for(let j=0;j<old.length;j+=3){offsets.set(j,out.length);const id=owner.get(j);if(!id){out.push(...old.slice(j,j+3));continue;}
      const P=old.slice(j,j+3).map(i=>({p:b.p.slice(i*3,i*3+3),n:b.n.slice(i*3,i*3+3),uv:b.u.slice(i*2,i*2+2)}));
      const uv=a=>r1UV(L.frame,[a.p[0],a.p[2]]),cuts=id==='S9_landing'?[a=>uv(a)[0]-L.u0-.34,a=>uv(a)[0]-L.u1+.34,a=>uv(a)[1]-L.n1+.24]:[a=>uv(a)[0]-(id==='S9_lower'?L.westFlight+.22:(L.u0+L.u1)/2-.34)];
      let pieces=[P];for(const cut of cuts)pieces=pieces.flatMap(P=>{const values=P.map(cut);return Math.min(...values)<-1e-8&&Math.max(...values)>1e-8?[clip(P,cut,1),clip(P,cut,-1)]:[P];});
      for(const polygon of pieces){const U=polygon.map(uv),u=U.reduce((s,p)=>s+p[0]/U.length,0),n=U.reduce((s,p)=>s+p[1]/U.length,0),isGrey=id==='S9_landing'?n>L.n1-.24||u<L.u0+.34||u>L.u1-.34:id==='S9_lower'?u<L.westFlight+.22:u>(L.u0+L.u1)/2-.34;
        if(isGrey){if(!transfers.has(id))transfers.set(id,[]);transfers.get(id).push(polygon);continue;}
        const base=b.p.length/3;for(const v of polygon){b.p.push(...v.p);b.n.push(...v.n);b.u.push(...v.uv);b.c.push(...(v.n[1]>.5?tread:red));if(b.e)b.e.push(0,1);}for(let i=1;i<polygon.length-1;i++)out.push(base,base+i,base+i+1);
      }
    }offsets.set(old.length,out.length);b.i=out;B.tris+=(out.length-old.length)/3;
    for(const f of features)for(const r of f.ranges)if(r.key===key){const start=r.start,end=r.start+r.count;r.start=offsets.get(start);r.count=offsets.get(end)-r.start;}
  }
  // Reuse the existing sign draw call, with no additional strip tessellation.
  const key='sign_thptnq|core',b=B.bufs.get(key),[x,y,w,h]=S9_GRANITE;
  for(const [id,polygons]of transfers){const start=b.i.length;
    for(const polygon of polygons){const U=polygon.map(v=>r1UV(L.frame,[v.p[0],v.p[2]])),u0=Math.min(...U.map(v=>v[0])),u1=Math.max(...U.map(v=>v[0])),N=U.map((v,i)=>v[1]),axis=Math.max(...N)-Math.min(...N)>.01?N:polygon.map(v=>v.p[1]),n0=Math.min(...axis),n1=Math.max(...axis),base=b.p.length/3;
      for(const [i,v]of polygon.entries()){b.p.push(...v.p);b.n.push(...v.n);b.c.push(1,1,1);b.u.push(x+w*(.02+.96*(U[i][0]-u0)/Math.max(.001,u1-u0)),1-(y+h*(.06+.88*(axis[i]-n0)/Math.max(.001,n1-n0)))/3);if(b.e)b.e.push(0,1);}
      for(let i=1;i<polygon.length-1;i++)b.i.push(base,base+i,base+i+1);
      B.tris+=polygon.length-2;
    }
    features.find(f=>f.id===id).ranges.push({key,start,count:b.i.length-start});
  }
}
