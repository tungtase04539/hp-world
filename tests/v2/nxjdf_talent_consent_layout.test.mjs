import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../../tools/qa/pw.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const fixture='/tests/v2/fixtures/nxjd/browser.mjs';
const consent='.talent-app label:has([data-focus="consent"])';

test('talent consent keeps its wrapped text above Apply and disabled boxes stay outlined', {timeout:120000}, async t=>{
 // Use the complete production stylesheet order and the real phone fixture.
 const links=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)]
  .map(match=>match[0].replace(/\sdisabled\b/g,''));
 const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+links.join('\n')+
  '<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></head><body></body></html>';
 const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{
  try{
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html);return;}
   if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
   const file=path.resolve(root,'.'+decodeURIComponent(pathname));
   if(!file.startsWith(root)||!/^\/(?:css|js|lib|assets|content|phaseD\/talent\/impl\/UI|tests\/v2\/fixtures\/nxjd)\//.test(pathname))throw Error('fixture route');
   const bytes=fs.readFileSync(file);
   res.writeHead(200,{'content-type':mime[path.extname(file)]??'application/octet-stream'}).end(bytes);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 t.after(async()=>{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'),
  // Layout/style regression only; the unchanged NXJd verifier owns real-GPU acceptance.
  headless:true,args:['--disable-gpu','--disable-webgl']});
 const errors=[];
 for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:viewport.width<1000,isMobile:viewport.width<1000,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(5000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('requestfailed',request=>errors.push(request.failure()?.errorText));
  page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${new URL(response.url()).pathname}`);});
  const open=async(id,lang)=>{
   await page.goto(`http://127.0.0.1:${server.address().port}`,{waitUntil:'networkidle',timeout:30000});
   await page.evaluate(async({fixture,id,lang,touch})=>(await import(fixture)).boot({id,lang,touch}),{fixture,id,lang,touch:viewport.width<1000});
   await page.evaluate(async()=>{
    await Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getTiming().iterations??1)).map(a=>a.finished.catch(()=>{})));
    const click=key=>[...document.querySelectorAll('.talent-app button')].find(b=>b.textContent===nxjd.text(key)).click();
    click('respec');click('preview');
    for(const id of ['trade.t1','trade.t2']){
     document.querySelector(`[data-focus="${id}"]`).click();document.querySelector('[data-focus="confirm"]').click();
    }
    await document.fonts.ready;
   });
  };
  for(const lang of ['en','vi'])await t.test(`${viewport.width}x${viewport.height} ${lang}: every consent glyph fits before Apply`,async()=>{
   await open('free',lang);
   await page.locator(consent).evaluate(label=>label.scrollIntoView({block:'center',behavior:'instant'}));
   const geometry=await page.locator(consent).evaluate(label=>{
    const box=label.getBoundingClientRect(),apply=label.nextElementSibling.getBoundingClientRect(),style=getComputedStyle(label);
    const walker=document.createTreeWalker(label,NodeFilter.SHOW_TEXT),outside=[];let node;
    while((node=walker.nextNode()))for(let i=0;i<node.length;i++){
     if(!node.data[i].trim())continue;
     const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);const r=range.getBoundingClientRect();
     if(r.top<box.top-.5||r.bottom>box.bottom+.5||r.bottom>apply.top-.5)outside.push(node.data[i]);
    }
    return {height:box.height,scrollHeight:label.scrollHeight,gap:apply.top-box.bottom,outside,text:label.textContent,copy:nxjd.text('confirmFree'),flexShrink:style.flexShrink};
   });
   t.diagnostic(JSON.stringify({viewport,lang,...geometry}));
   assert.equal(geometry.text,geometry.copy,'retain the full localized consent');
   assert.deepEqual(geometry.outside,[],'all consent glyphs must fit inside the label above Apply');
   assert.ok(geometry.height>=geometry.scrollHeight-.5,'the label must contain its wrapped text');
   assert.ok(geometry.gap>=8,'keep a visible gap before Apply');
   const readable=await page.evaluate(async({fixture,consent})=>(await import(fixture)).readParagraph(consent),{fixture,consent});
   assert.equal(readable.pass,true,JSON.stringify(readable.failures));
  });
  for(const id of ['unavailable-flag','unavailable-fee'])await t.test(`${viewport.width}x${viewport.height} ${id}: disabled consent is an empty outline`,async()=>{
   await open(id,'en');
   const box=await page.locator('[data-focus="consent"]').evaluate(check=>{
    const style=getComputedStyle(check);
    return {disabled:check.disabled,checked:check.checked,appearance:style.appearance,background:style.backgroundColor,opacity:Number(style.opacity),border:style.borderTopStyle,borderWidth:parseFloat(style.borderTopWidth)};
   });
   t.diagnostic(JSON.stringify({viewport,id,...box}));
   assert.equal(box.disabled,true);assert.equal(box.checked,false);
   assert.equal(box.appearance,'none','avoid the native solid disabled block');
   assert.equal(box.background,'rgba(0, 0, 0, 0)');
   assert.ok(box.opacity>=.4&&box.opacity<=.5,'disabled outline is about 45% opaque');
   assert.equal(box.border,'solid');assert.ok(box.borderWidth>=1);
  });
  await context.close();
 }
 assert.deepEqual(errors,[],'no browser or resource errors');
});
