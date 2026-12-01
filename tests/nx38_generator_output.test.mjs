import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync,unlinkSync,readdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {MODULES,GENERATOR,temporary,removeTemporary,sourceFixture,inputFiles,snapshot,observe,child,assertIsolated,outputHashes} from './fixtures/nx38/helpers.mjs';
import {aggregateDeadline,createScope,inScope} from './fixtures/nx159/scope.mjs';
import {pause,waitUntil} from './fixtures/nx159/process.mjs';
import {performance} from 'node:perf_hooks';
import {lifetimeProof} from './fixtures/nx159/proof.mjs';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
const INPUT_FILES=inputFiles(ROOT),AGGREGATE=aggregateDeadline();
const fixture=name=>fileURLToPath(new URL('./fixtures/nx38/'+name,import.meta.url));
const api=(source,options,cwd,action='generate')=>child([fixture('api.mjs'),join(source,GENERATOR),action,JSON.stringify(options)],{cwd});
const cli=(source,args,cwd)=>child([join(source,GENERATOR),...args],{cwd});
const success=run=>{assert.equal(run.code,0,run.stderr);return JSON.parse(run.stdout);};
const sameOutputs=(a,b)=>assert.deepEqual(outputHashes(a),outputHashes(b));
async function together(runs){
  const results=await Promise.allSettled(runs);
  for(const result of results)assert.equal(result.status,'fulfilled',String(result.reason));
  return results.map(result=>result.value);
}
function put(root,file,bytes){const path=join(root,file);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,bytes);return path;}
async function protectedRun(t,run){
  const scope=createScope({signal:t.signal,deadline:AGGREGATE,traceIO:t.name.includes('simultaneous API/CLI')});
  t.after(()=>scope.close());
  try{await inScope(scope,async()=>{
    const temp=temporary(),inputs=snapshot(ROOT,INPUT_FILES),reader=observe(ROOT,MODULES);
    scope.verify(async()=>{
      const stopped=reader.samples;reader.stop();await pause(15);
      assert.equal(reader.samples,stopped,'sample count frozen after idempotent stop');
      assert.deepEqual(reader.changes,[],'live canonical observer');assert.ok(reader.samples>=2);
      assert.deepEqual(snapshot(ROOT,MODULES),reader.before,'canonical raw bytes and nanosecond mtimes');
      assert.deepEqual(snapshot(ROOT,INPUT_FILES),inputs,'full read-only source input closure');
      t.diagnostic('canonical observer samples='+reader.samples+'; raw hashes/mtimes and '+Object.keys(inputs).length+' source inputs unchanged');
    });
    await run(temp,scope);
  });}
  finally{
    for(const event of scope.events.filter(e=>e.type==='root-removed'))assert.equal(existsSync(event.root),false,'caller-owned temp tree cleaned');
    t.diagnostic('NX159_PROFILE '+JSON.stringify({name:t.name,...scope.profile(),aggregateMs:900_000-AGGREGATE.remaining()}));
  }
}

test('NX38: requested private modules exist and protected source bytes/mtimes never change', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
    // Also safe on the unmodified base: generation is confined to this source fixture.
    const source=sourceFixture(ROOT,temp,{immutable:true}),out=join(temp,'private');
    const reader=observe(source,MODULES);
    let run;
    try{run=await child(['--input-type=module','-e',
      'const {generate}=await import(process.argv[1]); console.log(JSON.stringify(await generate({outDir:process.argv[2]})));',
      pathToFileURL(join(source,GENERATOR)).href,out],{cwd:temp});}
    finally{reader.stop();}
    assert.equal(run.code,0,run.stderr);
    assertIsolated(source,out,reader);
}));

