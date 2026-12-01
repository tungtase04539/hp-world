// The box helper owns the sole Chromium process; CDP reuses its live context.
// CPU screenshots/diagnostics are functional evidence, never performance proof.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),option=(key,fallback)=>{const i=args.indexOf('--'+key);return i<0?fallback:args[i+1];};
const root=fileURLToPath(new URL('../../',import.meta.url)),out=path.resolve(option('out','/work/evidence/g5e/shots'));
const helper='/opt/box/game-shot.mjs',pw=process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs';
const {chromium}=await import(pw),pause=ms=>new Promise(r=>setTimeout(r,ms)),exec=promisify(execFile);
fs.mkdirSync(out,{recursive:true});
const save=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
async function freePort(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
const port=await freePort(),cdp=await freePort();
const helperArgs=[helper,'--root',root,'--name','world','--out',out,'--port',String(port),'--path','/index.html?quality=lite&aq=0',
 '--w','640','--h','360','--time','21','--title-shot','off','--shots','1','--frames','0','--settle-s','150',
 '--ready-timeout-s','900','--timeout-s','1200','--chrome-arg',`--remote-debugging-port=${cdp}`,'--chrome-arg','--remote-debugging-address=127.0.0.1'];
const report={purpose:'functional CPU QA',helperArgs,helperSha256:createHash('sha256').update(fs.readFileSync(helper)).digest('hex'),cases:[],errors:[],pass:false};
const log=fs.createWriteStream(path.join(out,'game-shot.txt'));
const child=spawn(process.execPath,helperArgs,{cwd:root,env:{...process.env,PW_PATH:pw,CHROME_PATH:process.env.CHROME_PATH||'/usr/bin/chromium'},stdio:['ignore','pipe','pipe']});
child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});
let finished=false,browser,stage;
const done=new Promise(resolve=>child.once('exit',(code,signal)=>{finished=true;resolve({code,signal});}));
async function stockDiag(world){
 // Preserve every stock assertion, replace only openGame with attachment to
 // this same helper-owned world. The exact adapter stays in evidence.
 const adapter=`import fs from 'node:fs';import {chromium} from ${JSON.stringify(pathToFileURL(pw).href)};
 export function args(){const a=process.argv.slice(2);return {get:(k,d)=>{const i=a.indexOf('--'+k);return i<0?d:a[i+1]},has:k=>a.includes('--'+k)}};
 export async function openGame(){const b=await chromium.connectOverCDP('http://127.0.0.1:${cdp}');const pg=b.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith('http://127.0.0.1:${port}/index.html'));if(!pg)throw Error('helper world missing');const s=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(out,'world/summary.json'))},'utf8'));const facts=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));return {...facts,pg,hpReadyMs:s.hpReadyMs,startReadyMs:s.startReadyMs,errors:[...s.pageerrors,...s.consoleErrors],close:async()=>{}};}`;
 const loader=path.join(out,'diag-loader.mjs'),preload=path.join(out,'diag-register.mjs');
 fs.writeFileSync(loader,`export async function resolve(s,c,n){const r=await n(s,c);return r.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,'+Buffer.from(adapter).toString('base64'))},shortCircuit:true}:r;}`);
 fs.writeFileSync(preload,`import {register}from'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);`);
 const command=['--import',preload,'tools/diag.mjs','--port',String(port),'--quality','lite'];
 let output='',exit=0;
 try{const result=await exec(process.execPath,command,{cwd:root,timeout:60000,maxBuffer:2*1024*1024});output=result.stdout+result.stderr;}
 catch(e){output=(e.stdout||'')+(e.stderr||'');exit=e.code??1;}
 fs.writeFileSync(path.join(out,'diag_stock.txt'),output+'\nexit='+exit+'\n');
 return {command,exit,stockAssertionsSha256:createHash('sha256').update(fs.readFileSync(path.join(root,'tools/diag.mjs'))).digest('hex'),launcher:'CDP attach to same live helper world',liveCompleted:output.includes('Phương tiện:')};
}
try{
 const until=Date.now()+180000;
 while(!browser&&!finished&&Date.now()<until){try{browser=await chromium.connectOverCDP(`http://127.0.0.1:${cdp}`,{timeout:2000});}catch{await pause(500);}}
 if(!browser)throw Error('helper Chromium unavailable');
 let world;
 while(!world&&!finished){world=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith(`http://127.0.0.1:${port}/index.html`));if(!world)await pause(500);}
 if(!world)throw Error('helper world page unavailable');
 await world.waitForFunction(()=>window.__hp&&document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:900000});
 const observed=await world.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,diag:__hp.diag(),traffic:__hp.traffic.check(),stats:__hp.traffic.stats(),npc4:__hp.npc4?.check()}));
 save('diag_live.json',observed);report.world={tier:observed.tier,gpu:observed.gpu};
 report.stockDiag=await stockDiag(world);
 stage=await world.context().newPage();
 stage.on('pageerror',e=>report.errors.push('pageerror: '+e.message));stage.on('console',m=>{if(m.type()==='error')report.errors.push('console: '+m.text());});
 stage.on('requestfailed',r=>report.errors.push('request: '+r.url()));stage.on('response',r=>{if(r.status()>=400)report.errors.push('HTTP '+r.status()+': '+r.url());});
 await stage.goto(`http://127.0.0.1:${port}/tools/qa/g5e_stage.html`,{waitUntil:'networkidle',timeout:120000});
 await stage.waitForFunction(()=>!!window.__g5e);await stage.evaluate(()=>document.fonts.ready);
 const cases=[{name:'normal-pc',w:960,h:540,fuel:87,condition:100},{name:'weak-phone-night',w:390,h:844,fuel:45,condition:29,night:true},
  {name:'stalled-pc',w:960,h:540,fuel:18,condition:9},{name:'empty-phone-night',w:390,h:844,fuel:0,condition:40,night:true},
  {name:'failed-refill-pc',w:960,h:540,fuel:12,condition:70,failed:true},{name:'normal-phone-en',w:390,h:844,fuel:87,condition:100,lang:'en'}];
 for(const c of cases){
  await stage.setViewportSize({width:c.w,height:c.h});await stage.evaluate(c=>window.__g5e.configure(c),c);
  if(c.failed){await stage.locator('button').first().click();await stage.waitForFunction(()=>document.querySelector('[role=status]')?.textContent==='Không đủ tiền');}
  // UI3 transitions colours for 600ms; inspect the settled theme, not its first frame.
  await stage.evaluate(async()=>{document.querySelector('section').getBoundingClientRect();await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})));});
  const inspected=await stage.evaluate(()=>({text:document.querySelector('main').innerText,overflow:document.documentElement.scrollWidth>innerWidth,
   colors:{foreground:getComputedStyle(document.querySelector('section .u3-chip')).color,background:getComputedStyle(document.querySelector('section')).backgroundColor},
   buttons:[...document.querySelectorAll('button')].map(b=>({label:b.getAttribute('aria-label'),w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))}));
  const luminance=rgb=>rgb.match(/[\d.]+/g).slice(0,3).map(n=>{const v=Number(n)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const fg=luminance(inspected.colors.foreground),bg=luminance(inspected.colors.background);inspected.contrast=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
  if(inspected.contrast<4.5)throw Error('chip contrast '+c.name);
  if(inspected.overflow||inspected.buttons.some(b=>!b.label||b.w<48||b.h<48))throw Error('chip layout '+c.name);
  const file=path.join(out,c.name+'.png');await stage.screenshot({path:file,timeout:120000});report.cases.push({...c,...inspected,file});save('summary.json',report);
 }
 await stage.evaluate(()=>window.__g5e.dispose());if(await stage.locator('#chip section').count())throw Error('dispose left DOM');
 await stage.close();stage=null;
 report.helper=await done;const summary=JSON.parse(fs.readFileSync(path.join(out,'world/summary.json'),'utf8'));
 report.pass=report.helper.code===0&&summary.pass&&report.cases.length===6&&!report.errors.length;
}catch(e){report.fatal=e.stack;}
finally{
 save('summary.json',report);
 if(!finished){await Promise.race([browser?.close().catch(()=>{}),pause(10000)]);child.kill('SIGTERM');await Promise.race([done,pause(20000)]);if(!finished){child.kill('SIGKILL');await done;}}
 log.end();
}
console.log(JSON.stringify({pass:report.pass,cases:report.cases.length,fatal:report.fatal?.split('\n')[0],out}));process.exitCode=report.pass?0:1;
