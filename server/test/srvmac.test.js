await import('../../tests/net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';

const fake = async () => ({ code: 0, stdout: '', stderr: '' });
const moduleUrl = new URL('../ops/mac/srvmac.mjs', import.meta.url);
const libUrl = new URL('../ops/mac/lib.mjs', import.meta.url);
async function ownImport(url) {
  try { return await import(url.href); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === url.href) return {}; throw e; }
}

test('SRVMAC1 refuses production up without the owner word', async () => {
  let m;
  try { m = await import('../ops/mac/srvmac.mjs'); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === moduleUrl.href) m = {}; else throw e; }
  const r = typeof m.main === 'function' ? await m.main(['up', '--execute'], { env: {}, runner: fake }) : { code: 'missing' };
  assert.equal(r.code, 2, 'SRVMAC1 up without owner word must exit 2, got ' + r.code);
});

test('SRVMAC1 rejects production Docker argv by default', async () => {
  const m = await ownImport(libUrl);
  assert.equal(typeof m.assertSafeArgs, 'function', 'SRVMAC1 argv guard missing');
  assert.throws(() => m.assertSafeArgs(['compose', '-p', 'phocang-prod', 'down']), /production|forbidden/i);
});

const healthy = () => ({
  healthz: { status: 200, body: { ok: true, build: 'abc123', proto: 1, transport: 'uws' } },
  wsAllowed: 101, wsEvil: 403, wsRoot: 404, status: 200, admin: 404,
  containers: [{ name: 'hpmac-test-game-1', state: 'running', health: 'healthy' }],
  logs: [{ name: 'hpmac-test-game-1', text: 'server ready', ok: true }],
});

test('SRVMAC1 health rejects ws fallback, build mismatch and evil upgrade', async () => {
  const m = await ownImport(libUrl);
  assert.equal(typeof m.evaluateHealth, 'function', 'SRVMAC1 health evaluator missing');
  const obs = healthy();
  obs.healthz.body.transport = 'ws'; obs.healthz.body.build = 'wrong'; obs.wsEvil = 101;
  const r = m.evaluateHealth(obs, { expectBuild: 'abc123', expectProto: 1 });
  assert.equal(r.ok, false);
  for (const id of ['transport_uws', 'build_match', 'ws_evil_403']) assert.equal(r.checks.find(x => x.id === id)?.ok, false, id);
});

test('SRVMAC1 redacts secret contents and credentials', async () => {
  const m = await ownImport(libUrl);
  assert.equal(typeof m.redact, 'function', 'SRVMAC1 redaction missing');
  const sentinel = 'SRVMAC1_PRIVATE_SENTINEL_8b147';
  for (const input of [
    `JWT_PRIVATE_KEY=${sentinel}`,
    JSON.stringify({ path: '/tmp/hpmac-x/secrets/key', contents: sentinel }),
    `postgres://tester:${sentinel}@db:5432/hp`,
    `error reading /tmp/hpmac-x/secrets/key: ${sentinel}`,
  ]) assert.equal(m.redact(input).includes(sentinel), false);
});