test('NX38: simultaneous API/CLI roots from another cwd keep input URLs anchored and consumers usable', {timeout:240_000}, async t=>protectedRun(t,async (temp,scope)=>{
  const cwd=join(temp,'caller'),a=join(temp,'api output # %'),b=join(temp,'cli output # %'),c=join(temp,'same process one'),d=join(temp,'same process two');mkdirSync(cwd);
  // Invalid decoys in both cwd and output roots prove reads still use the committed source ROOT.
  for(const root of [cwd,a,b,c,d])put(root,'tools/data/kite_spots_exclude.json','NX38 invalid decoy survey');
  const reader=observe(ROOT,MODULES);
  let runs;
  try{runs=await together([
    api(ROOT,{outDir:'../api output # %',candidatesPath:'api-candidates.json'},cwd),
    cli(ROOT,['--candidates','cli-candidates.json','--out-dir','../cli output # %'],cwd),
    api(ROOT,{outDirs:['../same process one','../same process two']},cwd,'parallel'),
  ]);}finally{reader.stop();}
  const [apiResult,cliResult,sameProcessResults]=runs.map(success);
  assert.deepEqual(apiResult,cliResult);assert.deepEqual(Object.keys(apiResult).sort(),['candidates','counts','exclusions','spots']);
  assert.equal(apiResult.spots.length,Object.values(apiResult.counts).reduce((a,b)=>a+b,0));
  assert.ok(apiResult.candidates>=apiResult.spots.length);assert.ok(apiResult.exclusions>0);
  for(const [out,name] of [[a,'api-candidates.json'],[b,'cli-candidates.json']]){
    assertIsolated(ROOT,out,reader);
    assert.equal(JSON.parse(readFileSync(join(cwd,name),'utf8')).length,apiResult.candidates);
    assert.equal(existsSync(join(out,name)),false,'candidatesPath remains relative to cwd');
    assert.equal(readFileSync(join(out,'tools/data/kite_spots_exclude.json'),'utf8'),'NX38 invalid decoy survey');
  }
  sameOutputs(a,b);
  assert.deepEqual(sameProcessResults,[apiResult,apiResult]);
  for(const out of [c,d]){assertIsolated(ROOT,out,reader);sameOutputs(a,out);}
  assert.deepEqual(readFileSync(join(cwd,'api-candidates.json')),readFileSync(join(cwd,'cli-candidates.json')));
  const resultFile=put(temp,'result.json',JSON.stringify(apiResult));
  const consumed=await child([fixture('consumer.mjs'),a,ROOT,resultFile],{cwd});
  assert.equal(consumed.code,0,consumed.stderr);
  const surveys=scope.events.filter(e=>e.type==='survey-start'),writes=scope.events.filter(e=>e.type==='module-written');
  const producers=[...new Set(surveys.map(e=>e.pid))];
  const spans=producers.map(pid=>({pid,start:Math.min(...surveys.filter(e=>e.pid===pid).map(e=>e.at)),
    end:Math.max(...writes.filter(e=>e.pid===pid).map(e=>e.at)),writes:writes.filter(e=>e.pid===pid).map(e=>e.file)}));
  assert.ok(spans[0].writes.length===2&&spans[1].writes.length===2,'both API/CLI children actually produced both modules');
  assert.ok(Math.max(spans[0].start,spans[1].start)<Math.min(spans[0].end,spans[1].end),'two actual output producers overlap');
  const parallel=surveys.filter(e=>e.pid===producers[2]);
  assert.equal(parallel.length,2,'same process starts two real surveys');
  assert.ok(parallel[1].at<Math.min(...writes.filter(e=>e.pid===producers[2]).map(e=>e.at)),'both API roots in flight before output completion');
  assert.equal(spans[2].writes.length,4,'same process writes both independent roots');
  assert.equal(scope.profile().peakChildren,2,'fan-out is capped at two real children');
  t.diagnostic('NX159_OVERLAP '+JSON.stringify(spans));
  t.diagnostic('API/CLI and two same-process API calls return identical results with unchanged cwd; scoped loader resolves only private spots ./life2.js to committed life2.js');
}));

test('NX38: write:false emits neither module, retains candidatesPath, and import alone writes nothing', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
  const out=join(temp,'dry'),candidate=join(temp,'dry-candidates.json');
  const imported=await api(ROOT,{outDir:out},temp,'import');assert.equal(imported.code,0,imported.stderr);
  assert.equal(existsSync(out),false);assert.deepEqual(readdirSync(temp),[]);
  const dry=success(await api(ROOT,{write:false,outDir:out,candidatesPath:candidate},temp));
  assert.equal(existsSync(out),false);assert.equal(JSON.parse(readFileSync(candidate,'utf8')).length,dry.candidates);
  // null/omitted defaults are safe under write:false even against the real source.
  for(const options of [{write:false},{write:false,outDir:null}])assert.deepEqual(success(await api(ROOT,options,temp)),dry);
}));

test('NX38: legacy omitted/null API and default CLI write identical content only in a disposable source tree', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
  const source=sourceFixture(ROOT,temp,{immutable:true}),out=join(temp,'private'),inputs=snapshot(source,inputFiles(source));
  const expected=success(await api(source,{outDir:out},temp));
  for(const f of MODULES)unlinkSync(join(source,f));
  assert.deepEqual(success(await api(source,{},temp)),expected);sameOutputs(source,out);
  assert.deepEqual(success(await cli(source,[],temp)),expected);sameOutputs(source,out);
  assert.deepEqual(success(await api(source,{outDir:null},temp)),expected);sameOutputs(source,out);
  for(const f of MODULES)assert.deepEqual(readFileSync(join(source,f)),readFileSync(join(out,f)),'legacy bytes and headers');
  assert.deepEqual(snapshot(source,inputFiles(source)),inputs);
  t.diagnostic('scratch default outputs inspected in place; nothing copied back to canonical modules');
}));

