import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadConfig} from '../src/config.js';

const self=fileURLToPath(import.meta.url);
const asError=message=>Object.assign(Error(message?.error??'i1_internal_child_failed'),{code:message?.code,fixture:message?.fixture});
const ownedFixtures=new Set();
const ownedData=new Set();

/** Never reads server/.env or the caller's DB/config/secret environment. The
 * generated keys are process-memory values provided by loadConfig's test mode. */
export function createI1InternalConfig({v2=true,fixtureDir,dataDir}={}){
  if(typeof v2!=='boolean')throw Error('i1_internal_v2_boolean_required');
  if(fixtureDir&&!ownedFixtures.has(fixtureDir))throw Error('i1_internal_generated_fixture_required');
  if(dataDir&&!ownedData.has(dataDir))throw Error('i1_internal_generated_data_required');
  const config=loadConfig({env:{},envFile:null,overrides:{NODE_ENV:'test',LOG_LEVEL:'silent',
    GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1',GAME_PORT:'0',ADMIN_PORT:'0',TRANSPORT:'ws',
    DB_DRIVER:'pglite',DB_URL:'',PGLITE_DIR:fixtureDir??'memory',DB_MIGRATE:fixtureDir?'false':'true',INVITE_REQUIRED:'false',
    DATA_DIR:dataDir??path.join(os.tmpdir(),'i1e-unused-'+randomBytes(12).toString('hex'))}});
  return Object.freeze({...config,v2:Object.freeze({enabled:v2})});
}

const save=(out,name,value)=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(value,null,2)+'\n');};

/** Explicit operator action on generated, disposable data. This function is
 * invoked only by --fixture; ordinary startup never calls runV2Migration. */
export async function runI1FixtureCutover({kind,out,...extra}={}){
  if(!['fresh','legacy'].includes(kind)||!out||Object.keys(extra).length)throw Error('i1_fixture_options_required');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-disposable-pglite-'));
  ownedFixtures.add(dir);
  const dispose=()=>{ownedFixtures.delete(dir);fs.rmSync(dir,{recursive:true,force:true});};
  let db;
  const result={kind,steps:[],pass:false};
  try{
    const {runV2Migration,V2_MIGRATE_STEPS}=await import('./v2_migrate.mjs');
    const {createDb}=await import('../src/db/db.js');
    const {migrate}=await import('../src/db/migrate.js');
    const {buildLegacyDb,dumpAll,FIXTURE_NOW}=await import('../test/fixtures/v2_migrate_legacy.mjs');
    result.steps=[...V2_MIGRATE_STEPS];
    if(kind==='legacy')({db}=await buildLegacyDb({dir}));
    else{db=await createDb({driver:'pglite',pgliteDir:dir});await migrate(db);}
    const now=()=>FIXTURE_NOW;
    result.before=await dumpAll(db);
    result.plan=await runV2Migration(db,{now});save(out,kind+'-plan',result.plan);
    if(JSON.stringify(await dumpAll(db))!==JSON.stringify(result.before))throw Error('i1_fixture_dry_run_mutated');
    if(result.plan.verify.changed.length||result.plan.verify.hashSkipped.length||Object.keys(result.plan.disabled).length)throw Error('i1_fixture_plan_unsafe');
    result.applied=await runV2Migration(db,{mode:'apply',plan:result.plan,now});save(out,kind+'-apply',result.applied);
    if(result.applied.status==='failed'||result.applied.dataRows!==result.plan.dataRows||
      JSON.stringify(result.applied.counts)!==JSON.stringify(result.plan.counts))throw Error('i1_fixture_apply_differs_from_plan');
    result.after=await dumpAll(db);
    result.second=await runV2Migration(db,{now});save(out,kind+'-second-plan',result.second);
    if(result.second.dataRows!==0||result.second.receiptsWritten!==0)throw Error('i1_fixture_second_plan_nonzero');
    result.repeat=await runV2Migration(db,{mode:'apply',plan:result.second,now});
    if(result.repeat.dataRows!==0||result.repeat.receiptsWritten!==0)throw Error('i1_fixture_repeat_nonzero');
    const data=dump=>Object.fromEntries(Object.entries(dump).filter(([name])=>!name.endsWith('.v2_migrate_run')));
    if(JSON.stringify(data(await dumpAll(db)))!==JSON.stringify(data(result.after)))throw Error('i1_fixture_repeat_mutated_data');
    for(const r of [result.applied,result.second,result.repeat])if(r.verify.changed.length||r.verify.hashSkipped.length)throw Error('i1_fixture_verification_failed');
    result.pass=true;return {result,dir,dispose};
  }catch(error){result.error=error.code??error.message;throw error;}
  finally{
    try{await db?.close();save(out,kind,result);}
    catch(error){dispose();throw error;}
    finally{if(!result.pass)dispose();}
  }
}

