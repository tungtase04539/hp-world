// NQHUD2: packaged GPU proof, with QA injection only for the explicitly requested notice burst.
import fs from 'node:fs';
import path from 'node:path';
export async function flows(page,{touch,variant,out,safe,mode}){
  const results=[],click=async selector=>{const node=page.locator(selector).first();await(touch?node.tap():node.click());};
  const shot=async name=>{await safe();const file=variant+'-'+name+'.jpg';await page.screenshot({path:path.join(out,file),type:'jpeg',quality:72});return file;};
  const save=()=>fs.writeFileSync(path.join(out,variant+'-hud2.json'),JSON.stringify(results,null,2)+'\n');
  const state=()=>page.evaluate(async()=>{
    const visible=n=>!!n&&!n.hidden&&!n.classList.contains('hidden')&&getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden'&&Number(getComputedStyle(n).opacity)>0;
    const notices=[...document.querySelectorAll('#toast,#banner,#updateNotice,[data-nq-gpu-notice],[data-nq-notice="true"]')].filter(visible).map(n=>{const r=n.getBoundingClientRect();return {text:n.textContent.trim(),top:r.top,bottom:r.bottom,width:r.width};});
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
  if(mode==='hud2-info'){
    await page.waitForTimeout(6000);
    const collapsed=await shot('info-collapsed');
    await page.evaluate(()=>window.__nqhud2Focus=document.activeElement);
    const change=async key=>page.evaluate(async key=>{const {campusText}=await import('/js/nq/ui/calm.js'),{uiPlain}=await import('/js/shared/ui_text.js');document.dispatchEvent(new CustomEvent('hp:hud-objective',{detail:{title:uiPlain(campusText('actions.'+key,'vi')),task:uiPlain(campusText('actions.'+key,'vi'))}}));},key);
    const peek=()=>page.locator('[data-nq-info-peek]').isVisible().catch(()=>false);
    await change('flowers');await page.waitForTimeout(250);const expanded={visible:await peek(),file:await shot('info-expanded')};
    const focusPreserved=await page.evaluate(()=>window.__nqhud2Focus===document.activeElement);
    await page.waitForTimeout(4300);const closed={visible:await peek(),file:await shot('info-recollapsed')};
    await click('[data-nq-hub-button]');await change('photo');await page.waitForTimeout(300);const held=!await peek();await click('[data-nq-hub-close]');await page.waitForTimeout(200);const deferred=await peek();
    await page.waitForTimeout(4300);let hover=true;if(!touch){await page.locator('[data-nq-info]').hover();hover=await peek();await shot('info-hover');await page.mouse.move(800,400);}
    results.push({name:'info-change',ok:expanded.visible&&!closed.visible&&focusPreserved&&held&&deferred&&hover,collapsed,expanded,closed,focusPreserved,held,deferred,hover});save();
    console.log('NQHUD2_C '+variant+' '+JSON.stringify(results.at(-1)));
  }
  if(mode==='hud2-owners'){
    await page.waitForTimeout(6000);await click('[data-nq-hub-button]');
    const before=await state();
    await page.evaluate(async()=>{
      const {toast:portToast}=await import('/js/ui/port-kit.js'),shuttle=await import('/js/shuttle/registry.js'),{kiteNotice}=await import('/js/hobby/kite_hud.js'),{notify}=await import('/js/phone/registry.js'),ui=await import('/js/ui.js'),{campusText}=await import('/js/nq/ui/calm.js'),{uiPlain}=await import('/js/shared/ui_text.js');
      const label=k=>campusText('actions.'+k,'vi');
      portToast(document.body,uiPlain(label('wallet')),{duration:1200});
      for(const key of ['drum','flowers','photo'])shuttle.toast({title:label(key)});
      kiteNotice({isTouch:()=>true,ui},'cooldown');
      for(const key of ['quests','chat'])notify({app:'quests',title:uiPlain(label(key))});
      const {createVaseOverlay}=await import('/js/nq/vase/overlay.js');createVaseOverlay({doc:document,win:window,tier:0}).celebrate({toast:label('flowers'),caption:label('teacher')});
      const {createView}=await import('/js/match4v4/view.js');window.__nqhud2M4Route=0;window.__nqhud2M4View=createView({document,isTouch:true});window.__nqhud2M4View.showHud(null);
      window.__nqhud2M4View.notice('m4.praised',{n:2});window.__nqhud2M4View.toastAction('m4.invited',undefined,'m4.route',()=>window.__nqhud2M4Route++);
      const {contentTable,contentText,setUiText}=await import('/js/shared/ui_text.js'),rescue=await(await fetch('/content/traffic/hvt_turnaround.json')).json();
      setUiText(document.getElementById('toast'),contentText(contentTable(rescue,'content/traffic/hvt_turnaround.json'),'rescue','vi'));
      document.getElementById('toast').classList.remove('hidden');setTimeout(()=>document.getElementById('toast').classList.add('hidden'),3200);
      ui.toast('C1',800,{priority:'safety'});
    });
    await page.waitForTimeout(5000);const held={...await state(),file:await shot('owners-held')};
    await click('[data-nq-hub-close]');const samples=[];let last='';
    if(!touch)await page.mouse.move(1100,900);
    for(let i=0;i<350;i++){
      const row=await page.evaluate(async()=>{const m=await import('/js/ui/notice-center.js'),nodes=[...document.querySelectorAll('[data-nq-notice="true"][data-nq-notice-held="false"]')].filter(n=>getComputedStyle(n).display!=='none');return {counter:m.noticeCenter().snapshot(),texts:nodes.map(n=>n.textContent.trim())};});
      const key=row.texts.join('|');if(key!==last){last=key;samples.push({...row,file:await shot('owners-'+samples.length)});}
      if(row.counter.active?.source==='match4v4'&&await page.locator('[data-nq-notice-held="false"] button').isVisible().catch(()=>false)){
        await click('[data-nq-notice-held="false"] button');
        // Release hover after the action; reading pause is verified in the card flow.
        if(!touch)await page.mouse.move(1100,900);
      }
      if(row.counter.outstanding===0)break;await page.waitForTimeout(180);
    }
    const action=await page.evaluate(()=>{window.__nqhud2M4View.dispose();return window.__nqhud2M4Route;});
    const after=await state(),ok=held.notices.length===0&&after.counter.outstanding===0&&after.counter.accepted-before.counter.accepted===13&&action===1&&samples.every(s=>s.texts.length<=1);
    results.push({name:'owner-entrypoints',ok,before,held,samples,after,action});save();console.log('NQHUD2_OWNERS '+variant+' '+JSON.stringify({ok,before:before.counter,after:after.counter,texts:samples.map(s=>s.texts)}));
  }
  if(mode==='hud2-cards'){
    let version='a'.repeat(40);
    await page.route('**/version.json',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({sha:version})}));
    await page.waitForTimeout(6000);await click('[data-nq-hub-button]');
    await page.evaluate(async()=>{
      const url=new URL(location.href);url.searchParams.set('updateNoticePollMs','1000');history.replaceState(null,'',url);
      const {installUpdateNotice}=await import('/js/ui3/update_notice.js');window.__nqhud2Update=installUpdateNotice();
      dispatchEvent(new Event('hp3d:world-started'));await window.__nqhud2Update.check();
      const {mountGpuHelp}=await import('/js/ui3/gpu_help_card.js');
      mountGpuHelp({result:{kind:'software',environment:{os:'macos',browser:'chrome',desktop:true}},state:{dismiss(){},checkAgain(){}},record(){},onClose(){}});
    });
    version='b'.repeat(40);await page.evaluate(()=>window.__nqhud2Update.check());await page.waitForTimeout(250);
    const held={gpu:await page.locator('[data-nq-gpu-notice]').isVisible(),update:await page.locator('#updateNotice').isVisible().catch(()=>false),file:await shot('cards-held')};
    await click('[data-nq-hub-close]');await page.locator('[data-nq-gpu-notice]').waitFor({state:'visible'});
    const collapsed=await shot('cards-gpu-collapsed');await click('[data-nq-gpu-notice] summary');await page.waitForTimeout(8500);
    const reading={visible:await page.locator('#gpuHelp').isVisible(),file:await shot('cards-gpu-reading')};
    await click('#gpuHelp .gpu-help-header button');await page.locator('#updateNotice').waitFor({state:'visible'});
    await page.locator('[data-update-close]').focus();await page.waitForTimeout(8500);
    const update={visible:await page.locator('#updateNotice').isVisible(),file:await shot('cards-update-reading')};
    await click('[data-update-close]');await page.waitForTimeout(200);
    const dismissed=!await page.locator('#updateNotice').isVisible(),ok=!held.gpu&&!held.update&&reading.visible&&update.visible&&dismissed;
    results.push({name:'persistent-owner-cards',ok,held,collapsed,reading,update,dismissed});save();console.log('NQHUD2_CARDS '+variant+' '+JSON.stringify(results.at(-1)));
  }
  if(mode==='hud2-save'){
    await page.waitForTimeout(6000);await click('[data-nq-hub-button]');
    await page.evaluate(async()=>{
      const {saveCharacter}=await import('/js/ui/save-character.js');
      window.__nqhud2Save=saveCharacter({identityOptions:async()=>({ok:true,body:{enabled:true}}),exchangeIdentity:async()=>({ok:true,googleLinked:false})},{getClient:async()=>({auth:{getSession:async()=>({data:{session:{access_token:'local-fixture'}}})}})});
      window.__nqhud2Save.milestone();window.__nqhud2Save.tick(1);
    });
    await page.waitForTimeout(100);await page.evaluate(()=>window.__nqhud2Save.tick(1));await page.waitForTimeout(200);
    const held=!await page.locator('.pc-save').isVisible(),heldFile=await shot('save-held');
    await click('[data-nq-hub-close]');await page.locator('.pc-save').waitFor({state:'visible'});
    await page.locator('.pc-save .pc-btn:not(.primary)').focus();await page.waitForTimeout(8500);
    const reading=await page.locator('.pc-save').isVisible(),readingFile=await shot('save-reading');
    await click('.pc-save .pc-btn:not(.primary)');await page.evaluate(()=>window.__nqhud2Save.tick(1));await page.waitForTimeout(200);
    const dismissed=!await page.locator('.pc-save').isVisible(),counter=(await state()).counter;
    const ok=held&&reading&&dismissed&&counter.active?.source!=='save-character'&&!counter.pending.some(r=>r.source==='save-character');
    results.push({name:'save-character-queue',ok,held,heldFile,reading,readingFile,dismissed,counter});save();console.log('NQHUD2_SAVE '+variant+' '+JSON.stringify(results.at(-1)));
    await page.evaluate(()=>window.__nqhud2Save.destroy());
  }
  if(mode==='hud2-voice'){
    await page.waitForTimeout(6000);
    await page.evaluate(async()=>{
      const {createVoiceUI}=await import('/js/ui/voice.js'),{campusText}=await import('/js/nq/ui/calm.js'),{setUiText,uiPlain}=await import('/js/shared/ui_text.js'),{toast}=await import('/js/ui/port-kit.js');
      const initial={policy:{enabled:true,proximity:true,calls:true},microphone:false,peers:[],speaking:false};
      window.__nqhud2Answered=0;let ui;
      ui=createVoiceUI({snapshot:()=>initial,answer(){window.__nqhud2Answered++;ui.update({...initial,call:{action:'accepted',callId:'qa-local',peer:2}});},hangup(){ui.update(initial);},hold(){},focus(){}},{friends:async()=>[],nameOf:()=> 'Minh An'});
      window.__nqhud2Voice=ui;
      const dialog=document.createElement('dialog');dialog.id='activityOverlay';dialog.dataset.nqhud2Activity='';
      const close=document.createElement('button');close.dataset.nqhud2Close='';setUiText(close,campusText('close','vi'));close.onclick=()=>{dialog.close();dialog.remove();};dialog.append(close);document.body.append(dialog);dialog.showModal();
      ui.update({...initial,call:{action:'incoming',callId:'qa-local',peer:2}});
      toast(document.body,uiPlain(campusText('actions.help','vi')),{error:true});
    });
    await page.waitForTimeout(250);const critical=await shot('voice-critical-dialog');
    await click('[data-nq-notice="true"][data-hud-priority="100"] button');
    const deferred=!await page.locator('[data-nq-voice-notice]').isVisible();await click('[data-nqhud2-close]');
    await page.locator('[data-nq-voice-notice]').waitFor({state:'visible'});const incoming=await shot('voice-incoming');
    const panelClosed=await page.locator('#voicePhone .voicePanel').evaluateAll(nodes=>nodes.every(n=>n.hidden));
    await click('[data-nq-voice-notice] button');await page.waitForTimeout(200);
    const answered=await page.evaluate(()=>window.__nqhud2Answered),ok=deferred&&panelClosed&&answered===1&&!await page.locator('[data-nq-voice-notice]').isVisible();
    results.push({name:'voice-queue-and-critical-action',ok,critical,deferred,incoming,panelClosed,answered});save();console.log('NQHUD2_VOICE '+variant+' '+JSON.stringify(results.at(-1)));
  }
  return results;
}
