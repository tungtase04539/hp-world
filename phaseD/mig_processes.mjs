// Exact observed Windows identities; command lines never leave this module.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {checked} from './mig_common.mjs';

export const DAEMONS=['depsd.mjs','stallwatch.mjs','selfcheck.mjs','specq.mjs','overflow.mjs','fillq.mjs','twinauto.mjs','dailyretro.mjs','noibo_ci.mjs','gpusmoke.mjs','hostq.sh','vpssync.sh','vpssync2.sh','boxq.sh','balwatch.sh','lowcredit.mjs','maintwatch.mjs','approach_ok.sh','advwatch.mjs','twinpick.mjs','twinwatch.mjs','advbatch.mjs','advreview.mjs','waker.sh','costwatch.mjs','modelwatch.mjs','utilstats.mjs','x20_pace.mjs','q9watch.mjs','mac_supervisor.mjs','macq.mjs','macq.sh'];
const canonicalFor=(script,root)=>script==='macq.mjs'||script==='macq.sh'?`${root}/mac-kit/${script}`:
    ['advwatch.mjs','twinpick.mjs','twinwatch.mjs','advbatch.mjs','advreview.mjs'].includes(script)?`${root}/advreview/${script}`:
    script==='hostq.sh'?`${root}/phaseD/jobs/${script}`:
    ['overflow.mjs','fillq.mjs','twinauto.mjs','vpssync.sh','vpssync2.sh','boxq.sh','balwatch.sh','lowcredit.mjs','maintwatch.mjs'].includes(script)?`${root}/phaseD/box/${script}`:`${root}/phaseD/${script}`;
const normalized=value=>String(value).replaceAll('\\','/').replace(/^\/([A-Za-z])\//,(_,d)=>d.toUpperCase()+':/').toLowerCase();
const words=value=>[...value.matchAll(/"([^"]*)"|'([^']*)'|([^\s]+)/g)].map(m=>m[1]??m[2]??m[3]);
export function identify(p,work,{cwd}={}){
  const name=p.Name?.toLowerCase();if(!['node.exe','bash.exe','sh.exe','timeout.exe'].includes(name))return null;
  const cmd=String(p.CommandLine??'').replaceAll('\\','/');
  const root=work.replaceAll('\\','/');
  const tokens=words(cmd),candidates=[];
  const resolve=arg=>/^(?:[A-Za-z]:\/|\/)/.test(arg)?arg:cwd?cwd.replace(/\/$/,'')+'/'+arg:null;
  if(name==='node.exe'){
    // Bind ownership to the actual entry script, never a later --input argument.
    let i=1;while(i<tokens.length&&tokens[i].startsWith('-')){if(['--import','--require','-r','--loader'].includes(tokens[i]))i+=2;else i++;}
    if(tokens[i])candidates.push(resolve(tokens[i]));
  }else if(!tokens.some(t=>['-lc','-c'].includes(t))){
    if(tokens[1]&&!tokens[1].startsWith('-'))candidates.push(resolve(tokens[1]));
  }else{
    // Trusted launch wrappers execute a named script, often after an explicit cd.
    const cd=cmd.match(/\bcd\s+(?:"([^"]+)"|'([^']+)'|([^;\s"']+))/);
    const localCwd=cd?.[1]??cd?.[2]??cd?.[3]??cwd;
    for(const m of cmd.matchAll(/(?:^|[;\s])(?:node|bash)(?:\.exe)?\s+(?:"([^"]+)"|'([^']+)'|([^\s;"']+))/g)){
      const arg=m[1]??m[2]??m[3];candidates.push(/^(?:[A-Za-z]:\/|\/)/.test(arg)?arg:localCwd?localCwd.replace(/\/$/,'')+'/'+arg:null);
    }
  }
  const script=DAEMONS.find(n=>candidates.some(candidate=>candidate&&normalized(candidate)===normalized(canonicalFor(n,root))));
  if(!script)return null;
  // A shell -c command could include secrets, an unrelated job or multiple commands.
  // Refuse to synthesize a restart for it; still surface its observed identity.
  const direct=!/\s-(?:lc|c)\s/.test(cmd);
  const canonical=canonicalFor(script,root);
  return {pid:Number(p.ProcessId),parentPid:Number(p.ParentProcessId),started:p.CreationDate,executable:p.ExecutablePath,name:script,role:script==='advreview.mjs'?'worker':'daemon',identity:crypto.createHash('sha256').update(String(p.CommandLine)).digest('hex'),restart:direct&&name!=='timeout.exe'?{command:p.ExecutablePath,args:[canonical],cwd:root}:null};
}
export async function scan(work='C:/Users/Admin/hp-world-work',{workers=false}={}){
 const ps="Get-CimInstance Win32_Process -OperationTimeoutSec 30 | Select-Object ProcessId,ParentProcessId,CreationDate,ExecutablePath,Name,CommandLine | ConvertTo-Json -Compress";
 const rows=JSON.parse(await checked('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{timeoutMs:45000}));
 const byPid=new Map(rows.map(p=>[Number(p.ProcessId),p]));
 const cwdOf=p=>{for(let n=0;p&&n<12;n++,p=byPid.get(Number(p.ParentProcessId))){const m=String(p.CommandLine??'').replaceAll('\\','/').match(/\bcd\s+(?:"([^"]+)"|'([^']+)'|([^;\s"']+))/);if(m)return m[1]??m[2]??m[3];}return undefined;};
 return rows.map(p=>identify(p,work,{cwd:cwdOf(p)})).filter(p=>p&&(workers?p.role==='worker':p.role==='daemon'));
}
export const sameIdentity=(a,b)=>a.pid===b.pid&&a.started===b.started&&a.identity===b.identity;
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result={created:new Date().toISOString(),processes:await scan(process.env.MIG_WORK)};
 const file=process.argv[2];if(file){fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});fs.writeFileSync(file,JSON.stringify(result,null,2));}
 console.log(JSON.stringify(result,null,2));
}
