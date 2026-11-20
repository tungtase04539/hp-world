await import('../../../tests/net/register.mjs');
const {prepare,followMovementRoute,stairRoutes}=await import('../nqcampus/collision_audit.mjs');
const {frame,junctionRoutes}=await import('../nqlink/graph.mjs');
const {basis,at,uv,centre,signedArea}=await import('../../../js/lm/thptnq_geometry.js');
const fs=await import('node:fs');
const path=await import('node:path');
const {pathToFileURL}=await import('node:url');
const {groundPlanner}=await import('../nqcampus/routes.mjs');
const {compactRoute}=await import('../nqcampus/collision_tour.mjs');

export function ownerPassage(ctx){
  const f=frame(ctx.E.D7),S=ctx.E.S2.poly.map(p=>uv(f,p));
  const u0=Math.min(...S.map(p=>p[0])),u1=Math.max(...S.map(p=>p[0]));
  const u=((u0+u1)/2-.08+u1-.12)/2;
  const R=ctx.E.D1.poly,south=(signedArea(R)<0?R:R.slice().reverse()).map((a,i,A)=>basis(a,A[(i+1)%A.length])).sort((a,b)=>b.n[1]-a.n[1])[0];
  const approach=[[4,2],[4.65,2],[5.5,2]].map(([u,v])=>{const [x,z]=at(south,u,v);return {x,z,y:ctx.surfaceY(x,z,2.38)};});
  const points=approach.concat([-11.4,-10.8,-8.8,-7,-4,-1.3].map(v=>{
    const [x,z]=at(f,u,v);return {x,z,y:ctx.surfaceY(x,z,2.38)};
  }));
  return {id:'Y5_WC_S2',kind:'wall passage',expected:'passable',points,width:u1-.12-((u0+u1)/2-.08)};
}