import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const fixtures=fileURLToPath(new URL('./fixtures/srvmac/',import.meta.url));
const SHA='fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887', IMAGE='hpmac-game:fa0ec520c2b5-arm64', ID='a'.repeat(64);
async function paths(t) {
  await fs.mkdir(fixtures,{recursive:true});
  const dir=await fs.mkdtemp(path.join(fixtures,'tmp-'));await fs.chmod(dir,0o700);
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const secrets=path.join(dir,'secrets');await fs.mkdir(secrets,{mode:0o700});
  const data={HPMP_IMAGE:IMAGE,HPMP_BUILD:SHA.slice(0,12),HP_COMPOSE_PROJECT_NAME:'hpmac-render',HP_PROD_TOOLS_DIR:path.join(dir,'tools'),HP_OPS_ALERT_DIR:path.join(dir,'alerts')};
  for(const d of [data.HP_PROD_TOOLS_DIR,data.HP_OPS_ALERT_DIR])await fs.mkdir(d);
  await fs.writeFile(path.join(data.HP_PROD_TOOLS_DIR,'prod-worker.mjs'),'// dummy\n');
  for(const k of ['HP_RUNTIME_ENV','HP_GAME_DB_FILE','HP_DB_CA_FILE','HP_SUPABASE_CONFIG_FILE','HP_STORAGE_KEY_FILE','HP_VAPID_KEY_FILE','HP_VOICE_KEY_FILE','HP_TUNNEL_TOKEN_FILE']){
    data[k]=path.join(secrets,k.toLowerCase());await fs.writeFile(data[k],'SRVMAC1_PRIVATE_SENTINEL_8b147\n',{mode:0o600});
  }
  const envFile=path.join(dir,'compose.env');
  const save=()=>fs.writeFile(envFile,Object.entries(data).map(([k,v])=>`${k}='${v}'`).join('\n')+'\n',{mode:0o600});await save();
  const rendered={name:'hpmac-render',services:Object.fromEntries(['game','auth-worker','storage-worker','cloudflared'].map(n=>[n,{read_only:true,cap_drop:['ALL'],security_opt:['no-new-privileges:true'],...(n==='cloudflared'?{}:{platform:'linux/arm64'}),volumes:[{type:'bind',source:data.HP_GAME_DB_FILE,read_only:true}]}]))};
  return {dir,data,envFile,save,rendered};
}
function runnerFor({arch='arm64',uws=true,rendered}={}) {
  const calls=[];
  const runner=async(cmd,args,options)=>{
    calls.push({cmd,args,options});let stdout='';
    if(cmd==='git'&&args[0]==='rev-parse')stdout=SHA+'\n';
    if(cmd==='docker'){
      if(args[0]==='version')stdout='arm64\n';
      if(args[0]==='image')stdout=JSON.stringify({id:'sha256:'+ID,arch,os:'linux',size:12345,revision:SHA});
      if(args[0]==='run')stdout=JSON.stringify({arch:arch==='amd64'?'x64':arch,node:'24.21.0',uws,mainImport:true});
      if(args[0]==='compose'&&args.includes('config'))stdout=JSON.stringify(rendered);
    }
    return {code:0,stdout,stderr:''};
  };
  return {runner,calls};
}

test('SRVMAC1 argv guards every mode, root-bind spelling and invalid argument',async()=>{
  const {assertSafeArgs}=await ownImport(libUrl);
  for(const a of [['system','df'],['builder','prune'],['image','prune'],['run','--privileged'],['run','--privileged=true'],['run','-v','/:/host:ro'],['run','-v/:/host'],['run','--volume=/:/host'],['run','--mount','type=bind,source=/,target=/host'],['run','-v /:/host']])for(const mode of [undefined,'prod-execute'])assert.throws(()=>assertSafeArgs(a,{mode}),undefined,JSON.stringify(a));
  assert.throws(()=>assertSafeArgs(['inspect','hp-box:2']),/forbidden/);assert.throws(()=>assertSafeArgs(['run','bad\narg']),/invalid/);
  assert.doesNotThrow(()=>assertSafeArgs(['compose','-p','phocang-prod','config'],{mode:'prod-execute'}));
  assert.doesNotThrow(()=>assertSafeArgs(['compose','-p','hpmac-smoke','down','-v']));
});

test('SRVMAC1 health table covers all ten checks and absent observations',async()=>{
  const {evaluateHealth}=await ownImport(libUrl),good=evaluateHealth(healthy(),{expectBuild:'abc123',expectProto:1});assert.equal(good.ok,true);assert.equal(good.checks.length,10);
  const table=[['healthz_ok',o=>{o.healthz.status=503;}],['healthz_ok',o=>{o.healthz.body.ok=false;}],['healthz_ok',o=>{o.healthz.body.proto=99;}],['build_match',o=>{o.healthz.body.build='dirty';}],['transport_uws',o=>{o.healthz.body.transport='ws';}],['ws_allowed_101',o=>{o.wsAllowed=403;}],['ws_evil_403',o=>{o.wsEvil=101;}],['root_no_upgrade',o=>{o.wsRoot=101;}],['root_no_upgrade',o=>{o.wsRoot=0;}],['status_200',o=>{o.status=404;}],['admin_404',o=>{o.admin=200;}],['containers_healthy',o=>{o.containers=[];}],['containers_healthy',o=>{o.containers[0].health='starting';}],['no_startup_error',o=>{o.logs[0].text='startup failed';}],['no_startup_error',o=>{o.logs[0].text='Database migration required';}],['no_startup_error',o=>{o.logs[0].ok=false;}],['no_startup_error',o=>{o.logs=[];}]];
  for(const [id,mutate]of table){const o=healthy();mutate(o);const r=evaluateHealth(o,{expectBuild:'abc123',expectProto:1});assert.equal(r.ok,false,id);assert.equal(r.checks.find(c=>c.id===id).ok,false,id);}
  const empty=evaluateHealth({});assert.equal(empty.ok,false);assert.equal(empty.checks.every(c=>!c.ok),true);
});

