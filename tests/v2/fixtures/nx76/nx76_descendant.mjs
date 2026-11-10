// A borrowed CDP client intentionally outlives its launcher, without a browser launch.
import fs from 'node:fs';
import path from 'node:path';
import {until} from './nx76_processes.mjs';
const dir=process.env.NX76_CASE_DIR,session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8'));
const write=(name,data)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(data)+'\n');
if(process.env.NX76_CHILD_MODE==='timeout'){
 process.on('SIGTERM',()=>write('descendant-term.json',{pid:process.pid}));
 write('descendant-ready.json',{pid:process.pid});setInterval(()=>{},1000);
}else{
 const {chromium}=await import(process.env.PW_PATH),browser=await chromium.launch({});
 let context;
 try{
  context=await browser.newContext({serviceWorkers:'block'});const page=await context.newPage();
  await page.goto('data:text/html,<title>fixture client</title>');
  write('descendant-ready.json',{pid:process.pid});
  await until(()=>fs.existsSync(path.join(dir,'release')),5000,'delayed descendant release');
  const health=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(3000)}).then(r=>r.json());
  if(!health.webSocketDebuggerUrl)throw Error('owner unavailable during descendant check');
  write('descendant-check.json',{pid:process.pid,ownerAlive:true,title:await page.title()});
 }finally{await context?.close();await browser.close();write('descendant-done.json',{pid:process.pid});}
}