export function openingInventory(ctx){
  const rows=[ownerPassage(ctx)],E=ctx.E,features=ctx.b.info.campus.features;
  const pose=(p,y=2.08)=>({x:p[0],z:p[1],y});
  const route=(id,kind,points,expected='passable',extra={})=>rows.push({id,kind,points,expected,...extra});
  for(const f of features.filter(f=>f.kind==='inward')){
    const b=basis(...f.face),bw=b.L/f.bays;
    const d4=f.id==='D4_east_arcade';
    for(let bay=0;bay<f.bays;bay++){
      const u=(bay+.5)*bw;
      route(f.id+'_ground_'+bay,'veranda arch',[pose(at(b,u,1)),pose(at(b,u,-1.15))],d4?'closed-visible':'passable',d4?{obstacle:'visible W2 perimeter wall beyond the 0.65 m strip'}:{});
      const y=2.08+(E[f.id.replace('_arcade','')]?.upperFloor??4.5);
      route(f.id+'_upper_'+bay,'upper arch with parapet',[pose(at(b,u,-1.15),y),pose(at(b,u,.7),y)],'closed-visible',{obstacle:'rendered veranda parapet / drop'});
      for(const floor of [0,1])if(bay+1<f.bays){
        if(d4&&floor)continue; // The inaccessible upper loggia is checked at both closed ends.
        const h=2.08+(floor?(E[f.id.replace('_arcade','')]?.upperFloor??4.5):0);
        route(f.id+'_corridor_'+floor+'_'+bay,'veranda lane',[pose(at(b,u,-1.4),h),pose(at(b,u+bw,-1.4),h)]);
      }
    }
  }
  // Both ends of D4's private upper loggia must visibly close the whole width.
  const lg=E.D4.loggia;
  for(const [i,j]of [[0,3],[2,1]]){
    const f=basis(lg[i],lg[j]),u=f.L/2;
    route('D4_upper_end_'+i,'private upper loggia',[pose(at(f,u,.8),6.58),pose(at(f,u,-.8),6.58)],'closed-visible',{obstacle:'NQPASS1 upper-loggia end railing',closure:'NQPASS1_D4_end_'+i});
  }
  // The east end of D8 opens into a non-public room shell; D7's east end
  // instead opens onto its veranda and the visible stair enclosure.
  for(const id of ['D7','D8']){
    const q=E[id],R=signedArea(q.poly)<0?q.poly:q.poly.slice().reverse();
    for(let i=0;i<R.length;i++){
      const a=R[i],b=R[(i+1)%R.length],f=basis(a,b),m=centre([a,b]);
      if(!(Math.abs(a[0]-b[0])<5&&m[0]>centre(q.poly)[0]))continue;
      if(id==='D8')route('D8_east_service_arch','service arch',[pose(at(f,2.2,1)),pose(at(f,2.2,-1))],'closed-visible',{obstacle:'NQPASS1 opaque service barrier',closure:'NQPASS1_D8_service_gate'});
      else for(const u of [1.2,1.6,3,5,7,8.5])route('D7_east_'+u,'east loggia / stair shell',[pose(at(f,u,.9)),pose(at(f,u,-.9))],u<2?'passable':'closed-visible',u<2?{}:{obstacle:'visible S8 stair enclosure / stowed side panel'});
    }
  }
  for(const floor of [0,1])for(const r of junctionRoutes(ctx,floor))route(r.id,'junction arch',r.points,'passable',{delegatedEnd:'D6CORE1'});
  for(const r of stairRoutes(ctx).filter(r=>r.id.endsWith('_up')))route(r.id,'stair mouths and flights',r.points);
  for(const t of ctx.b.pend.terraces.filter(t=>['S1','S6','S7','D3_south_steps','detail_Y5_step'].includes(t.id))){
    const f=t.frame,c=Math.cos(f.th),s=Math.sin(f.th),u=(t.u0+t.u1)/2;
    const p=(d,y)=>({x:f.ox+u*c+d*s,z:f.oz-u*s+d*c,y});
    if(t.id==='detail_Y5_step')continue;
    route(t.id,'stage / building steps',[p(t.rows[0].d0-.6,2.08),...t.rows.map(r=>p((r.d0+r.d1)/2,r.y)),p(t.rows.at(-1).d1+.4,t.rows.at(-1).y)]);
  }
  // Gate leaves are open at 65 degrees: the small gates require a bent path.
  for(const g of ctx.SITE.gateWalkways??[])route(g.id,'pedestrian gate',[{...g,y:2.08},{...g.inner,y:2.08}]);
  for(const [id,g]of [['G1',ctx.SITE.gate],['G2',ctx.SITE.sideGate]]){
    const q=E[id],a=q.facing_deg*Math.PI/180,f=basis(q.point,[q.point[0]+Math.cos(a),q.point[1]+Math.sin(a)]);
    const u=uv(f,[g.x,g.z])[0];route(id,'main gate',[pose(at(f,u,-2)),pose(at(f,u,2))]);
  }
  const R=E.D1.poly,south=(signedArea(R)<0?R:R.slice().reverse()).map((a,i,A)=>basis(a,A[(i+1)%A.length])).sort((a,b)=>b.n[1]-a.n[1])[0];
  route('Y5_platform_steps','toilet approach',[pose(at(south,5.5,1),2.08),pose(at(south,4.65,1),2.23),pose(at(south,3.3,1),2.38)]);
  for(const [i,points]of features.find(f=>f.id==='detail_Y5_WC').doorApproaches.entries()){
    const a=points[0],b=points[1],inside=a.map((v,k)=>v-(b[k]-v));
    route('WC_'+i,'toilet door',[...points.slice().reverse(),inside].map(p=>pose(p,2.38)),'closed-visible',{obstacle:'rendered dark panelled door'});
  }
  for(const o of ctx.b.info.campus.openings.filter(o=>o.door)){
    const u=(o.u0+o.u1)/2,y=2.08+o.floor;
    route(o.id,'room / lodge door',[pose(at(o.frame,u,.9),y),pose(at(o.frame,u,-.8),y)],'closed-visible',{obstacle:'opaque room backing / interactive entry',host:o.host});
  }
  // Enumerate every shed bay, both end mouths and the uninterrupted aisle.
  const nf=basis(E.N1.poly[0],E.N1.poly[1]),N=E.N1.poly.map(p=>uv(nf,p)),v0=Math.min(...N.map(p=>p[1])),v1=Math.max(...N.map(p=>p[1]));
  for(let bay=0;bay<8;bay++)route('N1_bay_'+bay,'bike shed bay',[pose(at(nf,(bay+.5)*nf.L/8,v1+.8)),pose(at(nf,(bay+.5)*nf.L/8,(v0+v1)/2))]);
  for(const u of [0,nf.L])route('N1_end_'+(u===0?'east':'west'),'bike shed end',[pose(at(nf,u+(u===0?-.7:.7),(v0+v1)/2)),pose(at(nf,u+(u===0?.7:-.7),(v0+v1)/2))]);
  route('N1_aisle','bike shed aisle',[pose(at(nf,.8,(v0+v1)/2)),pose(at(nf,nf.L-.8,(v0+v1)/2))]);
  // Surveyed block gaps. Plan around visible posts/trees; each resulting
  // segment is independently replayed with the production capsule afterward.
  const groundVolumes=ctx.b.pend.terraces.flatMap(t=>(t.playerSolids??[]).filter(s=>s.y0<=2.11&&s.y1>2.11).map(s=>({ring:s.ring,h:s.y1-2})));
  const planner=groundPlanner({...ctx.b,pend:{...ctx.b.pend,solids:[...ctx.b.pend.solids,...groundVolumes]}}),mid=(a,b)=>a.map((v,k)=>(v+b[k])/2),yard=centre(E.Y1.poly);
  const lane=(id,a,b)=>route(id,'lane between blocks',compactRoute(planner(a,b).map(q=>pose(q))));
  lane('D7_D3_lane',[-216.4,252],[-217.4,241]);
  lane('D1_D7_Y5_lane',[-258,248],[-225,241]);
  lane('D1_D2_Y5_return',[-225,241],[-226,225]);
  const d8east=mid(E.D8.poly[1],E.D8.poly[2]),d4west=mid(E.D4.poly[2],E.D4.poly[3]),gap=mid(d8east,d4west);
  lane('D8_D4_lane',gap,at(nf,nf.L*.1,v1+1));
  lane('D8_N1_lane',at(nf,nf.L*.1,v1+1),at(nf,nf.L*.9,v1+1));
  const west=basis(E.J1.poly[2],E.J1.poly[3]);
  route('west_boundary_J1','narrow boundary slot',[pose(at(west,-1,.35)),pose(at(west,west.L+1,.35))],'closed-visible',{obstacle:'visible boundary masonry pinches the slot below the 0.90 m capsule diameter'});
  lane('west_boundary_J2',[-277,301],[-273.25,322]);
  for(const id of ['S1','S6','S7']){
    const t=ctx.b.pend.terraces.find(t=>t.id===id),f=t.frame,c=Math.cos(f.th),s=Math.sin(f.th),u=(t.u0+t.u1)/2,d=t.rows[0].d0-.8;
    const foot=[f.ox+u*c+d*s,f.oz-u*s+d*c];lane('stage_side_'+id,yard,foot);
  }
  const cf=frame(E.D6);
  for(const floor of [0,1])for(let bay=0;bay<8;bay++){
    const points=[bay+.5,bay+1.5].map(u=>{const p=pose(at(cf,u*cf.L/9,floor?-1.4:1.3),floor?7.08:2.08);if(!floor)p.y=ctx.surfaceY(p.x,p.z,p.y);return p;});
    route('D6_public_'+floor+'_'+bay,'clock public frontage / corridor',points,'passable',{owner:'D6CORE1; observed only'});
  }
  return rows;
}