test('SRVMAC1 injected runner records redacted argv without command output',async()=>{
  const {run}=await ownImport(libUrl),transcript=[];
  const r=await run('example',['JWT_PRIVATE_KEY=SRVMAC1_PRIVATE_SENTINEL_8b147','/tmp/hpmac/secrets/key'],{fake:async()=>({code:7,stdout:'ok'}),transcript});
  assert.equal(r.code,7);assert.equal(r.stdout,'ok');assert.equal(transcript.length,1);assert.equal(JSON.stringify(transcript).includes('SRVMAC1_PRIVATE_SENTINEL'),false);
});

test('SRVMAC1 build archives the ref, isolates context and verifies arm64 uWS',async t=>{
  const {main,REPO}=await ownImport(moduleUrl),p=await paths(t),{runner,calls}=runnerFor();
  const r=await main(['build','--ref',SHA,'--json'],{env:{E:p.dir},runner});assert.equal(r.code,0,JSON.stringify(r));assert.equal(r.tag,IMAGE);
  assert(calls.find(c=>c.cmd==='git'&&c.args[0]==='archive').args.includes(SHA));
  for(const source of ['lib','tools','assets/ui3/icons.svg'])assert(calls.find(c=>c.cmd==='git'&&c.args[0]==='archive').args.includes(source),'SRVIMG archive missing '+source);
  const b=calls.find(c=>c.cmd==='docker'&&c.args[0]==='build');assert.notEqual(b.options.cwd,REPO);assert(b.options.cwd.startsWith(p.dir));
  for(const v of ['server/Dockerfile','HPMP_BUILD='+SHA.slice(0,12),'org.opencontainers.image.revision='+SHA,'linux/arm64',IMAGE])assert(b.args.includes(v),v);
  assert.equal(b.options.env.DOCKER_BUILDKIT,'0');
  const c=calls.find(c=>c.cmd==='docker'&&c.args[0]==='run');for(const v of ['--rm','--read-only','node','--network','none'])assert(c.args.includes(v));
  assert(c.args.at(-1).includes("('uWebSockets.js')"));assert(c.args.at(-1).includes('/app/server/src/main.js'));assert.deepEqual(await fs.readdir(path.join(p.dir,'tmp')),[]);
});

test('SRVMAC1 amd64 build validates x64 and accepts an explicit hpmac tag',async t=>{
  const {main}=await ownImport(moduleUrl),p=await paths(t),{runner,calls}=runnerFor({arch:'amd64'});
  const r=await main(['build','--ref',SHA,'--platform','linux/amd64','--tag','hpmac-release:test'],{env:{E:p.dir},runner});assert.equal(r.code,0,JSON.stringify(r));assert.equal(r.check.arch,'x64');assert(calls.find(c=>c.cmd==='docker'&&c.args[0]==='build').args.includes('linux/amd64'));
});

test('SRVMAC1 image-check fails if uWS did not load',async()=>{
  const {main}=await ownImport(moduleUrl),{runner}=runnerFor({uws:false});const r=await main(['image-check',IMAGE],{env:{},runner});assert.equal(r.code,1);assert.match(r.error,/image-check failed/);
});

