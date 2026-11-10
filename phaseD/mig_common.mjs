import {spawn} from 'node:child_process';
import fs from 'node:fs';

export const quote = value => "'" + String(value).replaceAll("'", "'\\''") + "'";
export const sshArgs = host => ['-o','BatchMode=yes','-o','ConnectTimeout=15','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=3',host];
export function run(cmd, args, {input, cwd, env, timeoutMs=120000, output}={}) {
  return new Promise((resolve,reject)=>{
    const p=spawn(cmd,args,{cwd,env:{...process.env,...env},stdio:['pipe','pipe','pipe']});
    const stdout=[],stderr=[]; let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;p.kill();},timeoutMs);
    p.stdout.on('data',b=>stdout.push(b));p.stderr.on('data',b=>stderr.push(b));
    p.on('error',e=>{clearTimeout(timer);reject(e);});
    p.stdin.on('error',()=>{});p.stdin.end(input);
    p.on('close',code=>{
      clearTimeout(timer);
      const result={code:timedOut?124:code,stdout:Buffer.concat(stdout).toString(),stderr:Buffer.concat(stderr).toString()};
      if(output)fs.writeFileSync(output,result.stdout+result.stderr);
      resolve(result);
    });
  });
}
export async function checked(cmd,args,options) {
  const r=await run(cmd,args,options);
  if(r.code!==0)throw new Error(`${cmd} failed (rc=${r.code}); ${r.stderr.slice(-1000)}`);
  return r.stdout;
}
export async function remote(host, script, {timeoutMs=120000,...options}={}) {
  return checked('ssh',[...sshArgs(host),`export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; exec timeout ${Math.ceil(timeoutMs/1000)} /opt/homebrew/bin/bash -s`],{...options,input:script,timeoutMs:timeoutMs+20000});
}
