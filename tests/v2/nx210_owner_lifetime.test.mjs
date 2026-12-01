import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {snapshot,track,live,signalOwned,pause} from './fixtures/nx08/processes.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const fakeOwner=fileURLToPath(new URL('./fixtures/nx08/fake_owner.mjs',import.meta.url));
const helper=new URL('./fixtures/nx08/child.mjs',import.meta.url).href;
const base=process.env.NX08_OUT||process.env.OUT||os.tmpdir();
fs.mkdirSync(base,{recursive:true});
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const descendants=dir=>fs.readdirSync(dir).filter(name=>name.startsWith('contract-')).map(name=>path.join(dir,name));
const ownerSession=dir=>descendants(dir).map(out=>path.join(out,'session.json')).find(file=>fs.existsSync(file));
const ownsFake=dir=>{const file=ownerSession(dir);return file&&read(file).command?.[1]===fakeOwner;};
const childScript=(dir,body)=>`import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';const dir=${JSON.stringify(dir)};const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION));${body}`;

async function scenario(name,env,body,{startupFailure}={}){
 const dir=fs.mkdtempSync(path.join(path.resolve(base),'nx210-'+name+'-'));
 const runner=path.join(dir,'case.test.mjs'),owned=new Map();
 fs.writeFileSync(runner,`import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {runChild} from ${JSON.stringify(helper)};const dir=${JSON.stringify(dir)};test(${JSON.stringify(name)},{timeout:15000},async()=>{assert.equal(JSON.parse(fs.readFileSync(process.env.NX08_SESSION)).command[1],${JSON.stringify(fakeOwner)},'owner override not honoured');${body}});`);
 const childEnv={...process.env,...env,NX08_GAME_SHOT:fakeOwner,NX08_OUT:dir,NX210_CASE_DIR:dir};
 for(const key of ['NX08_SESSION','PW_PATH','PW_REAL_PATH','NODE_TEST_CONTEXT'])delete childEnv[key];
 const started=Date.now();let output='',exitInfo,closed=false,timedOut=false,stopAt,ownerChecked=false;
 const child=spawn(process.execPath,['--test','--test-concurrency=1',runner],{cwd:root,env:childEnv,stdio:['ignore','pipe','pipe']});
 const sample=()=>track(child.pid,owned);sample();
 child.stdout.on('data',data=>{output+=data;});child.stderr.on('data',data=>{output+=data;});
 child.once('error',error=>{output+=error.stack;});
 child.once('exit',(code,signal)=>{exitInfo={code,signal};});child.once('close',()=>{closed=true;});
 try{
  while(!closed||live(owned).length){
   sample();const now=Date.now();
   if(!ownerChecked){
    const file=ownerSession(dir);
    if(file)try{
     const session=read(file);ownerChecked=true;
     fs.writeFileSync(path.join(dir,'override-check.json'),JSON.stringify({at:now,ownerScript:session.command?.[1],honoured:session.command?.[1]===fakeOwner,beforeReady:!fs.existsSync(path.join(path.dirname(file),'READY'))})+'\n');
    }catch(error){if(!(error instanceof SyntaxError))throw error;}
   }
   if(now-started>17000&&stopAt===undefined){timedOut=true;stopAt=now;signalOwned(owned,'SIGTERM');}
   if(stopAt!==undefined&&now-stopAt>500)signalOwned(owned,'SIGKILL');
   if(now-started>19000)break;
   await pause(10);
  }
 }finally{
  sample();
  if(live(owned).length){signalOwned(owned,'SIGTERM');await pause(100);signalOwned(owned,'SIGKILL');for(const end=Date.now()+500;live(owned).length&&Date.now()<end;)await pause(10);}
  fs.writeFileSync(path.join(dir,'driver.tap'),output);
  fs.writeFileSync(path.join(dir,'driver-ownership.json'),JSON.stringify({started,elapsedMs:Date.now()-started,...exitInfo,timedOut,owned:[...owned.values()],live:live(owned)},null,2)+'\n');
 }
 // This is deliberately the FIRST assertion, including startup failures on base.
 assert.ok(ownsFake(dir),'owner override not honoured');
 assert.equal(timedOut,false,output);assert.deepEqual(live(owned),[],'no live owned descendants');
 if(startupFailure){assert.notEqual(exitInfo.code,0,output);assert.match(output,startupFailure);}
 else assert.equal(exitInfo.code,0,output);
 const sessionFile=ownerSession(dir),out=path.dirname(sessionFile),session=read(sessionFile);
 assert.ok(fs.existsSync(path.join(out,'session-stop.json')),'bootstrap stop still clean');
 assert.ok(fs.existsSync(path.join(out,'FINISH')),'shared after hook stops the session');
 const state=snapshot().get(session.ownerPid);assert.ok(!state||state.state==='Z','owner was reaped');
 return {dir,out,session,output,elapsedMs:Date.now()-started};
}