test('SRVMAC1 invalid CLI arguments never reach the runner',async()=>{
  const {main}=await ownImport(moduleUrl);let count=0;const runner=async()=>{count++;return {code:0};};
  for(const a of [[],['unknown'],['build'],['build','--ref','-x'],['build','--ref',SHA,'--platform','darwin/arm64'],['health','--project','arbitrary'],['render','--execute'],['image-check',IMAGE,'extra'],['build','--ref',SHA,'--ref',SHA]])assert.equal((await main(a,{env:{},runner})).code,2,JSON.stringify(a));assert.equal(count,0);
});

test('SRVMAC1 render is config-only and catches lost hardening or missing binds',async t=>{
  const p=await paths(t),{main}=await ownImport(moduleUrl),f=runnerFor({rendered:p.rendered}),args=['render','--env-file',p.envFile,'--json'];
  const r=await main(args,{env:{},runner:f.runner});assert.equal(r.code,0,JSON.stringify(r));const c=f.calls.at(-1);assert.equal(c.args.at(-3),'config');assert(c.args.includes('hpmac-render'));assert(c.args.includes('server/ops/mac/compose.mac.yml'));assert.equal(c.args.includes('up'),false);assert.equal(JSON.stringify(r).includes('SRVMAC1_PRIVATE_SENTINEL'),false);
  for(const mutate of [s=>{s.game.ports=[];},s=>{s.game.read_only=false;},s=>{s['auth-worker'].cap_drop=[];},s=>{s['storage-worker'].platform='linux/amd64';},s=>{s.game.volumes[0].source=path.join(p.dir,'missing');},s=>{s.extra={ports:[{target:80,published:80}]};}]){const rendered=structuredClone(p.rendered);mutate(rendered.services);assert.equal((await main(args,{env:{},runner:runnerFor({rendered}).runner})).code,1);}
});

test('SRVMAC1 --prod render refuses missing dummy secrets before Docker',async t=>{
  const p=await paths(t),{main}=await ownImport(moduleUrl);await fs.unlink(p.data.HP_TUNNEL_TOKEN_FILE);const {runner,calls}=runnerFor({rendered:p.rendered});assert.equal((await main(['render','--env-file',p.envFile,'--prod'],{env:{},runner})).code,1);assert.equal(calls.length,0);
});

test('SRVMAC1 preflight detects another_server_live and enforces measured modes',{skip:process.platform==='win32'&&'POSIX file modes (Windows host only; Mac runs it)'},async t=>{
  const p=await paths(t),{main}=await ownImport(moduleUrl),f=runnerFor({rendered:p.rendered}),args=['preflight','--env-file',p.envFile,'--public','https://fixture.invalid'];
  const deps={env:{},runner:f.runner,fetcher:async()=>({status:200,json:async()=>({ok:true})})};
  const live=await main(args,deps);assert.equal(live.code,1);assert.equal(live.checks.find(c=>c.id==='another_server_live').ok,false);
  const gone={...deps,fetcher:async()=>({status:503,json:async()=>({ok:false})})},good=await main(args,gone);assert.equal(good.code,0,JSON.stringify(good));assert.equal(JSON.stringify(good).includes('SRVMAC1_PRIVATE_SENTINEL'),false);
  await fs.chmod(p.data.HP_GAME_DB_FILE,0o644);const wrong=await main(args,gone);assert.equal(wrong.code,1);assert.equal(wrong.checks.find(c=>c.id==='HP_GAME_DB_FILE_mode').ok,false);
});

test('SRVMAC1 plans preserve start/stop order and R1-R3 without execution',async()=>{
  const {main}=await ownImport(moduleUrl);let calls=0;const deps={env:{},runner:async()=>{calls++;throw new Error('must not run');}};
  const up=await main(['plan-up','--image',IMAGE],deps);assert.equal(up.code,0);assert.equal(up.dryRun,true);assert.equal(up.steps[0].command.at(-1),'game');assert(up.steps[1].wait.includes('healthy'));assert.equal(up.steps[2].command.at(-1),'storage-worker');assert.equal(up.steps[3].command.at(-1),'cloudflared');
  const down=await main(['plan-down'],deps);assert.equal(down.steps[0].command.at(-1),'cloudflared');assert.deepEqual(down.steps[1].command.slice(-4),['stop','-t','45','game']);assert.equal(down.steps[2].command.at(-1),'storage-worker');
  const r=await main(['rollback-plan','--image',IMAGE],deps);assert.deepEqual(r.steps.map(s=>s.id),['R1','R2','R3']);assert.equal(calls,0);
});

