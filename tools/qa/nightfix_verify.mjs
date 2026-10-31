// Run the complete available Node suites without a browser. Raw TAP and build
// output are raw evidence for reports kept outside Git; never transcribe test counts.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {compileRules,selectFiles} from '../build_pages.mjs';
const opt=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const required=name=>{
  const value=opt(name);
  if(!value||value.startsWith('--')){
    console.error(`Usage: node tools/qa/nightfix_verify.mjs --root <checkout> --out <directory> [--label <name>] [--suites <list>]\nMissing required argument: ${name}`);
    process.exit(2);
  }
  return value;
};
const root=path.resolve(required('--root')),out=path.resolve(required('--out'));
const label=opt('--label','result'),suites=opt('--suites','full,dom,net,cityx,atlas,server,tools,build').split(',');
fs.mkdirSync(out,{recursive:true});
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:32*1024*1024});
const sha=git('rev-parse','HEAD').toString().trim();
const files=dir=>execFileSync('rg',['--files',dir],{cwd:root,encoding:'utf8'}).trim().split('\n');
const tests=files('tests').filter(p=>p.endsWith('.test.mjs')).sort();
const skip='^club polling preserves edited form after focus moves to submit and sends the original draft$';
const selected={
  full:tests.filter(p=>!p.startsWith('tests/net/')),
  dom:tests.filter(p=>!p.startsWith('tests/net/')),
  net:tests.filter(p=>p.startsWith('tests/net/')),
  cityx:tests.filter(p=>/^tests\/(cityx.*|nightfix)\.test\.mjs$/.test(p)),
  atlas:tests.filter(p=>/^tests\/wave7_(atlas|facade_images)\.test\.mjs$/.test(p)),
  server:files('server/test').filter(p=>p.endsWith('.test.js')).sort(),
  tools:files('tools').filter(p=>p.endsWith('.test.mjs')).sort(),
};
const metaPath=path.join(out,`${label}-tests.json`);
const meta=fs.existsSync(metaPath)?JSON.parse(fs.readFileSync(metaPath)):{};
async function run(args,file){
  const start=new Date().toISOString(),begin=performance.now(),fd=fs.openSync(file,'w');
  const child=spawn(process.execPath,args,{cwd:root,stdio:['ignore',fd,fd]});
  const result=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',(code,signal)=>resolve({code,signal}));});
  fs.closeSync(fd);return {command:['node',...args],root,sha,start,exit:result.code,signal:result.signal,elapsedSeconds:(performance.now()-begin)/1000};
}
for(const suite of suites){
  if(suite==='build'){
    const buildDir=path.join(out,`${label}-release`),args=['tools/build_pages.mjs','--commit',sha,'--out',buildDir,'--json'];
    const result=await run(args,path.join(out,`${label}-build.log`));
    fs.writeFileSync(path.join(out,`${label}-build.json`),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify({label,suite,exit:result.exit}));continue;
  }
  if(!selected[suite])throw Error(`unknown suite ${suite}`);
  const args=[...(['dom','net','cityx'].includes(suite)?['--import','./tests/net/register.mjs']:[]),
    '--test','--test-concurrency=1','--test-reporter=tap','--test-timeout=90000',
    ...(['dom','full'].includes(suite)?[`--test-skip-pattern=${skip}`]:[]),...selected[suite]];
  const result=await run(args,path.join(out,`${label}-${suite}.tap`));
  meta[suite]={...result,files:selected[suite],browserExclusion:['dom','full'].includes(suite)?{test:skip,reason:'User forbids launching Chrome in this container'}:null};
  fs.writeFileSync(metaPath,JSON.stringify(meta,null,2)+'\n');console.log(JSON.stringify({label,suite,exit:result.exit}));
}
// The release's authoritative source allowlist can still be audited when the
// real build is blocked by missing local packages or pinned asset history.
const manifest=JSON.parse(git('show',`${sha}:tools/pages_manifest.json`));
const tree=git('ls-tree','-r','--full-tree',sha).toString().trim().split('\n').map(line=>{
  const m=line.match(/^(\d+) (\w+) ([\da-f]+)\t(.+)$/);return {mode:m[1],type:m[2],oid:m[3],path:m[4]};
});
const plan=selectFiles(tree.filter(e=>e.type==='blob'&&e.mode!=='120000').map(e=>e.path),compileRules(manifest));
const names=new Set(plan.files),mapdata=git('show',`${sha}:js/mapdata.js`);
let requestedBaseAvailable=true;try{git('cat-file','-e','7c8aa637^{commit}');}catch{requestedBaseAvailable=false;}
const identity={root,sha,requestedBase:'7c8aa637',requestedBaseAvailable,
  mapdata:{bytes:mapdata.length,sha256:createHash('sha256').update(mapdata).digest('hex')},
  selected:tree.filter(e=>names.has(e.path)),refused:plan.refused,
  cityxSelected:plan.files.filter(p=>p.startsWith('content/cityx/')),
  cityxContent:tree.filter(e=>e.path.startsWith('content/cityx/')),
  traffic:tree.filter(e=>/^js\/traffic.*\.js$/.test(e.path)||e.path==='js/roadnet.js')};
fs.writeFileSync(path.join(out,`${label}-identity.json`),JSON.stringify(identity,null,2)+'\n');
