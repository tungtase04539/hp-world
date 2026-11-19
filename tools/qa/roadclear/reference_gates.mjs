// Explicit direct references, one file and one mode at a time. The required
// selector separately covers transitive dependencies; this is never a full suite.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const root=process.cwd(),out=path.resolve('E/reference-gates'),base=path.resolve('E/roadclear-base');
fs.mkdirSync(out,{recursive:true});
const files=[...new Set([
 ...execFileSync('rg',['--maxdepth','4','-l','--glob','*.test.mjs','(?:js/|[.]/)(?:world|clearance|bridge_clearance|night_parks|road_clearance)\\.js|street_qa/plans[.]js|hvt1_oracles[.]mjs','tests'],{encoding:'utf8',timeout:10000}).trim().split('\n'),
 // Bare world.js references in explanatory comments also receive both modes.
 'tests/hoanbien_geometry.test.mjs','tests/gfx_xb6f_grass.test.mjs','tests/schools/sc06r_perf.test.mjs',
 // Server tests which explicitly read js/world.js run from their normal cwd.
 'server/test/shared_constants_drift.test.js','server/test/nx151_shop_world.test.js',
])].sort();
const focused=JSON.parse(fs.readFileSync('E/roadclear-tests/results.json'));
const done=new Map(focused.filter(r=>!r.base&&r.tier===3).map(r=>[[r.file,r.mode].join(':'),r]));
const resultFile=path.join(out,'results.json'),rows=fs.existsSync(resultFile)?JSON.parse(fs.readFileSync(resultFile)):[];
const pending=files.flatMap(file=>['plain','preload'].filter(mode=>!done.has(file+':'+mode)&&!rows.some(r=>r.file===file&&r.mode===mode)).map(mode=>({file,mode})));
fs.writeFileSync(path.join(out,'files.json'),JSON.stringify({files,pending},null,2));
function run(file,mode,cwd,phase){
 const log=path.join(out,file.replaceAll('/','__')+'.'+mode+'.'+phase+'.log'),fd=fs.openSync(log,'w');
 const server=file.startsWith('server/'),runCwd=server?path.join(cwd,'server'):cwd;
 const t=Date.now(),args=[...(mode==='preload'?['--import',server?'../tests/net/register.mjs':'./tests/net/register.mjs']:[]),'--test',server?file.slice(7):file];
 const r=spawnSync(process.execPath,args,{cwd:runCwd,env:{...process.env,HP_TIER:'3'},stdio:['ignore',fd,fd],timeout:300000});fs.closeSync(fd);
 const lines=fs.readFileSync(log,'utf8').split('\n');
 return {status:r.status,signal:r.signal,error:r.error?.code,ms:Date.now()-t,log,failures:[...new Set(lines.filter(l=>l.startsWith('✖ ')).map(l=>l.replace(/ \([0-9.]+ms\)$/,'')))],missing:lines.find(l=>/ENOENT|ERR_MODULE_NOT_FOUND|Cannot find/.test(l))?.slice(0,400)};
}
for(const {file,mode}of pending){
 const branch=run(file,mode,root,'branch'),row={file,mode,branch};
 if(branch.status!==0)row.base=run(file,mode,base,'base');
 rows.push(row);fs.writeFileSync(resultFile,JSON.stringify(rows,null,2));
 console.log('ROADCLEAR1_REFERENCE '+JSON.stringify({file,mode,status:branch.status,baseStatus:row.base?.status,ms:branch.ms}));
}