export function walkOpening(p,row){
  const runs=[];
  for(const direction of ['forward','reverse']){
    const points=direction==='forward'?row.points:row.points.slice().reverse();
    let rescues=0,maxFrameHeight=0,maxFloorError=0;const lc=p.ctx.world.landmarkCollision,original=lc.rescue,update=p.host.update;
    lc.rescue=(...args)=>{const hit=original(...args);if(hit)rescues++;return hit;};
    p.host.update=(...args)=>{const y=p.host.pState.pos.y;update(...args);const q=p.host.pState.pos;maxFrameHeight=Math.max(maxFrameHeight,Math.abs(q.y-y));maxFloorError=Math.max(maxFloorError,Math.abs(q.y-p.ctx.surfaceY(q.x,q.z,q.y)));};
    const longest=Math.max(...points.slice(1).map((q,i)=>Math.hypot(q.x-points[i].x,q.z-points[i].z)));
    let r;try{r=followMovementRoute(p.host,points,{secondsPerLeg:Math.max(5,longest/3+2),tolerance:.075});}finally{lc.rescue=original;p.host.update=update;}
    const target=r.legs.at(-1)?.target??points.at(-1),d=Math.hypot(target.x-r.end.x,target.z-r.end.z)||1;
    const next={x:r.end.x+(target.x-r.end.x)/d*.08,z:r.end.z+(target.z-r.end.z)/d*.08,y:r.end.y};
    const blockers=p.volume.hits(next,.45).map(s=>s.id);
    const floor=p.ctx.surfaceY(next.x,next.z,next.y);
    runs.push({direction,pass:r.pass&&!rescues,rescues,end:r.end,frames:r.frames,maxFrameDistance:r.maxFrameDistance,maxFrameHeight,maxFloorError,blockers,floor});
  }
  const pass=runs.every(r=>r.pass),a=row.points[0],b=row.points.at(-1);
  let visibleObstacle=[.25,.65,1.2,1.7].some(h=>p.ctx.tri.seg(a.x,a.y+h,a.z,b.x,b.y+h,b.z,.01,.01,true,true)>=0);
  if(row.kind==='narrow boundary slot'){
    // A visible wall beside the centre line can exclude a 0.45 m capsule.
    // Probe its body width, rather than mistaking a clear zero-width ray for a lane.
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=a.y+1.2;
    visibleObstacle=Array.from({length:16},(_,i)=>i*Math.PI/8).some(t=>p.ctx.tri.seg(x,y,z,x+Math.sin(t)*.45,y,z+Math.cos(t)*.45,.01,.01,true,true)>=0);
  }
  return {...row,runs,visibleObstacle,state:row.expected==='closed-visible'?(visibleObstacle?'closed-visible':'blocked-invisible'):pass?'passable':runs.some(r=>Math.abs(r.floor-r.end.y)>1.2)?'blocked-height':'blocked-collider'};
}

