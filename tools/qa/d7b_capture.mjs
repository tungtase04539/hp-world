import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL);
const root='C:/Users/Admin/hp-world-work/phaseD/art-source',out=`${root}/d7b/qa`;
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--remote-debugging-port=9668',...gpuChromeArgs()]});
const report={screens:[],errors:[]};
try{
 for(const [width,height] of [[1366,768],[1440,900],[1920,1080],[2560,1080],[768,1024],[390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
  const pg=await ctx.newPage();pg.on('pageerror',e=>report.errors.push(e.message));
  await pg.goto('http://127.0.0.1:9647/',{waitUntil:'networkidle'});
  assert.equal(await pg.evaluate(()=>!!window.__hp),false);
  assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  for(const mode of ['landing','loading','ready']){
   if(mode==='loading'){
    // Hold the real module response so the actual launch UI remains at loading.
    await pg.route('**/bootguard.js',()=>{});
    await pg.click('#brandPlay');await pg.fill('#brandYear','2000');await pg.click('#brandAgeForm button[type=submit]');
    await pg.waitForFunction(()=>document.body.classList.contains('brand-loading'));
    await pg.waitForTimeout(500);
   }
   if(mode==='ready')await pg.evaluate(()=>{const b=document.getElementById('startBtn');b.classList.remove('loading');b.setAttribute('aria-disabled','false');b.textContent='CHƠI NGAY';document.getElementById('bootTxt').textContent='Sẵn sàng';document.getElementById('bootFill').style.width='100%';});
   await pg.locator(mode==='landing'?'.brand-art img':'.title-art img').evaluate(i=>i.decode());
   const data=await pg.evaluate(mode=>{const img=document.querySelector(mode==='landing'?'.brand-art img':'.title-art img');const box=img.getBoundingClientRect();return {image:img.currentSrc,width:box.width,height:box.height,bytes:performance.getEntriesByType('resource').reduce((s,r)=>s+r.transferSize,0),gpuVisible:!!document.getElementById('gpuName').checkVisibility()};},mode);
   assert.equal(data.gpuVisible,false);assert.ok(data.width>=width&&data.height>=height);
   await pg.screenshot({path:`${out}/${width}-${height}-${mode}.jpg`,quality:88});report.screens.push({width,height,mode,...data});
  }
  await pg.click('.title-inner .diagnostics-open');await pg.locator('#settingsDialog summary').click();assert.equal(await pg.locator('#gpuName').isVisible(),true);await pg.click('#settingsClose');
  await ctx.close();
 }
 const {default:lighthouse}=await import(pathToFileURL(`${root}/node_modules/lighthouse/core/index.js`).href);
 const result=await lighthouse('http://127.0.0.1:9647/',{port:9668,onlyCategories:['performance','accessibility'],output:'json',logLevel:'error'});
 fs.writeFileSync(`${out}/lighthouse.json`,JSON.stringify(result.lhr,null,2));report.lighthouse=Object.fromEntries(Object.entries(result.lhr.categories).map(([k,v])=>[k,v.score]));
 assert.equal(report.errors.length,0);
}finally{await browser.close();fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));}
const sharp=createRequire(`${root}/package.json`)('sharp');
const tiles=[];let row=0;
for(const [width,height] of [[1366,768],[1440,900],[1920,1080],[2560,1080],[768,1024],[390,844]]){
 for(const [col,mode] of ['landing','loading'].entries()){
 const label=Buffer.from(`<svg width="640" height="28"><rect width="640" height="28" fill="#122433"/><text x="10" y="20" fill="white" font-size="16">${width} × ${height} · ${mode}</text></svg>`);
 const tile=await sharp(`${out}/${width}-${height}-${mode}.jpg`).resize(640,400,{fit:'contain',background:'#15202a'}).extend({top:28,bottom:0,left:0,right:0,background:'#15202a'}).composite([{input:label,left:0,top:0}]).toBuffer();tiles.push({input:tile,left:col*640,top:row*428});
 }row++;
}
await sharp({create:{width:1280,height:2568,channels:3,background:'#15202a'}}).composite(tiles).jpeg({quality:91}).toFile('C:/Users/Admin/hp-world-work/phaseD/fullbleed_contact.jpg');
console.log(JSON.stringify(report));
