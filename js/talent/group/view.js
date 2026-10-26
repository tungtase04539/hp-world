import {missionDefinitions,groupStrings} from '../../../content/talent/group/catalog.js';
const errorText=(error,lang)=>(groupStrings[`talent.group.error.${error?.code??error?.message}`]??groupStrings['talent.group.service_unavailable'])[lang];
// Embedded in the existing talents/club app by CORE; no second phone registration.
// sendIntent(kind,payload) is CORE's transport, including UUID/revision/receipt retry.
export function mountGroupView(container,{lang='vi',solo=false,sendIntent,onError=()=>{}}={}) {
  const language=lang==='en'?'en':'vi',root=document.createElement('section');
  root.className='pc-kit pc-panel';root.dataset.talentGroup='missions';
  root.style.cssText='overflow-wrap:anywhere;min-width:0;';
  const listeners=[];let pending=false,destroyed=false;
  const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  if(solo)status.textContent=groupStrings['talent.group.solo_preview'][language];
  root.append(status);
  for(const mission of missionDefinitions) {
    const article=document.createElement('article'),heading=document.createElement('h3'),steps=document.createElement('ol'),button=document.createElement('button');
    article.className='pc-card';article.style.marginBlock='12px';heading.style.margin='0';steps.style.paddingInlineStart='24px';
    heading.textContent=mission.name[language];article.append(heading);
    for(const step of mission.steps){const item=document.createElement('li');item.textContent=step.text[language];steps.append(item);}
    article.append(steps);button.type='button';button.className='pc-btn primary';button.style.minHeight='52px';button.style.fontSize='16px';
    button.textContent=groupStrings['talent.group.create'][language];button.disabled=solo;
    const click=async()=>{
      if(pending||destroyed)return;pending=true;button.disabled=true;
      try {
        if(typeof sendIntent!=='function')throw Object.assign(Error('service_unavailable'),{code:'service_unavailable'});
        const result=await sendIntent('group_create',{missionId:mission.id,ranked:false});
        if(result?.ok!==true)throw Object.assign(Error(result?.code??'service_unavailable'),{code:result?.code??'service_unavailable'});
        if(!destroyed)status.textContent=groupStrings['talent.group.waiting'][language];
      }catch(error){if(!destroyed){status.textContent=errorText(error,language);onError(error);}}
      finally{pending=false;if(!destroyed)button.disabled=solo;}
    };
    button.addEventListener('click',click);listeners.push(()=>button.removeEventListener('click',click));article.append(button);root.append(article);
  }
  container.append(root);
  return {destroy(){destroyed=true;for(const remove of listeners)remove();root.remove();}};
}

