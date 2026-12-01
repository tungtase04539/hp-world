// Run once, outside node:test. Finish by creating OUT/finish; no replacement owner.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {terminateProcessGroup} from '../../../../tools/qa/proc_tree.mjs';
const CHROME_ROOT=/\/usr\/lib\/chromium\/chromium |\/Chromium\.app\/Contents\/MacOS\/Chromium|\/Google Chrome\.app\/Contents\/MacOS\/Google Chrome|\/Google Chrome for Testing\.app\/Contents\/MacOS\/Google Chrome for Testing/;
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const out=process.env.NX09_OUT||'/work/evidence/nx09';fs.mkdirSync(out,{recursive:true});
const realPath=process.env.PW_REAL_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs';
const {chromium}=await import(pathToFileURL(realPath).href);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const bridge=path.join(out,'owner-chrome.sh');
fs.writeFileSync(bridge,'#!/bin/sh\nexec '+quote(process.execPath)+' '+quote(path.join(root,'tools/qa/g3c_shots.mjs'))+' --bridge-child "$@"\n',{mode:0o700});
const command=['/opt/box/game-shot.mjs','--root',root,'--out',out,'--name','owner','--path','/index.html?quality=lite','--qa','off','--w','640','--h','360','--title-shot','off','--shots','0','--frames','0','--ready-timeout-s','600','--settle-s','9900','--timeout-s','10200','--chrome-arg','--remote-debugging-port='+port];
const log=fs.openSync(path.join(out,'owner.log'),'w');
const env={...process.env,PW_PATH:realPath,CHROME_PATH:bridge,PLAYWRIGHT_CHROMIUM_USE_HEADLESS_NEW:'1',G3C_NETWORK_LOG:path.join(out,'network.jsonl')};delete env.NODE_TEST_CONTEXT;
const child=spawn(process.execPath,command,{cwd:root,env,stdio:['ignore',log,log],detached:true});
const exit=new Promise(r=>child.on('exit',(code,signal)=>r({code,signal})));
const record={startedAt:new Date().toISOString(),pid:process.pid,ownerPid:child.pid,command,browserRoots:[],samples:[],expectedFinish:false};
const save=()=>fs.writeFileSync(path.join(out,'lifecycle.json'),JSON.stringify(record,null,2)+'\n');
let browser,baseServer;
const sample=()=>{
  const lines=execFileSync('ps',['-eo','pid,ppid,args'],{encoding:'utf8'}).split('\n').filter(l=>CHROME_ROOT.test(l)&&!l.includes('--type=')&&!l.includes('crashpad'));
  const pids=lines.map(l=>+l.trim().split(/\s+/)[0]);record.browserRoots=[...new Set([...record.browserRoots,...pids])];record.samples.push({at:new Date().toISOString(),nativeOwnerPids:pids});
  if(pids.length!==1||record.browserRoots.length!==1)throw Error('Expected exactly one native Chromium owner: '+lines.join('\n'));save();
};
async function landing(){
  const pages=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());const page=pages.find(p=>p.type==='page'&&p.url.includes('/index.html'));if(!page)return;
  const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  await new Promise((r,j)=>{const timer=setTimeout(()=>{ws.close();j(Error('landing timeout'));},10000);ws.onmessage=e=>{if(JSON.parse(e.data).id===1){clearTimeout(timer);ws.close();r();}};
    ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{userGesture:true,expression:'(()=>{if(window.__hp||!document.getElementById("brandPlay")?.onclick)return;document.getElementById("brandPlay").click();document.getElementById("brandYear").value="2000";document.getElementById("brandAgeForm").requestSubmit();})()'}}));});
}
try{
  for(const deadline=Date.now()+650000;;){
    if(child.exitCode!==null||child.signalCode)throw Error('Owner exited during bootstrap');
    const summary=path.join(out,'owner/summary.json');
    if(fs.existsSync(summary)){const s=JSON.parse(fs.readFileSync(summary,'utf8'));if(s.fatal)throw Error(s.fatal);if(s.phase==='settle'){record.world=s;break;}}
    if(Date.now()>deadline)throw Error('owner readiness timeout');try{await landing();}catch{}await sleep(500);
  }
  browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const world=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html'));
  const origin=new URL(world.url()).origin;
  record.worldSnapshot=await world.evaluate(()=>({entered:document.querySelector('#titleScreen')?.classList.contains('hidden'),tier:__hp.tier,gpu:__hp.gpu,assets:__hp.assetFetchLog?.()}));
  await world.goto('about:blank');record.worldReleased=true;
  // A separate no-store origin serves the pristine dispatch tree for later replay.
  const base=path.join(out,'dispatch-tree'),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2'};
  baseServer=http.createServer((req,res)=>{const p=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!p.startsWith(base+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(p).pipe(res);});
  await new Promise(r=>baseServer.listen(0,'127.0.0.1',r));
  const session={cdpURL:`http://127.0.0.1:${port}`,stageURL:origin+'/tools/qa/g3c_stage.html'};
  fs.writeFileSync(path.join(out,'session.json'),JSON.stringify(session,null,2)+'\n');
  fs.writeFileSync(path.join(out,'base-session.json'),JSON.stringify({...session,stageURL:`http://127.0.0.1:${baseServer.address().port}/tools/qa/g3c_stage.html`},null,2)+'\n');
  sample();console.log('NX09_READY '+JSON.stringify(session));
  for(const deadline=Date.now()+9900000;!fs.existsSync(path.join(out,'finish'));){
    if(child.exitCode!==null||child.signalCode)throw Error('Owner exited unexpectedly; no replacement is allowed');
    if(Date.now()>deadline)throw Error('finish sentinel timeout');await sleep(10000);sample();
    await fetch(session.cdpURL+'/json/version').then(r=>{if(!r.ok)throw Error('owner CDP unavailable');});
  }
  record.expectedFinish=true;
}catch(e){record.error=String(e.stack??e);process.exitCode=1;}
finally{
  try{
    if(browser){for(const p of browser.contexts().flatMap(c=>c.pages())){await p.evaluate(()=>window.g3cQA?.shutdown()).catch(()=>{});await p.close().catch(()=>{});}await browser.close().catch(()=>{});}
  }finally{
    try{if(baseServer)await new Promise(r=>baseServer.close(r));}
    finally{await terminateProcessGroup(child.pid);await exit;}
  }
  record.ownerExit=await exit;record.finishedAt=new Date().toISOString();
  record.remainingChromium=execFileSync('ps',['-eo','pid,ppid,args'],{encoding:'utf8'}).split('\n').filter(l=>CHROME_ROOT.test(l));
  fs.closeSync(log);save();
}
