import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame,args} from './launch.mjs';
export const cli=args(),OUT=cli.get('out','C:/Users/Admin/hp-world-work/jobs-out/ACT1');
export const profiles={portrait:{width:390,height:844,mobile:true,tier:1,dpr:3},landscape:{width:844,height:390,mobile:true,tier:1,dpr:3},pc:{width:1280,height:720,mobile:false,tier:3,dpr:1}};
export function save(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data)+'\n');}
export async function game(profile,hour,extra={}){
  assert.equal(process.env.HPW_GPU,'dgpu');assert.equal(process.env.HPW_GPU_SLOTS,'1');
  const c=profiles[profile],g=await openGame({port:+cli.get('port','18280'),quality:c.tier>=2?'full':'lite',viewport:{width:c.width,height:c.height},mobile:c.mobile,deviceScaleFactor:c.dpr,seed:313,blockServiceWorkers:true,
    extra:`&qaTier=${c.tier}&time=${hour}&timefreeze=1&weather=clear&server=off`,initialStorage:{'hp3d.coach.enabled':'false'},
    beforeNavigate:async p=>p.addInitScript(()=>{import('/js/gamehooks.js').then(m=>m.on('worldReady',g=>{window.__act1Game=g;}));}),...extra});
  try{
    assert.match(g.gpu,/RTX 4060/);assert.equal(g.tier,extra.expectedTier??c.tier);
    await g.pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:120000});
    await g.pg.evaluate(()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();document.querySelector('#feedbackLater')?.click();});
    await g.pg.waitForTimeout(1500);
    const cdp=await g.br.newBrowserCDPSession();g.pids=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(p=>({id:p.id,type:p.type}));await cdp.detach();
    console.log(JSON.stringify({profile,hour,tier:g.tier,gpu:g.gpu,pids:g.pids}));return g;
  }catch(e){await g.close();throw e;}
}
export async function frames(page,n){await page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},n);}
export function health(g){return {tier:g.tier,gpu:g.gpu,pids:g.pids,errors:g.errors,httpErrors:g.failedResponses};}
export async function shot(g,name){const file=path.join(OUT,'raw',name+'.png');fs.mkdirSync(path.dirname(file),{recursive:true});await g.pg.screenshot({path:file});return file;}
