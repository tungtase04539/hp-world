import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const root=process.cwd(),base='/Users/macstudio/hp-world-work/tmp/ROADCLEAR2-base',out='/Users/macstudio/hp-world-work/jobs-out/ROADCLEAR2/reference-gates';fs.mkdirSync(out,{recursive:true});
const files=[...new Set(execFileSync('rg',['--maxdepth','4','-l','--glob','*.test.mjs','--glob','*.test.js','(world|clearance|bridge_clearance|paving|road_clearance|general_compound)[.]js|roadclear1_oracles[.]mjs','tests','server/test'],{cwd:root,encoding:'utf8',timeout:10000}).trim().split('\n'))].sort();
const existing=['gates','new-gates'].flatMap(dir=>JSON.parse(fs.readFileSync('/Users/macstudio/hp-world-work/jobs-out/ROADCLEAR2/'+dir+'/results.json')));
const done=new Set(existing.filter(r=>r.phase==='branch'&&r.tier===3).map(r=>r.file+':'+r.mode));
const rows=[];fs.writeFileSync(out+'/files.json',JSON.stringify(files,null,2));
function run(file,mode,phase){
 const server=file.startsWith('server/'),tree=phase==='base'?base:root,cwd=server?path.join(tree,'server'):tree;
 const log=out+'/'+file.replaceAll('/','__')+'.'+mode+'.'+phase+'.log',fd=fs.openSync(log,'w'),start=Date.now();
 const args=[...(mode==='preload'?['--import',server?'../tests/net/register.mjs':'./tests/net/register.mjs']:[]),'--test',server?file.slice(7):file];
 const r=spawnSync(process.execPath,args,{cwd,env:{...process.env,HP_TIER:'3',TMPDIR:'/Users/macstudio/hp-world-work/tmp/ROADCLEAR2-tests'},stdio:['ignore',fd,fd],timeout:300000});fs.closeSync(fd);
 const lines=fs.readFileSync(log,'utf8').split('\n'),failures=lines.filter(l=>/^\s*✖|^not ok|^\s*(?:error|code|expected|actual):|^\s*(?:Error|AssertionError|TypeError|SyntaxError)/.test(l)&&l.length<800);
 return {status:r.status,signal:r.signal,error:r.error?.code,ms:Date.now()-start,log,failures};
}
for(const file of files)for(const mode of ['plain','preload']){
 if(done.has(file+':'+mode))continue;
 const branch=run(file,mode,'branch'),row={file,mode,branch};if(branch.status!==0)row.base=run(file,mode,'base');
 rows.push(row);fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));console.log('ROADCLEAR2_REFERENCE '+JSON.stringify({file,mode,status:branch.status,baseStatus:row.base?.status,ms:branch.ms}));
}
