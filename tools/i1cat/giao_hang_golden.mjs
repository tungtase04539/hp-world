import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {fork} from 'node:child_process';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';

export const pairs = [['hoc_viec','walk'],['hoc_viec','bike'],['tho','motorbike'],['tho_ca','motorbike']];
export const readTable = (root, name) => JSON.parse(fs.readFileSync(path.join(root,'content/v2',name+'.json'),'utf8'));
export const loadModule = (root, file) => import(pathToFileURL(path.join(root,file)).href);
export async function positionsFor(root) {
  const table=readTable(root,'jobs_transport');
  const {nearestTransportAccess}=await loadModule(root,'js/shared/v2/jobs/transport/index.js');
  const fronts=table.anchors.fronts.filter(f=>f.selectable&&f.address?.fictional&&f.door&&f.access).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const positions=[{id:'repro',x:-870.23,z:119.39}];
  for(let i=0;i<12;i++){
    const f=fronts[Math.floor(i*fronts.length/12)];
    positions.push({id:'front'+i,frontId:f.id,x:f.access.x,z:f.access.z});
  }
  for(let i=0;i<3;i++){
    const f=fronts[Math.floor(i*fronts.length/3)];
    positions.push({id:'near'+i,frontId:f.id,x:f.access.x,z:f.access.z+i+1});
  }
  const xs=fronts.map(f=>f.access.x),zs=fronts.map(f=>f.access.z);
  const bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
  for(let x=0;x<7;x++)for(let z=0;z<7;z++){
    const a=nearestTransportAccess(table,{x:bounds[0]+x*(bounds[1]-bounds[0])/6,z:bounds[2]+z*(bounds[3]-bounds[2])/6},'motorbike');
    const offset=(x+z)%5;
    positions.push({id:`grid${x}.${z}`,x:a.x+offset*.6,z:a.z+offset*.8});
  }
  // The named groups above total 65. Seven deterministic roadside controls
  // complete the requested 72, including the laptop's fast control position.
  positions.push({id:'control',x:126,z:119});
  for(let i=0;i<6;i++){
    const f=fronts[Math.floor((i+.5)*fronts.length/6)];
    positions.push({id:'edge'+i,frontId:f.id,x:f.access.x+4,z:f.access.z});
  }
  if(positions.length!==72)throw Error('corpus_positions');
  return positions;
}
export const casesFor = positions => positions.flatMap(position=>pairs.flatMap(([rank,kind])=>[1,1000].map(seed=>({id:`${position.id}/${rank}/${kind}/${seed}`,position,rank,kind,seed}))));
export async function deliveryEvaluator(root){
  const {createTransportPlugins}=await loadModule(root,'js/shared/v2/jobs/transport/index.js');
  const plugin=createTransportPlugins(readTable(root,'jobs_transport'),{jobs:readTable(root,'jobs')}).find(p=>p.id==='giao_hang');
  return c=>{
    const started=performance.now();
    const result=plugin.makeTask(c.seed,c.rank,{initialObservation:{atMs:0,x:c.position.x,z:c.position.z,v:0,h:0},vehicle:{kind:c.kind},weather:{rain:false}});
    const ms=performance.now()-started;
    return {...c,sha256:createHash('sha256').update(JSON.stringify(result)).digest('hex'),code:result.code??'ok',ms};
  };
}
export async function runPool(root,cases,jobs=4,mode='delivery'){
  let next=0,completed=0;const rows=new Array(cases.length),children=[];
  return new Promise((resolve,reject)=>{
    let failed=false;
    const fail=e=>{if(failed)return;failed=true;for(const c of children)c.disconnect();reject(e);};
    for(let j=0;j<Math.min(jobs,cases.length);j++){
      const child=fork(fileURLToPath(new URL('./worker.mjs',import.meta.url)),[root,mode],{stdio:['ignore','ignore','inherit','ipc']});children.push(child);
      const send=()=>{if(next<cases.length){const index=next++;child.send({index,c:cases[index]});}else child.disconnect();};
      child.on('message',m=>{
        if(m.ready){send();return;}
        if(m.error){fail(Error(m.error));return;}
        rows[m.index]=m.row;completed++;
        if(completed%32===0||completed===cases.length)process.stderr.write(`I1CAT ${mode} ${completed}/${cases.length}\n`);
        send();if(completed===cases.length)resolve(rows);
      });
      child.on('error',fail);child.on('exit',code=>{if(code&&completed<cases.length)fail(Error('corpus_child_exit_'+code));});
    }
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),value=k=>args[args.indexOf(k)+1];
  const root=path.resolve(value('--root')),out=value('--out'),jobs=args.includes('--jobs')?Number(value('--jobs')):4;
  if(!args.includes('--root')||!args.includes('--out')||!Number.isInteger(jobs)||jobs<1||jobs>8)throw Error('arguments');
  const positions=await positionsFor(root),rows=await runPool(root,casesFor(positions),jobs);
  fs.writeFileSync(out,JSON.stringify({schema:'i1cat.golden.v1',positions,rows},null,2)+'\n',{flag:'wx'});
  process.stdout.write(JSON.stringify({cases:rows.length,maxMs:Math.max(...rows.map(r=>r.ms)),repro:rows.find(r=>r.id==='repro/hoc_viec/walk/1')})+'\n');
}