const deathBody=(name,code,childBody)=>`
 const started=Date.now();let reason;
 try{await runChild(${JSON.stringify(name)},['--input-type=module','-e',${JSON.stringify(childBody)}]);}catch(error){reason=error;}
 assert.ok(reason,'owner death must reject');assert.match(reason.message,/owner died/);assert.match(reason.message,/${code}/);
 assert.ok(Date.now()-started<=6000,'owner death must reject within 6 s');
 assert.match(reason.message,/NX210 owner log line 54/);assert.doesNotMatch(reason.message,/^(fetch failed|.*ECONNREFUSED)$/);
 fs.writeFileSync(path.join(dir,'rejection.json'),JSON.stringify({message:reason.message,elapsedMs:Date.now()-started}));
 const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION));
 const exit=JSON.parse(fs.readFileSync(path.join(path.dirname(process.env.NX08_SESSION),'owner-exit.json')));
 assert.equal(exit.code,${code});assert.ok(Date.parse(exit.at));assert.equal(exit.logTail.length,40);assert.equal(exit.logTail[0],'NX210 owner log line 15');
 assert.equal(fs.existsSync(path.join(path.dirname(process.env.NX08_SESSION),'FINISH')),false);
`;

test('NX210 fake_owner: exit 137 promptly cancels a sleeping child and resistant descendant',{timeout:20000},async()=>{
 const dir=path.resolve(base); // Each scenario below gets its own persistent NX08_OUT.
 const code=childScript(dir,`const actual=process.env.NX210_CASE_DIR;const leaf=spawn(process.execPath,['-e',"process.on('SIGTERM',()=>{});setInterval(()=>{},1000)"],{detached:true,stdio:'ignore'});fs.writeFileSync(path.join(actual,'descendant-pid'),String(leaf.pid));fs.writeFileSync(path.join(actual,'child-started'),String(process.pid));setTimeout(()=>{},30000);`);
 const result=await scenario('exit137',{NX210_EXIT_AFTER_MS:'1000'},deathBody('sleeping',137,code));
 const record=read(path.join(result.dir,'sleeping.ownership.json'));assert.deepEqual(record.live,[]);assert.equal(record.timedOut,false);
 const leaf=snapshot().get(Number(fs.readFileSync(path.join(result.dir,'descendant-pid'))));assert.ok(!leaf||leaf.state==='Z');
});

test('NX210 fake_owner: HTTP closes during child fetches, retaining the recorded exit reason',{timeout:20000},async()=>{
 const code=childScript(path.resolve(base),`const actual=process.env.NX210_CASE_DIR;fs.writeFileSync(path.join(actual,'child-started'),String(process.pid));setInterval(()=>{fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(200)}).catch(()=>{});},10);`);
 await scenario('fetch-race',{NX210_EXIT_AFTER_MS:'300',NX210_HTTP_CLOSE_LEAD_MS:'100',NX210_EXIT_CODE:'23'},deathBody('fetching',23,code));
});

test('NX210 fake_owner: port zero avoids a deterministic fixed-port squatter',{timeout:20000},async()=>{
 const result=await scenario('squatter',{NX210_SQUATTER:'1'},`
  const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION));
  const fake=JSON.parse(fs.readFileSync(path.join(path.dirname(process.env.NX08_SESSION),'fake-owner.json')));
  assert.equal(fake.requestedPort,0,'port zero prevents reserve-then-close races');
  assert.equal(Number(new URL(session.cdpURL).port),fake.actualPort);
  const result=await runChild('port-check',['-e','console.log("port owner healthy")']);assert.equal(result.code,0);
 `);
 assert.ok(read(path.join(result.out,'fake-owner.json')).actualPort>0);
});

