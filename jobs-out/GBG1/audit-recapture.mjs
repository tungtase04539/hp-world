import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const candidate=process.cwd(),out=path.resolve('jobs-out/GBG1'),read=n=>JSON.parse(fs.readFileSync(path.join(out,n),'utf8'));
assert.ok(process.env.HPWORLD_GPU_LOCK_DGPU||process.env.HPWORLD_GPU_LOCK,'gpulock required');
assert.equal(read('final-gpu-phases.json').length,3,'Initial GPU batch must finish first');
for(const [file,hash]of Object.entries(read('capture-sources.json').files))
 assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hash,'Capture source changed: '+file);
process.env.PW_PATH=pathToFileURL('C:/Users/Admin/hp-world-work/rev-XB4HFUFU-function/pw/node_modules/playwright-core/index.mjs').href;
process.env.HPW_GPU_SLOTS='1';
const base=read('provenance.json').base,assetRoot=path.join(out,'assets-cache'),baseTree=path.join(out,'base');
// Avoid synchronous git-show subprocesses in the browser-serving event loop.
// Verify the existing archive against the pinned Git blobs before serving it.
const tree=execFileSync('git',['ls-tree','-rz',base,'--','js','lib','content','css','index.html','assets','assets_lite'],{encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024});
const runtimeProof=[];
for(const line of tree.split('\0').filter(Boolean)){
 const match=line.match(/^\d+ blob ([a-f0-9]+)\t(.+)$/);if(!match)continue;
 const [,expected,rel]=match,data=fs.readFileSync(path.join(baseTree,rel));
 const actual=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
 assert.equal(actual,expected,'Base archive differs: '+rel);runtimeProof.push({file:rel,gitBlob:actual});
}
for(const rel of ['tools/qa/gfx/xb2ch_probe.mjs','tools/qa/gfx/xb2ch_inspect.mjs','tools/qa/gfx/golden.mjs'])fs.copyFileSync(path.join(candidate,rel),path.join(baseTree,rel));
const captures=[
 ...[1,2,3].flatMap(n=>[[`off-base-t3-r${n}`,['--tier','3','--base',base]],[`off-final-t3-r${n}`,['--tier','3']]]),
 ['off-base-t1',['--tier','1','--base',base]],['off-final-t1',['--tier','1']],
 ['on-final-t1',['--tier','1','--kits','--scenes','C2','--conditions','night']],
];
const result={schema:'hp.gbg1.audit-recaptures/1',policy:'One additional complete capture for each failed initial browser audit; preserve original observations and strict comparisons. No audit rule or source edit.',baseArchive:{commit:base,path:baseTree,verifiedRuntimeFiles:runtimeProof.length,gitBlobs:runtimeProof,qaOnlyMirrors:['tools/qa/gfx/xb2ch_probe.mjs','tools/qa/gfx/xb2ch_inspect.mjs','tools/qa/gfx/golden.mjs']},attempts:[],commands:[]};
const save=()=>fs.writeFileSync(path.join(out,'audit-recaptures.json'),JSON.stringify(result,null,2)+'\n');
const run=(args,log,cwd=candidate)=>{
 const startedAt=new Date().toISOString(),fd=fs.openSync(path.join(out,log),'w');let code=0;
 try{execFileSync(process.execPath,args,{cwd,timeout:1800000,env:process.env,stdio:['ignore',fd,fd]});}
 catch(e){code=e.status??1;}finally{fs.closeSync(fd);}
 result.commands.push({args,log,cwd,code,startedAt,finishedAt:new Date().toISOString(),timeoutMs:1800000});save();console.log(log+' exit='+code);
};
const archiveRoot=path.join(out,'probe-audit-attempts');fs.mkdirSync(archiveRoot,{recursive:true});
const within=p=>path.resolve(p).startsWith(out+path.sep);
for(const [dir,extra]of captures){
 const original=read(dir+'/result.json');if(original.browserAudit?.status==='PASS')continue;
 const source=path.resolve(out,dir),target=path.resolve(archiveRoot,dir);
 assert.ok(within(source)&&within(target)&&source!==out&&target!==out,'Move must remain inside GBG1 evidence');
 assert.ok(!fs.existsSync(target),'Never overwrite a previous attempt');
 fs.renameSync(source,target);
 if(fs.existsSync(path.join(out,dir+'.log')))fs.copyFileSync(path.join(out,dir+'.log'),path.join(target,'capture.log'));
 const attempt={dir,archived:path.relative(out,target).replaceAll('\\','/'),originalAudit:original.browserAudit,originalPass:original.pass};
 result.attempts.push(attempt);save();
 const fromBase=dir.startsWith('off-base-'),probe=path.join(candidate,'tools/qa/gfx/xb2ch_probe.mjs');
 const captureArgs=fromBase?extra.slice(0,extra.indexOf('--base')):extra;
 attempt.servedRoot=fromBase?baseTree:candidate;
 run([probe,'--gpu','--asset-root',assetRoot,'--atomic-camera','--settled','--out',source,...captureArgs],dir+'.log',attempt.servedRoot);
 const fresh=read(dir+'/result.json');attempt.finalAudit=fresh.browserAudit;attempt.finalPass=fresh.pass;save();
}
const comparisonArchive=path.join(archiveRoot,'initial-comparisons');fs.mkdirSync(comparisonArchive,{recursive:true});
const compare=(mode,left,right,file)=>{
 const existing=path.join(out,file);if(fs.existsSync(existing))fs.copyFileSync(existing,path.join(comparisonArchive,file));
 run(['tools/qa/gfx/xb2ch_compare.mjs',mode,path.join(out,left),path.join(out,right),existing],'post-'+file.replace('.json','.log'));
};
for(const n of [1,2,3])compare('identity',`off-base-t3-r${n}`,`off-final-t3-r${n}`,`identity-t3-r${n}.json`);
for(const n of [2,3])for(const side of ['base','final'])compare('identity',`off-${side}-t3-r1`,`off-${side}-t3-r${n}`,`${side}-repeat-t3-r${n}.json`);
compare('identity','off-base-t1','off-final-t1','identity-t1.json');
compare('night','off-final-t1','on-final-t1','night-t1.json');
result.finishedAt=new Date().toISOString();save();
if(result.attempts.some(r=>r.finalAudit?.status!=='PASS'||!r.finalPass))process.exitCode=1;
