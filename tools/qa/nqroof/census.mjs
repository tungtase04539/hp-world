import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
// Usage: node tools/qa/nqroof/census.mjs <output directory> <archived base root>
const out=process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/NQROOF1',base=process.argv[3];
if(!base||!fs.existsSync(base+'/js/lm/thptnq_campus.js'))throw Error('An explicit archived base root is required for a before/after census');
const rows=[];
for(const tier of [0,1,2,3])for(const version of ['base','after']){
  const env={...process.env,HP_TIER:String(tier)};delete env.NODE_TEST_CONTEXT;
  if(version==='base')env.TEST_TARGET_ROOT=base;else delete env.TEST_TARGET_ROOT;
  const code="const p=await import('./tools/qa/nqcampus/probe.mjs');const {createHash}=await import('node:crypto');const b=await p.buildTarget();const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');const physical={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({roofs,...t})=>t),stairs:b.info.campus.stairs};const all={...physical,terraces:b.pend.terraces};console.log(JSON.stringify({...p.summary(b),physicalHash:hash(physical),withRoofVolumesHash:hash(all)}));";
  const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',code],{env,encoding:'utf8',timeout:120000});
  if(r.status!==0)throw Error(r.stdout+r.stderr);rows.push({version,...JSON.parse(r.stdout.trim().split('\n').at(-1))});
}
fs.writeFileSync(out+'/census.json',JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(rows));
