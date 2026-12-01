import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL),out='C:/Users/Admin/hp-world-work/phaseD/art-source/d12a/qa';
fs.mkdirSync(out,{recursive:true});
const report={errors:[],screens:[],checks:[]};
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:gpuChromeArgs()});
try {
 for(const [width,height] of [[1440,900],[390,844],[320,740],[844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<900,reducedMotion:'reduce'}),pg=await ctx.newPage();
  pg.on('pageerror',e=>report.errors.push(e.message));pg.on('response',r=>{if(r.status()>=400)report.errors.push(`${r.status()} ${r.url()}`);});
  await pg.goto('http://127.0.0.1:9652/tools/qa/hud.html',{waitUntil:'networkidle'});
  assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await pg.screenshot({path:`${out}/hud-${width}.jpg`,quality:90});report.screens.push({width,height});
  await pg.click('#text');assert.equal(await pg.getAttribute('html','data-pc-text'),'large');
  await pg.screenshot({path:`${out}/hud-large-${width}.jpg`,quality:90});
  // Every visible button is usable and remains on-screen, including 125% text.
  const bad=await pg.locator('button:visible').evaluateAll(bs=>bs.filter(b=>{const r=b.getBoundingClientRect();return r.width<43.9||r.height<43.9||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5;}).map(b=>({id:b.id,label:b.getAttribute('aria-label'),rect:b.getBoundingClientRect().toJSON()})));
  assert.deepEqual(bad,[],`touch bounds ${width}`);
  const covered=await pg.locator('button:visible').evaluateAll(bs=>bs.filter(b=>{const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !b.contains(hit);}).map(b=>b.id||b.getAttribute('aria-label')));
  assert.deepEqual(covered,[],`covered controls ${width}`);
  const collisions=await pg.locator('#hud button:visible').evaluateAll(bs=>bs.flatMap((b,i)=>bs.slice(i+1).filter(c=>{const a=b.getBoundingClientRect(),d=c.getBoundingClientRect();return Math.min(a.right,d.right)-Math.max(a.left,d.left)>1&&Math.min(a.bottom,d.bottom)-Math.max(a.top,d.top)>1;}).map(c=>[b.id||b.getAttribute('aria-label'),c.id||c.getAttribute('aria-label')])));
  assert.deepEqual(collisions,[],`overlapping touch targets ${width}`);
  await pg.click('#text');await pg.click('#save');await pg.locator('#dialog').waitFor({state:'visible'});await pg.keyboard.press('Escape');assert.equal(await pg.evaluate(()=>document.activeElement.id),'save');
  await pg.click('#mic');assert.equal(await pg.getAttribute('#mic','aria-pressed'),'true');await pg.click('#mic');
  await pg.click('#emotes');await pg.locator('#radial button[data-value]').first().focus();await pg.keyboard.press('ArrowRight');assert.equal(await pg.evaluate(()=>document.activeElement.dataset.value),'Ngồi cùng');await pg.keyboard.press('Enter');
  await pg.click('#compact');assert.equal(await pg.locator('.quest').isVisible(),false);await pg.click('#compact');
  await pg.click('#photo');assert.equal(await pg.locator('#hud').isVisible(),false);await pg.screenshot({path:`${out}/photo-${width}.jpg`,quality:85});await pg.keyboard.press('Escape');assert.equal(await pg.locator('#hud').isVisible(),true);
  await ctx.close();report.checks.push(`HUD ${width}: text, targets, dialog focus, radial keyboard, mic, compact, photo`);
 }
 const pg=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});pg.on('pageerror',e=>report.errors.push(e.message));
 await pg.goto('http://127.0.0.1:9652/tools/qa/uikit.html',{waitUntil:'networkidle'});await pg.evaluate(()=>document.fonts.ready);
 assert.equal(await pg.locator('.glyph').count(),65);assert.equal(await pg.locator('#art img').count(),23);
 await pg.locator('#tab1').focus();await pg.keyboard.press('ArrowRight');assert.equal(await pg.getAttribute('#tab2','aria-selected'),'true');assert.equal(await pg.locator('#panel2').isVisible(),true);
 await pg.click('#toast');await pg.getByRole('status').waitFor();await pg.locator('.pc-toast button').click();
 await pg.screenshot({path:`${out}/kit.jpg`,quality:93,fullPage:true});
 for(const name of ['palette','components','icons','illustrations'])await pg.locator('#'+name).screenshot({path:`${out}/${name}.jpg`,quality:93});
 await pg.setViewportSize({width:390,height:844});await pg.click('#large');assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await pg.screenshot({path:`${out}/kit-mobile.jpg`,quality:88,fullPage:true});
 assert.deepEqual(report.errors,[]);
} finally {await browser.close();fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));}
const sharp=createRequire('C:/Users/Admin/hp-world-work/phaseD/art-source/package.json')('sharp');
const items=[['palette',1260],['components',1260],['icons',1260],['illustrations',1260]];
const tiles=[];let y=48;
for(const [name,width] of items){const input=await sharp(`${out}/${name}.jpg`).resize({width}).toBuffer(),meta=await sharp(input).metadata();tiles.push({input,left:0,top:y});y+=meta.height+16;}
let rowHeight=0;
for(const [name,width,left] of [['hud-1440',960,0],['hud-390',300,960]]){const input=await sharp(`${out}/${name}.jpg`).resize({width}).toBuffer(),meta=await sharp(input).metadata();tiles.push({input,left,top:y});rowHeight=Math.max(rowHeight,meta.height);}
y+=rowHeight+16;
await sharp({create:{width:1260,height:y,channels:3,background:'#092a2e'}}).composite(tiles).jpeg({quality:91}).toFile('C:/Users/Admin/hp-world-work/phaseD/uikit_contact.jpg');
console.log(JSON.stringify(report));
