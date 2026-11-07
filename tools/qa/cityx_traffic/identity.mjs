import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {importGraph} from './imports.mjs';
import {sha} from './canonical.mjs';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const before=path.resolve(opt('before','/work/e5-base')),after=path.resolve(opt('after','/work/repo')),out=path.resolve(opt('out','/work/evidence/e5b/identity.json'));
const tiers=opt('tiers','0,1,2,3').split(',').map(Number),seeds=opt('seeds','1,2,3').split(',').map(Number),steps=+opt('steps',3600),dt=+opt('dt',.05);
const directory=out.replace(/\.json$/,'-raw');fs.mkdirSync(directory,{recursive:true});
const script=path.join(after,'tools/qa/cityx_traffic/identity_worker.mjs'),observer=path.join(after,'tools/qa/cityx_traffic/observe.mjs');
const report={before,after,tiers,seeds,steps,dt,pairs:[],pass:false,started:new Date().toISOString()};
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2));save();
try{
 const a=importGraph(before),b=importGraph(after);fs.writeFileSync(path.join(directory,'imports.json.gz'),gzipSync(JSON.stringify({before:a,after:b})));
 assert.deepEqual(b.files,a.files);assert.deepEqual(b.edges,a.edges);assert.deepEqual(b.workers,a.workers);
 const edge=['js/main.js','"./cityx_traffic.js"'];
 const added=b.computed.filter(e=>!a.computed.some(q=>JSON.stringify(q)===JSON.stringify(e)));
 assert.deepEqual(added,[edge]);assert.deepEqual(b.computed.filter(e=>JSON.stringify(e)!==JSON.stringify(edge)),a.computed);
 const source=fs.readFileSync(path.join(after,'js/main.js'),'utf8');assert.match(source,/if \(CITYX_ON\) \{[\s\S]*?if \(cityx\?\.stats\) \{ const result=await \(await import\('\.\/cityx_traffic\.js'\)\)/);
 report.imports={pass:true,staticModules:a.files.length,staticEdges:a.edges.length,computed:a.computed.length,workers:a.workers.length,soleAddedDynamicEdge:edge};save();
 for(const tier of tiers)for(const seed of seeds){
  const row={tier,seed,sides:{},pass:false};report.pairs.push(row);save();const results={};
  for(const [side,root]of [['before',before],['after',after]]){
   const file=path.join(directory,`t${tier}-s${seed}-${side}.json`),command=['--import',path.join(root,'tests/net/register.mjs'),'--import',observer,script,root,file,String(steps),String(dt)];
   const proc=spawnSync(process.execPath,command,{cwd:root,env:{...process.env,HP_TIER:String(tier),E5_SEED:String(seed)},timeout:600000,encoding:'utf8',maxBuffer:2**20});
   fs.writeFileSync(file+'.log',(proc.stdout||'')+(proc.stderr||''));row.sides[side]={command,exit:proc.status,error:proc.error?.message};save();
   assert.equal(proc.status,0,`${side} T${tier} seed${seed}: ${proc.stderr}`);const data=JSON.parse(fs.readFileSync(file));results[side]=data;
   fs.writeFileSync(file+'.gz',gzipSync(fs.readFileSync(file)));fs.unlinkSync(file);assert.equal(data.tier,tier,'effective imported tier');
  }
  const x=results.before,y=results.after;assert.equal(y.roadnetHash,x.roadnetHash);assert.equal(y.graphHash,x.graphHash);assert.equal(y.controlStaticHash,x.controlStaticHash);assert.equal(y.controlFinalHash,x.controlFinalHash);assert.ok(x.prefill>0);
  const first=x.hashes.findIndex((h,i)=>h!==y.hashes[i]);row.firstDivergence=first;row.observations=x.hashes.length;row.rngObservations=x.rng.length;
  row.stateDigest=sha(x.hashes.join(''));row.rngDigest=sha(JSON.stringify(x.rng));row.prefill=x.prefill;
  assert.equal(first,-1,`state divergence T${tier} seed${seed} step${first}`);assert.deepEqual(x.rng,y.rng);row.pass=true;save();
 }
 report.pass=true;
}catch(error){report.error=error.stack;process.exitCode=1;}finally{report.finished=new Date().toISOString();save();console.log(JSON.stringify(report));}
