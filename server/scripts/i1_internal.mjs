/** Internal disposable server. Importing this module starts nothing. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {parseArgs} from 'node:util';

const script=fileURLToPath(import.meta.url);

export async function createI1InternalConfig({v2=1}={}){
  if(v2!==0&&v2!==1)throw Error('i1_internal_options');
  const {loadConfig}=await import('../src/config.js');
  const config=loadConfig({env:{},envFile:null,overrides:{NODE_ENV:'test',DB_DRIVER:'pglite',PGLITE_DIR:'memory',
    GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1',GAME_PORT:'0',ADMIN_PORT:'0',TRANSPORT:'ws',LOG_LEVEL:'silent',
    INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',HP_VOICE_ENABLED:'false',
    ALLOWED_ORIGINS:'http://localhost:*,http://127.0.0.1:*'}});
  return Object.freeze({...config,v2:Object.freeze({enabled:v2===1})});
}

export async function startI1Internal(options={}){
  const {v2=1,fixture,timeoutMs=180000}=options;
  if(Object.keys(options).some(k=>!['v2','fixture','timeoutMs'].includes(k))||![0,1].includes(v2)||
      fixture!==undefined&&!['fresh','legacy'].includes(fixture)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1)throw Error('i1_internal_options');
  const child=fork(script,['--child',`--v2=${v2}`,...(fixture?[`--fixture=${fixture}`]:[])],{
    env:{PATH:process.env.PATH,LANG:'C.UTF-8',V2_ENABLED:String(v2)},execArgv:[],
    stdio:['ignore','ignore','pipe','ipc'],detached:true});
  let serial=0,closed=false,closing,info,readyResolve,readyReject,exitResolve;
  const pending=new Map(),exited=new Promise(resolve=>{exitResolve=resolve;});
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const kill=signal=>{try{process.kill(-child.pid,signal);}catch{}};
  // Never forward arbitrary child output: errors can include fixture SQL/data.
  child.stderr.on('data',()=>{});
  child.on('message',message=>{
    if(message.type==='ready'){info=message.value;readyResolve(info);return;}
    if(message.type==='fatal'){readyReject(Error(message.code));return;}
    const waiter=pending.get(message.id);if(!waiter)return;
    pending.delete(message.id);clearTimeout(waiter.timer);
    if(message.error)waiter.reject(Error(message.error));else waiter.resolve(message.value);
  });
  child.once('error',readyReject);
  child.once('exit',(code,signal)=>{
    closed=true;readyReject(Error('i1_internal_exit:'+code+':'+signal));
    for(const waiter of pending.values()){clearTimeout(waiter.timer);waiter.reject(Error('i1_internal_closed'));}pending.clear();
    exitResolve({code,signal});
  });
  const call=action=>new Promise((resolve,reject)=>{
    if(closed||!child.connected){reject(Error('i1_internal_closed'));return;}
    const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('i1_internal_request_timeout'));},timeoutMs);
    pending.set(id,{resolve,reject,timer});child.send({id,action});
  });
  const onExit=()=>kill('SIGKILL'),onSignal=()=>{void close();};
  process.once('exit',onExit);for(const signal of ['SIGINT','SIGTERM'])process.once(signal,onSignal);
  async function close(){
    if(closing)return closing;
    closing=(async()=>{
      const timer=setTimeout(()=>kill('SIGKILL'),5000);
      try{
        const result=closed?{timers:null}:await call('stop').catch(()=>({timers:null}));
        if(child.connected)child.disconnect();await exited;return result;
      }finally{clearTimeout(timer);process.off('exit',onExit);for(const signal of ['SIGINT','SIGTERM'])process.off(signal,onSignal);}
    })();return closing;
  }
  const deadline=setTimeout(()=>readyReject(Error('i1_internal_ready_timeout')),timeoutMs);
  try{await ready;return Object.freeze({pid:child.pid,info,credentials:()=>call('credentials'),fixture:()=>call('fixture'),close});}
  catch(error){kill('SIGTERM');await close();throw error;}
  finally{clearTimeout(deadline);}
}

async function childMain({v2,fixture}){
  let app,folder,auth,fixtureEvidence,stopping;
  const stop=()=>stopping??=(async()=>{
    await app?.stop('i1-internal');const timers=app?.timers.count??0;
    if(folder)fs.rmSync(folder,{recursive:true,force:true});return {timers};
  })();
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void stop().finally(()=>process.exit(0));});
  process.once('disconnect',()=>{void stop().finally(()=>process.exit(0));});
  try{
    let config=await createI1InternalConfig({v2});
    let composition;
    if(v2===1){
      composition=await import('../src/game/v2/integration/server.js');
      for(const row of composition.I1_FEATURES.filter(row=>!row.preWired)){
        const file=new URL('../src/game/v2/features/'+row.name+'.js',import.meta.url);
        if(!fs.existsSync(file))throw Error('i1_required_feature:'+row.name);
      }
    }
    if(fixture){
      // Explicit operator fixture step, before runtime/listeners. Normal startup
      // never imports or calls the G21 data migration.
      folder=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-db-'));
      const dir=path.join(folder,'pglite');let db;
      const {dumpAll,buildLegacyDb,FIXTURE_NOW}=await import('../test/fixtures/v2_migrate_legacy.mjs');
      try{
        if(fixture==='legacy')({db}=await buildLegacyDb({dir}));
        else{
          const {createDb}=await import('../src/db/db.js'),{migrate}=await import('../src/db/migrate.js');
          db=await createDb({driver:'pglite',pgliteDir:dir});await migrate(db);
        }
        const {runV2Migration}=await import('./v2_migrate.mjs'),now=()=>FIXTURE_NOW;
        const before=await dumpAll(db),plan=await runV2Migration(db,{now}),afterDry=await dumpAll(db);
        if(JSON.stringify(before)!==JSON.stringify(afterDry))throw Error('i1_g21_dry_write');
        const applied=await runV2Migration(db,{mode:'apply',plan,now});
        const second=await runV2Migration(db,{now}),repeated=await runV2Migration(db,{mode:'apply',plan:second,now});
        if(plan.status==='failed'||applied.status==='failed'||second.dataRows!==0||repeated.dataRows!==0||repeated.receiptsWritten!==0)throw Error('i1_g21_not_idempotent');
        fixtureEvidence={fixture,before,afterDry,plan,applied,second,repeated,after:await dumpAll(db)};
      }finally{await db?.close();}
      config=Object.freeze({...config,db:Object.freeze({...config.db,pgliteDir:dir,migrate:false})});
    }
    const {startServer}=await import('../src/main.js'),{nullLogger}=await import('../src/log.js');
    app=await startServer({config,log:nullLogger,ports:{game:0,admin:0}});
    let ready;
    if(v2===1){
      ready=await composition.whenI1Ready(app);
      for(const row of ready.inventory)for(const name of row.provides)if(!app.has(name))throw Error('i1_required_source:'+name);
    }
    const game=`http://127.0.0.1:${app.ports.game}`;
    const info={v2:v2===1,envV2:process.env.V2_ENABLED,game,ws:`ws://127.0.0.1:${app.ports.game}`,
      linked:ready?.linked??false,features:ready?.inventory.map(row=>({...row,missing:row.provides.filter(name=>!app.has(name))}))??[],
      services:app.services(),migrations:app.migrations,fixture:fixture??null,
      g21Runs:Number((await app.db.one('SELECT count(*) AS n FROM v2_migrate_run')).n)};
    process.on('message',async message=>{
      if(!Number.isInteger(message?.id))return;
      try{
        let value;
        if(message.action==='credentials'){
          if(!auth){
            const response=await fetch(game+'/v1/auth/guest',{method:'POST',headers:{'content-type':'application/json'},
              body:JSON.stringify({nickname:'KhachNoiBo',deviceId:'i1e_'+randomBytes(12).toString('hex'),ageBand:'18+'})});
            if(!response.ok)throw Error('i1_fixture_auth:'+response.status);
            auth=await response.json();delete auth.recoveryCode;
          }
          value=auth;
        }else if(message.action==='fixture')value=fixtureEvidence??null;
        else if(message.action==='stop')value=await stop();
        else throw Error('i1_internal_action');
        process.send?.({id:message.id,value});
      }catch(error){process.send?.({id:message.id,error:error.message});}
    });
    process.send?.({type:'ready',value:info});
  }catch(error){
    process.send?.({type:'fatal',code:error.message});await stop();process.exitCode=1;
    if(process.connected)process.disconnect();
  }
}

if(process.argv[1]&&path.resolve(process.argv[1])===script){
  try{
    const {values}=parseArgs({options:{child:{type:'boolean'},v2:{type:'string',default:'1'},fixture:{type:'string'}},strict:true,allowPositionals:false});
    const v2=Number(values.v2);if(!['0','1'].includes(values.v2)||values.fixture&&!['fresh','legacy'].includes(values.fixture))throw Error('i1_internal_options');
    if(values.child){if(!process.send)throw Error('i1_internal_ipc_required');await childMain({v2,fixture:values.fixture});}
    else{const run=await startI1Internal({v2,fixture:values.fixture});console.log(JSON.stringify(run.info,null,2));}
  }catch(error){console.error(error.message);process.exitCode=1;}
}
