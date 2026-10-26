import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/tour/TOUR-POSTCARD';fs.mkdirSync(out,{recursive:true});
const only=process.env.HPW_POSTCARD_CASE;
const results=only&&fs.existsSync(`${out}/browser.json`)?JSON.parse(fs.readFileSync(`${out}/browser.json`,'utf8')):[];
const server=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:11061,admin:11062}});
try {
 for(const online of [false,true])for(const mobile of [false,true]) {
  if(only && only!==`${online?'online':'solo'}-${mobile?'phone':'pc'}`)continue;
  const auth=online?await guest(server,'BuuThiep'):null;
  const g=await openGame({port:11060,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},beforeNavigate:online?null:async pg=>pg.route('**/js/site_mode.js',route=>route.fulfill({contentType:'application/javascript',body:'export const PUBLIC_SOLO_SITE=true;'})),extra:online?'&server='+encodeURIComponent(server.game):'',initialStorage:online?{'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})}:null});
  try {
   if(online)await g.pg.waitForFunction(()=>window.__hp?.net?.status?.().mode==='online');
   if(online){const feedback=g.pg.locator('#demoFeedbackDialog');await feedback.waitFor({state:'visible',timeout:15000}).catch(()=>{});if(await feedback.isVisible())await feedback.getByRole('button',{name:'Đóng',exact:true}).click();}
   if(await g.pg.locator('#rotateDismiss').isVisible())await g.pg.locator('#rotateDismiss').click();
   await g.pg.evaluate(async()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    window.dispatchEvent(new CustomEvent('hp3d:postcard-open',{detail:{}}));
   });
   await g.pg.locator('dialog[aria-labelledby="tour-postcard-title"]').waitFor();
   assert.equal(await g.pg.locator('dialog[aria-labelledby="tour-postcard-title"] canvas').count(),0);
   await g.pg.locator('dialog[aria-labelledby="tour-postcard-title"] button').click();
   await g.pg.evaluate(async()=>{
    const {openPhone}=await import('/js/phone/registry.js');openPhone('photo',{tags:['tour'],landmarkId:'theatre'});
   });
   await g.pg.locator('[data-coach="photo.open"]').click();
   await g.pg.locator('.d4-photo:not([hidden])').waitFor();
   const download=g.pg.waitForEvent('download');
   await g.pg.locator('.d4-photo [data-coach="photo.camera"]').click();
   await download;
   await g.pg.locator('.d4-photo [data-coach="photo.back"]').click();
   if(mobile)await g.pg.evaluate(()=>{
    window.__postcardShares=0;
    Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files.length===1&&files[0].type==='image/png'});
    Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{if(!files[0].size)throw Error('empty');window.__postcardShares++;throw new DOMException('Cancelled','AbortError');}});
   });
   await g.pg.evaluate(()=>{window.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail:{id:'theatre',total:7}}));window.dispatchEvent(new CustomEvent('hp3d:postcard-open',{detail:{}}));});
   const dialog=g.pg.locator('dialog[aria-labelledby="tour-postcard-title"]');
   await dialog.getByRole('button',{name:'Lưu ảnh',exact:true}).waitFor();
   await dialog.locator('input').fill('Linh Phố Cảng');
   await g.pg.waitForFunction(()=>!document.querySelector('dialog[aria-labelledby="tour-postcard-title"] button.primary')?.disabled);
   const saved=g.pg.waitForEvent('download');await dialog.getByRole('button',{name:'Lưu ảnh',exact:true}).click();
   await (await saved).saveAs(`${out}/${online?'online':'solo'}-${mobile?'phone':'pc'}-postcard.png`);
   if(mobile){assert.equal(await g.pg.evaluate(()=>window.__postcardShares),0);await dialog.getByRole('button',{name:'Chia sẻ',exact:true}).click();assert.equal(await g.pg.evaluate(()=>window.__postcardShares),1);}
   await g.pg.screenshot({path:`${out}/${online?'online':'solo'}-${mobile?'phone':'pc'}.png`});
   assert.deepEqual(g.errors,[]);
   results.push({online,mobile,tier:g.tier,gpu:g.gpu,errors:g.errors,pass:true});
  } finally {await g.close();}
 }
} finally {await server.app.stop();fs.writeFileSync(`${out}/browser.json`,JSON.stringify(results,null,2));}
