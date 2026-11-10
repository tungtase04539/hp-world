// Verification preload: refuse remote/provider dispatch and real account IO.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
const home=os.homedir();
function check(value){
  if(value instanceof URL)value=value.pathname;
  if(typeof value!=='string')return;
  const relative=path.relative(home,path.resolve(value));
  if(/^\.(?:codex[^/]*|claude[^/]*|ssh|anthropic)(?:\/|$)/.test(relative))throw new Error('VERIFY_BLOCKED account IO');
}
for(const name of ['readFileSync','readFile','readdirSync','readdir','openSync','open','copyFileSync','cpSync']){
  const native=fs[name];fs[name]=function(...args){check(args[0]);return Reflect.apply(native,this,args);};
}
for(const name of ['readFile','readdir','open','copyFile','cp']){
  const native=fs.promises[name];fs.promises[name]=function(...args){check(args[0]);return Reflect.apply(native,this,args);};
}
for(const name of ['spawn','spawnSync','execFile','execFileSync']){
  const native=cp[name];cp[name]=function(command,args,...rest){
    const binary=path.basename(command);
    if(!/^(node|bash|sh|ps|vm_stat|df|git|python3|timeout)$/.test(binary))throw new Error('VERIFY_BLOCKED external dispatch');
    if(binary==='git'&&args.some(a=>/^(push|fetch|pull)$/.test(a)))throw new Error('VERIFY_BLOCKED Git network operation');
    return Reflect.apply(native,this,[command,args,...rest]);
  };
}
for(const name of ['exec','execSync'])cp[name]=()=>{throw new Error('VERIFY_BLOCKED shell dispatch');};
syncBuiltinESMExports();
