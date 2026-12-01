await import('./net/register.mjs');
// NQLINK1 owner decision 19/11: connect the right D7/J1 veranda to D6 on both floors.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {audit,junctionRoutes,frame}=await import('../tools/qa/nqlink/graph.mjs');
const {prepare,followMovementRoute}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {ringDist}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {at}=await import('../js/lm/thptnq_geometry.js');
const {Ray,Vector3}=await import('three');
if(!process.env.NQLINK1_CHILD){
 for(const tier of [1,3])test('NQLINK1 production walk graph, tier '+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),NQLINK1_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,[...(process.execArgv.includes('--import')?['--import','./tests/net/register.mjs']:[]),'--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
  console.log(r.stdout);assert.equal(r.status,0,r.stderr+'\n'+r.stdout);
 });
}else{
 const p=await prepare(process.env.TEST_TARGET_ROOT),g=await audit(process.env.TEST_TARGET_ROOT);
 test('Every veranda bay and stair landing is in one bidirectional component on each floor and across floors',()=>{
  console.log('NQLINK1_GRAPH '+JSON.stringify({tier:g.tier,nodes:g.nodes.length,edges:g.edges.length,components:Object.fromEntries(Object.entries(g.components).map(([k,v])=>[k,v.length])),failed:g.edges.filter(e=>!e.pass).map(e=>({a:e.a,b:e.b,runs:e.runs}))}));
  for(const floor of ['ground','upper','all'])assert.equal(g.components[floor].length,1,floor+' components');
  assert.equal(g.rescues,0);assert.ok(g.edges.every(e=>e.pass));
  for(const wing of ['D7','D8'])for(const floor of [1,2])assert.equal(g.nodes.filter(n=>n.id.startsWith(`${wing}_L${floor}_bay`)).length,13);
  for(const stair of ['S2','S8','S9'])assert.equal(g.nodes.filter(n=>n.id.startsWith(stair+'_pose')).length,8);
 });
 test('Both D6 junctions pass in both directions on both floors, including the inner and outer lanes',()=>{
  for(const floor of [0,1])for(const inset of [1.15,1.4,1.65])for(const route of junctionRoutes(p.ctx,floor,inset))for(const reverse of [false,true]){
   const r=followMovementRoute(p.host,reverse?route.points.slice().reverse():route.points,{tolerance:.05});
   assert.ok(r.pass,JSON.stringify({id:route.id,inset,reverse,end:r.end,legs:r.legs}));
  }
 });
 test('The retained end-wall jamb stays solid on both floors, with collision matching the visible opening',()=>{
  const f=frame(p.ctx.E.D7),[x,z]=at(f,-.02,-.3);
  for(const y of [2.08,6.13])assert.ok(p.volume.hits({x,z,y},.45).length,'end jamb '+y);
 });
 test('Both clock approaches use all six treads without a hidden 0.95 m height jump',()=>{
  for(const route of junctionRoutes(p.ctx,1)){
   const ys=[],update=p.host.update;p.host.update=(...args)=>{const r=update(...args);ys.push(p.host.pState.pos.y);return r;};
   try{assert.ok(followMovementRoute(p.host,route.points,{tolerance:.05}).pass,route.id);}finally{p.host.update=update;}
   const t=p.ctx.b.pend.terraces.find(t=>t.id===route.junction+'_A3_steps');assert.equal(t.rows.length,6);
   for(const row of t.rows)assert.ok(ys.some(y=>Math.abs(y-row.y)<1e-5),route.id+' bypassed tread '+row.y);
   assert.ok(Math.max(...ys.slice(1).map((y,i)=>Math.abs(y-ys[i])))<.2,route.id+' jumped a floor edge');
  }
 });
 test('The right upper-floor seam has real support matching rendered floor triangles',()=>{
  const route=junctionRoutes(p.ctx,1)[0],[a,b]=route.points;
  const floors=p.ctx.b.info.campus.features.filter(f=>f.kind==='corridor');
  for(let t=0;t<=1;t+=.005){const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
   assert.ok(Math.abs(p.ctx.surfaceY(x,z,6.13)-6.13)<1e-6,'floor gap '+JSON.stringify({x,z}));
   assert.ok(floors.some(f=>f.ranges.some(r=>{const buf=p.ctx.b.buffers.get(r.key);for(let i=r.start;i<r.start+r.count;i+=3){const P=buf.i.slice(i,i+3).map(i=>buf.p.slice(i*3,i*3+3));if(P.every(p=>Math.abs(p[1]-6.13)<1e-5)&&ringDist([x,z],P.map(p=>[p[0],p[2]]))<=1e-6)return true;}return false;})),'missing rendered floor '+JSON.stringify({x,z}));
  }
 });
 test('Both connector parapets are visible from the upper walkway with front-face rendering',()=>{
  const hit=new Vector3();
  for(const id of ['J1','J2']){
   const f=frame(p.ctx.E[id]),feature=p.ctx.b.info.campus.features.find(q=>q.id===id+'_arcade');
   for(const fraction of [.25,.75]){
    const [x,z]=at(f,f.L*fraction,-1.4),ray=new Ray(new Vector3(x,6.65,z),new Vector3(f.n[0],0,f.n[1]));let seen=false;
    for(const r of feature.ranges){const b=p.ctx.b.buffers.get(r.key);
     for(let i=r.start;i<r.start+r.count;i+=3){const tri=b.i.slice(i,i+3).map(j=>new Vector3(...b.p.slice(j*3,j*3+3)));
      if(ray.intersectTriangle(...tri,true,hit)&&hit.distanceTo(ray.origin)<1.5)seen=true;
     }
    }
    assert.ok(seen,id+' inward parapet bay '+fraction);
   }
  }
 });
}
