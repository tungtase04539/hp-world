import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const software=process.env.HPW_PHONE_SOFTWARE==='1';
const out=process.env.HPW_PHONE_OUT||`C:/Users/Admin/hp-world-work/phaseD/phone_review${software?'/software':''}`;fs.mkdirSync(out,{recursive:true});
const report={views:[],errors:[]};
for(const [width,height,mobile,quality] of [[1366,768,false,'full'],[1920,1080,false,'full'],[390,844,true,'lite']].filter(([w])=>!process.env.HPW_PHONE_ONLY||Number(process.env.HPW_PHONE_ONLY)===w)){
  const g=await openGame({port:Number(process.env.HPW_PHONE_PORT||9770),quality,viewport:{width,height},mobile,software});
  const pg=g.pg,tag=`${width}x${height}`;
  try{
    if(!g.hpReadyMs)throw Error('Game failed to boot: '+g.errors.join(' | '));
    await pg.waitForFunction(()=>{const title=document.getElementById('titleScreen');return !title||title.hidden||getComputedStyle(title).display==='none';},null,{timeout:45000});
    if(mobile&&await pg.locator('#rotateDismiss').isVisible())await pg.locator('#rotateDismiss').click();
    if(await pg.locator('#dialogue').isVisible())await pg.keyboard.press('Escape');
    await pg.waitForTimeout(1500);
    const shot=async name=>{const file=path.join(out,`${tag}-${name}.jpg`);if(software&&name==='closed')return;if(software)await pg.locator('#phone').screenshot({path:file,quality:82,timeout:120000});else await pg.screenshot({path:file,quality:82,timeout:45000});report.views.push(file);};
    const fps=()=>pg.evaluate(()=>new Promise(resolve=>{let n=0,t=performance.now();const tick=()=>{n++;if(performance.now()-t>=4000)resolve(Math.round(n*1000/(performance.now()-t)));else requestAnimationFrame(tick);};requestAnimationFrame(tick);}));
    const fpsClosed=process.env.HPW_PHONE_FUNCTIONAL==='1'?null:await fps();
    await shot('closed');
    await pg.locator('#phoneLauncher').click();await pg.locator('#phone').waitFor({state:'visible'});await shot('home');
    const fpsOpen=process.env.HPW_PHONE_FUNCTIONAL==='1'?null:await fps();
    const app=async(id,name)=>{await pg.locator(`#phoneHome button[aria-label="${name}"]`).click();await pg.waitForTimeout(180);await shot(id);await pg.locator('#phoneBack').click();};
    for(const [id,name] of [['contacts','Danh bạ'],['quests','Nhiệm vụ & sổ tay'],['settings','Cài đặt']])await app(id,name);
    await pg.locator('#phoneHome button[aria-label="Bản đồ"]').click();
    await pg.locator('#map2Search').fill('Chợ Sắt');await pg.locator('#map2Results button').first().click();await pg.locator('#map2Place button').first().click();await pg.waitForTimeout(300);await shot('route');
    const layout=await pg.evaluate(()=>{const view=document.getElementById('map2View').getBoundingClientRect(),app=document.getElementById('phoneScreen').getBoundingClientRect(),phone=document.getElementById('phone').getBoundingClientRect(),launcher=document.getElementById('phoneLauncher').getBoundingClientRect();return {fill:view.width/app.width,cover:view.height/app.height,launcherOutside:window.innerWidth<601||launcher.right<phone.left,minimap:getComputedStyle(document.getElementById('minimap')).visibility,headers:document.querySelectorAll('#map2 header').length};});
    if(layout.fill<.98||layout.cover<.98||!layout.launcherOutside||layout.minimap!=='hidden'||layout.headers)throw Error('Map layout regression: '+JSON.stringify(layout));
    await pg.locator('#map2Modes button[data-mode="drive"]').click();if(await pg.locator('#map2Modes button[data-mode="drive"]').getAttribute('aria-pressed')!=='true')throw Error('Drive chip not selected');
    await pg.locator('#map2Modes button[data-mode="walk"]').click();
    await pg.locator('#map2LayerButton').click();await pg.locator('#map2Layers button').first().click();await shot('layers');await pg.locator('#map2Layers button').first().click();await pg.locator('#map2LayerButton').click();
    await pg.locator('#map2SheetHandle').click();if(await pg.locator('#map2SheetHandle').getAttribute('aria-expanded')!=='true')throw Error('Route sheet not expanded');
    const attributionClear=await pg.evaluate(()=>document.getElementById('map2Attribution').getBoundingClientRect().bottom<document.getElementById('map2Sheet').getBoundingClientRect().top);if(!attributionClear)throw Error('OSM attribution covered by route sheet');
    await shot('sheet');await pg.locator('#map2SheetHandle').click();
    if(width===1366){await pg.evaluate(async()=>{const ui=await import('./js/ui.js');for(let i=0;i<5&&ui.isAnyModalOpen();i++)ui.closeTopModal();});const from=await pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));await pg.keyboard.down('w');await pg.waitForTimeout(30000);await pg.keyboard.up('w');report.walked=await pg.evaluate(from=>Math.hypot(__hp.pState.pos.x-from.x,__hp.pState.pos.z-from.z),from);await shot('walk-30s');
      for(let i=0;i<7;i++){await pg.evaluate(step=>{const p=window.__hp.pState.pos;window.__hp.teleport(p.x+4,p.z+10);},i);await pg.waitForTimeout(420);}await shot('wrong-turn');}
    if(!mobile){await pg.locator('#map2Expand').click();await shot('expanded');await pg.locator('#map2Expand').click();}
    await pg.locator('#map2Locate').click();await pg.locator('#map2Canvas').hover();await pg.mouse.wheel(0,-300);await shot('zoom');
    await pg.locator('#phoneBack').click();await pg.locator('#phoneHome button[aria-label="Danh bạ"]').click();await pg.getByRole('button',{name:'Gọi xe máy gần đây'}).click();await shot('ride-call');
    const info=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,phone:!document.getElementById('phone').hidden,route:document.getElementById('map2Info')?.textContent}));
    report[tag]={...info,fpsClosed,fpsOpen};report.errors.push(...g.errors.map(e=>`${tag}: ${e}`));
  }catch(e){report.errors.push(`${tag}: ${e.stack||e}`);}finally{await g.close();}
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({views:report.views.length,errors:report.errors,systems:Object.fromEntries(Object.entries(report).filter(([k])=>k.includes('x')))},null,2));
if(report.errors.length)process.exitCode=1;
