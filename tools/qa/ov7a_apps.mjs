import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
// All existing phone apps through visible launcher tiles, both languages and
// actual Chrome touch events. Installing on a physical phone is an opening check.
export async function verifyPhoneApps({pages,out}) {
 const result={clients:[]},save=()=>fs.writeFileSync(path.join(out,'phone-apps.json'),JSON.stringify(result,null,2));
 for(const [i,p]of pages.entries()){
  const mobile=i>=2,lang=i%2?'en':'vi',row={client:i+1,mobile,lang,apps:[],http:[]};result.clients.push(row);save();
  const observe=r=>{if(r.status()>=400)row.http.push({path:new URL(r.url()).pathname,status:r.status()});};p.on('response',observe);
  const press=l=>mobile?l.tap():l.click();
  await p.evaluate(async lang=>{(await import('/js/i18n.js')).setLang(lang);(await import('/js/phone/registry.js')).closePhone();for(const d of document.querySelectorAll('dialog[open]'))d.close();},lang);
  await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
  await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog').close()));
  await p.waitForFunction(async()=>{const apps=(await import('/js/phone/registry.js')).visiblePhoneApps();return ['resident-guide','story-messages'].every(id=>apps.some(a=>a.id===id));},null,{timeout:90000});
  const apps=await p.evaluate(async()=>(await import('/js/phone/registry.js')).visiblePhoneApps().map(a=>a.id));
  for(const id of apps){
   await p.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone());
   await press(p.locator(`.phoneTile[data-coach="app.${id}"]`));await p.waitForTimeout(650);
   assert.equal(await p.locator('#phone').isVisible(),true,id+' opens');
   await p.screenshot({path:path.join(out,`app-${i+1}-${id}.png`)});row.apps.push(id);save();
  }
  assert.ok(row.apps.length>=20);assert.deepEqual(row.http.filter(r=>r.status===404||r.status>=500),[]);
  row.manifest=await p.evaluate(async()=>{const link=document.querySelector('link[rel=manifest]');const response=await fetch(link.href);return {status:response.status,...await response.json()};});
  assert.equal(row.manifest.status,200);assert.equal(row.manifest.display,'standalone');
  row.status='PASS';p.off('response',observe);save();
 }
 // A separate clean touch context admits the real service worker (the game
 // contexts block it deliberately so artifact acceptance cannot use stale bytes).
 const ctx=await pages[0].context().browser().newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'});
 try{
  const p=await ctx.newPage(),origin=new URL(pages[0].url()).origin;
  await p.goto(origin+'/cam-nang/');
  const dist=process.env.ONLINE_VERIFY_DIST;
  const candidate=fs.readdirSync(dist,{recursive:true}).find(f=>f.endsWith('.glb')&&fs.statSync(path.join(dist,f)).size>0&&fs.statSync(path.join(dist,f)).size<1024*1024);
  assert.ok(candidate,'a shipped immutable GLB for the service worker cache');
  const asset=candidate.replaceAll('\\','/');
  await p.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const url=origin+'/'+asset;
  const bytes=await p.evaluate(async url=>{const r=await fetch(url);return (await r.arrayBuffer()).byteLength;},url);
  assert.ok(bytes>0);
  await p.waitForFunction(async url=>!!await (await caches.open('hpworld-heavy-v3')).match(url),url);
  await ctx.setOffline(true);
  const cached=await p.evaluate(async url=>{const r=await fetch(url);return {status:r.status,bytes:(await r.arrayBuffer()).byteLength};},url);
  assert.equal(cached.status,200);assert.equal(cached.bytes,bytes);
  result.pwa={touch:true,serviceWorker:'activated',immutableAsset:asset,bytes,offlineHeavyAsset:true,physicalInstallation:'opening check'};
  await ctx.setOffline(false);await p.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();});
 }finally{await ctx.close();}
 result.status='PASS';save();
}