test('SRVMAC1 up/down require every owner gate before any action',async()=>{
  const {main}=await ownImport(moduleUrl);let calls=0;const runner=async()=>{calls++;return {code:0};};
  for(const c of ['up','down'])for(const [a,env]of [[[],{}],[['--execute'],{}],[['--execute','--owner-said','owner says start'],{}],[['--execute'],{HPW_SRV_EXECUTE:'1'}],[['--execute','--owner-said','short'],{HPW_SRV_EXECUTE:'1'}],[['--owner-said','owner says start'],{HPW_SRV_EXECUTE:'1'}]])assert.equal((await main([c,...a],{env,runner})).code,2);assert.equal(calls,0);
});

test('SRVMAC1 authorized fake execution refuses failed preflight without mutation',async t=>{
  const p=await paths(t),{main}=await ownImport(moduleUrl);p.rendered.name='phocang-prod';const f=runnerFor({rendered:p.rendered});
  const r=await main(['up','--execute','--owner-said','owner test fixture only','--env-file',p.envFile],{env:{HPW_SRV_EXECUTE:'1'},runner:f.runner,fetcher:async()=>({status:200,json:async()=>({ok:true})})});assert.equal(r.code,2);assert.match(r.error,/preflight/);assert.equal(f.calls.some(c=>c.args.includes('up')||c.args.includes('stop')),false);
});

test('SRVMAC1 command failures never expose a secret sentinel',async()=>{
  const {main}=await ownImport(moduleUrl),r=await main(['image-check',IMAGE],{env:{},runner:async()=>({code:1,stderr:'error /tmp/hpmac/secrets/x: SRVMAC1_PRIVATE_SENTINEL_8b147'})});assert.equal(r.code,1);assert.equal(JSON.stringify(r).includes('SRVMAC1_PRIVATE_SENTINEL'),false);
});

test('SRVMAC1 health probes both endpoints and scopes logs to StartedAt',async()=>{
  const {main}=await ownImport(moduleUrl),calls=[],urls=[],probes=[];
  const runner=async(cmd,a)=>{calls.push(a);if(a[0]==='ps')return {code:0,stdout:ID};if(a[0]==='inspect')return {code:0,stdout:JSON.stringify({name:'hpmac-test-game-1',state:'running',health:'healthy',startedAt:'2026-11-13T00:00:00Z',revision:SHA})};if(a[0]==='logs')return {code:0,stdout:'server ready'};throw new Error('unexpected');};
  const fetcher=async url=>{urls.push(url);return {status:url.endsWith('/admin')?404:200,json:async()=>({ok:true,build:SHA.slice(0,12),proto:1,transport:'uws'})};};
  const wsProbe=async(base,p,origin)=>{probes.push({base,p,origin});return p==='/'?404:origin==='https://evil.example'?403:101;};
  const r=await main(['health','--local','http://127.0.0.1:19140','--public','https://fixture.invalid','--project','hpmac-test'],{env:{},runner,fetcher,wsProbe});assert.equal(r.code,0,JSON.stringify(r));assert.equal(r.endpoints.length,2);assert.equal(probes.length,6);assert.equal(urls.length,6);assert(calls.find(a=>a[0]==='logs').includes('2026-11-13T00:00:00Z'));
});

