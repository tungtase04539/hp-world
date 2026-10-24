import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out=process.env.D12B_OUT,port=Number(process.env.D12B_PORT);
const g=await openGame({port,quality:'lite',viewport:{width:1440,height:900},extra:'&quest3=1&timefreeze=1'});
const cases=[];
try {
 assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const pg=g.pg;
 for(const [width,height] of [[1440,900],[390,844],[320,740],[844,390]]) {
  await pg.setViewportSize({width,height});
  await pg.evaluate(()=>document.getElementById('rotateDismiss')?.click());
  for(const locale of ['vi','en']) {
   await pg.evaluate(async l=>(await import('/js/i18n.js')).setLang(l),locale);
   assert.equal(await pg.evaluate(async()=>(await import('/js/solo.js')).PUBLIC_SOLO),true);
   assert.equal(await pg.locator('#demoFeedbackButton:visible').count(),0);
   for(const group of ['left','right','top','map','bottom']) {
    const toggle=pg.locator('#hud-'+group+' >button');
    await toggle.evaluate(b=>b.click());
    const expanded=await toggle.getAttribute('aria-expanded');
    assert.equal(await pg.locator('#hud-'+group+'-body').getAttribute('aria-hidden'),String(expanded==='false'));
    await toggle.evaluate(b=>b.click());
   }
   await pg.evaluate(()=>document.dispatchEvent(new CustomEvent('hp:hud-open',{detail:'map'})));
   await pg.locator('#minimap').click();await pg.locator('#map2Close').click();
   await pg.evaluate(()=>document.dispatchEvent(new CustomEvent('hp:hud-open',{detail:'right'})));
   await pg.locator('#topRight .diagnostics-open').click();
   assert.equal(await pg.locator('#settingsDialog .hud-settings').count(),1);
   const large=pg.locator('#settingsDialog [data-hud-pref=large]');await large.check();assert.equal(await large.isChecked(),true);await large.uncheck();
   await pg.keyboard.press('Escape');
   await pg.keyboard.press('F6');assert.equal(await pg.locator('#hud').evaluate(e=>e.classList.contains('hud-away')),true);
   await pg.locator('#hud-restore').click();
   assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await pg.screenshot({path:`${out}/hud-${width}-${locale}.jpg`,quality:85});cases.push({width,locale});
  }
 }
 assert.deepEqual(g.errors,[]);
} finally {await g.close();fs.writeFileSync(`${out}/hud-browser.json`,JSON.stringify({cases,errors:g.errors},null,2));}
console.log(JSON.stringify({cases:cases.length,errors:g.errors}));
