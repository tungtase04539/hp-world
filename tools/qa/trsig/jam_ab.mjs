// Runs the frozen observer unchanged; exit 1 from --assert is recorded, not suppressed.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const argv=process.argv.slice(2),opt=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
const root=fileURLToPath(new URL('../../../',import.meta.url));
const out=path.resolve(opt('out',process.env.OUT||'jobs-out/TRSIG'));
const base=path.resolve(opt('base',path.join(out,'basewt'))),jobs=Math.min(8,Math.max(1,+opt('jobs',4)));
const deadline=path.join(out,'deadline.mjs');
fs.mkdirSync(path.join(out,'jams'),{recursive:true});
const centers=opt('centers','-5,72;150,-455;260,450;0,0').split(';');
const numbers=(key,fallback)=>opt(key,fallback).split(',').map(n=>n.trim()?Number(n):NaN);
const tiers=numbers('tiers','1,3'),seeds=numbers('seeds','1,2,3'),durations=numbers('minutes','15,30');
if(centers.some(c=>c.split(',').length!==2||c.split(',').some(n=>!n.trim()||!Number.isFinite(+n)))||
  tiers.some(t=>![1,3].includes(t))||seeds.some(s=>!Number.isSafeInteger(s)||s<0)||
  durations.some(m=>!Number.isSafeInteger(m)||m<1)||
  centers.includes('0,0')&&!durations.includes(15))throw Error('invalid jam matrix (0,0 requires 15 minutes)');
const cells=[];
for(let c=0;c<centers.length;c++)for(const tier of tiers)for(const seed of seeds)for(const minutes of centers[c]==='0,0'?durations.filter(m=>m===15):durations)for(const version of ['base','final'])
  cells.push({c,center:centers[c],tier,seed,minutes,version});