async function smokeFixture(t,{hookCode=0,botsCode=0,preexisting=false,foreign=false}={}){
  const p=await paths(t),calls=[];let started=false,down=false,owner;
  const runner=async(cmd,a,o)=>{calls.push({cmd,args:a,options:o});let stdout='',code=0;
    if(cmd==='docker'){
      if(a[0]==='ps'||a[0]==='volume'&&a[1]==='ls'||a[0]==='network'&&a[1]==='ls')stdout=preexisting||started&&!down?(a[0]==='ps'?ID:'hpmac-smoke-fixture'):'';
      else if(a[0]==='image')stdout=JSON.stringify({arch:'arm64',revision:SHA});
      else if(a.includes('inspect'))stdout=foreign?'some-other-owner':owner;
      else if(a[0]==='compose'&&a.includes('up')){started=true;owner=o.env.HPMAC_OWNER;}
      else if(a[0]==='compose'&&a.includes('down'))down=true;
      else if(a[0]==='compose'&&a.includes('ps'))stdout=ID;
      else if(a[0]==='stats')stdout=JSON.stringify({MemUsage:'120MiB / 2GiB'});
      else if(a[0]==='exec')stdout=JSON.stringify({rssKiB:120000,processCount:2});
    }else if(a.includes('server/bots/run.mjs'))code=botsCode;else code=hookCode;
    return {code,stdout,stderr:code?'fixture failure':''};};
  return {...p,calls,deps:{env:{E:p.dir},runner,reservePort:async()=>({port:19140,release:async()=>{}}),healthMain:async()=>({code:0,ok:true,checks:[]}),readBotReport:async()=>({connect:{everLive:10,errors:{}},decode:{errors:0},acceptance:[{result:'PASS'}],rtt:{p50:1,p95:2}})}};
}

test('SRVMAC1 smoke name guard refuses before commands',async()=>{
  const {main}=await import('../ops/mac/smoke.mjs');let calls=0;for(const project of ['phocang-prod','hp-box','hpmac-','hpmac-UPPER','hpmac-x/../../prod'])assert.equal((await main(['--image',IMAGE,'--project',project],{env:{},runner:async()=>{calls++;}})).code,2);assert.equal(calls,0);
});

test('SRVMAC1 smoke lifecycle verifies bots, memory, cleanup and isolation',async t=>{
  const p=await smokeFixture(t),{main}=await import('../ops/mac/smoke.mjs'),r=await main(['--image',IMAGE,'--env','NQ_BOARD_ENABLED=true'],p.deps);assert.equal(r.code,0,JSON.stringify(r));assert.equal(r.bots.accept,true);assert.equal(r.leftovers,0);assert.equal(r.secretsDeleted,true);assert(r.stats.processRssBytes>0);
  assert.equal(p.calls.find(c=>c.args.includes('up')).options.env.HPMAC_PLATFORM,'linux/arm64');
  const b=p.calls.find(c=>c.args.includes('server/bots/run.mjs'));assert.deepEqual(b.args.slice(b.args.indexOf('--n'),b.args.indexOf('--n')+4),['--n','10','--dur','60']);assert.equal(b.args[b.args.indexOf('--admin')+1],r.url);assert(p.calls.some(c=>c.args.includes('down')&&c.args.includes('-v')));assert.deepEqual(await fs.readdir(path.join(p.dir,'tmp')),[]);
});

test('SRVMAC1 smoke always cleans after hook and bot failures',async t=>{
  const {main}=await import('../ops/mac/smoke.mjs');for(const type of ['hook','bots']){const p=await smokeFixture(t,type==='hook'?{hookCode:7}:{botsCode:7}),r=await main(['--image',IMAGE,...(type==='hook'?['--hook',path.join(p.dir,'hook.mjs')]:[])],p.deps);assert.equal(r.code,1);assert.match(r.error,type==='hook'?/hook/:/bot/);assert.equal(r.leftovers,0);assert.equal(r.secretsDeleted,true);}
});

test('SRVMAC1 smoke refuses existing projects and foreign-owned cleanup',async t=>{
  const {main}=await import('../ops/mac/smoke.mjs'),p=await smokeFixture(t,{preexisting:true}),r=await main(['--image',IMAGE],p.deps);assert.equal(r.code,1);assert.match(r.error,/already exists/);assert.equal(p.calls.some(c=>c.args.includes('up')||c.args.includes('down')),false);
  const other=await smokeFixture(t,{foreign:true}),conflict=await main(['--image',IMAGE,'--no-bots'],other.deps);assert.equal(conflict.code,1);assert.match(conflict.cleanupError,/another session/);assert.equal(other.calls.some(c=>c.args.includes('down')),false);
});

