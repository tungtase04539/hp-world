import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL),release=await acquireGpu('G2 voice coming soon four contexts');
let browser;const errors=[],checks=[];
try {
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
 for(let i=0;i<4;i++){
  const ctx=await browser.newContext(i>1?{isMobile:true,hasTouch:true,viewport:{width:390,height:844}}:{}),page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('relay',()=>{});
  await page.goto('http://127.0.0.1:11660/tools/qa/voice_client.html');
  await page.waitForFunction(()=>!!window.startVoice);
  await page.evaluate(id=>startVoice(id),i+1);
  for(let reconnect=0;reconnect<2;reconnect++){
   await page.evaluate(async()=>{voice.connect();await voice.receive({type:'voice.policy',available:false,enabled:false,calls:false,proximity:false});});
   if(reconnect===0)await page.locator('#voiceToggle').click();
   assert.match(await page.locator('[role=status]').innerText(),/sắp mở|coming soon/);
   assert.equal(await page.locator('.voicePanel > button').first().isDisabled(),true);
   assert.equal(await page.evaluate(async()=>{await voice.enable();await voice.call(2);voice.hold(true);return voice.snapshot().microphone||tracks().length>0||voice.snapshot().peers.length>0;}),false);
   if(reconnect===1)await page.screenshot({path:`C:/Users/Admin/hp-world-work/phaseD/c2/g2-voice-evidence/coming-soon-${i+1}.png`});
   await page.evaluate(()=>voice.disconnected());
  }
  checks.push(`client ${i+1}: coming soon; no capture/RTC; reconnect safe`);
  await ctx.close();
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/c2/g2-voice-evidence/browser.json',JSON.stringify({checks,errors,scope:'Four browser contexts; disabled voice only. No SFU/audio certification.'},null,2));
 console.log(JSON.stringify({checks,errors}));
}finally{await browser?.close();release();}
