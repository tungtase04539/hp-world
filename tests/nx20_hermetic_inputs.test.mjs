import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OWNED = [
  'tests/gfx_street_data.test.mjs', 'tests/gfx_xb8a_shaderpin.test.mjs',
  'tests/v2/fixtures/nx08/bootstrap.mjs', 'tests/v2/g15d_transit.test.mjs',
  'tests/v2/g2d_host.test.mjs', 'tests/v2/g4b_data.test.mjs',
  'tests/v2/g5a_data.test.mjs', 'tests/v2/g5b_integration.test.mjs',
  'tests/v2/g5d_acceptance.test.mjs', 'tests/v2/g7_rules.test.mjs',
];
// Actual E10 assertion at dispatch root 5e8351c; NK1 owns the remaining path.
const BASE_MISSING = [...OWNED, 'tests/npc5/nk1b.test.mjs'];
function census() {
  // Read the real assertion's actual array through Node's structured test events.
  // No copy of E10's scanner, rules, allowlist or import traversal lives here.
  const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'nx20-census-'));
  const reporter=path.join(temporary,'reporter.mjs');
  fs.writeFileSync(reporter,`export default async function* (events) {
    for await(const e of events)if(['test:pass','test:fail'].includes(e.type))
      yield JSON.stringify({type:e.type,name:e.data.name,actual:e.data.details?.error?.cause?.actual})+'\\n';
  }`);
  const env = {...process.env}; delete env.NODE_TEST_CONTEXT;
  let r;
  try { r=spawnSync(process.execPath, ['--test','--test-reporter',reporter,'tests/e10_hermetic_census.test.mjs'], {cwd:ROOT,env,encoding:'utf8',timeout:30000}); }
  finally { fs.rmSync(temporary,{recursive:true,force:true}); }
  assert.ok(r.status===0||r.status===1,r.stdout+r.stderr);
  const events=r.stdout.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
  const target=events.find(e=>e.name==='E10 every pinned Git, host or box input declares its environment contract');
  const result={seen:!!target,missing:target?.type==='test:fail'?target.actual:[],otherFailures:events.filter(e=>e.type==='test:fail'&&e!==target).map(e=>e.name)};
  assert.equal(result.seen, true, 'real E10 contract assertion must execute');
  assert.deepEqual(result.otherFailures, []);
  assert.ok(Array.isArray(result.missing), 'capture real E10 missing-list assertion');
  return result.missing;
}

test('NX20 real E10 census has zero owned misses and no added misses', t => {
  const missing = census();
  t.diagnostic('E10 actual missing: ' + JSON.stringify(missing));
  const paths = missing.map(entry => entry.split(': ')[0]);
  assert.deepEqual(paths.filter(p => !BASE_MISSING.includes(p)), [], 'no new E10 misses');
  assert.deepEqual(paths.filter(p => OWNED.includes(p)), [], 'ten NX20 input contracts must close');
});

