// One bounded game-shot owner. Only the shared after hook writes FINISH.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {track,live,signalOwned,pause,snapshot} from './processes.mjs';
import {devToolsPort,probeOwner,connectOwnerSocket,ownerReason,logTail} from './owner.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../../',import.meta.url)));
const out=process.env.NX08_OUT||'/work/evidence/nx08';fs.mkdirSync(out,{recursive:true});
const ownerScript=process.env.NX08_GAME_SHOT||'/opt/box/game-shot.mjs';
const {PW_URL}=await import('../../../../tools/qa/pw.mjs');
let real=PW_URL.startsWith('file:')?PW_URL:pathToFileURL(path.resolve(PW_URL)).href;
if(process.env.PW_PATH===undefined&&!fs.existsSync(fileURLToPath(real))){
 // The box installs Playwright with its owner, without the checkout's QA deps.
 const candidates=[];
 try{
  const manifest=createRequire(path.resolve(ownerScript)).resolve('playwright-core/package.json');
  candidates.push(path.join(path.dirname(manifest),'index.mjs'));
 }catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
 candidates.push('/usr/local/lib/node_modules/playwright-core/index.mjs');
 const installed=candidates.find(file=>fs.existsSync(file));
 if(!installed)throw Error('NX08 Playwright unavailable for owner '+ownerScript+'; supply PW_PATH or an installed playwright-core');
 real=pathToFileURL(installed).href;
}
const profile=fs.mkdtempSync(path.join(out,'chrome-profile-'));
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const executable=fileURLToPath(new URL('./chrome-pipe.sh',import.meta.url));
const clientLog=path.join(out,'browser-clients.jsonl'),ownerLog=path.join(out,'browser-owner.jsonl'),finish=path.join(out,'FINISH');
if(fs.existsSync(finish))throw Error('NX08 finish sentinel exists; owner restart forbidden; owner exit reason unavailable: '+path.join(out,'owner-exit.json'));
fs.writeFileSync(clientLog,'');fs.writeFileSync(ownerLog,'');
// The override is only for owned test scripts; the default owner stays unchanged.
// pipe.mjs supplies the private profile after Playwright validates launch args.
const args=[ownerScript,'--root',root,'--out',out,'--name','owner','--path','/tests/v2/fixtures/nx08/owner.html','--qa','off','--start','off','--title-shot','off','--shots','0','--frames','0','--settle-s','9300','--ready-timeout-s','9500','--timeout-s','9600','--chrome-arg','--remote-debugging-port=0'];
const gameLog=path.join(out,'game-shot.log'),fd=fs.openSync(gameLog,'w');
let child;
try{child=spawn(process.execPath,args,{cwd:root,detached:true,stdio:['ignore',fd,fd],env:{...process.env,PW_PATH:real,CHROME_PATH:executable,NX08_NODE:process.execPath,NX08_OWNER_LOG:ownerLog,NX08_PROFILE_DIR:profile}});}finally{fs.closeSync(fd);}
const owned=new Map(),sample=()=>track(child.pid,owned);sample();
const session={cdpURL:null,profileDir:profile,clientLog,ownerLog,ownerExit:path.join(out,'owner-exit.json'),ownerPid:child.pid,command:[process.execPath,...args],startedAt:new Date().toISOString(),deadlineSeconds:9600,real,sessionCount:1};
const sessionFile=path.join(out,'session.json');
const save=()=>fs.writeFileSync(sessionFile,JSON.stringify(session,null,2)+'\n');save();
let exitInfo;
const exited=new Promise(resolve=>{
 const record=(code,signal,error)=>{
  exitInfo={code,signal,at:new Date().toISOString(),logTail:logTail(gameLog),...(error?{error:error.message}:{})};
  fs.writeFileSync(session.ownerExit,JSON.stringify(exitInfo,null,2)+'\n');resolve(exitInfo);
 };
 child.once('exit',(code,signal)=>record(code,signal));
 child.once('error',error=>record(null,null,error));
});
fs.writeFileSync(path.join(out,'session.env'),Object.entries({PW_REAL_PATH:real,PW_PATH:fileURLToPath(new URL('./bridge.mjs',import.meta.url)),CHROME_PATH:'/usr/bin/chromium',NX08_SESSION:sessionFile,NX08_OUT:out,G9_PHONE_OUT:path.join(out,'g9-final'),G17BF_EVIDENCE:path.join(out,'cups-final'),G17B_EVIDENCE:path.join(out,'cups-actions-final')}).map(([k,v])=>`export ${k}=${quote(v)}`).join('\n')+'\n');
try{
 for(const deadline=Date.now()+60000;Date.now()<deadline&&!exitInfo;){
  sample();
  try{
   // Chrome publishes the port it actually bound in its private, fresh profile.
   session.cdpURL=`http://127.0.0.1:${devToolsPort(profile)}`;save();
   session.version=await probeOwner(session);break;
  }catch(error){if(error.code==='NX08_CDP_MISMATCH')throw error;await pause(100);}
 }
 if(!session.version)throw Error('NX08 owner startup failed ('+args[0]+'): '+ownerReason(session));
 await connectOwnerSocket(session.version.webSocketDebuggerUrl);
 if(exitInfo)throw Error('NX08 owner exited before ready: '+ownerReason(session));
 await probeOwner(session);save();fs.writeFileSync(path.join(out,'READY'),new Date().toISOString());
 for(const deadline=Date.now()+9500000;Date.now()<deadline&&!fs.existsSync(finish);){
  sample();if(exitInfo)throw Error('NX08 owner exited early: '+ownerReason(session));await pause(100);
 }
}catch(error){
 throw Error(error.message+'; '+ownerReason(session),{cause:error});
}finally{
 const errors=[];sample();errors.push(...signalOwned(owned,'SIGTERM'));
 for(const deadline=Date.now()+3000;live(owned).length&&Date.now()<deadline;){sample();await pause(20);}
 errors.push(...signalOwned(owned,'SIGKILL'));
 for(const deadline=Date.now()+1000;live(owned).length&&Date.now()<deadline;)await pause(20);
 if(!exitInfo)await Promise.race([exited,pause(1000)]);
 const remaining=live(owned,snapshot(true));if(remaining.length)errors.push(Error('NX08 owner live descendants: '+remaining.map(row=>row.pid)));
 fs.writeFileSync(path.join(out,'session-stop.json'),JSON.stringify({at:new Date().toISOString(),exitInfo,live:remaining,errors:errors.map(String)},null,2)+'\n');
 if(errors.length)throw new AggregateError(errors,'NX08 owner cleanup failed: '+ownerReason(session));
}