test('NX210 fake_owner: two healthy children and health fetches settle before one shared stop',{timeout:20000},async()=>{
 const code=childScript(path.resolve(base),`const actual=process.env.NX210_CASE_DIR;fs.writeFileSync(path.join(actual,'child-started'),String(process.pid));for(let i=0;i<2;i++){const response=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(2000)});if(!response.ok)throw Error('health failed');if(fs.existsSync(path.join(path.dirname(process.env.NX08_SESSION),'FINISH')))throw Error('FINISH during child');}`);
 const result=await scenario('healthy',{NX210_HEALTH_DELAY_MS:'100',NX210_CLOSE_DELAY_MS:'150'},`
  for(const name of ['first','second']){const result=await runChild(name,['--input-type=module','-e',${JSON.stringify(code)}]);assert.equal(result.code,0,result.output);assert.equal(result.timedOut,false);}
  fs.writeFileSync(path.join(dir,'children-settled'),String(Date.now()));
  assert.equal(fs.existsSync(path.join(path.dirname(process.env.NX08_SESSION),'FINISH')),false);
 `);
 const events=fs.readFileSync(path.join(result.out,'fake-events.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 assert.equal(events.filter(row=>row.event==='SIGTERM').length,1);
 const finish=fs.statSync(path.join(result.out,'FINISH')).mtimeMs;
 assert.ok(events.filter(row=>row.event==='health-finish').every(row=>row.at<=finish));
 assert.ok(finish>=Number(fs.readFileSync(path.join(result.dir,'children-settled'))));
 assert.ok(events.some(row=>row.event==='websocket'),'readiness connects a CDP websocket');
});

test('NX210 fake_owner: bounded health probes detect an unavailable server while its pid lives',{timeout:20000},async()=>{
 const code=childScript(path.resolve(base),`fs.writeFileSync(path.join(process.env.NX210_CASE_DIR,'child-started'),String(process.pid));setTimeout(()=>{},30000);`);
 await scenario('probe-only',{NX210_CLOSE_ONLY_MS:'300'},`
  const started=Date.now();let reason;
  try{await runChild('probe-only',['--input-type=module','-e',${JSON.stringify(code)}]);}catch(error){reason=error;}
  assert.match(reason?.message||'',/NX08 owner died during probe-only/);
  assert.match(reason.message,/owner exit reason unavailable: .*owner-exit.json/);
  assert.ok(Date.now()-started<5000,'health probe must be bounded');
  const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION));process.kill(session.ownerPid,0);
 `);
});

test('NX210 fake_owner: final health failure keeps owner unavailable after context',{timeout:20000},async()=>{
 const code=childScript(path.resolve(base),`await new Promise(resolve=>setTimeout(resolve,300));fs.writeFileSync(path.join(process.env.NX210_CASE_DIR,'post-health-fail'),'ready');`);
 await scenario('post-health',{NX210_POST_HEALTH_FAIL:'1'},`
  await assert.rejects(runChild('post-health',['--input-type=module','-e',${JSON.stringify(code)}]),error=>{
   assert.match(error.message,/NX08 owner unavailable after post-health/);
   assert.match(error.message,/owner exit reason unavailable: .*owner-exit.json/);return true;
  });
 `);
});

test('NX210 fake_owner: shared after drains an active child and its delayed health fetch',{timeout:20000},async()=>{
 const code=childScript(path.resolve(base),`fs.writeFileSync(path.join(process.env.NX210_CASE_DIR,'child-started'),String(process.pid));setTimeout(()=>{},30000);`);
 const result=await scenario('after-drain',{NX210_HEALTH_DELAY_MS:'200'},`
  runChild('after-drain',['--input-type=module','-e',${JSON.stringify(code)}]).then(result=>{
   fs.writeFileSync(path.join(dir,'drained.json'),JSON.stringify(result));
  },error=>{fs.writeFileSync(path.join(dir,'drain-error'),error.stack);});
  for(const end=Date.now()+3000;!fs.existsSync(path.join(dir,'child-started'));){assert.ok(Date.now()<end);await new Promise(resolve=>setTimeout(resolve,10));}
 `);
 assert.equal(fs.existsSync(path.join(result.dir,'drain-error')),false);
 assert.equal(read(path.join(result.dir,'drained.json')).aborted,true);
 const events=fs.readFileSync(path.join(result.out,'fake-events.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 const finish=fs.statSync(path.join(result.out,'FINISH')).mtimeMs;
 assert.ok(events.filter(row=>row.event==='health-finish').every(row=>row.at<=finish),'FINISH waits for active health fetches');
 assert.equal(events.filter(row=>row.event==='SIGTERM').length,1);
});

for(const [name,env,message] of [
 ['mismatch',{NX210_MISMATCH:'1'},/cdp port mismatch/],
 ['websocket-refused',{NX210_WS_REFUSE:'1'},/NX08 CDP websocket connect failed/],
 ['websocket-hangs',{NX210_WS_HANG:'1'},/NX08 CDP websocket connect deadline/],
])test(`NX210 fake_owner: readiness rejects ${name}`,{timeout:20000},async()=>{
 await scenario(name,env,`assert.fail('invalid owner must never become ready');`,{startupFailure:message});
});