// CORE supplies the current authoritative session and its existing D4 photo picker.
// A successful command triggers onResult; only CORE's refreshed state updates this view.
export function mountGroupSession(container,{instance,accountId,lang='vi',solo=false,sendIntent,selectPhoto,onResult=()=>{},onError=()=>{}}={}) {
  const language=lang==='en'?'en':'vi',root=document.createElement('section');root.className='pc-kit pc-panel';
  root.dataset.talentGroup='session';
  const cleanups=[],buttons=[];let pending=false,destroyed=false,selectingPhoto=false;
  const text=key=>groupStrings[`talent.group.${key}`][language];
  const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const def=missionDefinitions.find(m=>m.id===(instance?.missionId??instance?.definitionId));
  if(!def){status.textContent=text('service_unavailable');root.append(status);container.append(root);return {destroy:()=>root.remove()};}
  const instanceId=instance.instanceId??instance.id,members=instance.members??[],me=members.find(m=>m.accountId===accountId),owner=instance.ownerId===accountId;
  const heading=document.createElement('h3');heading.textContent=def.name[language];root.append(heading,status);
  const terminal=['completed','cancelled','expired'].includes(instance.state);
  async function submit(kind,payload) {
    if(pending||solo||terminal||(destroyed&&!selectingPhoto))return;
    pending=true;buttons.forEach(b=>b.disabled=true);
    try {
      if(typeof sendIntent!=='function')throw Object.assign(Error('service_unavailable'),{code:'service_unavailable'});
      const result=await sendIntent(kind,{instanceId,...payload});
      if(result?.ok!==true)throw Object.assign(Error(result?.code??'service_unavailable'),{code:result?.code??'service_unavailable'});
      if(!destroyed)onResult(result);
      return result;
    }catch(error){if(!destroyed){status.textContent=errorText(error,language);onError(error);}}
    finally{pending=false;if(!destroyed)buttons.forEach(b=>b.disabled=solo||terminal);}
  }
  function button(parent,key,click) {
    const b=document.createElement('button');b.type='button';b.className=['ready','perform','finish'].includes(key)?'pc-btn primary':'pc-btn';b.style.minHeight='52px';b.textContent=text(key);b.disabled=solo||terminal;
    b.addEventListener('click',click);cleanups.push(()=>b.removeEventListener('click',click));buttons.push(b);parent.append(b);return b;
  }
  function roles(parent,candidates=def.roles) {
    const select=document.createElement('select');select.style.cssText='min-height:52px;max-width:100%;font-size:16px;background:var(--pc-color-panel);color:var(--pc-color-cream);padding:8px;border:1px solid var(--pc-color-line);border-radius:8px;';
    select.setAttribute('aria-label',text('assign'));select.disabled=solo||terminal;
    for(const role of candidates){const option=document.createElement('option');option.value=role;option.textContent=text(`role.${role}`);select.append(option);}
    parent.append(select);return select;
  }
  for(const [index,m] of members.entries()) {
    const row=document.createElement('div');row.className='pc-card';row.style.marginBlock='12px';
    const name=document.createElement('p');name.textContent=m.displayName??text('member').replace('{number}',String(index+1));row.append(name);
    if(owner&&instance.state==='forming') {
      const select=roles(row);if(m.roleId)select.value=m.roleId;
      button(row,'assign',()=>submit('group_action',{actionId:'assign',payload:{memberId:m.accountId,optionId:select.value}}));
    }else if(m.roleId){const role=document.createElement('p');role.textContent=text(`role.${m.roleId}`);row.append(role);}
    root.append(row);
  }
  if((instance.state==='forming'||instance.state==='active'&&instance.replacementUntil)&&!me) {
    const available=def.roles.filter(role=>instance.state==='forming'?!members.some(m=>m.roleId===role&&!m.leftAt):members.some(m=>m.roleId===role&&m.leftAt));
    if(available.length){const select=roles(root,available);button(root,'join',()=>submit('group_join',{roleId:select.value}));}
    else status.textContent=text('waiting');
  }else if(instance.state==='forming'&&me) {
    let variant;
    if(owner){
      const label=document.createElement('label');label.textContent=text('variant');label.style.display='block';variant=document.createElement('select');variant.style.cssText='display:block;min-height:52px;max-width:100%;font-size:16px;background:var(--pc-color-panel);color:var(--pc-color-cream);padding:8px;';variant.disabled=solo;
      for(const id of ['full','small','trio','practice']){const option=document.createElement('option');option.value=id;option.textContent=text(id==='practice'?'practice':`variant.${id}`);variant.append(option);}
      variant.value=instance.variantChoice??'full';label.append(variant);root.append(label);
    }
    button(root,'ready',()=>submit('group_action',{actionId:'ready',payload:owner?{optionId:variant.value}:{}}));
  }else if(instance.state==='active'&&me&&!me.leftAt) {
    if(instance.replacementUntil)status.textContent=text('replacement');
    else {
      const step=Object.hasOwn(instance,'nextStepId')?def.steps.find(s=>s.id===instance.nextStepId):def.steps[instance.steps?.length??0];
      if(step) {
        const hint=document.createElement('p');hint.textContent=step.text[language];root.append(hint);
        const plan=instance.stepPlan??{};
        const progress=instance.stepProgress??{};
        if(progress.nextTarget||plan.nextTarget||plan.anchor){
          const target=progress.nextTarget??plan.nextTarget??plan.anchor;
          const targetText=target?.id?` · ${target.id}`:'';
          const targetHint=document.createElement('small');targetHint.textContent=language==='en'?`Target${targetText}`:`Đích${targetText}`;root.append(targetHint);
        }
        if(progress.targetAt){
          const timing=document.createElement('small');
          const seconds=Math.max(0,Math.round((progress.targetAt-(instance.serverNow??Date.now()))/1000));
          timing.textContent=language==='en'?`Timing window · ${seconds}s`:`Nhịp theo máy chủ · ${seconds}s`;root.append(timing);
        }
        const roleId=instance.nextRoleId??instance.stepRoles?.[step.id]??step.roleId;
        const npc=instance.practice&&!members.some(m=>m.roleId===roleId);
        if(me.roleId===roleId||owner&&npc)button(root,step.kind==='checkpoint'?'checkpoint':'perform',async()=>{
          if(pending||selectingPhoto||destroyed)return;
          const payload={stepId:step.id};
          const target=progress.nextTarget??plan.nextTarget??plan.anchor??plan.route?.[0];
          if(target?.id)payload.targetId=target.id;
          const nextOption=progress.nextOptionId;
          if(nextOption)payload.optionId=nextOption;
          else if(step.kind==='checkpoint'&&plan.route?.[0]?.id)payload.targetId=plan.route[0].id;
          else if(step.kind!=='checkpoint')payload.optionId='begin';
          if(step.kind==='photo'){
            selectingPhoto=true;
            try {
              if(typeof selectPhoto!=='function')throw Object.assign(Error('service_unavailable'),{code:'service_unavailable'});
              // A photo step is a two-phase authority flow: first obtain a
              // server ticket, then open D4 with that ticket and submit the
              // returned in-game photo id.
              const prepared=await submit('group_action',{actionId:'perform',payload:{...payload,optionId:'capture'}});
              const ticket=prepared?.result?.stepProgress?.captureId;
              if(!ticket)throw Object.assign(Error('service_unavailable'),{code:'service_unavailable'});
              const photoId=await selectPhoto({instanceId,captureId:ticket});
              if(!photoId)return;
              await submit('group_action',{actionId:'perform',payload:{stepId:step.id,photoId}});
              return;
            }catch(error){if(!destroyed){status.textContent=text('service_unavailable');onError(error);}return;}
            finally{selectingPhoto=false;}
          }
          return submit('group_action',{actionId:step.kind==='checkpoint'?'checkpoint':'perform',payload});
        });
      }else button(root,'finish',()=>submit('group_action',{actionId:'finish',payload:{}}));
    }
  }
  if(me&&!me.leftAt&&!terminal)button(root,'leave',()=>submit('group_leave',{}));
  container.append(root);
  return {destroy(){destroyed=true;cleanups.forEach(remove=>remove());root.remove();}};
}
