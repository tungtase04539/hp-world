import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/HVTTURN2',shared='/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED',rows=[];
const label=process.argv[2]??'sealed',dist=process.argv[3]??'E/dist-sealed';
for(const tier of [3,1])for(const phase of ['day','night']){
 const name=`HVTTURN2-${label}-${phase}-t${tier}`,fd=fs.openSync(`${out}/${name}.log`,'w');
 const r=spawnSync(process.execPath,['tools/qa/gpulock.mjs','run','--',process.execPath,'tools/qa/hvtturn/capture.mjs','--dist',dist,'--out',`${shared}/${name}`,'--tiers',String(tier),'--time',phase],{cwd:process.cwd(),timeout:1200000,stdio:['ignore',fd,fd]});fs.closeSync(fd);
 const row={tier,phase,code:r.status,signal:r.signal,path:`${shared}/${name}/capture.json`};rows.push(row);fs.writeFileSync(`${out}/proof-run.json`,JSON.stringify(rows,null,2));console.log(JSON.stringify(row));
}
