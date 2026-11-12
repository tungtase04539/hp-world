// Keep process ownership local to this fixture, including on native macOS.
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {snapshot as procSnapshot,track as procTrack,live as procLive,signalOwned as procSignalOwned} from '../nx76/nx76_processes.mjs';
export const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const root=fileURLToPath(new URL('../../../../',import.meta.url));
let cached,checked=0;
export function snapshot(fresh=false){
 if(process.platform!=='darwin')return procSnapshot();
 if(!fresh&&cached&&Date.now()-checked<40)return cached;
 const rows=new Map();
 const output=execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,stat='],{encoding:'utf8',timeout:2000});
 for(const line of output.trim().split('\n')){
  const parts=line.trim().split(/\s+/);if(parts.length<9)continue;
  const [pid,ppid,pgid]=parts.map(Number);
  rows.set(pid,{pid,ppid,pgid,start:parts.slice(3,8).join(' '),state:parts[8][0]});
 }
 cached=rows;checked=Date.now();return rows;
}
function descendant(pid,rows){
 const seen=new Set();
 while(pid>1&&!seen.has(pid)){if(pid===process.pid)return true;seen.add(pid);pid=rows.get(pid)?.ppid;}
 return false;
}
export function track(pid,owned,rows=snapshot()){
 if(process.platform!=='darwin')return procTrack(pid,owned,rows);
 const initial=rows.get(pid);
 if(!owned.has(pid)&&initial&&descendant(pid,rows))owned.set(pid,initial);
 let changed=true;
 while(changed){changed=false;for(const row of rows.values())if(!owned.has(row.pid)&&owned.has(row.ppid)){
  const parent=rows.get(row.ppid);if(parent?.start!==owned.get(row.ppid).start)continue;
  owned.set(row.pid,row);changed=true;
 }}
 return rows;
}
export function live(owned,rows=snapshot()){
 if(process.platform!=='darwin')return procLive(owned,rows);
 return [...owned.values()].filter(row=>{const actual=rows.get(row.pid);return actual&&actual.start===row.start&&actual.state!=='Z';});
}
function ownedCwd(pid){
 const output=execFileSync('/usr/sbin/lsof',['-a','-p',String(pid),'-d','cwd','-Fn'],{encoding:'utf8',timeout:2000});
 return output.split('\n').find(line=>line.startsWith('n'))?.slice(1);
}
export function signalOwned(owned,signal){
 // Preserve NX76's Linux cleanup, including browser sandbox process directories.
 if(process.platform!=='darwin')return procSignalOwned(owned,signal);
 const errors=[];
 const allowed=[root,process.env.NX08_OUT,process.env.OUT].filter(Boolean).map(dir=>path.resolve(dir));
 for(const row of live(owned,snapshot(true)))try{
  const cwd=ownedCwd(row.pid);
  if(!cwd||!allowed.some(dir=>cwd===dir||cwd.startsWith(dir+path.sep)))throw Error('NX08 refuses signal outside owned cwd: '+row.pid);
  // Recheck identity after cwd lookup; a tracked process may already have exited.
  if(live(new Map([[row.pid,row]]),snapshot(true)).length)process.kill(row.pid,signal);
 }catch(error){
  if(live(new Map([[row.pid,row]]),snapshot(true)).length&&!['ESRCH','ENOENT'].includes(error.code))errors.push(error);
 }
 return errors;
}
