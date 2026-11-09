import { pathToFileURL } from 'node:url';
import path from 'node:path';
const original=await import(pathToFileURL(path.join(process.cwd(),'tools/qa/launch.mjs')).href+'?nx05-original');
export const args=original.args;
export async function openGame(options={}) {
  const game=await original.openGame({...options,start:false,software:true,blockServiceWorkers:true,viewport:{width:640,height:360},deviceScaleFactor:1,
    seed:1705,chromeArgs:['--no-sandbox','--disable-dev-shm-usage'],extra:(options.extra||'')+'&aq=0&labels=0&time=10&timefreeze=1'});
  try { if(game.hpReadyMs){
    await game.pg.waitForFunction(()=>{const b=document.getElementById('startBtn');return !b||!b.classList.contains('loading');},{timeout:180000});
    await game.pg.evaluate(()=>{
      document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
      const ready=el=>el&&!el.disabled&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';
      const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
      if(ready(solo))solo.click();else if(ready(start))start.click();
    });
    await game.pg.waitForFunction(()=>{const title=document.getElementById('titleScreen');return !title||title.classList.contains('hidden');},{timeout:180000});
    game.startReadyMs=Date.now()-game.t0;
  }return game;}catch(error){await game.close();throw error;}
}
