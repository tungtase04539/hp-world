await import('../../../tests/net/register.mjs');
const {prepare,followMovementRoute,stairRoutes}=await import('../nqcampus/collision_audit.mjs');
const {frame,junctionRoutes}=await import('../nqlink/graph.mjs');
const {basis,at,uv,centre,signedArea}=await import('../../../js/lm/thptnq_geometry.js');
const fs=await import('node:fs');
const path=await import('node:path');
const {pathToFileURL}=await import('node:url');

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
    for(let bay=0;bay<f.bays;bay++){
      const u=(bay+.5)*bw;
      route(f.id+'_ground_'+bay,'veranda arch',[pose(at(b,u,1)),pose(at(b,u,-1.15))]);
      const y=2.08+(E[f.id.replace('_arcade','')]?.upperFloor??4.5);
      route(f.id+'_upper_'+bay,'upper arch with parapet',[pose(at(b,u,-1.15),y),pose(at(b,u,.7),y)],'closed-visible',{obstacle:'rendered veranda parapet / drop'});
      for(const floor of [0,1])if(bay+1<f.bays){
        const h=2.08+(floor?(E[f.id.replace('_arcade','')]?.upperFloor??4.5):0);
        route(f.id+'_corridor_'+floor+'_'+bay,'veranda lane',[pose(at(b,u,-1.4),h),pose(at(b,u+bw,-1.4),h)]);
      }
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
    const q=E[id],f=basis(q.line?.[0]??q.poly[0],q.line?.[1]??q.poly[1]);
    const u=uv(f,[g.x,g.z])[0];route(id,'main gate',[pose(at(f,u,-2)),pose(at(f,u,2))]);
  }
  const R=E.D1.poly,south=(signedArea(R)<0?R:R.slice().reverse()).map((a,i,A)=>basis(a,A[(i+1)%A.length])).sort((a,b)=>b.n[1]-a.n[1])[0];
  route('Y5_platform_steps','toilet approach',[pose(at(south,5.5,1),2.08),pose(at(south,4.65,1),2.23),pose(at(south,3.3,1),2.38)]);
  for(const [i,points]of features.find(f=>f.id==='detail_Y5_WC').doorApproaches.entries()){
    route('WC_'+i,'toilet door',points.slice().reverse().map(p=>pose(p,2.38)),'closed-visible',{obstacle:'rendered dark panelled door'});
  }
  for(const o of ctx.b.info.campus.openings.filter(o=>o.door)){
    const u=(o.u0+o.u1)/2,y=2.08+o.floor;
    route(o.id,'room / lodge door',[pose(at(o.frame,u,.9),y),pose(at(o.frame,u,-.8),y)],'closed-visible',{obstacle:'opaque room backing / interactive entry',host:o.host});
  }
  return rows;
}

export function walkOpening(p,row){
  const runs=[];
  for(const direction of ['forward','reverse']){
    const points=direction==='forward'?row.points:row.points.slice().reverse();
    let rescues=0;const lc=p.ctx.world.landmarkCollision,original=lc.rescue;
    lc.rescue=(...args)=>{const hit=original(...args);if(hit)rescues++;return hit;};
    let r;try{r=followMovementRoute(p.host,points,{secondsPerLeg:5,tolerance:.075});}finally{lc.rescue=original;}
    const target=r.legs.at(-1)?.target??points.at(-1),d=Math.hypot(target.x-r.end.x,target.z-r.end.z)||1;
    const next={x:r.end.x+(target.x-r.end.x)/d*.08,z:r.end.z+(target.z-r.end.z)/d*.08,y:r.end.y};
    const blockers=p.volume.hits(next,.45).map(s=>s.id);
    const floor=p.ctx.surfaceY(next.x,next.z,next.y);
    runs.push({direction,pass:r.pass&&!rescues,rescues,end:r.end,frames:r.frames,maxFrameDistance:r.maxFrameDistance,blockers,floor});
  }
  const pass=runs.every(r=>r.pass);
  return {...row,runs,state:row.expected==='closed-visible'?'closed-visible':pass?'passable':runs.some(r=>Math.abs(r.floor-r.end.y)>1.2)?'blocked-height':'blocked-collider'};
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
  for(const [id,e]of Object.entries(result.elements).filter(([,e])=>e.poly&&/building|junction|stair|neighbour_house/.test(e.kind)))svg+=`<polygon points="${e.poly.map(xy).join(' ')}" fill="#e7dfc5" stroke="#8a8068"/><text x="${(centre(e.poly)[0]-x0)*scale}" y="${(centre(e.poly)[1]-z0)*scale}" font-size="11">${id}</text>`;
  for(const r of result.rows.filter(r=>r.expected==='passable')){
    const colour=r.state==='passable'?'#16825e':'#dd2020';svg+=`<polyline points="${r.points.map(p=>xy([p.x,p.z])).join(' ')}" fill="none" stroke="${colour}" stroke-width="2"/>`;
    if(r.state!=='passable'){const p=r.points[0];svg+=`<circle cx="${(p.x-x0)*scale}" cy="${(p.z-z0)*scale}" r="5" fill="${colour}"/>`;}
  }
  fs.writeFileSync(path.join(out,phase+'.svg'),svg+'</svg>');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const r=await audit(),out=process.argv[2]??'E/nqpass',phase=process.argv[3]??'audit';publish(r,out,phase);
  console.log(JSON.stringify({tier:r.tier,rows:r.rows.length,blocked:r.rows.filter(r=>r.expected==='passable'&&r.state!=='passable').map(r=>({id:r.id,runs:r.runs}))}));
}
