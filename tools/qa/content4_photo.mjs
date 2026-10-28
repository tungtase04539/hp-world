import { PW_URL } from './pw.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const out=process.argv[2]??'C:/Users/Admin/hp-world-work/phaseD/D4_shots';
const port=Number(process.env.PHOTO4_QA_PORT||9713);fs.mkdirSync(out,{recursive:true});
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',fileURLToPath(new URL('../../',import.meta.url))],{windowsHide:true,stdio:'ignore'});
let browser;const result={method:'Small renderer fixture, SwiftShader CPU; verifies photo integration, not a full-world playthrough.',errors:[]};
try{
 let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(`http://127.0.0.1:${port}/tools/qa/content4_photo.html`);if(r.ok){ready=true;break;}}catch{}await new Promise(resolve=>setTimeout(resolve,100));}if(!ready)throw Error('Photo fixture server did not start');
 const{chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1000,height:800},acceptDownloads:true});page.on('pageerror',e=>result.errors.push(e.message));
 await page.goto(`http://127.0.0.1:${port}/tools/qa/content4_photo.html`);await page.waitForSelector('.d4-photo:not([hidden])');
 await page.locator('[data-coach="photo.settings"]').click();
 await page.locator('.d4-photo input').nth(2).focus();await page.keyboard.press('End');
 await page.locator('.d4-photo select').nth(0).selectOption('warm');await page.locator('.d4-photo select').nth(1).selectOption('d4_frame_window');await page.locator('.d4-photo select').nth(2).selectOption('d4_title_lamplighter');
 await page.waitForTimeout(250);
 result.bounds=await page.evaluate(()=>({distance:fixture.ctx.photoMode.camera.position.distanceTo(fixture.ctx.pState.pos.clone().add({x:0,y:1.7,z:0})),hud:getComputedStyle(document.getElementById('fixture-hud')).visibility}));
 if(result.bounds.distance>12.001||result.bounds.hud!=='hidden')throw Error('Photo bounds or hidden HUD failed');
 const download=page.waitForEvent('download');await page.locator('[data-coach="photo.camera"]').click();await(await download).saveAs(path.join(out,'photo-fixture-signed.png'));
 await page.screenshot({path:path.join(out,'photo-fixture-ui.png')});
 await page.keyboard.press('Escape');result.restored=await page.evaluate(()=>!fixture.ctx.photoMode&&getComputedStyle(document.getElementById('fixture-hud')).visibility==='visible');if(!result.restored)throw Error('Photo did not restore HUD');
 await page.setViewportSize({width:375,height:812});await page.evaluate(()=>fixture.photo.show());
 result.mobile=await page.locator('.d4-photo').evaluate(e=>({width:e.getBoundingClientRect().width,viewport:innerWidth,scroll:e.scrollHeight>e.clientHeight,buttons:[...e.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)}));
 if(result.mobile.width>375||result.mobile.buttons.some(h=>h<44))throw Error('Photo mobile bounds failed');
 await page.evaluate(()=>{fixture.photo.hide();document.documentElement.lang='en';fixture.photo.show();});await page.locator('[data-coach="photo.back"]').click();result.english=true;
 if(result.errors.length)throw Error('Browser errors');result.status='passed';
}catch(e){result.status='failed';result.error=e.stack;process.exitCode=1;}
finally{if(browser)await browser.close();server.kill();fs.writeFileSync(path.join(out,'photo-fixture.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
