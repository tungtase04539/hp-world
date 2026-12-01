#!/usr/bin/env node
// Extend the installed game-shot at its Playwright import seam. The original
// utility still owns boot, character selection, world checks and browser shutdown.
// The navigation hook captures the dormant default URL and stage BEFORE world boot.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
export async function stageShots(browser, origin, out, defaultRequests) {
  const result={sameBrowser:true,defaultUrlG3Requests:defaultRequests.filter(u=>/\/(js\/jobs4\/port\/|js\/shared\/v2\/jobs\/port\/|css\/v2\/port)/.test(u)),captures:[],budgets:[],errors:[],failed:[],pass:false};
  const owned=[];
  const save=()=>fs.writeFileSync(path.join(out,'stage-summary.json'),JSON.stringify(result,null,2));save();
  try {
    for(const viewport of [{name:'portrait',width:390,height:844,dpr:3},{name:'desktop',width:1280,height:720,dpr:1},{name:'landscape',width:844,height:390,dpr:1}]){
      const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:viewport.dpr,serviceWorkers:'block',reducedMotion:viewport.name==='landscape'?'reduce':'no-preference'});
      owned.push(context);const page=await context.newPage();page.on('pageerror',e=>{result.errors.push(e.message);save();});page.on('requestfailed',r=>{result.failed.push({url:r.url(),error:r.failure()?.errorText});save();});page.on('response',r=>{if(r.status()>=400){result.failed.push({url:r.url(),status:r.status()});save();}});
      await page.goto(origin+'/tools/qa/g3h_stage.html',{waitUntil:'load',timeout:120000});await page.waitForFunction(()=>window.g3hReady,{},{timeout:120000});
      for(const job of viewport.name==='landscape'?['ca_tau']:['boc_xep','lai_cau','hoa_tieu','tho_han','ca_tau']){
        const settings={profile:viewport.name==='desktop'?'T1':'T0',hour:viewport.name==='desktop'?21:12,reducedMotion:viewport.name==='landscape'};
        await page.evaluate(([job,settings])=>window.g3h.mount(job,settings),[job,settings]);
        if(job==='ca_tau'){
          await page.evaluate(()=>window.g3h.command('create'));
          if(viewport.name==='portrait')await page.screenshot({path:path.join(out,'portrait-lobby.png'),timeout:120000});
          await page.evaluate(()=>window.g3h.command('start'));
        }
        await page.waitForTimeout(250);
        const file=`${viewport.name}-${job}.png`;await page.screenshot({path:path.join(out,file),timeout:120000});
        const snapshot=await page.evaluate(()=>window.g3h.snapshot());
        const controls=await page.evaluate(()=>[...document.querySelectorAll('#stage button,#stage input[type=range]')].filter(e=>!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>{const r=e.getBoundingClientRect();return{text:e.textContent.trim().slice(0,50),width:r.width,height:r.height,x:r.x,y:r.y};}));
        result.captures.push({file,viewport,snapshot,controls,disabledCalls:await page.evaluate(()=>window.g3h.disabled())});save();
      }
      if(viewport.name==='desktop')for(const profile of ['T3','T2','T2M','T1','T0'])for(const job of ['boc_xep','lai_cau','hoa_tieu','tho_han','ca_tau']){
        await page.evaluate(([job,profile])=>window.g3h.mount(job,{profile}),[job,profile]);
        if(job==='ca_tau'){await page.evaluate(()=>window.g3h.command('create'));await page.evaluate(()=>window.g3h.command('start'));}
        result.budgets.push({job,profile,...(await page.evaluate(()=>window.g3h.snapshot())).counts});save();
      }
      result.captures.at(-1).cleanup=await page.evaluate(()=>window.g3h.dispose());await context.close();save();
    }
    result.pass=!result.errors.length&&!result.failed.length&&!result.defaultUrlG3Requests.length&&result.captures.every(c=>c.snapshot.frames===1&&c.snapshot.timers===1&&c.snapshot.meters===1&&c.snapshot.dpr===c.viewport.dpr&&c.disabledCalls===0&&!c.snapshot.bodyScroll&&c.controls.every(b=>b.width>=43.5&&b.height>=43.5&&b.x>=-.5&&b.y>=-.5&&b.x+b.width<=c.viewport.width+.5&&b.y+b.height<=c.viewport.height+.5));
  } catch(e){result.errors.push(e.stack);}
  finally{for(const context of owned)await context.close().catch(()=>{});save();}
  return result;
}
async function main(){
 const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
 const root=path.resolve(value('root',process.cwd())),out=path.resolve(value('out','/work/evidence/g3h'));fs.mkdirSync(out,{recursive:true});
 const installed='/opt/box/game-shot.mjs',bridge=path.join(out,'game-shot-bridge.mjs');
 const entry=pathToFileURL(path.join(root,'tools/qa/g3h_shots.mjs')).href;
 fs.writeFileSync(bridge,`import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import {stageShots} from ${JSON.stringify(entry)};
export const chromium={...real,launch:async opts=>{
 const browser=await real.launch(opts),newContext=browser.newContext.bind(browser);let first=true;
 browser.newContext=async options=>{const context=await newContext(options);if(!first)return context;first=false;
  const newPage=context.newPage.bind(context);let firstPage=true;
  context.newPage=async()=>{const page=await newPage();if(!firstPage)return page;firstPage=false;
   const goto=page.goto.bind(page),requests=[];page.on('request',r=>requests.push(r.url()));
   page.goto=async(url,options)=>{
    const origin=new URL(url).origin;
    await goto(origin+'/index.html',{waitUntil:'load',timeout:120000});await page.waitForTimeout(1500);
    fs.writeFileSync(${JSON.stringify(path.join(out,'default-requests.json'))},JSON.stringify(requests,null,2));
    let stage=await stageShots(browser,origin,${JSON.stringify(out)},requests);
    while(!stage.pass){
      const marker=${JSON.stringify(path.join(out,'retry-stage'))};
      fs.writeFileSync(${JSON.stringify(path.join(out,'stage-waiting'))},'Create retry-stage to retry within the same Chromium; create skip-stage to continue with a failed gate.');
      const deadline=Date.now()+240000;
      while(!fs.existsSync(marker)&&!fs.existsSync(${JSON.stringify(path.join(out,'skip-stage'))})&&Date.now()<deadline)await new Promise(r=>setTimeout(r,500));
      if(!fs.existsSync(marker))break;fs.unlinkSync(marker);stage=await stageShots(browser,origin,${JSON.stringify(out)},requests);
    }
    requests.length=0;
    page.on('request',()=>fs.writeFileSync(${JSON.stringify(path.join(out,'world-requests.json'))},JSON.stringify(requests,null,2)));
    return goto(url,options);
   };return page;};return context;};return browser;}};
`);
 fs.writeFileSync(path.join(out,'shooter-provenance.json'),JSON.stringify({installed,sha256:createHash('sha256').update(fs.readFileSync(installed)).digest('hex'),extension:'PW_PATH navigation hook: default URL then stage, followed by installed qa=1 boot; installed source unchanged',viewports:['390x844 DPR3','1280x720 DPR1','844x390 DPR1'],performance:'Not measured'},null,2));
 const log=fs.openSync(path.join(out,'game-shot.log'),'w');
 const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[installed,'--root',root,'--out',out,'--name','default-game','--path','/index.html?quality=lite','--qa','on','--w','640','--h','360','--shots','1','--frames','0','--settle-s','10','--title-shot','off','--ready-timeout-s','900','--timeout-s','1200'],{env:{...process.env,PW_PATH:bridge},stdio:['ignore',log,log]});child.on('error',reject);child.on('exit',resolve);});fs.closeSync(log);
 const summary=fs.existsSync(path.join(out,'stage-summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'stage-summary.json'))):null;
 console.log(JSON.stringify({gameShotExit:code,stagePass:summary?.pass??false,captures:summary?.captures.length??0,out}));process.exitCode=code===0&&summary?.pass?0:1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();
