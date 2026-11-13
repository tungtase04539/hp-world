import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
const root=process.env.NX34B_ROOT??fileURLToPath(new URL('../../../../',import.meta.url)),out=process.env.NX34B_OUT??'/Users/macstudio/hp-world-work/jobs-out/NX34b/nx34b';
const serverLog=fs.openSync(out+'/diag-server.log','w'),diagLog=fs.openSync(out+'/diag.log','w');
let server,diag,timer,killTimer;
const started=Date.now();let status={code:1};
const alive=child=>child&&child.exitCode===null&&child.signalCode===null;
try{
  // A private, bounded static server only; no host service is restarted.
  server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1'],{cwd:root,stdio:['ignore','pipe',serverLog]});
  let serverOutput='',port;
  server.stdout.on('data',data=>{
    fs.writeSync(serverLog,data);serverOutput+=data;
    const match=serverOutput.match(/ port (\d+) /);if(match)port=Number(match[1]);
  });
  timer=setTimeout(()=>{diag?.kill('SIGTERM');server?.kill('SIGTERM');killTimer=setTimeout(()=>diag?.kill('SIGKILL'),10000);},900000);
  server.once('error',error=>{console.error(error.message);});
  let ready=false;
  for(let i=0;i<40;i++){
    if(!alive(server))throw Error('NX34b static server failed before readiness');
    try{if(port){const response=await fetch(`http://127.0.0.1:${port}/index.html`,{signal:AbortSignal.timeout(1000)});if(response.ok){await response.body.cancel();ready=true;break;}}}catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!ready)throw Error('NX34b static server readiness deadline');
  const args=['--import','./tests/v2/fixtures/nx34b/diag_register.mjs','tools/diag.mjs','--port',String(port),'--quality','lite'];
  diag=spawn(process.execPath,args,{cwd:root,stdio:['ignore',diagLog,diagLog]});
  const [code,signal]=await once(diag,'exit');status={code:code??1,signal,command:[process.execPath,...args]};
}catch(error){status={code:1,error:error.stack};}
finally{
  clearTimeout(timer);clearTimeout(killTimer);
  if(alive(diag))diag.kill('SIGTERM');
  if(alive(server)){server.kill('SIGTERM');await once(server,'exit');}
  fs.closeSync(serverLog);fs.closeSync(diagLog);
  fs.writeFileSync(out+'/diag-result.json',JSON.stringify({...status,ms:Date.now()-started,serverPid:server?.pid,serverClosed:!alive(server)},null,2));
}
console.log(fs.readFileSync(out+'/diag.log','utf8').slice(-14000));
console.log('NX34b actual tools/diag.mjs exit='+status.code+'; static server cleaned');
process.exitCode=status.code;