test('NX38: malformed CLI roots/options and non-string API roots reject before any write, including candidates', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
  const source=sourceFixture(ROOT,temp,{immutable:true}),candidate=join(temp,'must-not-exist.json'),out=join(temp,'must-not-exist');
  const inputs=snapshot(source,inputFiles(source)),reader=observe(source,MODULES);
  const malformed=[
    ['--out-dir'],['--out-dir',''],['--out-dir','  '],['--out-dir','--candidates',candidate],
    ['--out-dir','-x'],['--out-dir',out,'--out-dir',out],['--out-dir='+out],
    ['--out-dir',out,'--unknown'],['--out-dir',out,'--candidates'],
    ['--out-dir',out,'--candidates',''],['--out-dir',out,'--candidates','--out-dir'],
    ['--out-dir',out,'--candidates',candidate],
  ];
  try{
    for(const args of malformed){
      const run=await cli(source,['--candidates',candidate,...args],temp);
      assert.notEqual(run.code,0,JSON.stringify(args));assert.match(run.stderr,/Unknown option|Duplicate option|Missing directory\/path value/);
      assert.equal(existsSync(candidate),false,'parse all options before writing candidates');
      assert.equal(existsSync(out),false,'invalid explicit roots never become default ROOT');
    }
    const run=await api(source,{candidatesPath:candidate},temp,'invalid');assert.equal(run.code,0,run.stderr);
    assert.equal(existsSync(candidate),false);
  }finally{reader.stop();}
  assert.deepEqual(reader.changes,[]);assert.deepEqual(snapshot(source,MODULES),reader.before);
  assert.deepEqual(snapshot(source,inputFiles(source)),inputs);
}));

test('NX38: blocked roots, mid-write rejection and thrown survey failure stay inside caller-owned temporary roots', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
  const blocked=put(temp,'blocked','NX38 regular file');
  for(const run of [await api(ROOT,{outDir:blocked},temp),await cli(ROOT,['--out-dir',blocked],temp)]){
    assert.notEqual(run.code,0);assert.match(run.stderr,/ENOTDIR|EEXIST/);
  }
  assert.equal(readFileSync(blocked,'utf8'),'NX38 regular file');
  for(const [name,call] of [['api',out=>api(ROOT,{outDir:out},temp)],['cli',out=>cli(ROOT,['--out-dir',out],temp)]]){
    const out=join(temp,name+'-partial');mkdirSync(join(out,MODULES[1]),{recursive:true});
    const run=await call(out);assert.notEqual(run.code,0);assert.match(run.stderr,/EISDIR/);
    assert.ok(existsSync(join(out,MODULES[0])),'failure after first module leaves only a private partial tree');
  }
  const out=join(temp,'survey-failed'),candidate=join(temp,'survey-candidates.json');
  const run=await api(ROOT,{outDir:out,candidatesPath:candidate},temp,'fail-survey');
  assert.notEqual(run.code,0);assert.match(run.stderr,/NX38 injected survey read failure/);
  assert.equal(existsSync(out),false);assert.equal(existsSync(candidate),false);
}));

test('NX38: mutation controls catch source redirection and one private byte in determinism/canonical comparisons', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
  const source=sourceFixture(ROOT,temp,{immutable:true}),generator=join(source,GENERATOR),out=join(temp,'redirected');
  const code=readFileSync(generator,'utf8'),mutated=code.replace('const outputRoot=outDir===null?fileURLToPath(ROOT):resolve(outDir);','const outputRoot=fileURLToPath(ROOT);');
  assert.notEqual(mutated,code,'routing mutation must actually be applied');writeFileSync(generator,mutated);
  const reader=observe(source,MODULES);
  let result;
  try{result=await api(source,{outDir:out},temp);}finally{reader.stop();}
  success(result);assert.throws(()=>assertIsolated(source,out,reader),/private output routing and source isolation/);
  assert.ok(reader.changes.length>0,'observer catches deliberate source writes without restoration');
  const a=join(temp,'a'),b=join(temp,'b');
  const runs=await together([api(ROOT,{outDir:a},temp),api(ROOT,{outDir:b},temp)]);runs.forEach(success);sameOutputs(a,b);
  writeFileSync(join(b,MODULES[0]),Buffer.concat([readFileSync(join(b,MODULES[0])),Buffer.from(' ')]));
  assert.throws(()=>sameOutputs(a,b),assert.AssertionError,'one byte breaks the actual normalized hash comparison');
  // Exercise that same comparator against the real committed reference without adopting generated drift.
  const reference=join(temp,'canonical-copy');
  for(const f of MODULES){mkdirSync(dirname(join(reference,f)),{recursive:true});copyFileSync(join(ROOT,f),join(reference,f));}
  sameOutputs(reference,ROOT);
  writeFileSync(join(reference,MODULES[1]),Buffer.concat([readFileSync(join(reference,MODULES[1])),Buffer.from(' ')]));
  assert.throws(()=>sameOutputs(reference,ROOT),assert.AssertionError,'one private byte breaks canonical comparison');
  t.diagnostic('both deliberate mutations rejected; J12b retains its unmodified A=B and A=canonical hash assertions');
}));

