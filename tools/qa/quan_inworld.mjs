import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {openGame} from './launch.mjs';
const out=process.env.QUAN_OUT?process.env.QUAN_OUT+'/':fileURLToPath(new URL('../../phaseD/ld/quan_review/',import.meta.url));fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:Number(process.env.QUAN_PORT||10020),quality:'lite',viewport:{width:1366,height:768},software:false,captureNetwork:true,extra:'&time=14&timefreeze=1'});
try{
 if(!g.hpReadyMs)throw Error('game did not boot: '+g.errors.join(' | '));
 const pg=g.pg;await pg.waitForFunction(()=>{const t=document.getElementById('titleScreen');return !t||t.hidden||getComputedStyle(t).display==='none';},null,{timeout:45000});
 await pg.evaluate(()=>window.__hp.teleport(-1060,210));await pg.waitForTimeout(1200);
 await pg.locator('#phoneLauncher').click();await pg.locator('#phoneHome button[aria-label^="Quán"]').click();
 await pg.getByLabel('Tên quán').fill('Quán Góc Chợ');await pg.getByRole('button',{name:'Mở quán tại đây'}).click();await pg.getByText('Quán Góc Chợ').waitFor();
 await pg.getByRole('button',{name:/Mua 5 phần/}).click();await pg.getByText('Nguyên liệu: 5').waitFor();
 await pg.getByRole('button',{name:'Nấu một phần'}).click();await pg.locator('#minigame').waitFor({state:'visible'});
 for(const label of ['Bánh đa đỏ','Cua đồng','Rau muống','Chả lá lốt','Hành phi'])await pg.locator('#mgGrid button').filter({hasText:label}).click();
 await pg.locator('#mgCook').click();await pg.locator('#minigame').waitFor({state:'hidden'});
 await pg.locator('#phoneLauncher').click();await pg.locator('#phoneHome button[aria-label^="Quán"]').click();await pg.getByText('Món sẵn: 1').waitFor();
 await pg.evaluate(()=>{for(const id of ['dialogue','questList','hud','toast','banner','phoneBanner']){const el=document.getElementById(id);if(el)el.style.display='none';}});
 await pg.screenshot({path:out+'inworld-phone.png'});await pg.locator('#phoneClose').click();await g.cleanUI();await pg.evaluate(()=>{window.__hp.setTime(.58);window.__hp.teleport(-1060,210,0,.22,6);});await pg.waitForTimeout(700);
 await pg.screenshot({path:out+'inworld-cart.png'});
 if(g.errors.length)throw Error(g.errors.join(' | ')+'\nAssets: '+g.networkRequests.filter(x=>/\/assets(_lite)?\//.test(x)).join(' | '));
 fs.writeFileSync(out+'inworld.json',JSON.stringify({ok:true,tier:g.tier,gpu:g.gpu,errors:g.errors},null,2));
}finally{await g.close();}
