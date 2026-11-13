import fs from 'node:fs';
import path from 'node:path';
import {pause} from './processes.mjs';

export function logTail(file){
 try{return fs.readFileSync(file,'utf8').trimEnd().split(/\r?\n/).slice(-40);}catch{return [];}
}
export const exitFile=session=>session.ownerExit||path.join(session.ownerLog?path.dirname(session.ownerLog):process.env.NX08_OUT||'.','owner-exit.json');
export function ownerAlive(session){
 try{if(!Number.isSafeInteger(session.ownerPid)||session.ownerPid<=1)return false;process.kill(session.ownerPid,0);return !fs.existsSync(exitFile(session));}catch{return false;}
}
export function ownerReason(session){
 const file=exitFile(session);
 try{
  const info=JSON.parse(fs.readFileSync(file,'utf8'));
  return `owner exit code=${info.code} signal=${info.signal} at=${info.at}; ${file}; game-shot.log last 40 lines:\n${info.logTail.join('\n')}`;
 }catch{return 'owner exit reason unavailable: '+file;}
}
export async function waitOwnerReason(session,ms=500){
 for(const end=Date.now()+ms;!fs.existsSync(exitFile(session))&&Date.now()<end;)await pause(20);
 return ownerReason(session);
}
export function devToolsPort(profile){
 const [value]=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').trim().split(/\r?\n/);
 const port=Number(value);if(!Number.isInteger(port)||port<1||port>65535)throw Error('NX08 invalid DevToolsActivePort');
 return port;
}
export async function probeOwner(session,timeout=1000){
 if(!ownerAlive(session))throw Error('NX08 owner pid is not alive');
 const response=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(timeout),redirect:'error'});
 if(!response.ok)throw Error('NX08 CDP version HTTP '+response.status);
 const version=await response.json(),socket=new URL(version.webSocketDebuggerUrl),origin=new URL(session.cdpURL);
 if(socket.protocol!=='ws:'||socket.host!==origin.host){
  const error=Error('NX08 cdp port mismatch: '+socket.host+' != '+origin.host);error.code='NX08_CDP_MISMATCH';throw error;
 }
 if(!ownerAlive(session))throw Error('NX08 owner pid is not alive');
 return version;
}
export async function connectOwnerSocket(endpoint){
 await new Promise((resolve,reject)=>{
  const socket=new WebSocket(endpoint);let settled=false;
  const finish=error=>{
   if(settled)return;settled=true;clearTimeout(timer);
   socket.onopen=null;socket.onerror=()=>{};socket.onclose=()=>{};
   socket.close();if(error)reject(error);else resolve();
  };
  const timer=setTimeout(()=>finish(Error('NX08 CDP websocket connect deadline (5000 ms)')),5000);
  socket.onopen=()=>finish();
  socket.onerror=()=>finish(Error('NX08 CDP websocket connect failed'));
  socket.onclose=()=>finish(Error('NX08 CDP websocket closed before ready'));
 });
}