/** One isolated local server process; credentials are IPC-only, held in RAM.
 * close is idempotent and escalates so startup errors/timeouts cannot leak it. */
export async function startI1Internal({v2=true,fixture,fixtureOut,timeoutMs=180000,signal}={}){
  if(typeof v2!=='boolean'||!Number.isInteger(timeoutMs)||timeoutMs<1)throw Error('i1_internal_options_invalid');
  if(fixture!==undefined&&(!['fresh','legacy'].includes(fixture)||!fixtureOut||!v2))throw Error('i1_internal_fixture_options_invalid');
  if(signal?.aborted)throw Error('i1_internal_aborted');
  const child=fork(self,['--child'],{serialization:'advanced',stdio:['ignore','pipe','pipe','ipc'],
    execArgv:process.execArgv.filter(arg=>!arg.startsWith('--test')&&!arg.startsWith('--input-type')),
    env:{...process.env,V2_ENABLED:v2?'1':'0'}});
  // No child logs contain credentials. Never forward the ready IPC payload to
  // stdout: it includes the generated account's session for this local caller.
  let log='',exit,closed=false,closing;
  for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{log=(log+b.toString()).slice(-32768);});
  const exited=new Promise(resolve=>child.once('close',(code,signal)=>{exit={code,signal};resolve(exit);}));
  const kill=s=>{try{child.kill(s);}catch{}};
  const close=()=>closing??=(async()=>{
    closed=true;
    if(exit||!child.pid)return;
    try{child.send({type:'stop'});}catch{kill('SIGTERM');}
    const timer=setTimeout(()=>kill('SIGTERM'),5000),hard=setTimeout(()=>kill('SIGKILL'),10000);
    try{await exited;}finally{clearTimeout(timer);clearTimeout(hard);}
  })();
  const aborted=()=>{void close();};signal?.addEventListener('abort',aborted,{once:true});
  const parentStop=()=>{void close();};process.once('SIGTERM',parentStop);process.once('SIGINT',parentStop);
  let readyTimer;
  try{
    const ready=await new Promise((resolve,reject)=>{
      readyTimer=setTimeout(()=>reject(Error('i1_internal_ready_timeout')),timeoutMs);
      child.once('error',reject);
      child.on('message',message=>{
        if(message.type==='ready')resolve(message);
        else if(message.type==='error')reject(asError(message));
      });
      exited.then(r=>reject(Error('i1_internal_child_exit:'+r.code+':'+r.signal)));
      child.send({type:'start',v2,fixture,fixtureOut});
    });
    clearTimeout(readyTimer);
    if(closed||signal?.aborted)throw Error('i1_internal_aborted');
    return Object.freeze({...ready,pid:child.pid,log:()=>log,close:async()=>{
      await close();signal?.removeEventListener('abort',aborted);process.off('SIGTERM',parentStop);process.off('SIGINT',parentStop);
    }});
  }catch(error){clearTimeout(readyTimer);await close();signal?.removeEventListener('abort',aborted);process.off('SIGTERM',parentStop);process.off('SIGINT',parentStop);throw error;}
}

