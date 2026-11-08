// One bounded game-shot owner, kept alive across source edits. Finish sentinel stops it.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../../../../',import.meta.url)));
const out=process.env.NX08_OUT||'/work/evidence/nx08';fs.mkdirSync(out,{recursive:true});
const {PW_URL}=await import('../../../../tools/qa/pw.mjs');
const real=PW_URL.startsWith('file:')?PW_URL:pathToFileURL(path.resolve(PW_URL)).href;
const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const executable=path.join(out,'chrome-pipe.sh');fs.writeFileSync(executable,'#!/bin/sh\nexec '+quote(process.execPath)+' '+quote(fileURLToPath(new URL('./pipe.mjs',import.meta.url)))+' "$@"\n',{mode:0o700});
const clientLog=path.join(out,'browser-clients.jsonl'),ownerLog=path.join(out,'browser-owner.jsonl'),finish=path.join(out,'FINISH');
if(fs.existsSync(finish))throw Error('NX08 finish sentinel exists; owner restart forbidden');
fs.writeFileSync(clientLog,'');fs.writeFileSync(ownerLog,'');
const args=['/opt/box/game-shot.mjs','--root',root,'--out',out,'--name','owner','--path','/tests/v2/fixtures/nx08/owner.html','--qa','off','--start','off','--title-shot','off','--shots','0','--frames','0','--settle-s','9300','--ready-timeout-s','9500','--timeout-s','9600','--chrome-arg',`--remote-debugging-port=${port}`];
const fd=fs.openSync(path.join(out,'game-shot.log'),'w');
const child=spawn(process.execPath,args,{cwd:root,detached:true,stdio:['ignore',fd,fd],env:{...process.env,PW_PATH:real,CHROME_PATH:executable,NX08_OWNER_LOG:ownerLog}});
let exitInfo;const exited=new Promise(r=>child.on('exit',(code,signal)=>{exitInfo={code,signal};r(exitInfo);}));
const session={cdpURL:`http://127.0.0.1:${port}`,clientLog,ownerLog,ownerPid:child.pid,command:[process.execPath,...args],startedAt:new Date().toISOString(),deadlineSeconds:9600,real,sessionCount:1};
fs.writeFileSync(path.join(out,'session.json'),JSON.stringify(session,null,2)+'\n');
fs.writeFileSync(path.join(out,'session.env'),Object.entries({PW_REAL_PATH:real,PW_PATH:fileURLToPath(new URL('./bridge.mjs',import.meta.url)),CHROME_PATH:'/usr/bin/chromium',NX08_SESSION:path.join(out,'session.json'),NX08_OUT:out,G9_PHONE_OUT:path.join(out,'g9-final'),G17BF_EVIDENCE:path.join(out,'cups-final'),G17B_EVIDENCE:path.join(out,'cups-actions-final')}).map(([k,v])=>`export ${k}=${quote(v)}`).join('\n')+'\n');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let ready=false;for(const deadline=Date.now()+60000;Date.now()<deadline&&!exitInfo;){try{session.version=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(1000)}).then(r=>r.json());ready=true;break;}catch{await pause(100);}}
 if(!ready)throw Error('NX08 owner startup deadline');fs.writeFileSync(path.join(out,'READY'),new Date().toISOString());
 for(const deadline=Date.now()+9500000;Date.now()<deadline&&!fs.existsSync(finish);){if(exitInfo)throw Error('NX08 owner exited early');await pause(500);}
}finally{
 try{process.kill(-child.pid,'SIGTERM');}catch{}
 await Promise.race([exited,pause(10000)]);if(!exitInfo){try{process.kill(-child.pid,'SIGKILL');}catch{}await exited;}
 fs.writeFileSync(path.join(out,'session-stop.json'),JSON.stringify({at:new Date().toISOString(),exitInfo},null,2)+'\n');
}
