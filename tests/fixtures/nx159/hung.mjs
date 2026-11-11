import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {record} from './watchdog.mjs';
const [root,journal]=process.argv.slice(2);
process.on('SIGTERM',()=>{});
const descendant=spawn(process.execPath,['--import',new URL('./watchdog.mjs',import.meta.url).href,
  fileURLToPath(new URL('./descendant.mjs',import.meta.url)),root,journal],{
  env:{...process.env,NX159_PARENT_PID:String(process.pid),NX159_OWN_GROUP:'0',NX159_ORPHAN_POLL_MS:'1000'},
  stdio:['ignore','inherit','inherit','ignore','ipc'],windowsHide:true,
});
descendant.on('error',e=>{throw e;});
descendant.once('message',message=>{
  record({type:'descendant',descendant:message.descendant});
  writeFileSync(join(root,'ready.json'),JSON.stringify({worker:process.pid,descendant:message.descendant,phase:'setup'}));
  console.log('ready '+process.pid+' '+message.descendant);
});
setInterval(()=>{
  if(existsSync(join(root,'generate'))){
    writeFileSync(join(root,'phase'),'generation');
    // Deliberately unfinished synthetic generation; its descendant retains stdout.
    readFileSync(join(root,'generate'));
  }
},10);
