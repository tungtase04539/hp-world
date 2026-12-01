import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const survey=JSON.parse(fs.readFileSync('E/traffic-after.json','utf8')),junctions=new Map();
for(const result of survey.results)for(const j of result.junctionDetail.junctions){
 const key=j.x+','+j.z,previous=junctions.get(key);
 if(!previous||j.physicalCrossings>previous.physicalCrossings)junctions.set(key,{x:j.x,z:j.z,physicalCrossings:j.physicalCrossings});
}
const busiest=[...junctions.values()].sort((a,b)=>b.physicalCrossings-a.physicalCrossings||a.x-b.x||a.z-b.z).slice(0,20);
if(busiest.length!==20)throw Error('survey did not cover twenty junctions');
fs.writeFileSync('E/traffic-top20-selection.json',JSON.stringify({definition:'highest observed physical crossing count in the 16-bubble, one-minute production survey',busiest},null,2));
if(!process.argv.includes('--compare-only'))for(const phase of ['base','after']){
 const out='E/traffic-top20-'+phase+'.json',fd=fs.openSync('E/traffic-top20-'+phase+'.log','w');
 const r=spawnSync(process.execPath,[...(phase==='base'?['--import','./tools/qa/roadclear/base_register.mjs']:[]),'--import','./tests/net/register.mjs','tools/qa/traffic_jam_metrics.mjs','--minutes','3','--centers',busiest.map(j=>j.x+','+j.z).join(';'),'--junctions','--assert','--out',out],{cwd:process.cwd(),stdio:['ignore',fd,fd],timeout:900000});
 fs.closeSync(fd);console.log('ROADCLEAR1_TRAFFIC '+JSON.stringify({phase,status:r.status,error:r.error?.code,out}));
}
const a=JSON.parse(fs.readFileSync('E/traffic-top20-base.json')),b=JSON.parse(fs.readFileSync('E/traffic-top20-after.json'));
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k])=>k!=='wallS'&&k!=='ms').map(([k,x])=>[k,stable(x)])):v;
const identical=JSON.stringify(stable(a.results))===JSON.stringify(stable(b.results));
const report={identical,timingExcluded:['wallS','fleet.ms'],centres:20,minutes:3,baseAcceptance:a.acceptance,afterAcceptance:b.acceptance,overlap:b.results.map(r=>r.check.overlap),wrongWay:b.results.map(r=>r.check.wrongWay)};
fs.writeFileSync('E/traffic-top20-comparison.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
process.exitCode=identical?0:1;
