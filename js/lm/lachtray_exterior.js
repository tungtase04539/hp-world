// Metre survey frozen in tests/fixtures/ltstadext/survey.json before modelling.
// Geometry is appended to the existing stadium Builder and its five buckets.
const TH = Math.atan2(-.6518,.7586);
const LT = (t,o) => [478+.7586*t+.6518*o,624+.6518*t-.7586*o];
const COURT = [[635.59,742.89],[679.59,695.62],[747.32,751.22],[701.85,802.5]];
const TRACK_INNER = [[712.02,567.38],[790.72,636.14],[794.85,648.94],[795.81,659.8],[794.36,670.17],[790.23,679.33],[781.49,686.33],[772.25,691.4],[761.08,693.56],[752.09,693.56],[742.14,689.46],[666.11,621.67],[660.28,612.02],[656.64,601.64],[656.4,590.54],[659.06,581.38],[662.46,573.66],[670.23,567.38],[682.87,563.52],[695.99,562.8],[705.46,564.25]];
const FIELD = {x:727.33,z:627.805,th:Math.atan2(-67.03,76.78)};
const field = (u,d) => [FIELD.x+Math.cos(FIELD.th)*u+Math.sin(FIELD.th)*d,FIELD.z-Math.sin(FIELD.th)*u+Math.cos(FIELD.th)*d];

export function exteriorPlan() {
  const centre=LT(188,9), gate={centre,rotation:TH,span:26,rise:4,pierHeight:4.6,depth:2.2,
    piers:[-13,13].map(x=>({x,width:2.2,height:4.6,depth:2.2})),
    braces:Array.from({length:8},(_,i)=>({a:-12+i*3,b:-9+i*3})),
    leaves:[-11.4,11.4].map(x=>({x,o:11.9,width:.18,length:4.0,height:3.5}))};
  const facade={assemblyOutward:2.4,supports:Array.from({length:10},(_,i)=>({t:134+i*12,o:85.8,depth:.6,height:14.25})),
    glazing:[140,152,176,188,212,236],open:[164,200,224,248],portico:{along:[128,254],inward:[85.8,88.2],depth:2.4},
    lobby:{t:188,o:86.1,width:6,height:3.3},tunnel:{u:0,d:46,width:5,height:2.8}};
  const c=COURT.reduce((s,p)=>s.map((v,i)=>v+p[i]/4),[0,0]);
  const pitch=COURT.map(p=>p.map((v,i)=>v+(c[i]-v)*.055));
  const netSides=[0,1,2].map(i=>({a:pitch[i],b:pitch[(i+1)%4],height:6}));
  return {schema:1,gate,facade,
    plaza:{along:[150,196],inward:[10.2,79.7],lane:[183.5,192.5],lamps:[[165,39,5.8],[178,68,5.8]],billboards:[[157,57],[173,72]],treeWells:[[158,29],[170,54]]},
    serviceRoad:{along:[128,255],inward:[80,83.6],width:3.6},
    practice:{court:COURT.map(p=>p.slice()),pitch,netSides,poles:[...pitch,pitch[0].map((v,i)=>(v+pitch[1][i])/2),pitch[1].map((v,i)=>(v+pitch[2][i])/2)]},
    track:{inner:TRACK_INNER.map(p=>p.slice()),lanes:4,laneWidth:1.2,lineWidth:.08,decalHeight:.02},
    dugouts:[-23,23].map(u=>({u,d:44,length:10,depth:2.2,height:2.6,alpha:.35})),
    street:{boundary:7.6,road:'unchanged BASE centreline/width/topology'},estimates:['heights','bay spacing','gate rise','facade colours']};
}

