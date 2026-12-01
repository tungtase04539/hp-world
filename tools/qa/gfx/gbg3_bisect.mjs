import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

export const BEHAVIOR_FIELDS=Object.freeze(['data.edge','data.edgeCover','data.floors','data.dead','samples','frontEdges']);
export const CHANGE_POINT_LIMITATION='Equal endpoint vectors prune a segment: an unseen A -> B -> A change inside that segment cannot be detected.';
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const revision=p=>typeof p==='string'?p:p?.rev??p?.sha;
function fieldsOf(value) {
 const input=record(value?.fields)?value.fields:value;
 if(!record(input))throw Error('Evaluator must return the six behavior fields');
 return Object.fromEntries(BEHAVIOR_FIELDS.map(field=>{
  const value=input[field]??(field.startsWith('data.')?input.data?.[field.slice(5)]:undefined);
  if(!nonempty(value))throw Error('Missing behavior hash: '+field);
  return [field,value];
 }));
}
const differing=(a,b)=>BEHAVIOR_FIELDS.filter(field=>a[field]!==b[field]);

/** Validate supplied identity metadata before any caller fills omitted metadata. */
export function validateMeasurement(value,{rev,reduced,driverHash,requireRenderer=false}={}) {
 if(rev!==undefined&&!nonempty(rev))throw Error('Expected measurement revision must be nonempty');
 if(reduced!==undefined&&typeof reduced!=='boolean')throw Error('Expected reduced recipe must be boolean');
 if(record(value)&&Object.hasOwn(value,'rev')&&rev!==undefined&&value.rev!==rev)throw Error('Measurement revision mismatch: expected '+rev+', received '+String(value.rev));
 if(record(value)&&Object.hasOwn(value,'reduced')&&reduced!==undefined&&value.reduced!==reduced)throw Error('Measurement recipe mismatch for '+rev+': expected reduced='+reduced+', received '+String(value.reduced));
 if(record(value)&&Object.hasOwn(value,'driverHash')&&driverHash!==undefined&&value.driverHash!==driverHash)throw Error('Measurement driver provenance mismatch for '+rev);
 const fields=fieldsOf(value),renderer=typeof value?.renderer==='string'?value.renderer:value?.renderer?.gpu;
 if(requireRenderer&&(!nonempty(renderer)||!/swiftshader/i.test(renderer)))throw Error('Invalid software run '+rev+': SwiftShader renderer required');
 return {fields,renderer};
}

/**
 * Validate either supported saved endpoint schema without trusting its PASS,
 * identity or reduced-equivalence claims. Supplied per-run metadata must match;
 * omitted identity metadata is allowed for vector-only fake evaluators.
 */
export function validateEndpointReport(report,{base,candidate,driverHash}={}) {
 if(!record(report)||report.pass!==true)throw Error('Saved endpoint report must have pass=true');
 for(const [label,expected]of [['base',base],['candidate',candidate]]){
  if(!nonempty(expected))throw Error('Expected endpoint revision is required');
  const saved=report[label]??report[label+'Rev'];
  if(saved!==expected||[label,label+'Rev'].some(key=>Object.hasOwn(report,key)&&report[key]!==expected))throw Error('Saved endpoints have different revisions: '+label);
 }
 if(Object.hasOwn(report,'driverHash')&&report.driverHash!==driverHash)throw Error('Saved endpoint driver provenance differs');
 const full={},small={},measurements=[];
 for(const [label,rev]of [['base',base],['candidate',candidate]]){
  const rows=report.runs?.[label];
  if(!Array.isArray(rows)||rows.length!==2)throw Error('Saved endpoints need two full runs for '+label);
  const vectors=rows.map(row=>validateMeasurement(row,{rev,reduced:false,driverHash,requireRenderer:true}));
  if(differing(vectors[0].fields,vectors[1].fields).length)throw Error('Unreproducible saved endpoint '+rev);
  full[label]=vectors[0].fields;
  const reducedRow=report.reduced?.[label],reducedMeasurement=validateMeasurement(reducedRow,{rev,reduced:true,driverHash,requireRenderer:true});
  small[label]=reducedMeasurement.fields;
  for(let index=0;index<2;index++)measurements.push({row:rows[index],rev,reduced:false,...vectors[index]});
  measurements.push({row:reducedRow,rev,reduced:true,...reducedMeasurement});
 }
 if(differing(full.base,full.candidate).length!==BEHAVIOR_FIELDS.length)throw Error('Saved endpoint gate failed: all six fields must differ');
 const reducedEquivalent=['base','candidate'].every(label=>!differing(full[label],small[label]).length);
 const comparison=BEHAVIOR_FIELDS.map((field,index)=>({field,base:full.base[field],candidate:full.candidate[field],historicalBase:HISTORICAL.base[index],historicalCandidate:HISTORICAL.candidate[index],
  baseMatchesGBG3:full.base[field]===HISTORICAL.base[index],candidateMatchesGBG3:full.candidate[field]===HISTORICAL.candidate[index],differs:true}));
 return {base,candidate,driverHash,measurements,aaIdentity:{base:true,candidate:true},comparison,allSixDiffer:true,
  cpuMatchesGBG3:comparison.every(row=>row.baseMatchesGBG3&&row.candidateMatchesGBG3),reducedEquivalent,interiorRecipe:reducedEquivalent?'C1/day':'full'};
}