// Every task Provides path/regex, plus its report documentation markers. Source checks supplement behavior.
const PROVIDES=[
  ['tools/gen_kite_spots.mjs',/export const KITE_GENERATOR_OUTPUT_VERSION\s*=\s*1\b/],
  ['tools/gen_kite_spots.mjs',/export async function generate\(\{[^}]*\boutDir\b/],
  ['tools/gen_kite_spots.mjs',/--out-dir/],
  ['docs/NX38c_REPORT.md',/NX38_OUTPUT_ROOT/],
  ['docs/NX38c_REPORT.md',/NX38_RESULT_SHAPE/],
  ['docs/NX38c_REPORT.md',/## NX38 \(2026-11-10\)/],
];
const REQUIRES=[
  ['tools/gen_kite_spots.mjs',/export async function createSurvey\(/],
  ['tools/gen_kite_spots.mjs',/export async function generate\(/],
  ['tests/j12b_spots.test.mjs',/two generator runs produce byte-identical checked-in outputs/],
  ['js/shared/kite_spots.js',/export const KITE_SPOTS\b/],
  ['js/hobby/kite_obst.js',/export function kiteObstacles\(/],
];
test('NX38: all Provides/REQUIRES contracts match verbatim, including produced module exports', {timeout:240_000}, async t=>protectedRun(t,async temp=>{
  for(const [kind,rows] of [['Provides',PROVIDES],['REQUIRES',REQUIRES]])for(const [path,regex] of rows){
    assert.match(readFileSync(join(ROOT,path),'utf8'),regex,path+' '+regex);t.diagnostic(kind+' '+path+' :: '+regex);
  }
  const out=join(temp,'contract-output');success(await api(ROOT,{outDir:out},temp));
  for(const [file,regex] of REQUIRES.filter(([file])=>MODULES.includes(file)))assert.match(readFileSync(join(out,file),'utf8'),regex);
}));

test('NX159: cancellation reaps child and observer before removing temp',{timeout:30_000},async t=>{
  await lifetimeProof({t,child,observe,temporary,removeTemporary,source:ROOT,modules:MODULES});
});

test('NX159: cancellation drains queued work and cleanup preserves the original failure',{timeout:8000},async t=>{
  const scope=createScope({signal:t.signal,deadline:aggregateDeadline(7000,2000)});
  t.after(()=>scope.close());
  let operations,reader,temp;
  await inScope(scope,async()=>{
    temp=temporary();reader=observe(ROOT,MODULES);
    operations=Array.from({length:3},()=>child(['-e','setInterval(()=>{},1000)'],{cwd:temp,scope}));
    await waitUntil(()=>scope.events.filter(e=>e.type==='ready').length===2,performance.now()+3000,'two ready workers');
    assert.equal(operations[2].lifetime.pid,undefined,'third child remains queued');
    scope.cancel(Error('NX159 queue cancelled'));
    const results=await Promise.allSettled(operations);
    for(const result of results){assert.equal(result.status,'rejected');assert.match(String(result.reason),/NX159 queue cancelled/);}
  });
  assert.equal(existsSync(temp),false);assert.equal(scope.profile().children,2);
  assert.ok(operations.slice(0,2).every(op=>op.lifetime.eof));
  const frozen=reader.samples;reader.stop();await pause(30);assert.equal(reader.samples,frozen);
  assert.equal(scope.close(),scope.close(),'cleanup settles once');
  const failure=createScope({signal:t.signal,deadline:aggregateDeadline(3000,1000)});
  const original=Error('NX159 original assertion'),cleanup=Error('NX159 cleanup failure');
  failure.verify(()=>{throw cleanup;});
  await assert.rejects(inScope(failure,()=>{throw original;}),error=>{
    assert.equal(error.cause,original);assert.equal(error.errors[0],original);
    assert.ok(error.errors[1].errors.includes(cleanup));return true;
  });
  t.diagnostic('NX159_QUEUE cap=2 queued=1 cancelled=3 EOF=2 observer=frozen root=removed original+cleanup=retained');
});
