// Host-only X0aFFUFU measurement. Archive the real first parent, never reverse hunks.
// --plan needs Git only; --run must be wrapped by gpulock for the entire batch.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';

const args=process.argv.slice(2);
const arg=(key,fallback)=>args.includes('--'+key)?args[args.indexOf('--'+key)+1]:fallback;
const repo=path.resolve(arg('repo','.')),out=path.resolve(arg('out','x0affufu-host'));
const qaRoot=fileURLToPath(new URL('../../../',import.meta.url));
const git=(...argv)=>execFileSync('git',argv,{cwd:repo,encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']}).trim();
const write=(file,data)=>fs.writeFileSync(path.join(out,file),JSON.stringify(data,null,2)+'\n');
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const revision=ref=>{
 for(const file of ['lib/three.module.js','lib/three.core.js']){
  let source;try{source=git('show',`${ref}:${file}`);}catch{continue;}
  const match=source.match(/\bREVISION\s*=\s*['"]([^'"]+)['"]/);if(match)return match[1];
 }
 throw Error('Cannot establish Three revision at '+ref);
};

if(!arg('merge'))throw Error('--merge must name the actual X0a merge commit; no inferred/reconstructed baseline');
const merge=git('rev-parse','--verify',arg('merge')+'^{commit}');
const parents=git('rev-list','--parents','-n','1',merge).split(/\s+/).slice(1);
if(parents.length!==2)throw Error('X0a must be an actual two-parent merge; flattened history is insufficient');
const baseline=parents[0],candidate=git('rev-parse','--verify',arg('candidate','HEAD')+'^{commit}');
git('merge-base','--is-ancestor',merge,candidate);
if(revision(baseline)!=='160'||revision(parents[1])!=='186'||revision(candidate)!=='186')throw Error('Expected first parent r160, X0a side r186, candidate r186');
const viewsFile=path.resolve(qaRoot,'tools/qa/views_std.json');
const views=JSON.parse(fs.readFileSync(viewsFile,'utf8'));
if(views.length!==24||new Set(views.map(v=>v.id)).size!==24)throw Error('Expected the full 24-view matrix');
const assets=path.resolve(arg('assets-tree',repo));
if(out===repo||out.startsWith(repo+path.sep)||out===assets||out.startsWith(assets+path.sep))throw Error('--out must be outside the source and asset trees');
if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Preserve old attempts: --out must be new/empty');
fs.mkdirSync(out,{recursive:true});
const plan={schema:'X0aFFUFU-host-v1',status:'PLANNED',created:new Date().toISOString(),repo,merge,mergeSubject:git('show','-s','--format=%s',merge),parents,baseline,candidate,baselineProvenance:'git archive of the first parent of the actual X0a merge; no reversed hunks or vendor replacement',baselineTree:git('rev-parse',baseline+'^{tree}'),candidateTree:git('rev-parse',candidate+'^{tree}'),assets,renderer:'gpu',assetMode:'exact',tiers:[2,3],times:[10,21],views,expectedPairs:96,protocol:'X0aFFUFU-3',cameraPose:'teleport',hideNPCs:true,width:640,height:360,dpr:1,seed:160,msaa:0,tools:Object.fromEntries(['x0a_pairs.mjs','x0a_shots.mjs','x0a_compare.mjs'].map(p=>[p,hash(new URL(p,import.meta.url))]))};
write('plan.json',plan);
if(!args.includes('--run')){console.log(JSON.stringify(plan,null,2));process.exit(0);}
if(!process.env.HPWORLD_GPU_LOCK&&!process.env.HPWORLD_GPU_LOCK_DGPU)throw Error('Wrap --run in tools/qa/gpulock.mjs run --gpu <slot> -- node ...; keep the lock for all six boots');
if(!process.env.CHROME_PATH)throw Error('Set CHROME_PATH to real Chrome');

const run=async(command,argv,name)=>{
 const log=fs.openSync(path.join(out,name+'.log'),'wx');
 const record={command,argv,started:new Date().toISOString(),log:name+'.log'};
 try{
  const child=spawn(command,argv,{cwd:qaRoot,env:process.env,stdio:['ignore',log,log]});
  const result=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(exit,signal)=>resolve({exit,signal}));});
  Object.assign(record,result);
 }catch(error){record.error=String(error);throw error;}
 finally{fs.closeSync(log);record.finished=new Date().toISOString();plan.runs??=[];plan.runs.push(record);write('plan.json',plan);}
 if(record.exit!==0)throw Error(name+' failed; retain this attempt and inspect '+record.log);
};
try{
 const trees={};
 for(const [name,ref]of [['baseline',baseline],['candidate',candidate]]){
  const archive=path.join(out,name+'-git-tree.tar'),dest=path.join(out,name+'-tree');
  execFileSync('git',['archive','--format=tar','--output='+archive,ref],{cwd:repo,stdio:'pipe'});
  fs.mkdirSync(dest);
  // This is a locally generated Git archive, never the box's evidence.tar.gz.
  execFileSync('tar',['-xf',archive,'-C',dest],{stdio:'pipe'});fs.unlinkSync(archive);trees[name]=dest;
 }
 const capture=fileURLToPath(new URL('x0a_shots.mjs',import.meta.url));
 const directories={base:[],noise:[],candidate:[]};let adapter;
 for(const tier of plan.tiers)for(const kind of ['base','noise','candidate']){
  const name=`${kind}-t${tier}`,dir=path.join(out,name),tree=trees[kind==='candidate'?'candidate':'baseline'];
  await run(process.execPath,[capture,'--tree',tree,'--assets-tree',assets,'--asset-mode','exact','--renderer','gpu','--tier',String(tier),'--views',viewsFile,'--times','10,21','--seed','160','--w','640','--h','360','--camera-pose','teleport','--hide-npcs','--port',arg('port','8178'),'--out',dir],name);
  directories[kind].push(dir);
  const boot=JSON.parse(fs.readFileSync(path.join(dir,'boot.json'),'utf8'));
  const currentAdapter=JSON.stringify([boot.gpu,boot.glRenderer,boot.glVendor]);
  adapter??=currentAdapter;
  if(currentAdapter!==adapter)throw Error('GPU changed within this batch');
  if(!boot.complete||!boot.compileClean||boot.rendererMode!=='gpu'||boot.assetMode!=='exact'||boot.views.length!==48)throw Error(name+': incomplete/non-GPU protocol');
  if(boot.views.some(v=>v.snapshot.pose.mode!=='teleport'||v.snapshot.pose.maxError!==0||v.snapshot.pose.projectionError!==0||!v.snapshot.npcVisibility.hidden||v.snapshot.npcVisibility.rootVisible!==false))throw Error(name+': pose/NPC fixture failed');
  plan.assetFiles??={};
  for(const asset of Object.values(boot.servedAssets)){
   const sha256=hash(path.join(assets,asset.path));
   if(plan.assetFiles[asset.path]&&plan.assetFiles[asset.path].sha256!==sha256)throw Error('Shared asset changed between boots: '+asset.path);
   plan.assetFiles[asset.path]={bytes:asset.bytes,sha256};
  }
  const resourceErrors=boot.requests.filter(r=>r.status>=400||r.error);
  const latest=new Map((boot.assetFetch||[]).map(e=>[e.url,e]));
  const finalAssetErrors=[...latest.values()].filter(e=>e.error);
  plan.resources??=[];plan.resources.push({boot:name,errors:resourceErrors,finalAssetErrors,consoleErrors:boot.console.filter(m=>m.type==='error')});write('plan.json',plan);
 }
 const {compare}=await import('./x0a_compare.mjs');
 const result=await compare({...directories,out:path.join(out,'parity.json'),crops:path.join(out,'crops'),views,times:plan.times,tiers:plan.tiers});
 plan.measuredPairs=result.measured;
 plan.colourPass=result.pass;
 // Conservative resource gate: retain aborted requests for host review as well.
 // This is separate from the measured raw/noise colour gate.
 plan.resourcePass=plan.resources.every(r=>!r.errors.length&&!r.consoleErrors.length&&!r.finalAssetErrors.length);
 plan.status=result.pass&&plan.resourcePass?'PASS':'FAIL';write('plan.json',plan);
 if(plan.status!=='PASS')process.exitCode=1;
}catch(error){plan.status='INCOMPLETE';plan.error=String(error.stack||error);write('plan.json',plan);throw error;}
