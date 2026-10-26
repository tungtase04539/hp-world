import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/QA-MP/survey';fs.mkdirSync(out,{recursive:true});
let s,g;const result={method:'Real online game and ordinary Close/Skip controls. One synthetic frame-hook deadline tick tests survey scheduling only; no duration/performance claim.'};
try{
 s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:10746,admin:10747}});
 const who=await guest(s,'KhaoSat');
 g=await openGame({port:10745,quality:'lite',initialStorage:{'hp3d.mp.v1':JSON.stringify({[s.game]:{refreshToken:who.refreshToken,account:who.account}})},extra:'&server='+encodeURIComponent(s.game)});
 const p=g.pg;await p.waitForFunction(()=>__hp.net.status().conn==='live');await p.waitForTimeout(1500);
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
 await p.locator('.hud-objective-open').click();
 await p.locator('#story3-panel:not([hidden])').waitFor();
 await p.evaluate(()=>__hp.hooks.emit('frame',1201,performance.now()/1000,{}));
 await p.waitForTimeout(500);assert.equal(await p.locator('#demoFeedbackDialog[open]').count(),0);
 await p.screenshot({path:out+'/deferred-during-story.png'});result.deferred=true;
 await p.locator('#phoneClose').click();
 await p.evaluate(async()=>{const ui=await import('/js/ui.js');for(let i=0;i<8&&ui.isAnyModalOpen();i++)ui.closeTopModal();});
 await p.locator('#demoFeedbackDialog[open]').waitFor({timeout:10000});
 await p.getByText('Trước khi kết thúc buổi chơi',{exact:true}).waitFor();await p.screenshot({path:out+'/survey-after-close.png'});result.shownAfterClose=true;
 await p.locator('#demoFeedbackDialog').getByRole('button',{name:'Bỏ qua',exact:true}).click();
 result.errors=g.errors;result.tier=g.tier;result.gpu=g.gpu;assert.deepEqual(g.errors,[]);
}catch(e){result.failure=e.stack;process.exitCode=1;if(g)await g.pg.screenshot({path:out+'/failure.png'});}finally{fs.writeFileSync(out+'/result.json',JSON.stringify(result,null,2));await g?.close();await s?.app.stop();}
