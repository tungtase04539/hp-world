// Focused, serial validation. Never invokes the full suite. Every child has a
// deadline; failures are replayed in our detached pinned-base worktree.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),out=process.argv[2],base=path.join(root,'E/roadclear3-base');
if(!out)throw Error('usage: node roadclear3_gates.mjs <results-directory>');
fs.mkdirSync(out,{recursive:true});
const direct=spawnSync('rg',['-l','roadnet\\.js|lachtray_exterior\\.js|road_clearance\\.js','tests','--glob','*.test.mjs','--max-depth','4'],{encoding:'utf8',timeout:30000});
if(direct.status!==0)throw Error(direct.stderr);
const named=spawnSync('rg',['--files','tests','--max-depth','4','-g','*roadclear1_*.test.mjs','-g','*roadclear2_*.test.mjs','-g','*roadclear3_*.test.mjs','-g','*hvt1_*.test.mjs','-g','*hvtturn2_*.test.mjs','-g','*staircam1_*.test.mjs','-g','*centralstrip*.test.mjs','-g','*park1_*.test.mjs','-g','*streetbake2_*.test.mjs'],{encoding:'utf8',timeout:30000});
if(named.status!==0)throw Error(named.stderr);
const files=[...new Set([...direct.stdout.trim().split('\n'),...named.stdout.trim().split('\n'),'tests/gfx_patch_audit.test.mjs','tests/e10_hermetic_census.test.mjs'])].sort();
const rows=[],env={...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/ROADCLEAR3-tests'};
function run(file,mode,phase,tier='3'){
 const cwd=phase==='base'&&!file.includes('roadclear3_')?base:root;
 const filename=[phase,'t'+tier,mode,file.replaceAll('/','_')].join('-')+'.log';
 const fd=fs.openSync(path.join(out,filename),'w'),start=Date.now();
 const r=spawnSync(process.execPath,[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file],{cwd,env:{...env,HP_TIER:tier,ROADCLEAR3_BASE:phase==='base'&&file.includes('roadclear3_')?'1':'0'},stdio:['ignore',fd,fd],timeout:file.includes('roadclear3_')?240000:900000});fs.closeSync(fd);
 const row={file,phase,tier,mode,status:r.status,signal:r.signal,error:r.error?.message,seconds:(Date.now()-start)/1000,log:filename};rows.push(row);
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(row));return row;
}
for(const file of files)for(const mode of ['plain','preload']){
 const head=run(file,mode,'head');
 if(file.includes('roadclear3_seams')||file.includes('roadclear3_surfaces')){
  run(file,mode,'base');run(file,mode,'head','1');run(file,mode,'base','1');
 }else if(head.status!==0)run(file,mode,'base');
}
console.log('ROADCLEAR3_GATES '+JSON.stringify({files:files.length,runs:rows.length,headFailures:rows.filter(r=>r.phase==='head'&&r.status!==0).length}));