/**
 * Find every adjacent change reachable by recursively splitting differing vectors.
 * Points are ordered revision strings (or {rev}/{sha}); evaluate(rev) is async and
 * returns a flat six-field vector, nested behavior, or {fields, ...metadata}.
 * Both endpoints are evaluated twice before pruning; interior evaluations are
 * cached. Results are ordered {field,before,after,beforeRev,commit,index} records.
 * This is endpoint-pruned bisection, not an exhaustive scan; see the limitation
 * above for reversions hidden inside equal endpoint segments.
 */
export function findChangePoints(points,evaluate) {
 return (async()=>{
  if(!Array.isArray(points)||points.length<2)throw Error('At least two ordered points required');
  if(typeof evaluate!=='function')throw Error('An evaluator is required');
  const revs=points.map(revision);
  if(revs.some(rev=>!nonempty(rev))||new Set(revs).size!==revs.length)throw Error('Points must contain distinct nonempty revisions');
  const cache=new Map();
  async function read(index,repeat=false) {
   const rev=revs[index];
   if(!repeat&&cache.has(rev))return cache.get(rev);
   const {fields}=validateMeasurement(await evaluate(rev),{rev});
   if(cache.has(rev)){
    const changed=differing(cache.get(rev),fields);
    if(changed.length)throw Error('Unreproducible endpoint '+rev+': same-rev mismatch in '+changed.join(', '));
   }
   cache.set(rev,fields);return fields;
  }
  await read(0);await read(0,true);
  await read(revs.length-1);await read(revs.length-1,true);
  const changes=[];
  async function split(left,right) {
   const a=await read(left),b=await read(right),changed=differing(a,b);
   if(!changed.length)return;
   if(right===left+1){
    for(const field of changed)changes.push({field,before:a[field],after:b[field],beforeRev:revs[left],commit:revs[right],index:right});
    return;
   }
   const middle=Math.floor((left+right)/2);
   await read(middle);
   await split(left,middle);await split(middle,right);
  }
  await split(0,revs.length-1);return changes;
 })();
}

/**
 * Preserve every supplied transition, including several transitions of one field.
 * Merge metadata is [{sha,tag,commits:[sha|{sha|rev}],intended,evidence,...}].
 * A change may supply mergeSha, innerCommit, intended, evidence and an explicit
 * unresolvedReason. A row needs both hashes and either commit or that reason;
 * missing history or ownership is never silently converted to an attribution.
 * innerCommit names the first measured branch change; innerTransitions retains
 * the full chain when several commits contribute to the aggregate after hash.
 */
export function attributionTable(changes,merges=[]) {
 if(!Array.isArray(changes)||!Array.isArray(merges))throw Error('Changes and merges must be arrays');
 return changes.map(change=>{
  if(!record(change)||!BEHAVIOR_FIELDS.includes(change.field))throw Error('Unknown behavior field');
  if(!nonempty(change.before)||!nonempty(change.after))throw Error('Attribution requires both before and after hashes');
  const commit=nonempty(change.commit)?change.commit:null;
  const unresolvedReason=nonempty(change.unresolvedReason)?change.unresolvedReason:null;
  if(!commit&&!unresolvedReason)throw Error('Attribution requires a commit or an explicit unresolved reason');
  const explicitMerge=change.mergeSha??(typeof change.merge==='string'?change.merge:change.merge?.sha);
  const merge=merges.find(m=>m?.sha===(explicitMerge??commit))??merges.find(m=>Array.isArray(m?.commits)&&m.commits.some(c=>revision(c)===commit));
  const mergeSha=explicitMerge??merge?.sha??null;
  const intended=change.intended??merge?.intended??'unclear';
  if(!['yes','no','unclear'].includes(intended))throw Error('Intended must be yes, no, or unclear');
  return {...change,commit,merge:mergeSha,innerCommit:change.innerCommit??(commit&&mergeSha&&commit!==mergeSha?commit:null),
   tag:change.tag??merge?.tag??null,intended,evidence:change.evidence??merge?.evidence??[],
   ...(unresolvedReason?{unresolvedReason}:{})};
 });
}

