// NQHUD2: packaged GPU proof, with QA injection only for the explicitly requested notice burst.
import fs from 'node:fs';
import path from 'node:path';
export async function flows(page,{touch,variant,out,safe,mode}){
  const results=[],click=async selector=>{const node=page.locator(selector).first();await(touch?node.tap():node.click());};
  const shot=async name=>{await safe();const file=variant+'-'+name+'.jpg';await page.screenshot({path:path.join(out,file),type:'jpeg',quality:72});return file;};
  const save=()=>fs.writeFileSync(path.join(out,variant+'-hud2.json'),JSON.stringify(results,null,2)+'\n');
  const state=()=>page.evaluate(async()=>{
    const visible=n=>!!n&&!n.hidden&&!n.classList.contains('hidden')&&getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden'&&Number(getComputedStyle(n).opacity)>0;
    const notices=[...document.querySelectorAll('#toast,#banner,#updateNotice,[data-nq-gpu-notice]')].filter(visible).map(n=>{const r=n.getBoundingClientRect();return {text:n.textContent.trim(),top:r.top,bottom:r.bottom,width:r.width};});
    let counter=null;try{counter=(await import('/js/ui/notice-center.js')).noticeCenter().snapshot();}catch{}
    return {notices,counter};
  });
  if(mode==='hud2-notices')for(const zone of ['school','city']){
    await page.evaluate(async zone=>{const h=window.__hp;if(h.nq.state().indoor)await h.nq.qa.leave();if(zone==='city')h.teleport(15,80,0,.22,5);else{const {SITE}=await import('/js/nq/site.js');h.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.22,5);}},zone);
    await page.waitForTimeout(6000);
    if(zone==='school')await click('[data-nq-hub-button]');else await page.keyboard.press('p');
    await page.waitForTimeout(350);
    const before=await state();
    await page.evaluate(async()=>{
      const ui=await import('/js/ui.js');
      ui.toast('+50 xu',1100);ui.banner('+20 XP',1100);
      ui.toast('A1',800,{priority:'activity'});ui.notice('I1',800);ui.toast('I2',800);ui.banner('I3',800);
      ui.toast('C1',1200,{priority:'safety'});ui.toast('I4',800);
    });
    await page.waitForTimeout(180);const critical={...await state(),file:await shot(zone+'-critical')};
    await page.waitForTimeout(1500);const deferred={...await state(),file:await shot(zone+'-deferred')};
    if(zone==='school')await click('[data-nq-hub-close]');else await page.keyboard.press('Escape');
    const samples=[];let previous='';
    for(let n=0;n<90;n++){
      const s=await state(),text=s.notices.map(r=>r.text).join('|');
      if(text!==previous){previous=text;samples.push({...s,file:await shot(zone+'-notice-'+samples.length)});}
      if(s.counter&&s.counter.accepted===s.counter.delivered+s.counter.cancelled&&n>5)break;
      await page.waitForTimeout(150);
    }
    const after=await state(),strings=samples.flatMap(r=>r.notices.map(n=>n.text)),merged=strings.some(s=>s.includes('+50')&&s.includes('+20'));
    const ok=critical.notices.length===1&&critical.notices[0].text==='C1'&&deferred.notices.length===0&&merged&&samples.every(s=>s.notices.length<=1)&&samples.every(s=>s.notices.every(n=>n.top>=0&&n.bottom<150))&&after.counter?.outstanding===0;
    results.push({name:zone+'-burst',ok,before,critical,deferred,samples,after,merged});save();
    console.log('NQHUD2_A '+variant+' '+zone+' '+JSON.stringify({ok,counter:after.counter,strings}));
  }
  return results;
}
