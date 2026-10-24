import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/art-source/d12b/qa';
const {chromium}=await import(PW_URL),errors=[];
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:gpuChromeArgs()});
try{
 const pg=await browser.newPage();pg.on('pageerror',e=>errors.push(e.message));
 for(const [width,height] of [[1440,900],[390,844],[844,390]]){
  await pg.setViewportSize({width,height});await pg.goto('http://127.0.0.1:9684/tools/qa/hud.html',{waitUntil:'networkidle'});
  await pg.screenshot({path:`${out}/prototype-${width}.jpg`,quality:90});
  if(width===390){assert.equal(await pg.locator('.quest p').isVisible(),false);await pg.locator('.quest').click();assert.equal(await pg.locator('.quest p').isVisible(),true);}
  await pg.locator('#heading').evaluate(e=>{e.value='90';e.dispatchEvent(new Event('input',{bubbles:true}));});
 }
 await pg.setViewportSize({width:1440,height:1000});await pg.goto('http://127.0.0.1:9684/tools/qa/uikit.html',{waitUntil:'networkidle'});await pg.screenshot({path:`${out}/kit-updated.jpg`,fullPage:true,quality:90});
 assert.deepEqual(errors,[]);
}finally{await browser.close();fs.writeFileSync(`${out}/preview-report.json`,JSON.stringify({errors},null,2));}
const sharp=createRequire('C:/Users/Admin/hp-world-work/phaseD/art-source/package.json')('sharp');
const kit=await sharp(`${out}/kit-updated.jpg`).resize({width:1440}).toBuffer(),meta=await sharp(kit).metadata(),tiles=[{input:kit,left:0,top:0}];let height=0;
for(const [name,width,left] of [['prototype-1440',1080,0],['prototype-390',360,1080]]){const input=await sharp(`${out}/${name}.jpg`).resize({width}).toBuffer(),m=await sharp(input).metadata();tiles.push({input,left,top:meta.height+12});height=Math.max(height,m.height);}
await sharp({create:{width:1440,height:meta.height+height+24,channels:3,background:'#092a2e'}}).composite(tiles).jpeg({quality:90}).toFile('C:/Users/Admin/hp-world-work/phaseD/uikit_contact.jpg');
console.log('Updated prototype: three sizes, one-line portrait quest, expand, map heading, zero JS errors.');
