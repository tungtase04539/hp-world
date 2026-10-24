import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {openGame} from './launch.mjs';
const root='C:/Users/Admin/hp-world-work/phaseD/art-source',out=`${root}/qa`;
fs.mkdirSync(out,{recursive:true});
let report=fs.existsSync(`${out}/capture.json`)?JSON.parse(fs.readFileSync(`${out}/capture.json`,'utf8')):{};
if(!process.argv.includes('--checks-only')){
const g=await openGame({port:9647,quality:'full',start:false,viewport:{width:1440,height:900}});
report={tier:g.tier,gpu:g.gpu,gameErrors:g.errors,landing:[]};
try{
 assert.ok(g.hpReadyMs,'game must boot');
 await g.pg.screenshot({path:`${out}/loading.png`});
 await g.pg.click('#startBtn');await g.pg.waitForTimeout(3000);await g.cleanUI();
 const {LM,LM_FACE}=await import('../../js/mapdata.js');
 const c=LM.nhahat||[0,0],f=LM_FACE.nhahat||[0,1];
 const dx=f[0]*55+f[1]*20,dz=f[1]*55-f[0]*20;
 const views=[{id:1,x:c[0]+dx,z:c[1]+dz,yaw:Math.atan2(dx,dz),pitch:-.08,dist:.1,time:.68},{id:2,x:c[0],z:c[1]+100,yaw:0,pitch:.6,dist:200,time:.64},{id:3,x:c[0]+dx,z:c[1]+dz,yaw:Math.atan2(dx,dz),pitch:-.08,dist:.1,time:.81}];
 for(const v of views){await g.pg.evaluate(v=>{const hp=window.__hp;hp.camOcclusion(false);hp.teleport(v.x,v.z,v.yaw,v.pitch,v.dist);hp.setTime(v.time);hp.player.group.visible=false;},v);await g.pg.waitForTimeout(2500);await g.pg.screenshot({path:`${out}/game-${v.id}.png`});}
 const sharp=createRequire(`${root}/package.json`)('sharp');
 for(let i=1;i<=3;i++)await sharp(`${out}/game-${i}.png`).resize(480,360,{fit:'cover'}).webp({quality:78}).toFile(`assets/brand/game-${i}.webp`);
 // Release world resources before testing the lightweight landing and Lighthouse.
 await g.ctx.close();
 for(const [name,width,height,mobile] of [['desktop',1440,900,false],['mobile',390,844,true]]){
  const ctx=await g.br.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  const pg=await ctx.newPage(),errors=[],requests=[];
  pg.on('pageerror',e=>errors.push(e.message));pg.on('request',r=>requests.push(r.url()));
  await pg.goto('http://127.0.0.1:9647/',{waitUntil:'networkidle'});
  await pg.screenshot({path:`${out}/landing-${name}.png`});
  const bytes=await pg.evaluate(()=>[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].reduce((n,r)=>n+r.transferSize,0));
  assert.ok(bytes<1_500_000,`initial transfer ${bytes}`);
  assert.ok(!requests.some(u=>/main\.js|three\.module|\.glb/.test(u)),'game must not load before play');
  assert.equal(await pg.evaluate(()=>!!window.__hp),false);
  assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal overflow');
  await pg.click('#brandLang');assert.match(await pg.locator('#brandPlay').innerText(),/PLAY NOW/);
  await pg.click('#brandLang');await pg.click('#brandPlay');await pg.fill('#brandYear','2015');await pg.click('#brandAgeForm button[type=submit]');assert.match(await pg.locator('#brandAgeError').innerText(),/16/);assert.equal(await pg.evaluate(()=>!!window.__hp),false);await pg.click('#brandAgeClose');
  await pg.emulateMedia({reducedMotion:'reduce'});assert.equal(await pg.locator('.brand-petals').evaluate(el=>getComputedStyle(el).display),'none');
  report.landing.push({name,bytes,errors,gameRequestsBeforePlay:0});assert.equal(errors.length,0);
  if(name==='desktop'){
   await pg.emulateMedia({reducedMotion:'no-preference'});
   fs.mkdirSync(`${out}/frames`,{recursive:true});
   for(let i=0;i<48;i++){await pg.mouse.move(100+i*23,200+Math.sin(i/8)*130);await pg.screenshot({path:`${out}/frames/${String(i).padStart(3,'0')}.jpg`,type:'jpeg',quality:80});await pg.waitForTimeout(80);}
  }
  if(name==='mobile'){
   await pg.click('#brandLang');await pg.click('#brandPlay');await pg.fill('#brandYear','2000');await pg.click('#brandAgeForm button[type=submit]');
   await pg.waitForFunction(()=>window.__hp&&document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:180000});
   assert.equal(await pg.evaluate(()=>document.documentElement.lang),'en');
   report.mobileLaunch=await pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu,language:document.documentElement.lang,started:document.getElementById('titleScreen').classList.contains('hidden')}));
   assert.equal(errors.length,0);
  }
  await ctx.close();
 }
 fs.writeFileSync(`${out}/capture.json`,JSON.stringify(report,null,2));
 assert.equal(g.errors.length,0,'game JS errors');
}finally{await g.close();}
}
// Run Lighthouse in a fresh browser on the same locked GPU slot, after closing the world.
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--remote-debugging-port=9668',...gpuChromeArgs()]});
try{
 const {default:lighthouse}=await import(pathToFileURL(`${root}/node_modules/lighthouse/core/index.js`).href);
 const result=await lighthouse('http://127.0.0.1:9647/',{port:9668,onlyCategories:['performance','accessibility'],output:'json',logLevel:'error'});
 fs.writeFileSync(`${out}/lighthouse.json`,JSON.stringify(result.lhr,null,2));
 console.log('Lighthouse',Object.fromEntries(Object.entries(result.lhr.categories).map(([k,v])=>[k,v.score])));
}finally{await browser.close();}
await new Promise((resolve,reject)=>{const p=spawn('ffmpeg',['-y','-framerate','8','-i',`${out}/frames/%03d.jpg`,'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart','C:/Users/Admin/hp-world-work/phaseD/brand_landing.mp4'],{stdio:'ignore'});p.on('exit',c=>c===0?resolve():reject(new Error(`ffmpeg ${c}`)));p.on('error',reject);});
console.log(JSON.stringify(report));
