import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {readTable,loadModule,positionsFor,runPool} from './giao_hang_golden.mjs';

export async function buildPlugins(root){
  const [{portPlugins,portJobContext},{createFoodPlugins},{createFoodCatalog},{createTransportPlugins},{servicePlugins}]=await Promise.all([
    loadModule(root,'js/shared/v2/jobs/port/index.js'),loadModule(root,'js/shared/v2/jobs/food/index.js'),
    loadModule(root,'js/shared/v2/jobs/food/catalog.js'),loadModule(root,'js/shared/v2/jobs/transport/index.js'),loadModule(root,'js/shared/v2/jobs/service/index.js')]);
  const tables=Object.fromEntries(['economy','ranks','jobs','shops','foods','recipes','jobs_food'].map(n=>[n,readTable(root,n)]));
  const tuning={...tables.jobs_food,talk:readTable(root,'jobs_food_talk')};
  const catalog=createFoodCatalog({...tables,details:tuning,soFood:readTable(root,'so/am_thuc')});
  const food=createFoodPlugins({tables,catalog,tuning});if(!Array.isArray(food))throw Error('food_plugin_catalog');
  const port=Object.values(portPlugins).map(p=>({...p,makeTask:(seed,rank,ctx)=>p.makeTask(seed,rank,portJobContext(tables,ctx))}));
  const foods=food.map(p=>({...p,makeTask:(seed,rank,ctx)=>p.makeTask(seed,rank,{...ctx,weather:ctx.weather?.key??ctx.weather?.kind??'clear'})}));
  const transport=createTransportPlugins(readTable(root,'jobs_transport'),{jobs:tables.jobs});
  const services=servicePlugins.map(p=>({...p,makeTask:(seed,rank,ctx)=>{
    const {i1Schedule,...rest}=ctx;
    return p.makeTask(seed,rank,{...rest,nowMs:ctx.nowMs??ctx.now,weather:{...ctx.weather,state:ctx.weather?.kind??'clear',wind:i1Schedule?.wind??0}});
  }}));
  const plugins=[...port,...foods,...transport,...services];
  if(plugins.map(p=>p.id).sort().join('|')!==tables.jobs.rows.filter(r=>!r.seaGated).map(r=>r.id).sort().join('|'))throw Error('plugin_catalog');
  return plugins;
}
export async function sweepEvaluator(root){
  const plugins=new Map((await buildPlugins(root)).map(p=>[p.id,p]));
  return c=>{
    const ctx={position:{x:c.position.x,z:c.position.z},initialObservation:{atMs:0,x:c.position.x,z:c.position.z,v:0,h:0},
      vehicle:{kind:c.kind},weather:{kind:'clear',key:'clear',rain:false},now:1794528000000,gameHour:12,i1Schedule:{wind:0}};
    const started=performance.now(),result=plugins.get(c.job).makeTask(c.seed,c.rank,ctx),ms=performance.now()-started;
    return {...c,code:result.code??'ok',sha256:createHash('sha256').update(JSON.stringify(result)).digest('hex'),ms};
  };
}
export function summarize(rows){
  return Object.fromEntries([...new Set(rows.map(r=>r.job))].sort().map(job=>{
    const cases=rows.filter(r=>r.job===job).sort((a,b)=>a.ms-b.ms);
    return [job,{count:cases.length,maxMs:cases.at(-1).ms,p99Ms:cases[Math.ceil(cases.length*.99)-1].ms,slowest:cases.at(-1).id}];
  }));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),value=k=>args[args.indexOf(k)+1];
  if(!args.includes('--root')||!args.includes('--out'))throw Error('arguments');
  const root=path.resolve(value('--root')),positions=await positionsFor(root),plugins=await buildPlugins(root),table=readTable(root,'jobs_transport');
  const cases=[];
  for(const plugin of plugins)for(const rank of ['hoc_viec','tho','tho_ca','chu']){
    const kinds=table.transportDetails[plugin.id]?.ranks[rank]?.vehicleKinds??['walk'];
    for(const kind of kinds)for(const position of positions)for(const seed of [1,1000])cases.push({id:`${plugin.id}/${position.id}/${rank}/${kind}/${seed}`,job:plugin.id,position,rank,kind,seed});
  }
  let reuse=[];
  if(args.includes('--giao')){
    const golden=JSON.parse(fs.readFileSync(value('--giao'),'utf8'));
    const byId=new Map(golden.rows.map(r=>['giao_hang/'+r.id,r]));
    for(let i=cases.length-1;i>=0;i--)if(byId.has(cases[i].id)){
      const [c]=cases.splice(i,1),r=byId.get(c.id);reuse.push({...c,code:r.code,sha256:r.sha256,ms:r.ms,reused:true});
    }
  }
  const rows=[...reuse,...await runPool(root,cases,args.includes('--jobs')?Number(value('--jobs')):4,'sweep')].sort((a,b)=>a.id<b.id?-1:1);
  const summary=summarize(rows);
  fs.writeFileSync(value('--out'),JSON.stringify({schema:'i1cat.sweep.v1',positions,rows,summary},null,2)+'\n',{flag:'wx'});
  process.stdout.write(JSON.stringify(summary)+'\n');
}
