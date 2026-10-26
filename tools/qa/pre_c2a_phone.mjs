import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openGame } from './launch.mjs';
const out=process.env.HPW_PHONE_OUT||'C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence';
const checks=[];
const g=await openGame({port:10200,quality:'lite',viewport:{width:390,height:844},mobile:true,captureNetwork:true});
try{
  assert.ok(g.hpReadyMs);
  await g.pg.waitForFunction(()=>{const title=document.getElementById('titleScreen');return !title||title.hidden||getComputedStyle(title).display==='none';},null,{timeout:45000});
  if(await g.pg.locator('#rotateDismiss').isVisible())await g.pg.locator('#rotateDismiss').click();
  await g.pg.evaluate(async()=>{const ui=await import('./js/ui.js');for(let i=0;i<5&&ui.isAnyModalOpen();i++)ui.closeTopModal();});
  const apps=await g.pg.evaluate(async()=>{const r=await import('./js/phone/registry.js');r.openPhone();return {solo:r.visiblePhoneApps(true).map(a=>a.id),online:r.visiblePhoneApps(false).map(a=>a.id)};});
  for(const id of ['wallet','home','quan','guide','activities'])assert.ok(apps.solo.includes(id),id);
  for(const id of ['club','messages'])assert.ok(apps.online.includes(id),id);
  assert.equal(apps.solo.includes('thu-vui'),false);checks.push('all requested app registrations; one Activities launcher');
  await g.pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone('activities');});
  await g.pg.getByRole('button',{name:'Câu cá, diều & check-in',exact:true}).click();
  await g.pg.getByRole('button',{name:'Thả diều',exact:true}).click();
  await g.pg.evaluate(()=>__hp.life.open('chess-opera'));
  await g.pg.locator('.pc-life').waitFor();checks.push('LIFE2 tab then world interaction returns to LIFE1');
  const coachTarget=async target=>g.pg.evaluate(async target=>{
    const coach=(await import('./js/coach/index.js')).createCoach();
    try{coach.point(target);return document.querySelector('.coach-target')?.dataset.coach;}finally{coach.destroy();}
  },target);
  assert.equal(await coachTarget('life.checkin'),'activity.thu-vui');
  await g.pg.locator('[data-coach="activity.thu-vui"]').click();
  assert.equal(await coachTarget('life.checkin'),'life.checkin.tab');
  assert.equal(await coachTarget('life.cafe.join'),'activity.activities');
  await g.pg.locator('[data-coach="activity.activities"]').click();
  checks.push('coach crosses both unified Activities tabs without obsolete app targets');
  await g.pg.evaluate(async()=>{(await import('./js/i18n.js')).setLang('en');(await import('./js/phone/registry.js')).openPhone();});
  await g.pg.getByText('Hải Phòng · today',{exact:true}).waitFor();
  assert.equal(await g.pg.locator('#phoneNetwork').textContent(),'Solo');
  assert.equal(await g.pg.locator('#phoneLauncher').getAttribute('aria-label'),'Put phone away');checks.push('English shell, status and accessible labels');
  await g.pg.screenshot({path:out+'/phone/english-home.png'});
  await g.pg.evaluate(async()=>{(await import('./js/phone/registry.js')).closePhone();});
  await g.pg.locator('#phoneLauncher').tap();await g.pg.locator('#phone').waitFor({state:'visible'});checks.push('D6 touch launcher opens shared phone');
  await g.pg.keyboard.press('m');await g.pg.locator('#map2').waitFor({state:'visible'});
  const search=await g.pg.locator('#map2Search').evaluate(e=>{
    const luminance=color=>{const rgb=color.match(/\d+/g).slice(0,3).map(Number).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
    const style=getComputedStyle(e),bg=luminance(style.backgroundColor),ratio=color=>{const fg=luminance(color);return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);};
    return {text:ratio(style.color),placeholder:ratio(getComputedStyle(e,'::placeholder').color)};
  });
  assert.ok(search.text>=4.5&&search.placeholder>=4.5,'map search text and placeholder contrast');
  await g.pg.locator('#map2Search').fill('Chợ Sắt');await g.pg.screenshot({path:out+'/phone/english-map-contrast.png'});
  checks.push('map search retains dark text and placeholder on its light background');
  await g.pg.keyboard.press('Escape');assert.equal(await g.pg.locator('#phoneHome').isVisible(),true);
  await g.pg.keyboard.press('Escape');assert.equal(await g.pg.locator('#phone').isVisible(),false);checks.push('M opens map; Escape goes home then closes');
  await g.pg.locator('#hud-map > .hud-toggle').tap();
  assert.equal(await g.pg.locator('#map2').isVisible(),true);checks.push('HUD map opens phone map');
  assert.deepEqual(g.errors,[]);
}finally{fs.writeFileSync(out+'/phone-integration.json',JSON.stringify({checks,errors:g.errors},null,2));await g.close();}
