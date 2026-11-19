import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const root='/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED',results=[];
const afterOnly=process.argv.includes('--after-only');
for(const tier of [3,1])for(const phase of afterOnly?['after']:['before','after']){
 const out=root+'/ROADCLEAR1-'+phase+'-t'+tier+'-survey';
 const r=spawnSync(process.execPath,['tools/qa/roadclear/capture.mjs','--root',phase==='before'?'E/dist-before':'E/dist','--out',out,'--tier',String(tier),'--views','tools/qa/roadclear/views.json'],{cwd:process.cwd(),stdio:'inherit',timeout:900000});
 results.push({tier,phase,out,status:r.status,error:r.error?.code});
 fs.writeFileSync(afterOnly?'E/gpu-final-results.json':'E/gpu-survey-results.json',JSON.stringify(results,null,2));
}
process.exitCode=results.some(r=>r.status!==0)?1:0;
