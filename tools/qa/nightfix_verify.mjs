// Run the complete available Node suites without a browser. Raw TAP and build
// output are raw evidence for reports kept outside Git; never transcribe test counts.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {compileRules,selectFiles} from '../build_pages.mjs';
const usage='Usage: node tools/qa/nightfix_verify.mjs --root <checkout> --out <directory> [--label <name>] [--suites <list>] [--check-deps]';
if(process.argv.includes('--help')){console.log(usage);process.exit(0);}
const opt=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const required=name=>{
  const value=opt(name);
  if(!value||value.startsWith('--')){
    console.error(`${usage}\nMissing required argument: ${name}`);
    process.exit(2);
  }
  return value;
};
const root=path.resolve(required('--root')),out=path.resolve(required('--out'));
for(let i=2;i<process.argv.length;i++){
  const arg=process.argv[i];
  if(arg==='--check-deps')continue;
  if(['--root','--out','--label','--suites'].includes(arg)&&process.argv[i+1]&&!process.argv[i+1].startsWith('--')){i++;continue;}
  console.error(`${usage}\nUnknown option or missing value: ${arg}`);process.exit(2);
}
const label=opt('--label','result'),suites=[...new Set(opt('--suites','full,dom,net,cityx,atlas,server,tools,build').split(',').map(s=>s.trim()))];
// Dependencies stay in their existing lockfiles. A full checkout needs BOTH
// installs; server devDependencies include the PostgreSQL test engine (PGlite).
const dependencyScopes={
  full:['server','tools/qa'],dom:['server','tools/qa'],net:['server'],
  cityx:[],atlas:[],server:['server'],tools:['server','tools/qa'],build:['tools/qa'],
};
for(const suite of suites)if(!Object.hasOwn(dependencyScopes,suite)){
  console.error(`${usage}\nUnknown suite: ${suite}`);process.exit(2);
}
fs.mkdirSync(out,{recursive:true});
const checked=[],missing=[];
for(const scope of new Set(suites.flatMap(s=>dependencyScopes[s]))){
  const directory=path.join(root,scope),manifest=path.join(directory,'package.json');
  const pkg=JSON.parse(fs.readFileSync(manifest,'utf8')),require=createRequire(manifest);
  for(const name of Object.keys({...pkg.dependencies,...pkg.devDependencies}).sort()){
    const entry={scope,name};
    try{
      // NODE_PATH/global packages must not disguise an uninstalled checkout.
      if(!fs.existsSync(path.join(directory,'node_modules',name,'package.json')))throw Error('not installed locally');
      entry.resolved=require.resolve(name);
    }catch{missing.push(entry);}
    checked.push(entry);
  }
}
fs.writeFileSync(path.join(out,`${label}-preflight.json`),JSON.stringify({root,suites,checked,missing,started:new Date().toISOString()},null,2)+'\n');
if(missing.length){
  const scopes=[...new Set(missing.map(p=>p.scope))];
  console.error(`Missing test dependencies (or unresolvable packages):\n${scopes.map(scope=>`  ${scope}: ${missing.filter(p=>p.scope===scope).map(p=>p.name).join(', ')}`).join('\n')}\nInstall from the checked-in lockfiles on a host with network access:\n${scopes.map(scope=>`  cd "${path.join(root,scope)}" && npm ci --include=dev`).join('\n')}\nNo suites ran. This runner never installs packages automatically.`);
  process.exit(2);
}
console.log(`Dependency preflight passed (${checked.length} packages).`);
if(process.argv.includes('--check-deps'))process.exit(0);
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:32*1024*1024});
const sha=git('rev-parse','HEAD').toString().trim();
const files=dir=>execFileSync('rg',['--files',dir],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).map(p=>p.replaceAll('\\','/'));
const tests=files('tests').filter(p=>p.endsWith('.test.mjs')).sort();
const browserTests=[
  {file:'tests/club_form.test.mjs',test:'club polling preserves edited form after focus moves to submit and sends the original draft'},
  {file:'tests/tour_overlay_policy.test.mjs',test:'save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock'},
  {file:'tests/ui3_integration.test.mjs',test:'phone shell preserves UI3 button variants in both themes'},
  {file:'tests/ui3_integration.test.mjs',test:'touch coach buttons preserve contrast after the HUD card changes theme'},
  {file:'tests/ui3_integration.test.mjs',test:'wardrobe text stays readable after the live panel is embedded in the phone'},
];
const skip=`^(?:${browserTests.map(p=>p.test.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')})$`;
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
const meta={};
async function run(args,file){
  const start=new Date().toISOString(),begin=performance.now(),fd=fs.openSync(file,'w');
  try{
    const child=spawn(process.execPath,args,{cwd:root,env:{...process.env,HPW_SERVER_DEPS:path.join(root,'server')},stdio:['ignore',fd,fd]});
    const result=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',(code,signal)=>resolve({code,signal}));});
    if(result.code!==0)process.exitCode=1;
    return {command:['node',...args],root,sha,start,exit:result.code,signal:result.signal,elapsedSeconds:(performance.now()-begin)/1000};
  }finally{fs.closeSync(fd);}
}
for(const suite of suites){
  if(suite==='build'){
    const buildDir=path.join(out,`${label}-release`),args=['tools/build_pages.mjs','--commit',sha,'--out',buildDir,'--json'];
    const result=await run(args,path.join(out,`${label}-build.log`));
    fs.writeFileSync(path.join(out,`${label}-build.json`),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify({label,suite,exit:result.exit}));continue;
  }
  if(!selected[suite])throw Error(`unknown suite ${suite}`);
  const browserExclusions=browserTests.filter(p=>selected[suite].includes(p.file)).map(p=>({...p,reason:'Chrome-free Node runner; run separately on the host through gpulock'}));
  if(browserExclusions.length){
    const browserFiles=[...new Set(browserExclusions.map(p=>p.file))];
    console.log(`Browser exclusions (${suite}):\n${browserExclusions.map(p=>`  ${p.file}: ${p.test}`).join('\n')}\nHost command: node tools/qa/gpulock.mjs run -- node --test --test-concurrency=1 ${browserFiles.join(' ')}`);
  }
  const args=[...(['dom','net','cityx'].includes(suite)?['--import','./tests/net/register.mjs']:[]),
    '--test','--test-concurrency=1','--test-reporter=tap','--test-timeout=90000',
    ...(['dom','full'].includes(suite)?[`--test-skip-pattern=${skip}`]:[]),...selected[suite]];
  const result=await run(args,path.join(out,`${label}-${suite}.tap`));
  meta[suite]={...result,files:selected[suite],browserExclusions};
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
let requestedBaseAvailable=true;
try{execFileSync('git',['cat-file','-e','7c8aa637^{commit}'],{cwd:root,stdio:'ignore'});}catch{requestedBaseAvailable=false;}
const identity={root,sha,requestedBase:'7c8aa637',requestedBaseAvailable,
  mapdata:{bytes:mapdata.length,sha256:createHash('sha256').update(mapdata).digest('hex')},
  selected:tree.filter(e=>names.has(e.path)),refused:plan.refused,
  cityxSelected:plan.files.filter(p=>p.startsWith('content/cityx/')),
  cityxContent:tree.filter(e=>e.path.startsWith('content/cityx/')),
  traffic:tree.filter(e=>/^js\/traffic.*\.js$/.test(e.path)||e.path==='js/roadnet.js')};
fs.writeFileSync(path.join(out,`${label}-identity.json`),JSON.stringify(identity,null,2)+'\n');
