import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const results=[];let activeGame=null;
for(const signal of ["SIGINT","SIGTERM"])process.once(signal,async()=>{try{await activeGame?.close();}finally{process.exit(1);}});
for(const quality of ['lite','full']){
 const game=await openGame({port:10410,quality,extra:'&solo=1',viewport:{width:1366,height:768}});
 activeGame=game;
 try{
  assert.ok(game.hpReadyMs,'world ready');
  const evidence=await game.pg.evaluate(async()=>{
   const ui=await import('/js/talent/ui/index.js');const phone=await import('/js/phone/registry.js');
   const css=document.createElement('link');css.rel='stylesheet';css.href='/css/talent.css';document.head.append(css);
   window.talentDispose=ui.registerTalentPhone(phone.registerPhoneApp,{});phone.openPhone('talents');
   return {tier:__hp.tier,gpu:__hp.gpu,fixture:false,missingAdapter:true};
  });
  await game.pg.waitForTimeout(2000);
  const message=await game.pg.locator('.talent-status').innerText();assert.match(message,/chưa sẵn sàng|unavailable/);
  await game.pg.screenshot({path:`C:/Users/Admin/hp-world-work/phaseD/talent/ui-evidence/world-${quality}.png`});
  await game.pg.evaluate(()=>window.talentDispose());assert.deepEqual(game.errors,[]);
  results.push({quality,...evidence,errors:game.errors,message});
 }finally{await game.close();activeGame=null;}
}
await fs.writeFile('C:/Users/Admin/hp-world-work/phaseD/talent/ui-evidence/game.json',JSON.stringify({results,integrationAccepted:false,performanceAccepted:false},null,2));console.log(JSON.stringify(results,null,2));
