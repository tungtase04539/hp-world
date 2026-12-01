// One bounded competitor holds the target's real readiness boundary while
// checking the shared owner. It never launches a browser or supplies app state.
import fs from 'node:fs';
import path from 'node:path';
import {until} from './nx76_processes.mjs';
const dir=process.argv[2],session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8'));
const ready=await until(()=>fs.existsSync(path.join(dir,'ready.json'))&&JSON.parse(fs.readFileSync(path.join(dir,'ready.json'))),20000,'competitor readiness');
process.kill(ready.pid,0);
if(fs.existsSync(path.join(dir,'ack.json')))throw Error('target passed a held boundary');
const start=Date.now(),response=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(3000)}),health=await response.json();
if(!response.ok||!health.webSocketDebuggerUrl)throw Error('shared owner failed at competitor boundary');
const release={mode:'contended',pid:process.pid,seed:process.env.NX76_SEED,ready,checkedOwner:true,heldMs:Date.now()-ready.at,probeMs:Date.now()-start,at:Date.now()};
fs.writeFileSync(path.join(dir,'release.json'),JSON.stringify(release)+'\n');
await until(()=>fs.existsSync(path.join(dir,'ack.json')),5000,'target acknowledgement');
fs.writeFileSync(path.join(dir,'competitor.json'),JSON.stringify({...release,ack:JSON.parse(fs.readFileSync(path.join(dir,'ack.json'))),complete:true})+'\n');