const GROUPS = {
  xd3:{member:'xd3/street_kit.json.gz', consumer:'tests/gfx_street_data.test.mjs', pattern:'XD3 pinned', env:'XD3_INPUT'},
  g4b:{member:'g4b/D5/data/kitchen.json.gz', consumer:'tests/v2/g4b_data.test.mjs', pattern:'G4b checked originals', env:'G4B_INPUT'},
  g5a:{member:'g5a/d5/assets/layouts/giao_hang.svg.gz', consumer:'tests/v2/g5a_data.test.mjs', pattern:'G5a provenance', env:'HPW_G5A_ATTACH'},
  g5b:{member:'g5b/legacy-snapshot.json.gz', consumer:'tests/v2/g5b_integration.test.mjs', pattern:'G5b flag off', env:'G5B_BASE'},
  g5d:{member:'g5d/d5/assets/layouts/giao_hang.svg.gz', consumer:'tests/v2/g5d_acceptance.test.mjs', pattern:'G5d source/table/layout', env:'G5D_INPUT'},
  g7:{member:'g7/furniture.json.gz', consumer:'tests/v2/g7_rules.test.mjs', pattern:'G7 generated D3', env:'G7_D3_DATA'},
};
const FIXTURES=path.join(ROOT,'tests/fixtures/nx20');
function cleanEnv(extra={}) {
  const env={...process.env};
  for(const key of ['NODE_TEST_CONTEXT','XD3_INPUT','XB8A_PRE_BASE','G4B_INPUT','HPW_G5A_ATTACH','G5B_BASE','G5B_BASE_REF','G5B_EVIDENCE','G5D_INPUT','G5D_HISTORY_BASE','G7_D3_DATA','NX08_SESSION','NX08_OUT','PW_REAL_PATH'])delete env[key];
  return {...env,...extra};
}
// Disposable read overlays exercise the real consumers and their spawned
// generators/snapshot child. The repository, its fixtures and pins stay intact.
function runConsumer(file,{pattern,env={},reads={},modules={}}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nx20-probe-'));
  try {
    const mappings={},moduleMappings={};let serial=0;
    for(const [target,bytes] of Object.entries(reads)) {
      const copy=path.join(dir,'read-'+serial++);
      if(bytes!==null)fs.writeFileSync(copy,bytes);
      mappings[path.resolve(ROOT,target)]=copy;
    }
    for(const [target,source] of Object.entries(modules)) {
      const copy=path.join(dir,'module-'+serial++);fs.writeFileSync(copy,source);
      moduleMappings[new URL(target,new URL('../',import.meta.url)).href]=copy;
    }
    const loader=path.join(dir,'loader.mjs');
    fs.writeFileSync(loader,`import fs from 'node:fs';const map=${JSON.stringify(moduleMappings)};
      export async function load(url,context,next){if(map[url])return {format:'module',shortCircuit:true,source:fs.readFileSync(map[url],'utf8')};return next(url,context);}`);
    const preload=path.join(dir,'preload.mjs');
    fs.writeFileSync(preload,`import fs from 'node:fs';import fsp from 'node:fs/promises';import {fileURLToPath,pathToFileURL} from 'node:url';import {syncBuiltinESMExports,register} from 'node:module';
      const map=${JSON.stringify(mappings)};
      const mapped=value=>{const name=value instanceof URL?fileURLToPath(value):value;return typeof name==='string'&&Object.hasOwn(map,name)?map[name]:value;};
      for(const key of ['readFileSync','lstatSync','statSync','existsSync','accessSync']){const original=fs[key];fs[key]=(file,...args)=>original(mapped(file),...args);}
      for(const key of ['readFile','lstat','stat','access']){const original=fsp[key];fsp[key]=(file,...args)=>original(mapped(file),...args);}
      syncBuiltinESMExports();register(pathToFileURL(${JSON.stringify(loader)}));`);
    const childEnv=cleanEnv(env);
    if(Object.keys(reads).length||Object.keys(modules).length)childEnv.NODE_OPTIONS=(childEnv.NODE_OPTIONS||'')+' --import='+new URL('file://'+preload).href;
    const reporter=path.join(dir,'reporter.mjs');
    fs.writeFileSync(reporter,`export default async function* (events) {
      for await(const e of events){
        if(e.type==='test:stderr')yield String(e.data.message).slice(0,4000);
        if(e.type==='test:fail'){const error=e.data.details.error.cause||e.data.details.error;yield JSON.stringify({name:e.data.name,code:error.code||e.data.details.error.code,signal:e.data.details.error.signal,message:String(error.message||error).slice(0,2000)})+'\\n';}
        if(e.type==='test:summary')yield '# pass '+e.data.counts.passed+'\\n# skipped '+e.data.counts.skipped+'\\n';
      }
    }`);
    const args=['--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter',reporter];
    if(pattern)args.push('--test-name-pattern',pattern);
    args.push(file);
    const r=spawnSync(process.execPath,args,{cwd:ROOT,env:childEnv,encoding:'utf8',timeout:30000,maxBuffer:32*1024*1024});
    return {...r,output:r.stdout+r.stderr};
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}
function rejected(t,label,result,diagnostic) {
  assert.equal(result.status,1,label+': expected real consumer failure, '+result.output.slice(-2000));
  assert.match(result.output,diagnostic,label+': useful input/assertion diagnostic');
  t.diagnostic(label+': exit 1; '+diagnostic);
}

// Dynamic imports let the census regression be independently replayed on BASE.
test('NX20 Provides version/function, every default and override, and idempotent owned disposal',async()=>{
  const {NX20_INPUTS_VERSION,resolveNx20Inputs}=await import('./helpers/nx20_inputs.mjs');
  assert.equal(NX20_INPUTS_VERSION,1);assert.equal(typeof resolveNx20Inputs,'function');
  const source=fs.readFileSync(path.join(ROOT,'tests/helpers/nx20_inputs.mjs'),'utf8');
  assert.match(source,/export const NX20_INPUTS_VERSION\s*=\s*1\b/);
  assert.match(source,/export function resolveNx20Inputs\(/);
  const manifest=JSON.parse(fs.readFileSync(path.join(FIXTURES,'manifest.json')));
  assert.equal(manifest.version,1);
  for(const group of Object.keys(GROUPS)) {
    const input=resolveNx20Inputs(group);
    try {
      for(const member of manifest.groups[group])assert.equal(fs.statSync(path.join(input.dir,member.member)).size,member.rawBytes);
      const supplied=resolveNx20Inputs(group,{override:input.dir});
      assert.equal(supplied.dir,input.dir);supplied.dispose();supplied.dispose();
      assert.equal(fs.existsSync(input.dir),true,'caller owns explicit override');
      assert.throws(()=>resolveNx20Inputs(group,{override:''}),new RegExp('NX20 '+group+'/'));
      assert.throws(()=>resolveNx20Inputs(group,{override:path.join(input.dir,'absent')}),new RegExp('NX20 '+group+'/'));
    } finally {input.dispose();input.dispose();}
    assert.equal(fs.existsSync(input.dir),false,'owned temporary data removed: '+group);
  }
  assert.throws(()=>resolveNx20Inputs('unknown'),/NX20 unknown\/manifest.json: unknown input group/);
  const mkdtemp=fs.mkdtempSync;
  try {
    fs.mkdtempSync=()=>{throw Error('controlled temporary-directory failure');};
    assert.throws(()=>resolveNx20Inputs('xd3'),/NX20 xd3\/<temporary directory>: controlled temporary-directory failure/);
  } finally {fs.mkdtempSync=mkdtemp;}
});

test('NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes',async t=>{
  for(const [group,spec] of Object.entries(GROUPS))await t.test(group,async child=>{
    const {resolveNx20Inputs}=await import('./helpers/nx20_inputs.mjs');
    const original=resolveNx20Inputs(group);child.after(original.dispose);
    const valid=runConsumer(spec.consumer,{pattern:spec.pattern});assert.equal(valid.status,0,valid.output);
    assert.match(valid.output,/# pass 1\b/);assert.match(valid.output,/# skipped 0\b/);
    if(group!=='g5b'){
      const supplied=runConsumer(spec.consumer,{pattern:spec.pattern,env:{[spec.env]:original.dir}});
      assert.equal(supplied.status,0,supplied.output);
    }
    for(const strict of ['0','1']) {
      const fixture='tests/fixtures/nx20/'+spec.member;
      rejected(t,group+' missing strict='+strict,runConsumer(spec.consumer,{pattern:spec.pattern,env:{HP_TEST_STRICT:strict},reads:{[fixture]:null}}),new RegExp('NX20 '+group+'/.*ENOENT'));
      rejected(t,group+' corrupt strict='+strict,runConsumer(spec.consumer,{pattern:spec.pattern,env:{HP_TEST_STRICT:strict},reads:{[fixture]:Buffer.from('corrupt required gzip')}}),new RegExp('NX20 '+group+'/.*SHA256'));
      const bad=JSON.parse(fs.readFileSync(path.join(FIXTURES,'manifest.json')));bad.version=2;
      rejected(t,group+' version strict='+strict,runConsumer(spec.consumer,{pattern:spec.pattern,env:{HP_TEST_STRICT:strict},reads:{'tests/fixtures/nx20/manifest.json':JSON.stringify(bad)}}),new RegExp('NX20 '+group+'/manifest.json: unsupported fixture version 2'));
      rejected(t,group+' override strict='+strict,runConsumer(spec.consumer,{pattern:spec.pattern,env:{HP_TEST_STRICT:strict,[spec.env]:path.join(original.dir,'absent-override')}}),group==='g5b'?/G5B_BASE.*vehicles.js.*missing/:new RegExp('NX20 '+group+'/.*ENV '+spec.env));
    }
  });
});

test('NX20 fixture manifest canonicalizes CRLF and rejects absent/corrupt manifest',t=>{
  const spec=GROUPS.xd3,text=fs.readFileSync(path.join(FIXTURES,'manifest.json'),'utf8');
  const r=runConsumer(spec.consumer,{pattern:spec.pattern,reads:{'tests/fixtures/nx20/manifest.json':text.replaceAll('\n','\r\n')}});
  assert.equal(r.status,0,r.output);
  for(const bytes of [null,'{invalid'])rejected(t,'manifest unreadable',runConsumer(spec.consumer,{pattern:spec.pattern,reads:{'tests/fixtures/nx20/manifest.json':bytes}}),/NX20 xd3\/manifest.json:/);
});

const jsonMutation=(file,mutate)=>{const value=JSON.parse(fs.readFileSync(path.join(ROOT,file)));mutate(value);return JSON.stringify(value);};
test('NX20 real consumers reject substantive source/output/shader/legacy/D3 mutations',async t=>{
  const cases=[
    ['XD3 source hash',GROUPS.xd3,{'content/gfx/street_kit.json':jsonMutation('content/gfx/street_kit.json',v=>v.source.sha256['street_kit.json']='0'.repeat(64))},{}],
    ['XD3 part reference',GROUPS.xd3,{'content/gfx/street_kit.json':jsonMutation('content/gfx/street_kit.json',v=>v.items[0].parts[0].t='missing_type')},{}],
    ['G4 dish',GROUPS.g4b,{'content/v2/jobs_food_look.json':jsonMutation('content/v2/jobs_food_look.json',v=>v.foods[0].parts[0].token='fd.missing')},{}],
    ['G4 anchor',GROUPS.g4b,{'content/v2/jobs_food_look.json':jsonMutation('content/v2/jobs_food_look.json',v=>v.anchors[Object.keys(v.anchors)[0]].x+=1)},{}],
    ['G5a layout',GROUPS.g5a,{'content/v2/jobs_transport.json':jsonMutation('content/v2/jobs_transport.json',v=>v.transportDetails.giao_hang.layout.sha256='0'.repeat(64))},{}],
    ['G5d SVG',GROUPS.g5d,{},{}],
    ['D3 parts',GROUPS.g7,{'content/v2/furniture.json':jsonMutation('content/v2/furniture.json',v=>v.rows.find(r=>!r.legacy).parts[0].p[0]+=.5)},{}],
  ];
  const {gzipSync,gunzipSync}=await import('node:zlib');
  const svg='tests/fixtures/nx20/g5d/d5/assets/layouts/giao_hang.svg.gz';
  const raw=gunzipSync(fs.readFileSync(path.join(ROOT,svg))).toString('utf8').replace('viewBox="','viewBox="99 ');
  cases.find(c=>c[0]==='G5d SVG')[2][svg]=gzipSync(raw);
  const shader='js/horizon_city.js',shaderSource=fs.readFileSync(path.join(ROOT,shader),'utf8');
  assert.ok(shaderSource.includes('cityxNoise()<cityxFade(vHorizonXZ)'));
  cases.push(['shader patch',{consumer:'tests/gfx_xb8a_shaderpin.test.mjs',pattern:'legacy terrain vertex'}, {[shader]:shaderSource.replaceAll('cityxNoise()<cityxFade(vHorizonXZ)','cityxNoise()<0.5*cityxFade(vHorizonXZ)')},{}]);
  const constants='js/shared/constants.js',c=fs.readFileSync(path.join(ROOT,constants),'utf8');
  assert.ok(c.includes('moto: 11.11'));
  cases.push(['legacy constant',GROUPS.g5b,{}, {[constants]:c.replace('moto: 11.11','moto: 11.12')}]);
  const vehicles='js/vehicles.js',v=fs.readFileSync(path.join(ROOT,vehicles),'utf8');
  assert.ok(v.includes("body.name = 'player_motorbike'"));
  cases.push(['legacy callback',GROUPS.g5b,{}, {[vehicles]:v.replace("body.name = 'player_motorbike'","body.name = 'nx20_mutated_motorbike'")}]);
  for(const [label,spec,reads,modules] of cases)await t.test(label,()=>rejected(t,label,runConsumer(spec.consumer,{pattern:spec.pattern,reads,modules}),/ERR_ASSERTION|NX20 g5d\/.*SHA256/));
});

test('NX20 historical opt-ins reject supplied bad paths/refs independently of strict mode',t=>{
  const owned=fs.mkdtempSync(path.join(os.tmpdir(),'nx20-history-reject-'));t.after(()=>fs.rmSync(owned,{recursive:true,force:true}));
  for(const strict of ['0','1'])for(const [file,pattern,key] of [
    ['tests/gfx_xb8a_shaderpin.test.mjs','legacy shaders equal','XB8A_PRE_BASE'],
    ['tests/v2/g5b_integration.test.mjs','G5b hooks','G5B_BASE'],
    ['tests/v2/g5b_integration.test.mjs','G5b hooks','G5B_BASE_REF'],
    ['tests/v2/g5d_acceptance.test.mjs','G5d source/table/layout','G5D_HISTORY_BASE'],
  ])rejected(t,key+' strict='+strict,runConsumer(file,{pattern,env:{HP_TEST_STRICT:strict,[key]:key.endsWith('_REF')?path.basename(owned)+'-nonexistent-ref':path.join(owned,'no-history')}}),new RegExp(key));
});

test('NX20 G5a actual generator rejects stale output after a valid fixture reproduction',async()=>{
  const {resolveNx20Inputs}=await import('./helpers/nx20_inputs.mjs');
  const input=resolveNx20Inputs('g5a'),out=fs.mkdtempSync(path.join(os.tmpdir(),'nx20-g5a-output-'));
  const run=args=>spawnSync(process.execPath,['tools/v2/gen_g5_data.mjs','--input',input.dir,'--out-root',out,...args],{cwd:ROOT,encoding:'utf8',timeout:30000,env:cleanEnv()});
  try {
    for(const args of [[],['--check']]){const r=run(args);assert.equal(r.status,0,r.stdout+r.stderr);}
    const file=path.join(out,'content/v2/jobs_transport.json');fs.appendFileSync(file,' ');
    const stale=run(['--check']);assert.equal(stale.status,1);assert.match(stale.stderr,/stale content\/v2\/jobs_transport.json/);
    assert.equal(fs.readFileSync(file,'utf8').endsWith(' '),true);
  }finally{input.dispose();fs.rmSync(out,{recursive:true,force:true});}
});

test('NX20 HH:MM accepts exactly the old digit language; G2d expected quality still controls evaluation',t=>{
  const source=fs.readFileSync(path.join(ROOT,'tests/v2/g15d_transit.test.mjs'),'utf8');
  assert.ok(source.includes('assert.match(wait.gameClock, /^[0-9]{2}:[0-9]{2}$/)'));
  const before=new RegExp('^'+'\\d'.repeat(2)+':'+'\\d'.repeat(2)+'$'),after=/^[0-9]{2}:[0-9]{2}$/;
  for(let i=0;i<10000;i++){const s=String(i).padStart(4,'0'),text=s.slice(0,2)+':'+s.slice(2);assert.equal(after.test(text),before.test(text));assert.equal(after.test(text),true);}
  for(const s of ['', '1:23','12:3','123:45','12:345','ab:cd','１２:３４','١٢:٣٤','12-34','12:34\n','\n12:34','12:34 '])assert.equal(after.test(s),before.test(s),JSON.stringify(s));
  const file='tests/v2/g2d_host.test.mjs',original=fs.readFileSync(path.join(ROOT,file),'utf8');
  const valid=runConsumer(file,{pattern:'G2d dummy evaluation'});assert.equal(valid.status,0,valid.output);
  assert.ok(original.includes('quality: 1.25, flags: [], verifiedMinutes: 4'));
  rejected(t,'G2d quality control',runConsumer(file,{pattern:'G2d dummy evaluation',modules:{[file]:original.replace('quality: 1.25, flags: [], verifiedMinutes: 4','quality: 1.24, flags: [], verifiedMinutes: 4')}}),/ERR_ASSERTION/);
});

test('NX20 NX08 validates live metadata and bridge, coalesces its owner, restores env and cleans owned outputs without a browser',t=>{
  const script=`
    import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
    import cp from 'node:child_process';import {EventEmitter} from 'node:events';import {syncBuiltinESMExports} from 'node:module';
    const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'nx20-session-'));
    const bridge=${JSON.stringify(path.join(ROOT,'tests/v2/fixtures/nx08/bridge.mjs'))};
    const real=path.join(temporary,'real.mjs');fs.writeFileSync(real,'export const chromium={};');
    const metadata=out=>({real,clientLog:path.join(out,'clients.jsonl'),ownerLog:path.join(out,'owner.jsonl'),ownerPid:43210,sessionCount:1,startedAt:new Date().toISOString(),deadlineSeconds:9600,cdpURL:'http://127.0.0.1:12345'});
    const originalWrite=fs.writeFileSync;let child,mode='ready',spawns=0,out,fetches=0,signals=[];
    function writeSession(dir,changes={}){fs.mkdirSync(dir,{recursive:true});const s={...metadata(dir),...changes};originalWrite(s.clientLog,'');originalWrite(s.ownerLog,'');originalWrite(path.join(dir,'session.json'),JSON.stringify(s));return path.join(dir,'session.json');}
    cp.spawn=(exe,args,options)=>{spawns++;out=options.env.NX08_OUT;assert.equal(options.env.NODE_TEST_CONTEXT,undefined);child=new EventEmitter();child.pid=43211;
      queueMicrotask(()=>{if(mode==='spawn-error')child.emit('error',Error('stub child failed'));else{writeSession(out,mode==='bad-child'?{sessionCount:2}:{});originalWrite(path.join(out,'READY'),'ready');}});return child;};
    fs.writeFileSync=(file,...args)=>{const result=originalWrite(file,...args);if(String(file)===path.join(out||'','FINISH'))queueMicrotask(()=>child.emit('exit',0,null));return result;};
    process.kill=(pid,signal)=>{signals.push([pid,signal]);if(pid===43212)throw Error('stub dead owner');return true;};
    globalThis.fetch=async url=>{fetches++;assert.equal(new URL(url).hostname,'127.0.0.1');return {ok:mode!=='bad-health',status:503,json:async()=>({webSocketDebuggerUrl:'ws://127.0.0.1:12345/devtools/browser/stub'})};};
    syncBuiltinESMExports();
    const {startSharedSession}=await import(${JSON.stringify(new URL('./v2/fixtures/nx08/bootstrap.mjs',import.meta.url).href)});
    const envKeys=['NX08_SESSION','NX08_OUT','PW_REAL_PATH','PW_PATH','CHROME_PATH','G9_PHONE_OUT','G17BF_EVIDENCE','G17B_EVIDENCE'];
    const envState=()=>Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
    const reset=()=>{for(const key of envKeys.filter(key=>key!=='CHROME_PATH'))delete process.env[key];mode='ready';};
    try {
      reset();process.env.PW_PATH=real;const before=envState();
      const [stop,alsoStop]=await Promise.all([startSharedSession(),startSharedSession()]);
      assert.equal(stop,alsoStop);assert.equal(spawns,1);assert.equal(process.env.PW_PATH,bridge);assert.equal(process.env.PW_REAL_PATH,real);
      const owned=out;assert.ok(owned.startsWith(os.tmpdir()+path.sep));assert.ok(fs.existsSync(owned));await stop();await stop();
      assert.equal(fs.existsSync(owned),false);assert.deepEqual(envState(),before);
      reset();process.env.NX08_OUT=path.join(temporary,'explicit-output');const explicitStop=await startSharedSession(),kept=out;await explicitStop();
      assert.ok(fs.existsSync(path.join(kept,'FINISH')));assert.equal(process.env.NX08_OUT,path.join(temporary,'explicit-output'));
      reset();const borrowed=path.join(temporary,'borrowed'),session=writeSession(borrowed);process.env.NX08_SESSION=session;process.env.PW_PATH=bridge;process.env.PW_REAL_PATH=real;
      const externalBefore=envState(),count=spawns;const leave=await startSharedSession();await leave();await leave();assert.equal(spawns,count);assert.equal(fs.existsSync(path.join(borrowed,'FINISH')),false);assert.deepEqual(envState(),externalBefore);
      for(const [label,changes,envChange,diagnostic] of [
        ['real',{real:path.join(temporary,'absent')},{},/NX08_SESSION\\/real/],
        ['owner',{sessionCount:2},{},/NX08_SESSION\\/owner/],
        ['dead owner',{ownerPid:43212},{},/stub dead owner/],
        ['expired',{startedAt:'2000-01-01T00:00:00Z'},{},/expired/],
        ['bridge',{}, {PW_PATH:real},/NX08_SESSION\\/PW_PATH/],
        ['real metadata',{}, {PW_REAL_PATH:bridge},/NX08_SESSION\\/PW_REAL_PATH/],
        ['remote CDP',{cdpURL:'http://192.0.2.1:12345'},{},/loopback/],
      ]){reset();process.env.NX08_SESSION=writeSession(borrowed,changes);process.env.PW_PATH=bridge;Object.assign(process.env,envChange);const calls=fetches;await assert.rejects(startSharedSession(),diagnostic,label);if(label==='remote CDP')assert.equal(fetches,calls);}
      reset();process.env.NX08_SESSION=path.join(temporary,'missing-session');await assert.rejects(startSharedSession(),/NX08_SESSION\\/session.json/);
      originalWrite(session,'{invalid');process.env.NX08_SESSION=session;await assert.rejects(startSharedSession(),/NX08_SESSION\\/session.json/);
      reset();mode='bad-health';process.env.NX08_SESSION=writeSession(borrowed);await assert.rejects(startSharedSession(),/NX08_SESSION\\/cdpURL/);
      for(const failure of ['spawn-error','bad-child']){reset();mode=failure;const envBefore=envState();await assert.rejects(startSharedSession(),failure==='spawn-error'?/stub child failed/:/NX08_SESSION\\/owner/);assert.equal(fs.existsSync(out),false);assert.deepEqual(envState(),envBefore);}
      reset();process.env.NX08_OUT='';await assert.rejects(startSharedSession(),/NX08_OUT: empty output directory/);
      assert.equal(signals.some(([,signal])=>signal!==0),false,'normal FINISH cleanup; no unrelated process signals');
      console.log('NX08 stub controls passed; native browser launches=0; spawned stub owners='+spawns);
    } finally {fs.rmSync(temporary,{recursive:true,force:true});}
  `;
  for(const strict of ['0','1']) {
    const r=spawnSync(process.execPath,['--input-type=module'],{cwd:ROOT,env:cleanEnv({HP_TEST_STRICT:strict}),input:script,encoding:'utf8',timeout:15000});
    assert.equal(r.status,0,r.stdout+r.stderr);t.diagnostic('strict='+strict+': '+r.stdout.trim());
  }
});

test('NX20 shader pins are required and invalid explicit history never substitutes them',t=>{
  const file='tests/fixtures/gfx_xb8a/base.json';
  for(const strict of ['0','1'])for(const bytes of [null,'{invalid'])rejected(t,'shader pin input strict='+strict,runConsumer('tests/gfx_xb8a_shaderpin.test.mjs',{env:{HP_TEST_STRICT:strict},reads:{[file]:bytes}}),/ENOENT|SyntaxError/);
});
