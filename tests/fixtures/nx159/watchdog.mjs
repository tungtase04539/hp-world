import {Worker} from 'node:worker_threads';
import {writeSync} from 'node:fs';

// A separate thread keeps polling while a generator is doing synchronous CPU work.
// Capture the expected parent before startup; an already orphaned import must die too.
const parent=Number(process.env.NX159_PARENT_PID)||process.ppid;
const group=process.env.NX159_OWN_GROUP==='1';
const poll=Number(process.env.NX159_ORPHAN_POLL_MS)||250;
const recordFD=process.env.NX159_RECORD_FD==='3';
if(poll<1||poll>1000)throw Error('orphan polling must be at most one second');
delete process.env.NX159_PARENT_PID;delete process.env.NX159_OWN_GROUP;delete process.env.NX159_ORPHAN_POLL_MS;delete process.env.NX159_RECORD_FD;
const watchdog=new Worker(`
  const {workerData,parentPort}=require('node:worker_threads');
  const owned=new Set();parentPort.on('message',pid=>owned.add(pid));
  const kill=pid=>{
    if(process.platform==='win32')require('node:child_process').spawnSync('taskkill',['/pid',String(pid),'/T','/F'],{stdio:'ignore',windowsHide:true,timeout:1000});
    else process.kill(-pid,'SIGKILL');
  };
  const check=()=>{if(process.ppid!==workerData.parent){
    for(const pid of owned)try{kill(pid);}catch{}
    try{if(workerData.group)kill(process.pid);else process.kill(process.pid,'SIGKILL');}
    catch{process.kill(process.pid,'SIGKILL');}
  }};
  check();parentPort.postMessage('armed');setInterval(check,workerData.poll);
`,{eval:true,execArgv:[],workerData:{parent,group,poll}});
export const watchdogReady=new Promise(resolve=>watchdog.once('message',resolve));
export const watchGroup=pid=>watchdog.postMessage(pid);
watchdog.unref();
export function record(event){
  if(!recordFD)return;
  try{writeSync(3,JSON.stringify({pid:process.pid,at:Number(process.hrtime.bigint())/1e6,...event})+'\n');}
  catch(e){if(!['EBADF','EPIPE'].includes(e.code))throw e;}
}
record({type:'ready',ppid:process.ppid});
process.once('exit',()=>record({type:'cpu',...process.cpuUsage()}));