test('SRVMAC1 --keep is explicit and --env cannot override isolation',async t=>{
  const {main}=await import('../ops/mac/smoke.mjs'),p=await smokeFixture(t),r=await main(['--image',IMAGE,'--keep','--no-bots'],p.deps);assert.equal(r.code,0);assert.equal(r.kept,true);assert.equal(p.calls.some(c=>c.args.includes('down')),false);
  let calls=0;for(const v of ['DB_URL=postgres://foreign','NODE_OPTIONS=--import=bad','INVITE_REQUIRED=true','ALLOWED_ORIGINS=*'])assert.equal((await main(['--image',IMAGE,'--env',v],{env:{},runner:async()=>{calls++;}})).code,2);assert.equal(calls,0);
});

import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';

test('SRVMAC1 CLI JSON remains parseable for plans and refusals',()=>{
  const script=fileURLToPath(moduleUrl);
  const planned=JSON.parse(execFileSync(process.execPath,[script,'plan-up','--image',IMAGE,'--json'],{encoding:'utf8',timeout:10000}));
  assert.equal(planned.code,0);assert.equal(planned.environment.HPMP_IMAGE,IMAGE);assert.equal(planned.steps[0].command.at(-1),'game');
  let output;
  try{execFileSync(process.execPath,[script,'up','--execute','--json'],{encoding:'utf8',timeout:10000,env:{PATH:process.env.PATH}});}catch(e){assert.equal(e.status,2);output=e.stdout;}
  assert.equal(JSON.parse(output).code,2);
});

test('SRVMAC1 build --save creates a gzip archive and refuses overwriting it',async t=>{
  const {main}=await ownImport(moduleUrl),p=await paths(t),f=runnerFor(),output=path.join(p.dir,'image.tar.gz');
  const runner=async(cmd,args,o)=>{if(cmd==='docker'&&args[0]==='save'){await fs.writeFile(args[2],'fake Docker image archive');return {code:0};}return f.runner(cmd,args,o);};
  const argv=['build','--ref',SHA,'--save',output];
  const r=await main(argv,{env:{E:p.dir},runner});assert.equal(r.code,0,JSON.stringify(r));assert.equal(gunzipSync(await fs.readFile(output)).toString(),'fake Docker image archive');
  const before=await fs.readFile(output),again=await main(argv,{env:{E:p.dir},runner});assert.equal(again.code,1);assert.deepEqual(await fs.readFile(output),before);
});

test('SRVMAC1 cloudflared needs running while game and workers require Docker health',async()=>{
  const {evaluateHealth}=await ownImport(libUrl),o=healthy();
  o.containers.push({name:'hpmac-test-cloudflared-1',service:'cloudflared',state:'running',health:null});o.logs.push({name:'hpmac-test-cloudflared-1',ok:true,text:'registered tunnel'});
  assert.equal(evaluateHealth(o,{expectBuild:'abc123',expectProto:1}).ok,true);
  o.containers[1].state='exited';assert.equal(evaluateHealth(o,{expectBuild:'abc123',expectProto:1}).ok,false);
  o.containers[1].state='running';o.containers[1].service='auth-worker';assert.equal(evaluateHealth(o,{expectBuild:'abc123',expectProto:1}).checks.find(c=>c.id==='containers_healthy').ok,false);
});

test('SRVMAC1 smoke Compose keeps PostgreSQL private and uses a supported migrating schema',async()=>{
  const text=await fs.readFile(new URL('../ops/mac/compose.smoke.yml',import.meta.url),'utf8');
  assert.match(text,/DB_SCHEMA: public/);assert.match(text,/DB_MIGRATE: 'true'/);assert.match(text,/INVITE_REQUIRED: 'false'/);assert.match(text,/127\.0\.0\.1:\$\{HPMAC_PORT:\?\}:9100/);
  const db=text.split('\n  db:\n')[1].split('\nvolumes:')[0];assert.match(db,/networks: \[backend\]/);assert.doesNotMatch(db,/\n    ports:/);assert.match(text,/backend:\n    internal: true/);
  assert.match(db,/postgres:17@sha256:2d2b8998d31037bf721cfdf764d76ba74171b4fab3431b7f72c27c56ddbdf9e3/);
});