const HISTORICAL={
 base:['3b087301','430e2804','e4ccfe11','bd14d865','ec0beb45','f1f40664'],
 candidate:['eec0c51c','c854e667','be5c6a20','27139099','44b13ddd','b99d1ac0'],
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:60000,maxBuffer:32*1024*1024,windowsHide:true}).trim();
const resolveRev=rev=>git('rev-parse','--verify','--end-of-options',rev+'^{commit}');
const writeJSON=(file,value)=>fs.writeFile(file,JSON.stringify(value,null,2)+'\n');
async function maybeJSON(file) {
 try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(error){if(error.code==='ENOENT')return null;throw error;}
}
function options(argv) {
 const result={baseRev:'433f29fb31f0',candidateRev:'dca77711e1e6',head:'HEAD'};
 const names=new Map([['--out','out'],['--driver','driver'],['--base-rev','baseRev'],['--candidate-rev','candidateRev'],['--head','head']]);
 for(let i=0;i<argv.length;i++){
  if(argv[i]==='--endpoints-only'){result.endpointsOnly=true;continue;}
  if(argv[i]==='--reuse-endpoints'){result.reuseEndpoints=true;continue;}
  const key=names.get(argv[i]);
  if(!key||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Usage: --out <directory> --driver <absolute module> [--base-rev <rev>] [--candidate-rev <rev>] [--head <rev>] [--endpoints-only] [--reuse-endpoints]');
  result[key]=argv[++i];
 }
 if(!result.out||!result.driver||!path.isAbsolute(result.driver))throw Error('--out and an absolute --driver module path are required');
 result.out=path.resolve(result.out);return result;
}

/*
 * CLI orchestration for exported-tree measurements. The driver owns the unchanged
 * preload recipe, tree/assets exports, audio patch, QUIET waits, timeouts and
 * serial browser lifecycle. It exports evaluate(rev,{name,reduced}) returning
 * {fields,renderer,dir,wallMs,...}; metadata may be exported for provenance.
 * No checkout is used here. Every git subprocess has a 60-second timeout.
 */
async function main(argv) {
 const args=options(argv),out=args.out;
 await fs.mkdir(out,{recursive:true});
 const base=resolveRev(args.baseRev),candidate=resolveRev(args.candidateRev),head=resolveRev(args.head);
 git('merge-base','--is-ancestor',base,candidate);
 const driverHash=createHash('sha256').update(await fs.readFile(args.driver)).digest('hex');
 const driver=await import(pathToFileURL(path.resolve(args.driver)).href);
 if(typeof driver.evaluate!=='function')throw Error('Driver must export evaluate(rev,{name,reduced})');
 const logFile=path.join(out,'bisect-log.jsonl'),cache=new Map();
 let serial=0;
 try{
  const lines=(await fs.readFile(logFile,'utf8')).split(/\r?\n/).filter(Boolean);
  for(const [index,line]of lines.entries()){
   let entry;try{entry=JSON.parse(line);}catch{throw Error('Invalid resumable log at line '+(index+1));}
   if(entry.driverHash!==driverHash)throw Error('Driver changed since resumable log was written');
   if(!nonempty(entry.rev)||typeof entry.reduced!=='boolean')throw Error('Invalid resumable measurement metadata at line '+(index+1));
   const {fields}=validateMeasurement(entry,{rev:entry.rev,reduced:entry.reduced,driverHash,requireRenderer:true}),key=entry.rev+'|'+entry.reduced;
   if(cache.has(key)&&differing(cache.get(key).fields,fields).length)throw Error('Unreproducible logged revision '+entry.rev);
   cache.set(key,{...entry,fields});
  }
 }catch(error){if(error.code!=='ENOENT')throw error;}
 async function run(rev,{name='bisect',reduced=false,repeat=false}={}) {
  const key=rev+'|'+reduced;
  if(!repeat&&cache.has(key))return cache.get(key);
  const started=Date.now(),runName=name+'-'+rev.slice(0,12)+'-'+started+'-'+(++serial);
  process.stdout.write(JSON.stringify({event:'evaluate',rev,name:runName,reduced})+'\n');
  const result=await driver.evaluate(rev,{name:runName,reduced});
  const {fields,renderer}=validateMeasurement(result,{rev,reduced,driverHash,requireRenderer:true});
  const entry={...(record(result)?result:{}),rev,name:runName,reduced,fields,renderer,wallMs:Date.now()-started,driverHash,recordedAt:new Date().toISOString()};
  await fs.appendFile(logFile,JSON.stringify(entry)+'\n');
  if(cache.has(key)&&differing(cache.get(key).fields,fields).length)throw Error('Unreproducible endpoint '+rev+': same-rev mismatch');
  cache.set(key,entry);return entry;
 }
 const endpointsFile=path.join(out,'endpoints.json');
 let endpoints=await maybeJSON(endpointsFile);
 if(args.reuseEndpoints&&endpoints?.pass!==true)throw Error('--reuse-endpoints requires a saved PASS endpoint report');
 if(endpoints?.pass===true){
  const validated=validateEndpointReport(endpoints,{base,candidate,driverHash});
  for(const {row,rev,reduced,fields,renderer}of validated.measurements){
   const key=rev+'|'+reduced;
   if(cache.has(key)&&differing(cache.get(key).fields,fields).length)throw Error('Saved endpoint disagrees with resumable log: '+rev);
   const entry={...row,rev,reduced,fields,renderer,driverHash,importedEndpoint:true,endpointReport:endpointsFile};
   await fs.appendFile(logFile,JSON.stringify(entry)+'\n');cache.set(key,entry);
  }
  // Keep the externally saved report intact; normalize its two supported schemas
  // only in memory after independently checking every supplied measurement.
  const {measurements,reducedEquivalent,...summary}=validated;
  endpoints={...endpoints,...summary,reduced:{...endpoints.reduced,equivalent:reducedEquivalent}};
 }
 if(endpoints&&typeof endpoints.pass!=='boolean')throw Error('Saved endpoint report pass must be boolean');
 if(endpoints&&(endpoints.base!==base||endpoints.candidate!==candidate||endpoints.driverHash!==driverHash))throw Error('Existing endpoints have different revisions or driver provenance');
 if(!endpoints?.pass){
  endpoints={schema:'hp.gbg3a.endpoints/1',base,candidate,head,driverHash,driver:args.driver,driverMetadata:driver.metadata??null,
   createdAt:new Date().toISOString(),runs:{base:[],candidate:[]},aaIdentity:{base:false,candidate:false},pass:false,limitation:CHANGE_POINT_LIMITATION};
  try{
   for(const [label,rev]of [['base',base],['candidate',candidate]]){
    for(let i=0;i<2;i++){
     endpoints.runs[label].push(await run(rev,{name:'endpoint-'+label+'-full-'+(i+1),repeat:true}));
     await writeJSON(endpointsFile,endpoints);
    }
    const changed=differing(endpoints.runs[label][0].fields,endpoints.runs[label][1].fields);
    if(changed.length)throw Error('Unreproducible endpoint '+rev+': '+changed.join(', '));
    endpoints.aaIdentity[label]=true;
   }
   const a=endpoints.runs.base[0].fields,b=endpoints.runs.candidate[0].fields;
   endpoints.comparison=BEHAVIOR_FIELDS.map((field,index)=>({field,base:a[field],candidate:b[field],historicalBase:HISTORICAL.base[index],historicalCandidate:HISTORICAL.candidate[index],
    baseMatchesGBG3:a[field]===HISTORICAL.base[index],candidateMatchesGBG3:b[field]===HISTORICAL.candidate[index],differs:a[field]!==b[field]}));
   endpoints.cpuMatchesGBG3=endpoints.comparison.every(row=>row.baseMatchesGBG3&&row.candidateMatchesGBG3);
   endpoints.allSixDiffer=endpoints.comparison.every(row=>row.differs);
   if(!endpoints.allSixDiffer)throw Error('Endpoint gate failed: all six behavior fields must differ');
   endpoints.reduced={};
   for(const [label,rev]of [['base',base],['candidate',candidate]])endpoints.reduced[label]=await run(rev,{name:'endpoint-'+label+'-C1-day',reduced:true,repeat:true});
   endpoints.reduced.equivalent=['base','candidate'].every(label=>!differing(endpoints.runs[label][0].fields,endpoints.reduced[label].fields).length);
   endpoints.interiorRecipe=endpoints.reduced.equivalent?'C1/day':'full';
   endpoints.pass=true;
  }catch(error){endpoints.error=error.message;throw error;}
  finally{await writeJSON(endpointsFile,endpoints);}
 }
 process.stdout.write(JSON.stringify({event:'endpoints',pass:endpoints.pass,cpuMatchesGBG3:endpoints.cpuMatchesGBG3,interiorRecipe:endpoints.interiorRecipe})+'\n');
 if(args.endpointsOnly)return;
 const reduced=endpoints.reduced.equivalent;
 // Real endpoint repetitions above bypass the cache. Bisection reuses those
 // independently verified measurements and never launches duplicate probes.
 const evaluate=async rev=>(await run(rev,{reduced})).fields;
 const points=[base,...git('rev-list','--reverse','--first-parent',base+'..'+candidate).split(/\r?\n/).filter(Boolean)];
 if(points.at(-1)!==candidate||resolveRev(points[1]+'^1')!==base)throw Error('BASE is not on the candidate first-parent chain');
 const firstParentChanges=await findChangePoints(points,evaluate),merges=[];
 for(const sha of points.slice(1)){
  const [commit,parents,subject]=git('show','-s','--format=%H%x00%P%x00%s',sha).split('\0');
  const merge={sha:commit,parents:parents.split(' ').filter(Boolean),subject,tag:/^merge\(([^)]+)\)/i.exec(subject)?.[1]??null,commits:[]};
  if(merge.parents.length>1)merge.commits=git('rev-list','--reverse','--topo-order',merge.parents[0]+'..'+merge.parents[1]).split(/\r?\n/).filter(Boolean);
  merges.push(merge);
 }
 const results={schema:'hp.gbg3a.changes/1',base,candidate,head,driverHash,reduced,points,firstParentChanges,branchChanges:[],merges,
  limitation:CHANGE_POINT_LIMITATION,attribution:attributionTable(firstParentChanges,merges)};
 const changesFile=path.join(out,'changes.json');await writeJSON(changesFile,results);
 for(const merge of merges.filter(m=>firstParentChanges.some(change=>change.commit===m.sha))){
  if(merge.parents.length<2||merge.commits.length<=1){merge.unit='merge';continue;}
  const branch=git('rev-list','--reverse','--first-parent',merge.parents[0]+'..'+merge.parents[1]).split(/\r?\n/).filter(Boolean);
  const branchPoints=[resolveRev(branch[0]+'^1'),...branch];
  let unavailable=null;
  for(const rev of branchPoints){try{git('cat-file','-e',rev+'^{tree}');}catch(error){unavailable='Tree unavailable for '+rev+': '+error.message;break;}}
  if(unavailable){merge.unit='merge';merge.unresolvedReason=unavailable;await writeJSON(changesFile,results);continue;}
  merge.unit='branch';merge.branchPoints=branchPoints;
  const changes=await findChangePoints(branchPoints,evaluate);
  results.branchChanges.push(...changes.map(change=>({...change,mergeSha:merge.sha,tag:merge.tag,unit:'branch'})));
  const tip=await evaluate(merge.parents[1]),merged=await evaluate(merge.sha);
  for(const field of differing(tip,merged))results.branchChanges.push({field,before:tip[field],after:merged[field],beforeRev:merge.parents[1],commit:merge.sha,mergeSha:merge.sha,tag:merge.tag,unit:'integration',
   evidence:'Branch-tip to merge comparison includes changes inherited from the first-parent line.'});
  for(const change of firstParentChanges.filter(change=>change.commit===merge.sha)){
   const inner=changes.filter(row=>row.field===change.field);
   if(inner.length)change.innerTransitions=inner.map(({commit,beforeRev,before,after})=>({commit,beforeRev,before,after}));
   if(inner.length&&inner[0].before===change.before&&inner.at(-1).after===change.after){
    change.innerCommit=inner[0].commit;change.innerCommits=inner.map(row=>row.commit);
   }else{
    change.innerAttributionReason=inner.length?'Measured branch transition hashes do not span the first-parent before/after hashes.':'No branch transition for this field was observed; inspect the measured integration transition.';
   }
  }
  results.attribution=attributionTable(firstParentChanges,merges);
  await writeJSON(changesFile,results);
 }
 results.attribution=attributionTable(firstParentChanges,merges);results.finishedAt=new Date().toISOString();
 await writeJSON(changesFile,results);
 process.stdout.write(JSON.stringify({event:'complete',firstParentChanges:firstParentChanges.length,branchChanges:results.branchChanges.length,changesFile})+'\n');
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 main(process.argv.slice(2)).catch(error=>{process.stderr.write(JSON.stringify({event:'error',error:error.message})+'\n');process.exitCode=1;});
}
