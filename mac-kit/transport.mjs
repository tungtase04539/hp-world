import * as HPW from '../phaseD/env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checked, run, shellQuote } from './process.mjs';

export const KIT = path.dirname(fileURLToPath(import.meta.url));
export function loadConfig(file = path.join(KIT,'macq.config.json')) {
  const raw=JSON.parse(fs.readFileSync(file,'utf8'));
  const config=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,typeof value==='string'?value.replace(/\$\{(HPW_[A-Z0-9_]+)\}/g,(_,name)=>{if(typeof HPW[name]!=='string')throw new Error(`Unknown config setting: ${name}`);return HPW[name];}):value]));
  if(!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(config.sshHost||''))throw new Error('sshHost must be a configured SSH alias/hostname (no user@ prefix)');
  if(!Number.isInteger(config.sshPort)||config.sshPort<1||config.sshPort>65535)throw new Error('Invalid SSH port');
  for(const key of ['repo','workRoot','queue','jobsDir','finalLog','stateDir','sshKey'])if(!path.isAbsolute(config[key]))throw new Error(`Absolute path required: ${key}`);
  return config;
}
export class SSHTransport {
  constructor(config){this.config=config;}
  args(command,tty=false){return [tty?'-tt':'-T','-p',String(this.config.sshPort),'-i',this.config.sshKey,
    '-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10',
    '-o','ServerAliveInterval=15','-o','ServerAliveCountMax=2',this.config.sshHost,command];}
  script(script){return `/bin/bash -c ${shellQuote(script)}`;}
  command(op,request){
    if(!/^[a-z-]+$/.test(op))throw new Error('Invalid RPC operation');
    const encoded=Buffer.from(JSON.stringify(request||{})).toString('base64');
    return this.script(`source "${HPW.HPW_KIT}/../phaseD/env.sh"; exec node "${HPW.HPW_KIT}/remote_mac.mjs" ${shellQuote(op)} ${shellQuote(encoded)}`);
  }
  async call(op,request={},options={}){
    const streamRequest=op==='submit'||op==='review-diff';
    const output=await checked('ssh',this.args(this.command(op,streamRequest?{}:request)),
      {timeoutMs:options.timeoutMs||90000,...(streamRequest?{input:JSON.stringify(request)}:{}),...options});
    try{return JSON.parse(output);}catch{throw new Error(`Invalid Mac RPC response for ${op}; check SSH startup banners`);}
  }
  async upload(request,file){return this.call('put',request,{input:fs.createReadStream(file),timeoutMs:1200000,maxBytes:1024*1024});}
  async download(id,file,destination,bytes){
    const r=await run('ssh',this.args(this.command('get',{id,file})),{outputFile:destination,timeoutMs:1200000,maxBytes:Math.max(bytes+1,1024)});
    if(r.code!==0||r.timedOut||r.overflow)throw new Error(`Mac download failed: ${file} (${r.code})`);
  }
}