export async function audit(){
  const p=await prepare(process.cwd());
  return {tier:p.ctx.b.k.tier,sourceSha:p.host.sourceSha,rows:openingInventory(p.ctx).map(r=>walkOpening(p,r)),lot:p.ctx.POLY,elements:p.ctx.E};
}
export function publish(result,out,phase){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,phase+'.json'),JSON.stringify(result,null,2)+'\n');
  const table=['# NQPASS1 '+phase,'','Radius 0.45 m; production updatePlayerOnFoot, tryMove, grounding and collision.','', '| Opening | Kind | State | Forward / reverse | Blockers / visible closure |','| --- | --- | --- | --- | --- |'];
  for(const r of result.rows)table.push(`| ${r.id} | ${r.kind} | ${r.state} | ${r.runs.map(x=>x.pass?'pass':'blocked').join(' / ')} | ${r.obstacle??[...new Set(r.runs.flatMap(x=>x.blockers))].join(', ')} |`);
  fs.writeFileSync(path.join(out,phase+'.md'),table.join('\n')+'\n');
  const P=result.lot,x0=Math.min(...P.map(p=>p[0]))-4,z0=Math.min(...P.map(p=>p[1]))-4,scale=7;
  const xy=p=>`${(p[0]-x0)*scale},${(p[1]-z0)*scale}`;
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="#fffdf5"/>';
  svg+=`<polygon points="${P.map(xy).join(' ')}" fill="none" stroke="#8a8068" stroke-dasharray="5 4"/><text x="650" y="35" font-size="18">NQPASS1 ${phase}</text><text x="650" y="60" font-size="13">253 checks; radius 0.45 m; both directions</text><text x="650" y="80" fill="#dd2020" font-size="13">Red: looks open but blocked</text><text x="650" y="100" fill="#16825e" font-size="13">Green: public route passes</text><text x="650" y="120" fill="#245aba" font-size="13">Blue: visible closure</text>`;
  for(const [id,e]of Object.entries(result.elements).filter(([,e])=>e.poly&&/building|junction|stair|neighbour_house/.test(e.kind)))svg+=`<polygon points="${e.poly.map(xy).join(' ')}" fill="#e7dfc5" stroke="#8a8068"/><text x="${(centre(e.poly)[0]-x0)*scale}" y="${(centre(e.poly)[1]-z0)*scale}" font-size="11">${id}</text>`;
  for(const r of result.rows.filter(r=>r.expected==='passable'||r.closure)){
    const colour=r.state!==r.expected?'#dd2020':r.expected==='passable'?'#16825e':'#245aba';svg+=`<polyline points="${r.points.map(p=>xy([p.x,p.z])).join(' ')}" fill="none" stroke="${colour}" stroke-width="2"/>`;
    if(r.state!==r.expected||r.closure||r.id==='Y5_WC_S2'){const p=r.points[0];svg+=`<circle cx="${(p.x-x0)*scale}" cy="${(p.z-z0)*scale}" r="5" fill="${colour}"/><text x="${(p.x-x0)*scale+6}" y="${(p.z-z0)*scale-6}" fill="${colour}" font-size="11">${r.id}</text>`;}
  }
  fs.writeFileSync(path.join(out,phase+'.svg'),svg+'</svg>');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const r=await audit(),out=process.argv[2]??'E/nqpass',phase=process.argv[3]??'audit';publish(r,out,phase);
  console.log(JSON.stringify({tier:r.tier,rows:r.rows.length,blocked:r.rows.filter(r=>r.expected==='passable'&&r.state!=='passable').map(r=>({id:r.id,runs:r.runs}))}));
}
