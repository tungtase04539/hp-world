// Executable adapter for game-shot's Playwright pipe. Only game-shot may launch it.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {devToolsPort,ownerReason} from './owner.mjs';
const reason=()=>{
 const out=process.env.NX08_OUT||'/work/evidence/nx08';
 try{return ownerReason(JSON.parse(fs.readFileSync(path.join(out,'session.json'),'utf8')));}
 catch{return 'owner exit reason unavailable: '+path.join(out,'owner-exit.json');}
};
const profile=process.env.NX08_PROFILE_DIR;
const args=process.argv.slice(2).filter(a=>a!=='--remote-debugging-pipe'&&!(profile&&a.startsWith('--user-data-dir=')));
if(profile)args.push('--user-data-dir='+profile);
const port=args.find(a=>a.startsWith('--remote-debugging-port='))?.split('=')[1];
if(!port||!process.env.NX08_OWNER_LOG)throw Error('NX08 owner only; '+reason());
const log=event=>fs.appendFileSync(process.env.NX08_OWNER_LOG,JSON.stringify({at:new Date().toISOString(),...event})+'\n');
const chrome=spawn('/usr/bin/chromium',args,{stdio:['ignore','inherit','inherit']});
log({event:'native-start',pid:chrome.pid,args});
chrome.on('exit',(code,signal)=>{log({event:'native-exit',pid:chrome.pid,code,signal});process.exit(code??0);});
let endpoint;
for(const deadline=Date.now()+30000;Date.now()<deadline;){try{
 const actualPort=port==='0'?devToolsPort(profile):Number(port),origin=`127.0.0.1:${actualPort}`;
 endpoint=(await fetch(`http://${origin}/json/version`,{signal:AbortSignal.timeout(1000)}).then(r=>r.json())).webSocketDebuggerUrl;
 if(new URL(endpoint).host!==origin)throw Error('NX08 cdp port mismatch');break;
}catch{await new Promise(r=>setTimeout(r,100));}}
if(!endpoint){chrome.kill('SIGTERM');throw Error('NX08 CDP deadline; '+reason());}
const ws=new WebSocket(endpoint);await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{ws.close();reject(Error('NX08 CDP websocket connect deadline; '+reason()));},5000);
 ws.onopen=()=>{clearTimeout(timer);resolve();};
 ws.onerror=()=>{clearTimeout(timer);reject(Error('NX08 CDP websocket connect failed; '+reason()));};
});
const input=fs.createReadStream(null,{fd:3,autoClose:false}),output=fs.createWriteStream(null,{fd:4,autoClose:false});let buffer='';
input.setEncoding('utf8');input.on('data',chunk=>{buffer+=chunk;let at;while((at=buffer.indexOf('\0'))>=0){const message=buffer.slice(0,at);buffer=buffer.slice(at+1);if(message)ws.send(message);}});
ws.onmessage=e=>output.write(e.data+'\0');
const close=()=>{try{ws.close();}finally{chrome.kill('SIGTERM');}};
input.on('close',close);input.on('error',close);output.on('error',close);ws.onclose=()=>chrome.kill('SIGTERM');
process.on('SIGTERM',close);process.on('SIGINT',close);
