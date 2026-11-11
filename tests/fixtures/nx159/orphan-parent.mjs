import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {record,watchGroup} from './watchdog.mjs';
const [root,journal]=process.argv.slice(2);
const proc=spawn(process.execPath,['--import',new URL('./watchdog.mjs',import.meta.url).href,
  fileURLToPath(new URL('./hung.mjs',import.meta.url)),root,journal],{
  env:{...process.env,NX159_PARENT_PID:String(process.pid),NX159_OWN_GROUP:'1'},
  detached:process.platform!=='win32',stdio:['ignore','inherit','inherit','ignore'],windowsHide:true,
});
// Register before the handshake. The watchdog thread also owns this detached group.
watchGroup(proc.pid);
const kill=()=>{try{
  if(process.platform==='win32')spawnSync('taskkill',['/pid',String(proc.pid),'/T','/F'],{stdio:'ignore',windowsHide:true,timeout:1000});
  else process.kill(-proc.pid,'SIGKILL');
}catch{}};
process.once('exit',kill);process.once('SIGTERM',()=>{kill();process.exit(0);});
proc.on('error',e=>{throw e;});
const timer=setInterval(()=>{
  if(!existsSync(join(root,'ready.json')))return;
  clearInterval(timer);
  const ready=JSON.parse(readFileSync(join(root,'ready.json')));
  record({type:'descendant',descendant:ready.worker});record({type:'descendant',descendant:ready.descendant});
  writeFileSync(join(root,'parent-ready.json'),JSON.stringify({parent:process.pid,...ready}));
},10);