async function childMain(){
  let app,fixture,dataDir,startTask,stopping=false,cleanup;
  const teardown=()=>cleanup??=(async()=>{
    try{await app?.stop('i1_internal_stop');}finally{
      fixture?.dispose();
      if(dataDir){ownedData.delete(dataDir);fs.rmSync(dataDir,{recursive:true,force:true});}
      if(process.connected)process.disconnect();
    }
  })();
  const stop=async()=>{stopping=true;await startTask;await teardown();};
  const send=message=>new Promise(resolve=>{if(process.connected)process.send(message,()=>resolve());else resolve();});
  const start=async message=>{
    try{
      if(typeof message.v2!=='boolean')throw Error('i1_internal_v2_boolean_required');
      // This assignment is confined to the dedicated child. Explicit --v2=0
      // overrides both environment and config, including inherited V2_ENABLED.
      process.env.V2_ENABLED=message.v2?'1':'0';
      dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-disposable-data-'));ownedData.add(dataDir);
      process.env.HP_PLATFORM_VAPID_FILE=path.join(dataDir,'disposable-push.json');
      if(message.fixture){
        fixture=await runI1FixtureCutover({kind:message.fixture,out:message.fixtureOut});
      }
      if(stopping)return;
      const config=createI1InternalConfig({v2:message.v2,fixtureDir:fixture?.dir,dataDir});
      const {startServer}=await import('../src/main.js'),{nullLogger}=await import('../src/log.js');
      app=await startServer({config,log:nullLogger,ports:{game:0,admin:0}});
      if(stopping){await app.stop('i1_internal_cancelled');return;}
      let features=[];
      if(message.v2){
        const {whenI1Ready}=await import('../src/game/v2/integration/server.js');
        const composition=await whenI1Ready(app);
        features=composition.inventory.map(row=>({...row,missing:row.provides.filter(name=>!app.has(name))}));
        if(features.some(row=>row.missing.length))throw Error('i1_internal_required_feature_missing');
      }
      const game=`http://127.0.0.1:${app.ports.game}`,admin=`http://127.0.0.1:${app.ports.admin}`;
      const response=await fetch(game+'/v1/auth/guest',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({nickname:'KiemThu',deviceId:'dev_'+randomBytes(12).toString('hex'),ageBand:'18+'})});
      if(!response.ok){const body=await response.json().catch(()=>({}));throw Error('i1_internal_account_http_'+response.status+':'+(body.error??'unknown'));}
      const session=await response.json();
      if(!session.accessToken||!session.refreshToken||!session.account?.id)throw Error('i1_internal_account_unavailable');
      await send({type:'ready',enabled:message.v2,ready:message.v2,game,admin,ws:`ws://127.0.0.1:${app.ports.game}`,
        features,session,fixture:message.fixture??null});
    }catch(error){await send({type:'error',error:error.message,code:error.code,fixture:message.fixture});stopping=true;process.exitCode=1;}
    finally{if(stopping)await teardown();}
  };
  process.on('message',message=>{
    if(message.type==='stop')void stop();
    else if(message.type==='start'&&!startTask)startTask=start(message);
  });
  process.on('disconnect',()=>{void stop();});for(const s of ['SIGTERM','SIGINT'])process.once(s,()=>{void stop();});
}

if(process.argv[1]&&path.resolve(process.argv[1])===self){
  if(process.argv.includes('--child'))await childMain();
  else{
    const args=process.argv.slice(2),get=k=>{
      const equal=args.find(arg=>arg.startsWith('--'+k+'='));if(equal)return equal.slice(k.length+3);
      const i=args.indexOf('--'+k);return i<0?undefined:args[i+1];
    };
    let server;
    try{
      const value=get('v2')??'1';if(!['0','1'].includes(value))throw Error('i1_internal_v2_must_be_0_or_1');
      server=await startI1Internal({v2:value==='1',fixture:get('fixture'),fixtureOut:get('out')});
      console.log(JSON.stringify({internalOnly:true,pid:server.pid,enabled:server.enabled,ready:server.ready,game:server.game,admin:server.admin,features:server.features}));
      for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{void server.close();});
    }catch(error){console.error(JSON.stringify({internalOnly:true,pass:false,error:error.message,code:error.code}));await server?.close();process.exitCode=1;}
  }
}
