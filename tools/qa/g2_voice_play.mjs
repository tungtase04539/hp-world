import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const game=await openGame({port:11660,quality:'lite'});
try{
 assert.ok(game.hpReadyMs);assert.ok(game.startReadyMs);
 const close=game.pg.locator('#phoneClose');if(await close.isVisible())await close.click();
 await game.pg.keyboard.press('Escape');
 const before=await game.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 await game.pg.keyboard.down('w');await game.pg.waitForTimeout(2000);await game.pg.keyboard.up('w');
 const after=await game.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>.1,'real keyboard input moves the player');
 assert.deepEqual(game.errors,[]);
 const result={before,after,errors:game.errors,tier:game.tier,gpu:game.gpu,scope:'Entry and real keyboard walking smoke; not full TOUR or live online acceptance.'};
 fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/c2/g2-voice-evidence/play.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));
}finally{await game.close();}
