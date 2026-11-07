// Boot, lifecycle, rollback and shared-budget gate.  The parent deliberately
// starts a fresh process for every tier/NPC4 combination because TIER is a
// module constant selected at import time.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const argv=process.argv.slice(2), opt=(k,d)=>{const i=argv.indexOf(`--${k}`);return i<0?d:argv[i+1];};
const worker=argv.includes('--worker'), tier=Number(opt('tier',1)), npc4=opt('npc4','0')==='1';
const out=path.resolve(opt('out','/work/evidence/e5b/gates.json'));

if(worker){
  const {Scene,PerspectiveCamera}=await import('three');
  const {gunzipSync}=await import('node:zlib');
  const {coreWorld}=await import('./world.mjs');
  const {createTraffic}=await import('../../../js/traffic.js');
  const {TIER}=await import('../../../js/device.js');
  const {setTrafficClock}=await import('../../../js/traffic_rules.js');
  const {installCityxTraffic,CITYX_TRAFFIC_BUDGETS}=await import('../../../js/cityx_traffic.js');
  const packed=fs.readFileSync('content/cityx/traffic.json.gz'), inflated=gunzipSync(packed);
  const data=JSON.parse(inflated), budget=CITYX_TRAFFIC_BUDGETS[tier];
  const world=coreWorld(),scene=new Scene();
  const walkCap=npc4?Math.floor(budget.walkers*.6):undefined;
  const traffic=createTraffic(scene,world,{riderSkin:npc4,walkCap});
  const fleetMeshes=scene.children.filter(m=>m.name.startsWith('traffic_'));
  const fleetBaseline=fleetMeshes.map(m=>({name:m.name,capacity:m.instanceMatrix.data?.count??m.instanceMatrix.count}));
  const agents=traffic.agents, ids=agents.map(a=>a.audioId), poses=agents.map(a=>[a.x,a.y,a.z,a.h,a.latCur,a.lat01]);
  const seed=traffic.__e5Observe().seed, graph=traffic.graph, control=traffic.junctionControl;
  let disposed=false;
  const cityx={stats:()=>({keys:Object.keys(data.cellEdges),retiringKeys:[],disposed}),collide(){},dispose(){disposed=true;}};
  const result=await installCityxTraffic({scene,world,traffic,cityx,tier,fetchImpl:async()=>new Response(inflated)});
  const stats=result.stats();
  const active=stats.active||{}, retiring=stats.retiring||{};
  const total=Object.fromEntries(['bike','car','walk'].map(k=>[k,(active[k]||0)+(retiring[k]||0)]));
  const budgetOk=total.bike<=budget.bikes&&total.car<=budget.cars&&total.bike+total.car<=budget.vehicles&&total.walk<=budget.walkers&&(!walkCap||total.walk<=walkCap);
  const identityOk=ids.length>0&&JSON.stringify(ids)===JSON.stringify(agents.map(a=>a.audioId))&&JSON.stringify(poses)===JSON.stringify(agents.map(a=>[a.x,a.y,a.z,a.h,a.latCur,a.lat01]))&&seed===traffic.__e5Observe().seed;
  const publicReferencesOk=traffic.graph!==graph&&traffic.junctionControl!==control&&traffic.agents===agents;
  const camera=new PerspectiveCamera(55,16/9,.1,2000),player={x:-5,y:100,z:72};
  camera.position.set(-5,8.5,84);camera.lookAt(-5,4,72);camera.updateMatrixWorld();
  let now=0;setTrafficClock(()=>now*1000);
  const rendered=[];
  for(let frame=0;frame<60;frame++){
    now=frame*.05;traffic.update(.05,now,player,camera.position,camera);
    if(frame%10===0)rendered.push({frame,stats:result.stats(),meshes:fleetMeshes.map(m=>({name:m.name,count:m.count,visible:m.visible}))});
  }
  const actualNonemptyOk=rendered.every(r=>r.stats.nonemptyFleetCalls>0&&r.stats.nonemptyFleetCalls<=fleetBaseline.length&&r.stats.signalCalls<=2);
  const allocationOk=fleetBaseline.length===(npc4?17:13)&&fleetMeshes.every(m=>scene.children.includes(m))&&scene.children.filter(m=>m.name.startsWith('traffic_')).length===fleetBaseline.length;
  const runtimeBudgetOk=rendered.every(({stats:s})=>{
    const n=k=>(s.active[k]||0)+(s.retiring[k]||0);
    return n('bike')<=budget.bikes&&n('car')<=budget.cars&&n('bike')+n('car')<=budget.vehicles&&n('walk')<=(walkCap??budget.walkers);
  });
  const installOk=TIER===tier&&result.enabled&&identityOk&&publicReferencesOk&&budgetOk&&runtimeBudgetOk&&actualNonemptyOk&&allocationOk&&stats.addedFleetGroups===0&&stats.signalCalls<=2;
  const installedState={enabled:result.enabled,reason:result.reason};result.dispose();

  // Inject a late remap failure after capturing the real prefill.  The
  // failed stage must leave the live graph/controller/array and injected
  // population state untouched.
  const badWorld=coreWorld(),badScene=new Scene(),badTraffic=createTraffic(badScene,badWorld);
  const badAgents=badTraffic.agents,badGraph=badTraffic.graph,badControl=badTraffic.junctionControl;
  const badBefore=badAgents.map(a=>[a.audioId,a.e,a.dir,a.s,a.x,a.y,a.z]);
  badAgents[Math.min(1,badAgents.length-1)].e=badGraph.edges.length+7;
  const badAfterInput=badAgents.map(a=>[a.audioId,a.e,a.dir,a.s,a.x,a.y,a.z]);
  const badCityx={stats:()=>({keys:Object.keys(data.cellEdges),retiringKeys:[]}),dispose(){}};
  const failed=await installCityxTraffic({scene:badScene,world:badWorld,traffic:badTraffic,cityx:badCityx,tier,fetchImpl:async()=>new Response(inflated)});
  const rollbackOk=!failed.enabled&&badTraffic.graph===badGraph&&badTraffic.junctionControl===badControl&&badTraffic.agents===badAgents&&JSON.stringify(badAgents.map(a=>[a.audioId,a.e,a.dir,a.s,a.x,a.y,a.z]))===JSON.stringify(badAfterInput);
  const row={tier,actualTier:TIER,npc4,result:installedState,prefill:ids.length,identityOk,publicReferencesOk,budgetOk,runtimeBudgetOk,actualNonemptyOk,allocationOk,fleetBaseline,rendered:rendered.map(r=>({frame:r.frame,active:r.stats.active,retiring:r.stats.retiring,nonempty:r.stats.nonemptyFleetCalls,signalCalls:r.stats.signalCalls,meshes:r.meshes})),total,budget,walkCap,rollbackOk,rollbackInputChanged:JSON.stringify(badBefore)!==JSON.stringify(badAfterInput),rollbackReason:failed.reason,stats:{active:stats.active,retiring:stats.retiring,signals:stats.signals,visibleSignals:stats.visibleSignals,signalCalls:stats.signalCalls,allocated:stats.fleetAllocatedCalls,nonempty:stats.nonemptyFleetCalls,addedFleetGroups:stats.addedFleetGroups},pass:installOk&&rollbackOk};
  process.stdout.write(JSON.stringify(row));
  if(!row.pass)process.exitCode=1;
}else{
  const rows=[];
  for(const t of [0,1,2,3])for(const n of [0,1]){
    const child=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--import','./tools/qa/cityx_traffic/observe.mjs',import.meta.filename,'--worker','--tier',String(t),'--npc4',String(n)],{cwd:process.cwd(),env:{...process.env,HP_TIER:String(t)},encoding:'utf8',timeout:180000,maxBuffer:2*1024*1024});
    let data=null;try{const lines=child.stdout.trim().split(/\r?\n/).filter(Boolean);data=JSON.parse(lines.at(-1)||'null')}catch{}
    rows.push({tier:t,npc4:!!n,exit:child.status,stderr:child.stderr,data});
  }
  const report={sourceSha:createHash('sha256').update(fs.readFileSync('content/cityx/traffic.json.gz')).digest('hex'),rows,pass:rows.length===8&&rows.every(r=>r.exit===0&&r.data?.pass)};
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));
  console.log(JSON.stringify({pass:report.pass,rows:rows.map(r=>({tier:r.tier,npc4:r.npc4,exit:r.exit,pass:r.data?.pass}))}));
  if(!report.pass)process.exitCode=1;
}
