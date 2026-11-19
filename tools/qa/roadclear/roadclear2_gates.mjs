// Serial per-file gates with bounded child lifetimes and immutable-base replay.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/ROADCLEAR2/'+(process.argv.includes('--new')?'new-gates':'gates');fs.mkdirSync(out,{recursive:true});
const root=process.cwd(),base='/Users/macstudio/hp-world-work/tmp/ROADCLEAR2-base';
const rows=[];
function run(file,tier,mode,phase='branch'){
 const name=path.basename(file)+'.t'+tier+'.'+mode+'.'+phase,log=out+'/'+name+'.log',fd=fs.openSync(log,'w'),start=Date.now();
 const cwd=phase==='base'?base:root,args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file];
 const r=spawnSync(process.execPath,args,{cwd,env:{...process.env,HP_TIER:String(tier),TMPDIR:'/Users/macstudio/hp-world-work/tmp/ROADCLEAR2-tests'},stdio:['ignore',fd,fd],timeout:300000});fs.closeSync(fd);
 const row={file,tier,mode,phase,status:r.status,signal:r.signal,error:r.error?.code,ms:Date.now()-start,log};rows.push(row);fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));console.log('ROADCLEAR2_TEST '+JSON.stringify(row));return row;
}
if(process.argv.includes('--new')){
 for(const tier of [3,1])for(const mode of ['plain','preload']){
  run('tests/roadclear2_surfaces.test.mjs',tier,mode);
  run('tests/roadclear2_surfaces.test.mjs',tier,mode,'base');
 }
 for(const file of ['tests/roadclear2_clipping.test.mjs','tests/roadclear2_provenance.test.mjs'])for(const mode of ['plain','preload'])run(file,3,mode);
}else{
 const files=['roadclear1_surfaces','roadclear1_provenance','hvt1_gate_clearance','hvt1_bridge_clearance','hvt1_turnaround','hvt1_world_provenance','hvt1_tree_provenance','hvt1_props_provenance','centralstrip_geometry','centralstrip_integration','centralstripf_regression','centralstripffu_regression','centralstripffufu_regression','park1_world','thcsnq1_world','thcsnq1_provenance','gfxn3_props_identity','streetbake2_sources','kehoe_paving'];
 for(const stem of files)for(const mode of ['plain','preload']){const file='tests/'+stem+'.test.mjs',r=run(file,3,mode);if(r.status!==0)run(file,3,mode,'base');}
}