export function buildLachTrayExterior(k,B,plan,materials) {
  const parts=[];
  const measure = () => Object.fromEntries([...B.bufs].map(([key,b])=>[key,b.i.length]));
  const part = (id, build) => {
    const start=measure();build();
    const ranges=[];
    for(const [key,b] of B.bufs){const from=start[key]||0;if(b.i.length>from)ranges.push({key,from,to:b.i.length});}
    parts.push({id,ranges});
  };
  const flat = color => B.mat('flat').color(color);
  // Exterior furniture/walls must not inherit the repeating tread-edge glow.
  const concrete = color => B.mat('flat').color(color);
  const palette=materials.palette;
  const atlas = (name,color=0xffffff) => {B.use('stadium_rail',materials.atlas).color(color);return materials.uv(name);};
  const ground=(t,o)=>k.ground(...LT(t,o));
  const local=(t,y,o)=>[t,y,-o];
  const localRect=(t0,t1,o0,o1,y,uv)=>B.quad(local(t0,y,o0),local(t1,y,o0),local(t1,y,o1),local(t0,y,o1),uv);
  const worldRect=(P,y,uv)=>B.quad([P[0][0],y,P[0][1]],[P[3][0],y,P[3][1]],[P[2][0],y,P[2][1]],[P[1][0],y,P[1][1]],uv);
  // Thin physical straps share an opaque atlas texel and are double sided.
  const strap=(a,b,width,color=palette.truss)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L*width/2,ny=dx/L*width/2;
    const uv=atlas('white',color);
    B.quad([a[0]+nx,a[1]+ny,a[2]],[b[0]+nx,b[1]+ny,b[2]],[b[0]-nx,b[1]-ny,b[2]],[a[0]-nx,a[1]-ny,a[2]],uv);
  };
  B.push().translate(478,0,624).rotateY(TH);
  const gate={...plan.gate,text:materials.official}, base=ground(188,9), archY=x=>base+gate.pierHeight+gate.rise*(1-(x/13)**2);
  part('gate.piers',()=>{
    for(const p of gate.piers){
      // A modest tapered stone profile keeps the original footprint and
      // arch spring anchors, with an inset upper edge instead of a plain box.
      const ring=(width,height)=>[[-width/2,-p.depth/2],[width/2,-p.depth/2],[width/2,p.depth/2],[-width/2,p.depth/2]].map(([x,z])=>[188+p.x+x,height,-9+z]);
      const a=ring(p.width,base),b=ring(p.width-.22,base+p.height);
      flat(palette.pier);
      for(const j of k.hi?[0,1,2,3]:[1,2,3]){const n=(j+1)%4;B.quad(a[j],a[n],b[n],b[j]);}
      if(k.hi)B.quad(b[0],b[3],b[2],b[1]);
      const R=[[p.x-1.1,-1.1],[p.x+1.1,-1.1],[p.x+1.1,1.1],[p.x-1.1,1.1]].map(([x,z])=>{
        const c=Math.cos(TH),s=Math.sin(TH);return [gate.centre[0]+x*c+z*s,gate.centre[1]-x*s+z*c];
      });k.solid(R,p.height,{local:false});
    }
  });
  part('gate.arch',()=>{
    const n=k.hi?12:6,points=Array.from({length:n+1},(_,i)=>{const x=-13+26*i/n;return [188+x,archY(x),-9];});
    flat(0xc64535).tube(points,.31,4,{cap:true});
    // Shallow curved lower chord and white triangular braces, unlike the old
    // full semicircle. Both ends land on the retained metre anchors.
    const lower=points.map(p=>[p[0],p[1]-.95,p[2]-.12]);
    for(let i=1;i<lower.length;i++)strap(lower[i-1],lower[i],.12);
  });
  for(let i=0;i<gate.braces.length;i++)part('gate.brace.'+i,()=>{
    const {a,b}=gate.braces[i],m=(a+b)/2;
    strap([188+a,archY(a)-.95,-9.18],[188+m,archY(m)-.12,-9.18],.12);
    strap([188+m,archY(m)-.12,-9.18],[188+b,archY(b)-.95,-9.18],.12);
  });
  part('gate.name',()=>{
    // Widen the sign while retaining both surveyed vertical edges. Extending
    // below them buries the lower witnesses; above them enters the arch.
    const y=base+5.45,uv=atlas('sign');
    B.quad(local(179.6,y,9.45),local(196.4,y,9.45),local(196.4,y+1.12,9.45),local(179.6,y+1.12,9.45),uv);
    for(const t of k.hi?[184,192]:[188])strap(local(t,y+1.1,9.2),local(t,archY(t-188)-.8,9.2),.065,palette.truss);
  });
  for(let i=0;i<gate.leaves.length;i++)part('gate.leaf.'+i,()=>{
    const p=gate.leaves[i],t=188+p.x,y=ground(t,p.o),uv=atlas('rail',2);
    B.quad(local(t,y,p.o-2),local(t,y,p.o+2),local(t,y+p.height,p.o+2),local(t,y+p.height,p.o-2),uv);
    flat(0x8d9a8d).box(t,y+p.height/2,-p.o,.10,p.height,.10,{skip:k.hi?['bottom']:['bottom','top','nz']});
    const c=Math.cos(TH),s=Math.sin(TH),R=[[-p.width/2,-2],[p.width/2,-2],[p.width/2,2],[-p.width/2,2]].map(([x,z])=>{const [X,Z]=LT(t,p.o);return [X+x*c+z*s,Z-x*s+z*c];});
    k.solid(R,p.height,{local:false});
  });
  const plaza=plan.plaza;
  part('plaza.paving',()=>{
    // One .02 m decal layer; the access lane is an opening in this paving.
    for(const [a,b] of [[plaza.along[0],plaza.lane[0]],[plaza.lane[1],plaza.along[1]]]){
      const uv=atlas('paving'),width=(b-a)/33.5;uv[1][0]=uv[2][0]=uv[0][0]+(uv[1][0]-uv[0][0])*width;
      localRect(a,b,...plaza.inward,ground((a+b)/2,45)+.02,uv);
    }
    flat(0x737674);localRect(...plaza.lane,...plaza.inward,ground(188,45)+.02);
    for(const t of plaza.lane){
      if(k.hi)concrete(0xbbb8a9).box(t,ground(t,45)+.08,-45,.18,.16,69,{skip:['bottom']});
      else localRect(t-.09,t+.09,10.5,79.5,ground(t,45)+.16,atlas('white',0xbbb8a9));
    }
  });
  for(let i=0;i<plaza.treeWells.length;i++)part('plaza.treeWell.'+i,()=>{
    const [t,o]=plaza.treeWells[i],y=ground(t,o)+.025;
    // Open well centre; it does not add vegetation or a slab under the tree.
    for(const [dt,doo,sx,sz] of [[-1.1,0,.18,2.4],[1.1,0,.18,2.4],[0,-1.1,2.0,.18],[0,1.1,2.0,.18]]){
      if(k.hi)concrete(0xaaa493).box(t+dt,y+.06,-o-doo,sx,.12,sz,{skip:['bottom']});
      else localRect(t+dt-sx/2,t+dt+sx/2,o+doo-sz/2,o+doo+sz/2,y+.12,atlas('white',0xaaa493));
    }
  });
  for(let i=0;i<plaza.lamps.length;i++)part('plaza.lamp.'+i,()=>{
    const [t,o,h]=plaza.lamps[i],y=ground(t,o);
    if(k.hi){
      // The pole's hidden top is inside the closed housing, not an extra cap.
      flat(0x405a50).box(t,y+h/2,-o,.18,h,.18,{skip:['bottom','top']});
      flat(0xc8cdc3).box(t,y+h,-o,.64,.28,.48);
    }else{
      // Two opaque, double-sided blades retain >= .127 m projected width at
      // every azimuth. The second is a real face at 90 degrees to the first.
      const uv=atlas('white',0x405a50);
      B.quad(local(t-.09,y,o),local(t+.09,y,o),local(t+.09,y+h,o),local(t-.09,y+h,o),uv);
      B.quad(local(t,y,o-.09),local(t,y,o+.09),local(t,y+h,o+.09),local(t,y+h,o-.09),uv);
      // Closed extruded floodlight housing: a rectangular top, rear and
      // sloping lens plus two triangular cheeks. The pole enters its body.
      const a=[local(t-.32,y+h+.14,o-.24),local(t-.32,y+h+.14,o+.24),local(t-.32,y+h-.14,o+.24)];
      const b=a.map(p=>[p[0]+.64,p[1],p[2]]);
      flat(0xc8cdc3).poly(a.slice().reverse()).poly(b);
      for(let j=0;j<3;j++){const n=(j+1)%3;B.quad(a[j],a[n],b[n],b[j]);}
    }
  });
  for(let i=0;i<plaza.billboards.length;i++)part('plaza.billboard.'+i,()=>{
    const [t,o]=plaza.billboards[i],y=ground(t,o);
    for(const u of [-2.5,2.5]){
      if(k.hi)flat(0x7a8584).box(t+u,y+2,-o,.14,4,.14,{skip:['bottom']});
      else strap(local(t+u,y,o),local(t+u,y+4,o),.14,0x7a8584);
    }
    const uv=atlas('billboard');B.quad(local(t-3.5,y+1.7,o),local(t+3.5,y+1.7,o),local(t+3.5,y+5.7,o),local(t-3.5,y+5.7,o),uv);
  });
  part('service.road',()=>{
    const r=plan.serviceRoad;
    flat(0x737574);localRect(...r.along,...r.inward,ground(192,81.8)+.02);
    for(const o of r.inward){
      if(k.hi)concrete(0xb5b2a5).box(191.5,ground(191.5,o)+.09,-o,127,.18,.18,{skip:['bottom']});
      else {const y=ground(191.5,o),uv=atlas('white',0xb5b2a5);localRect(128,255,o-.09,o+.09,y+.18,uv);B.quad(local(128,y,o-.09),local(255,y,o-.09),local(255,y+.18,o-.09),local(128,y+.18,o-.09),uv);}
    }
  });
  const facade=plan.facade;
  const soffitSegments=k.hi?22:2;
  const soffitUnderside=o=>{
    const t=(o-85.65)/3.75*soffitSegments,j=Math.floor(t),f=t-j;
    return -.7*((1-f)*Math.sin(Math.PI*j/soffitSegments)+f*Math.sin(Math.PI*(j+1)/soffitSegments))-.283;
  };
  // Put the portico outside the frozen solid-below terrace footprint. Move
  // its supports, storey lines and glazing together; keep the lobby behind it.
  B.push().translate(0,0,facade.assemblyOutward);
  for(let i=0;i<facade.supports.length;i++)part('facade.V.'+i,()=>{
    const p=facade.supports[i],y=ground(p.t,p.o);
    for(const sign of [-1,1]){
      // Front and outward faces carry the salmon/pale concrete. Reallocate
      // hidden inward faces to the photographed curved soffit return.
      const a=[p.t+sign*.35,y,-p.o],b=[p.t+sign*2.05,y+p.height,-p.o-2.4];
      const points=k.hi?[a,[p.t+sign*1.85,y+p.height-1.2,-p.o-.55],b]:[a,b];
      const rings=points.map(([x,h,z])=>[[x-.52,h,z],[x+.52,h,z],[x,h,z+.6]]);
      for(let j=1;j<rings.length;j++)for(const face of [0,sign<0?2:1]){
        const next=(face+1)%3;flat(face===0?palette.recess:palette.wall).quad(rings[j-1][face],rings[j-1][next],rings[j][next],rings[j][face]);
      }
      // A flat triangular closure meets the continuous soffit. No pointed
      // concave fan is allowed to project above the roof connection.
      flat(palette.wall).poly(rings.at(-1).slice().reverse());
    }
    // One underside strip between adjacent supports. It ends 2.7 m before
    // either support, so emission can never cross a leg or its curved knee.
    const uv=atlas('soffit'),a=y+p.height+soffitUnderside(87),b=y+p.height+soffitUnderside(87.12);
    B.quad(local(p.t+2.7,a,87),local(p.t+2.7,b,87.12),local(p.t+9.3,b,87.12),local(p.t+9.3,a,87),uv);
  });
  part('facade.soffit',()=>{
    // One closed, curved concrete shell joins every V and the backing wall.
    // Each curved strip has explicit rectangular end caps, not a concave fan.
    const n=soffitSegments,y=ground(188,85.8)+14.25;
    const top=Array.from({length:n+1},(_,j)=>[85.65+3.75*j/n,y-.7*Math.sin(Math.PI*j/n)]);
    const a=top.map(([o,h])=>local(128,h,o)),b=top.map(([o,h])=>local(254,h,o));
    const lower=p=>[p[0],p[1]-.28,p[2]],aa=a.map(lower),bb=b.map(lower);
    flat(palette.wall);
    for(let j=0;j<n;j++){
      B.quad(a[j],b[j],b[j+1],a[j+1]);
      B.quad(aa[j],aa[j+1],bb[j+1],bb[j]);
      B.quad(a[j],a[j+1],aa[j+1],aa[j]);
      B.quad(b[j],bb[j],bb[j+1],b[j+1]);
    }
    B.quad(aa[0],bb[0],b[0],a[0]);B.quad(aa[n],a[n],b[n],bb[n]);
  });
  part('facade.floorLines',()=>{
    for(const h of [3.6,7.1,10.6]){
      const y=ground(188,85.8)+h;flat(palette.wall);
      // Full-depth beams pass through the legs and into the glazing plane.
      // Front, underside, top, back and both end returns close each slab.
      if(k.hi){
        const section=[[85.65,y+.08],[85.73,y],[89.4,y],[89.4,y+.28],[85.73,y+.28],[85.65,y+.20]];
        const a=section.map(([o,h])=>local(128,h,o)),b=section.map(([o,h])=>local(254,h,o));
        B.poly(a.slice().reverse()).poly(b);
        for(let j=0;j<a.length;j++){const next=(j+1)%a.length;B.quad(a[j],a[next],b[next],b[j]);}
      }else B.box(191,y+.14,-87.525,126,.28,3.75);
    }
  });
  part('facade.portico',()=>{
    const p=facade.portico,y=ground(190,85.2);
    localRect(...p.along,...p.inward,y+.02,atlas('tile'));
    // Slender continuous fascia and wood-like underside, outside the frozen
    // solid-below terrace boundary. Nothing changes its collision semantics.
    flat(palette.wall).box(191,y+3.6,-87.525,126,.28,3.75,{skip:['bottom']});
    // Downward-facing underside is inset into the solid shell, never a
    // backwards single-sided card exposed as a black unsupported wedge.
    const wood=atlas('wood');
    B.quad(local(128,y+3.46,85.65),local(128,y+3.46,89.4),local(254,y+3.46,89.4),local(254,y+3.46,85.65),wood);
    for(const t of facade.glazing){const uv=atlas('glass');B.quad(local(t-4.8,t===facade.lobby.t?y+3.5:y+.4,88.3),local(t+4.8,t===facade.lobby.t?y+3.5:y+.4,88.3),local(t+4.8,y+10.2,88.3),local(t-4.8,y+10.2,88.3),uv);}
    // Open bays are framed, with no opaque rear card in their openings.
    for(const t of facade.open){
      for(const u of [-4.8,4.8]){
        if(k.hi)concrete(0xe2dfd5).box(t+u,y+1.7,-86.35,.22,3.4,.3,{skip:['bottom']});
        else strap(local(t+u,y,86.2),local(t+u,y+3.4,86.2),.22,0xe2dfd5);
      }
      if(k.hi)concrete(0xe2dfd5).box(t,y+3.4,-86.35,9.8,.22,.3,{skip:['bottom']});
      else strap(local(t-4.9,y+3.4,86.2),local(t+4.9,y+3.4,86.2),.22,0xe2dfd5);
    }
  });
  B.pop();
  part('facade.lobby',()=>{
    const p=facade.lobby,y=ground(p.t,p.o);
    for(const t of [p.t-p.width/2,p.t+p.width/2]){
      if(k.hi)concrete(0xeee8da).box(t,y+p.height/2,-p.o,.2,p.height,.5,{skip:['bottom']});
      else strap(local(t,y,p.o-.25),local(t,y+p.height,p.o-.25),.2,0xeee8da);
    }
    if(k.hi)flat(0xc24b3c).box(p.t,y+p.height,-p.o,p.width+.2,.28,.5,{skip:['bottom']});
    else strap(local(p.t-3.1,y+p.height,p.o-.25),local(p.t+3.1,y+p.height,p.o-.25),.28,0xc24b3c);
    // A visible pale stair recess beside the open lobby. It stays behind the
    // portico, not on its accessible walking line.
    // Sixteen .20 m treads replace eight over-high blocks. Their buried side
    // faces are reallocated to the visible steps, never added to the ledger.
    for(let i=0;i<16;i++){
      const o=86.5+i*.20,h=.20*(i+1),uv=atlas('white',palette.wall);
      localRect(p.t+3.25,p.t+4.75,o-.1,o+.1,y+h,uv);
      B.quad(local(p.t+3.25,y+h-.2,o-.1),local(p.t+4.75,y+h-.2,o-.1),local(p.t+4.75,y+h,o-.1),local(p.t+3.25,y+h,o-.1),uv);
    }
    if(!k.hi){const uv=atlas('door');B.quad(local(189.25,y,89.55),local(190.45,y,89.55),local(190.45,y+2.5,89.55),local(189.25,y+2.5,89.55),uv);}
    localRect(184.9,193,83.5,89.6,y+.025,atlas('tile'));
    localRect(184.9,193,83.5,86.3,y+3.3,atlas('wood'));
    flat(palette.wall).quad(local(184.9,y,89.6),local(193,y,89.6),local(193,y+3.3,89.6),local(184.9,y+3.3,89.6));
    B.quad(local(193,y,83.5),local(193,y,89.6),local(193,y+3.3,89.6),local(193,y+3.3,83.5));
  });
  if(k.hi)part('facade.lobbyCeiling',()=>{
    const y=ground(188,85.5)+3.3;
    for(let j=0;j<4;j++)flat(0xb39b75).box(188,y,-84.25-j*.40,5.8,.12,.10,{skip:['bottom']});
    const uv=atlas('wood');for(const [a,b] of [[184.8,185.1],[190.9,191.2]]){localRect(a,b,84.1,86.3,y-.09,uv);B.quad(local(a,y-.3,84.1),local(b,y-.3,84.1),local(b,y-.09,84.1),local(a,y-.09,84.1),uv);}
    const wood=atlas('wood');B.quad(local(191.2,2,86.3),local(191.2,2,89.6),local(191.2,y,89.6),local(191.2,y,86.3),wood);
    // The lobby return starts behind the inner portico edge. Extending it to
    // 83.5 cut the walking corridor even though no polygon collider did.
    flat(palette.wall).quad(local(184.9,2,85.9),local(184.9,2,89.6),local(184.9,y,89.6),local(184.9,y,85.9));
    const door=atlas('door');B.quad(local(189.25,2,89.55),local(190.45,2,89.55),local(190.45,4.5,89.55),local(189.25,4.5,89.55),door);
    for(const o of [84.3,85.5])localRect(185.3,190.7,o,o+.08,y-.14,atlas('white'));
  });
  B.pop();

  // Court outline is retained verbatim. Its inset becomes a football practice
  // surface by owner fact; no sport-tag, landuse, neighbour or road edits.
  const practice=plan.practice;
  part('practice.pitch',()=>{
    const y=k.ground(...practice.pitch[0])+.02;
    flat(0x69805d);worldRect(practice.pitch,y);
    for(let i=0;i<4;i++){
      const a=practice.pitch[i],b=practice.pitch[(i+1)%4],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),nx=-dz/L*.05,nz=dx/L*.05;
      const uv=atlas('white');B.quad([a[0]+nx,y+.001,a[1]+nz],[b[0]+nx,y+.001,b[1]+nz],[b[0]-nx,y+.001,b[1]-nz],[a[0]-nx,y+.001,a[1]-nz],uv);
    }
  });
  for(let i=0;i<practice.netSides.length;i++)part('practice.net.'+i,()=>{
    const {a,b,height}=practice.netSides[i],y=k.ground(...a),uv=materials.uv('net',Math.hypot(b[0]-a[0],b[1]-a[1])/4);
    B.use('stadium_rail',materials.atlas).color(0xffffff).quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+height,b[1]],[a[0],y+height,a[1]],uv);
  });
  part('practice.poles',()=>{for(const [x,z] of practice.poles){const y=k.ground(x,z);
    if(k.hi)flat(0x637262).box(x,y+3,z,.11,6,.11,{skip:['bottom','top']});
    else{
      const uv=atlas('white',0x637262);
      B.quad([x-.09,y,z],[x+.09,y,z],[x+.09,y+6,z],[x-.09,y+6,z],uv);
      B.quad([x,y,z-.09],[x,y,z+.09],[x,y+6,z+.09],[x,y+6,z-.09],uv);
    }
  }});

  // Four continuous running lanes sit on the existing ground. Their single
  // decal layer has no collision and never repaints the rust-red track.
  part('track.lanes',()=>{
    const P=plan.track.inner,area=P.reduce((sum,p,i)=>{const q=P[(i+1)%P.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
    const edges=P.map((p,i)=>{const q=P[(i+1)%P.length],dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz),sign=Math.sign(area);return {i,L,n:[dz/L*sign,-dx/L*sign]};});
    // Retain every surveyed corner. Reallocate redundant collinear midpoint
    // splits to facade floors/knees, keeping the exact NX142 raw ledger.
    const split=new Set((k.hi?edges.slice().sort((a,b)=>b.L-a.L).slice(0,2):[]).map(e=>e.i));
    for(let lane=0;lane<plan.track.lanes;lane++){
      const offset=.6+lane*plan.track.laneWidth,Q=P.map((p,i)=>{const a=edges[(i+P.length-1)%P.length].n,b=edges[i].n,scale=offset/(1+a[0]*b[0]+a[1]*b[1]);return [p[0]+(a[0]+b[0])*scale,p[1]+(a[1]+b[1])*scale];}),points=[];
      for(let i=0;i<Q.length;i++){points.push(Q[i]);if(split.has(i)){const q=Q[(i+1)%Q.length];points.push(Q[i].map((v,j)=>(v+q[j])/2));}}
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),nx=-dz/L*.04,nz=dx/L*.04,y=2+plan.track.decalHeight;
        const uv=atlas('white');B.quad([a[0]+nx,y,a[1]+nz],[b[0]+nx,y,b[1]+nz],[b[0]-nx,y,b[1]-nz],[a[0]-nx,y,a[1]-nz],uv);
      }
    }
  });
  part('facade.tunnel',()=>{
    const p=facade.tunnel,y=2;
    B.push().translate(FIELD.x,0,FIELD.z).rotateY(FIELD.th);
    for(const u of [-2.65,2.65])concrete(0xe8e3d7).box(p.u+u,y+p.height/2,p.d,.3,p.height,.5,{skip:['bottom','top','pz']});
    flat(0xb84235).box(p.u,y+p.height,p.d,5.6,.3,.5,{skip:['px','nx','pz']});
    flat(0xddd8ca).quad([-2.5,y+p.height-.15,46.25],[2.5,y+p.height-.15,46.25],[2.5,y+p.height-.15,47.2],[-2.5,y+p.height-.15,47.2]);
    B.quad([-2.5,y,46.25],[-2.5,y,47.2],[-2.5,y+p.height-.15,47.2],[-2.5,y+p.height-.15,46.25]);
    flat(0x39403e).quad([-2.5,y,47.2],[2.5,y,47.2],[2.5,y+p.height-.15,47.2],[-2.5,y+p.height-.15,47.2]);
    B.pop();
  });
  for(let cabin=0;cabin<plan.dugouts.length;cabin++)part('dugout.'+cabin,()=>{
    const p=plan.dugouts[cabin],n=k.hi?8:4,y=2,section=[];
    for(let i=0;i<=n;i++){const a=i/n*Math.PI*.6;section.push([p.d+1.1*Math.cos(a),y+.4+2.2*Math.sin(a)]);}
    B.push().translate(FIELD.x,0,FIELD.z).rotateY(FIELD.th);
    for(let j=0;j<n;j++){
      const a=section[j],b=section[j+1],uv=atlas('dugout');
      B.quad([p.u-5,a[1],a[0]],[p.u+5,a[1],a[0]],[p.u+5,b[1],b[0]],[p.u-5,b[1],b[0]],uv);
      for(const u of [-5,5]){
        const uv=atlas('white',0xab4937);
        B.quad([p.u+u-.06,a[1]+.025,a[0]],[p.u+u+.06,a[1]+.025,a[0]],[p.u+u+.06,b[1]+.025,b[0]],[p.u+u-.06,b[1]+.025,b[0]],uv);
      }
    }
    if(!k.hi)flat(0x252b2a).box(p.u,y+.52,p.d+.25,9.4,.18,.5,{skip:['bottom']});
    for(let seat=0;seat<10;seat++){
      const u=p.u-4.3+seat*.95,uv=atlas('chair');
      B.quad([u-.39,y+.58,p.d+.48],[u+.39,y+.58,p.d+.48],[u+.39,y+1.48,p.d+.60],[u-.39,y+1.48,p.d+.60],uv);
      if(k.hi){const pan=atlas('white',0x252b2a);B.quad([u-.39,y+.58,p.d-.12],[u+.39,y+.58,p.d-.12],[u+.39,y+.58,p.d+.48],[u-.39,y+.58,p.d+.48],pan);}
    }
    if(k.hi)flat(0xa84938).box(p.u,y+.16,p.d+.25,9.8,.16,.8,{skip:['bottom','nz','pz']});
    B.pop();
  });
  part('terrace.landing',()=>{
    // A side guard beside the final W aisle, never across its entrance. Both
    // posts land on real frozen treads. A full concrete landing remains a
    // photo-match limitation; a tall freestanding card cannot substitute it.
    const f={x:694.7850000000001,z:664.165,th:-.7189997500868076},u=61.65;
    B.push().translate(f.x,0,f.z).rotateY(f.th);
    flat(0x987647).quad([u,3.9,.6],[u,6.1,3.4],[u+.08,6.1,3.4],[u+.08,3.9,.6]);
    B.quad([u+.08,3.84,.6],[u+.08,3.9,.6],[u+.08,6.1,3.4],[u+.08,6.04,3.4]);
    for(const [d,floor,top]of [[.6,2.8,3.9],[3.4,5,6.1]])B.quad([u,floor,d],[u+.08,floor,d],[u+.08,top,d],[u,top,d]);
    B.pop();
  });
  part('terrace.parapet',()=>{
    // Concrete cheek beneath the existing side guard. Its lower endpoints
    // touch the same frozen treads; it never bridges across the stair aisle.
    const f={x:694.7850000000001,z:664.165,th:-.7189997500868076};
    B.push().translate(f.x,0,f.z).rotateY(f.th);
    const a=[[61.54,2.8,.6],[61.54,5,3.4],[61.54,6.04,3.4],[61.54,3.84,.6]],b=a.map(p=>[61.74,p[1],p[2]]);
    flat(palette.wall).quad(...a.slice().reverse()).quad(...b);
    for(let j=0;j<4;j++){const n=(j+1)%4;B.quad(a[j],b[j],b[n],a[n]);}
    B.pop();
  });
  return {schema:1,parts,gate,facade:plan.facade,practice:plan.practice,track:plan.track,dugouts:plan.dugouts,
    materials:{atlas:'stadium_rail',sign:materials.official,net:'alpha cutout',dugoutAlpha:.35},collision:'two piers and two parked leaves only'};
}
