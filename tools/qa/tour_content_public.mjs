import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out=new URL('../../../tour/TOUR-CONTENT/',import.meta.url),rows=[];
for(const mobile of [false,true]){
 let game;const row={mobile,publicEntry:true,scenes:[],errors:[]};rows.push(row);
 try{
  game=await openGame({port:11099,quality:'lite',qa:false,publicEntry:true,mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},captureNetwork:true,blockServiceWorkers:true});
  row.tier=game.tier;row.gpu=game.gpu;const p=game.pg;
  await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
  await p.waitForSelector('#story3-panel',{state:'attached'});await p.locator('.hud-objective-open').click();
  await p.waitForSelector('#story3-panel:not([hidden])');
  const state=await p.locator('#story3-panel').evaluate(el=>({...el.dataset}));assert.equal(state.questId,'story.1.1');row.scenes.push(state.questId);
  await p.locator('[data-story-action=start]').click();await p.locator('[data-story-action=intro]').click();await p.waitForTimeout(5500);await p.locator('[data-story-action=intro]').click();await p.locator('[data-story-action=talk]').click();
  assert.match(await p.locator('[data-story-dialogue=line]').innerText(),/Linh|Nhà hát|Toàn|ghế/);
  await p.screenshot({path:new URL(`public-${mobile?'phone':'pc'}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  row.errors=game.errors;row.ws=game.webSockets;row.api=game.networkRequests.filter(r=>/\/v1\//.test(typeof r==='string'?r:r.url||''));
  assert.deepEqual(row.errors,[]);assert.equal(row.ws.length,0);assert.equal(row.api.length,0);row.complete=true;
 }catch(e){row.failure=e.stack;throw e;}
 finally{if(game)await game.close();fs.writeFileSync(new URL('public-smoke.json',out),JSON.stringify(rows,null,2));}
}