let finished=0;
const sourceFiles=['traffic.js','traffic_control.js','traffic_rules.js','signal_plan.js','traffic_path.js','roadgraph.js','roadnet.js','traffic_movements.js','traffic_boxes.js','traffic_lanes.js','signal_corridors.js','xsection.js','mapdata.js','roadmarks.js'];
const hashes=dir=>Object.fromEntries(sourceFiles.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(dir,'js',f))).digest('hex')]));
const expected={base:hashes(base),final:hashes(root)};
async function run(cell){
  const label=`${cell.version}_c${cell.c}_t${cell.tier}_s${cell.seed}_m${cell.minutes}`;
  const dest=path.join(out,'jams',label+'.json');cell.file=path.relative(out,dest);
  if(fs.existsSync(dest)){
    try{const data=JSON.parse(fs.readFileSync(dest));if(JSON.stringify(data.sourceHashes)===JSON.stringify(expected[cell.version])&&
      data.seed===cell.seed&&data.results[0].tier===cell.tier&&data.results[0].minutes===cell.minutes&&
      data.results[0].center.join(',')===cell.center&&(!argv.includes('--junctions')||data.results[0].junctionDetail)){
      cell.exitCode=data.acceptance.pass?0:1;cell.reused=true;finished++;return;}}catch{}
  }
  const stdout=fs.openSync(dest+'.stdout','w'),stderr=fs.openSync(dest+'.log','w');
  const args=[deadline,'600',process.execPath,'--import','./tests/net/register.mjs','tools/qa/traffic_jam_metrics.mjs',
    '--minutes',String(cell.minutes),'--centers',cell.center,'--seed',String(cell.seed),'--assert','--out',dest,
    ...(argv.includes('--junctions')?['--junctions']:[])];
  cell.exitCode=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,args,{cwd:root,env:{...process.env,ROOT:cell.version==='base'?base:root,HP_TIER:String(cell.tier)},stdio:['ignore',stdout,stderr]});
    child.on('error',reject);child.on('exit',code=>resolve(code));
  });
  fs.closeSync(stdout);fs.closeSync(stderr);
  if(![0,1].includes(cell.exitCode)||!fs.existsSync(dest))throw Error(`jam cell failed to measure: ${label} exit=${cell.exitCode}`);
  console.log(`TRSIG_JAM ${++finished}/${cells.length} ${label} assert_exit=${cell.exitCode}`);
}
let cursor=0;
await Promise.all(Array.from({length:jobs},async()=>{while(cursor<cells.length)await run(cells[cursor++]);}));
const read=cell=>JSON.parse(fs.readFileSync(path.join(out,cell.file)));
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,sum=a=>a.reduce((s,v)=>s+v,0);
const scalar=r=>({cross:r.crossTotal,stoppedShare:mean(r.globalMetrics.stoppedByMinute)/(r.fleet.bikes+r.fleet.cars),stuck:r.stuck60.total,over150:r.stuck60.over150,waitMean:r.waitAtLightAll.mean,waitP90:r.waitAtLightAll.p90});
const rows=[];
for(let c=0;c<centers.length;c++)for(const tier of tiers)for(const minutes of centers[c]==='0,0'?durations.filter(m=>m===15):durations){
  const matched=cells.filter(x=>x.c===c&&x.tier===tier&&x.minutes===minutes),reports={};
  for(const version of ['base','final'])reports[version]=matched.filter(x=>x.version===version).sort((a,b)=>a.seed-b.seed).map(read);
  const aggregate=rs=>{const a=rs.map(r=>scalar(r.results[0]));return Object.fromEntries(Object.keys(a[0]).map(k=>[k,(k==='stuck'||k==='over150'?sum:mean)(a.map(x=>x[k]))]));};
  const b=aggregate(reports.base),f=aggregate(reports.final),gates={
    cross:f.cross>=.95*b.cross,stoppedShare:f.stoppedShare<=b.stoppedShare+.01,
    stuck:f.stuck<=b.stuck+1,over150:f.over150<=b.over150+1,waitMean:f.waitMean<=b.waitMean+3,waitP90:f.waitP90<=b.waitP90+5,
  };
  if(centers[c]==='0,0')for(const key of ['cross','stoppedShare','stuck','over150'])delete gates[key]; // Opera: D5 only.
  const newSafety=[];
  for(let seed=0;seed<reports.final.length;seed++){
    const before=reports.base[seed].acceptance.failures.filter(x=>/^S\d/.test(x)),after=reports.final[seed].acceptance.failures.filter(x=>/^S\d/.test(x));
    for(const failure of after)if(!before.includes(failure))newSafety.push({seed:reports.final[seed].seed,failure});
    const measured=reports.final[seed];
    if(measured.summary.heads.disagreeFrac)newSafety.push({seed:measured.seed,failure:'S4 new heads disagree'});
    for(const j of measured.results[0].junctions)if([[41,59],[-39.2,-4.2],[36.3,-101.9]].some(([x,z])=>Math.hypot(j.x-x,j.z-z)<3)&&j.conflictingGreenS)
      newSafety.push({seed:measured.seed,failure:`S1 new junction ${j.id}`});
  }
  gates.safetySubset=newSafety.length===0;
  rows.push({center:centers[c],tier,minutes,base:b,final:f,gates,newSafety,pass:Object.values(gates).every(Boolean)});
}
const result={observer:'tools/qa/traffic_jam_metrics.mjs unchanged, --assert',jobs,sourceHashes:expected,cells,rows,pass:rows.every(r=>r.pass),timing:fs.existsSync(path.join(out,'timing.json'))?JSON.parse(fs.readFileSync(path.join(out,'timing.json'))).results[0].wallS:null};
fs.writeFileSync(path.join(out,'ab.json'),JSON.stringify(result,null,2)+'\n');
console.log(`TRSIG_AB ${result.pass?'PASS':'FAIL'} rows=${rows.length} cells=${cells.length}`);
if(!result.pass)process.exitCode=1;
