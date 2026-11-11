import {Lifetime,orphanWatchdog,runSelectedHostCase} from './lifetime.mjs';

const mode=process.argv[2],owner=new Lifetime({timeoutMs:mode==='host-case'?750000:60000,graceMs:100});
const stopWatchdog=orphanWatchdog(()=>owner.killNow(),Number(process.env.NX158_PARENT_PID)||process.ppid);
const hold=setInterval(()=>{},1000);
const send=message=>{if(process.connected)process.send(message,()=>{});};
let finishing;
async function finish(code=0){
  if(finishing)return finishing;
  finishing=(async()=>{const errors=await owner.close();clearInterval(hold);stopWatchdog();process.exit(errors.length?87:code);})();return finishing;
}
process.once('exit',()=>{clearInterval(hold);stopWatchdog();});
owner.signal.addEventListener('abort',()=>{if(owner.signal.reason?.stage!=='cleanup')void finish(89);},{once:true});
process.on('message',message=>{if(message?.type==='complete')void finish();if(message?.type==='exit-now')process.exit(89);});

if(mode==='descendant'){
  // Deliberately require escalation. The orphan watchdog still exits immediately
  // when this exact parent disappears, independent of signal handling.
  process.on('SIGTERM',()=>{});
  send({type:'ready',pids:[process.pid],workerPid:process.pid});
}else{
  if(mode==='stubborn')process.on('SIGTERM',()=>{});else process.on('SIGTERM',()=>void finish());
  try{
    if(mode==='host-case'){
      send({type:'ready',pids:[process.pid],workerPid:process.pid});
      await import('../../host.test.mjs');await finish(await runSelectedHostCase());
    }else if(mode==='sentinel')send({type:'ready',pids:[process.pid],workerPid:process.pid});
    else if(mode==='orphan-parent'||mode==='exit-parent'){
      const child=owner.worker('hang',{stage:'orphan-worker',inheritFds:[3],args:['--ancestor-pipe']});
      const ready=await child.message('ready');
      send({type:'ready',pids:[process.pid,...ready.pids],parentPid:process.pid,workerPid:child.pid,descendantPid:ready.descendantPid});
    }else if(mode==='master-probe'){
      // Observe the real product probe without changing it. Register its exact
      // spawned group synchronously, before importing the product module.
      const {default:childProcess}=await import('node:child_process');
      const {syncBuiltinESMExports}=await import('node:module');
      const originalSpawn=childProcess.spawn;
      childProcess.spawn=(...args)=>{
        const child=originalSpawn(...args);owner.adopt(child,'master-import');
        send({type:'spawned',pids:[process.pid,child.pid]});
        child.stdout.on('data',bytes=>{if(bytes.toString().includes('NX158_MASTER_READY'))send({type:'ready',pids:[process.pid,child.pid],workerPid:process.pid,descendantPid:child.pid});});
        return child;
      };
      syncBuiltinESMExports();
      try{
        const {checkMasterAdapter}=await import('../../../../tools/voice_qa/host.mjs');
        const [module,hash]=process.argv.slice(3);
        await checkMasterAdapter({module,sha256:hash,exportName:'master'},{timeoutMs:2000});
        send({type:'result',ok:true});
      }catch(e){send({type:'result',ok:false,error:String(e)});}
      finally{childProcess.spawn=originalSpawn;syncBuiltinESMExports();}
      await finish();
    }else if(['hang','stubborn','no-ready','replacement','release-parent'].includes(mode)){
      const descendant=owner.worker('descendant',{stage:'descendant',inheritFds:process.argv.includes('--ancestor-pipe')?[3,5]:[3]});
      await descendant.message('ready');
      const message={pids:[process.pid,descendant.pid],workerPid:process.pid,descendantPid:descendant.pid};
      send({type:'spawned',...message});
      if(mode!=='no-ready')send({type:'ready',...message});
      if(mode==='release-parent'){
        descendant.send({type:'complete'});await owner.wait(descendant.exited,{stage:'release:exit'});await owner.wait(descendant.finished,{stage:'release:eof'});await descendant.stop();
        send({type:'released-child',releasedPids:[descendant.pid],verified:true,eof:descendant.eof});
      }
    }else throw Error('Unknown NX158 worker mode');
  }catch(e){send({type:'failure',stage:mode,error:String(e)});await finish(88);}
}
