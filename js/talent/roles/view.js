import {roleStrings} from './strings.js';
const definitiveErrors=new Set(['bad_payload','unauthorized','not_eligible','revision_conflict','req_reused','active_session','insufficient_points','story_required','insufficient_money','respec_waiting','rate_limited']);
export function isDefinitiveRoleFailure(result) {return result?.ok===false&&definitiveErrors.has(result.code);}
// Transport is injected by CORE. An ambiguous response keeps the exact request.
export function createRoleView(container,{roleId,title,steps,lang='vi',transport,accountId,uuid=()=>crypto.randomUUID(),audio,choices=[],selectPhoto}) {
  const t=key=>roleStrings[key]?.[lang]??roleStrings[key]?.vi??key;
  let pending=null,disposed=false,busy=false,current=null;
  const actorId=accountId??transport?.accountId;
  const nextIndex=()=>roleId==='drive'?(current?.memberSteps?.[actorId]?.length??0):(current?.steps?.length??0);
  const root=document.createElement('section');root.className='pc-kit';
  root.dataset.talentRole=roleId;
  const heading=document.createElement('h2');heading.textContent=title[lang]??title.vi;
  const status=document.createElement('p');status.setAttribute('role','status');
  const list=document.createElement('ol');
  for(const step of steps) {const li=document.createElement('li');li.textContent=step.name[lang]??step.name.vi;list.append(li);}
  const buttons=[];
  root.append(heading,status,list);container.append(root);
  async function send(intent) {
    if(busy||disposed) return;
    if(actorId&&transport?.accountId&&transport.accountId!==actorId) return {ok:false,code:'unauthorized'};
    pending??={apiVersion:1,reqId:uuid(),...intent};busy=true;buttons.forEach(b=>b.disabled=true);
    try {
      if(!transport?.command) throw Error('service_unavailable');
      const result=await transport.command(pending);
      if(disposed) return;
      if(result.ok===true) {pending=null;if(result.result?.state) update(result.result);else status.textContent=t('talent.roles.ui.copy01');}
      else {status.textContent=result.code==='service_unavailable'?(t('talent.roles.ui.copy02')):(t('talent.roles.ui.copy03'));
        if(isDefinitiveRoleFailure(result)) pending=null;}
      return result;
    } catch {if(!disposed) status.textContent=t('talent.roles.ui.copy04');}
    finally {busy=false;if(!disposed) buttons.forEach(b=>b.disabled=false);}
  }
  const retry=document.createElement('button');retry.className='pc-btn';retry.textContent=t('talent.roles.ui.copy05');
  retry.style.minHeight='52px';retry.onclick=()=>pending&&send(pending);buttons.push(retry);root.append(retry);
  const choice=document.createElement('select');choice.setAttribute('aria-label',t('talent.roles.ui.copy06'));
  for(const c of choices) {const option=document.createElement('option');option.value=c.id;option.textContent=c.name[lang]??c.name.vi;choice.append(option);}
  root.append(choice);
  const create=document.createElement('button');create.className='pc-btn primary';create.textContent=t('talent.roles.ui.copy07');
  create.onclick=async()=>{
    try {
      if(pending) return send(pending);
      const selected=choices.find(c=>c.id===choice.value);if(!selected) return;
      const snapshot=await transport.state();
      await send({expectedRevision:snapshot.revision,kind:'role_create',roleId,config:selected.config});
    } catch {status.textContent=t('talent.roles.ui.copy08');}
  };buttons.push(create);root.append(create);
  const memberChoice=document.createElement('select');memberChoice.setAttribute('aria-label',t('talent.roles.ui.copy09'));
  const stepChoice=document.createElement('select');stepChoice.setAttribute('aria-label',t('talent.roles.ui.copy10'));
  for(const step of steps) {const o=document.createElement('option');o.value=step.id;o.textContent=step.name[lang]??step.name.vi;stepChoice.append(o);}
  const assign=document.createElement('button');assign.className='pc-btn';assign.textContent=t('talent.roles.ui.copy11');
  assign.onclick=async()=>{try {
    if(pending) return send(pending);if(!current?.id||!memberChoice.value) return;
    const snapshot=await transport.state();
    await send({expectedRevision:snapshot.revision,kind:'role_action',instanceId:current.id,actionId:'assign',payload:{memberId:memberChoice.value,...(roleId==='drive'?{targetId:stepChoice.value}:{stepId:stepChoice.value})}});
  } catch {status.textContent=t('talent.roles.ui.copy12');}};
  buttons.push(assign);root.append(memberChoice,stepChoice,assign);
  const optionChoice=document.createElement('select');optionChoice.setAttribute('aria-label',t('talent.roles.ui.copy13'));root.append(optionChoice);
  const invitation=document.createElement('input');invitation.placeholder=t('talent.roles.ui.copy14');invitation.setAttribute('aria-label',invitation.placeholder);root.append(invitation);
  for(const [kind,label] of [['role_join',['Đồng ý tham gia','Accept invitation']],['role_leave',['Rời hoạt động','Leave activity']]]) {
    const b=document.createElement('button');b.className='pc-btn';b.textContent=t('talent.roles.action.'+kind);
    b.onclick=async()=>{try {
      if(pending) return send(pending);
      const snapshot=await transport.state();
      await send({expectedRevision:snapshot.revision,kind,instanceId:kind==='role_join'?invitation.value:current?.id});
    } catch {status.textContent=t('talent.roles.ui.copy15');}};
    buttons.push(b);root.append(b);
  }
  const labels=['prepare','ready','perform','checkpoint','finish'];
  for(const actionId of labels) {
    const b=document.createElement('button');b.className='pc-btn';b.style.minHeight='52px';b.textContent=t('talent.roles.action.'+actionId);
    b.onclick=async()=>{
      try {
      if(pending) return send(pending);
      if(!current?.id) {status.textContent=t('talent.roles.ui.copy16');return;}
      const snapshot=await transport.state();
      const payload=actionId==='perform'?{stepId:steps[nextIndex()]?.id}:actionId==='checkpoint'?{targetId:current.route?.checkpoints[current.checkpoints?.[actorId]?.length??0]?.id}:{};
      if(actionId==='perform'&&optionChoice.value) payload.optionId=optionChoice.value;
      if(roleId==='arts'&&actionId==='perform'&&current.steps?.length===steps.length-1) payload.photoId=await selectPhoto?.();
      await send({expectedRevision:snapshot.revision,kind:'role_action',instanceId:current.id,actionId,payload});
      } catch {status.textContent=t('talent.roles.ui.copy17');}
    };buttons.push(b);root.append(b);
  }
  if(audio) {const b=document.createElement('button');b.className='pc-btn';b.textContent=t('talent.roles.audio.enable');let soundEnabled=false;
    b.onclick=async()=>{try {if(soundEnabled) {await audio.disable();soundEnabled=false;} else soundEnabled=await audio.enable();b.textContent=t(soundEnabled?'talent.roles.audio.disable':'talent.roles.audio.enable');} catch {soundEnabled=false;}};root.append(b);}
  function update(snapshot){
    current=snapshot;
    status.textContent=t('talent.roles.state.'+snapshot.state);
    if(roleId==='drive') {stepChoice.replaceChildren();for(const [n,id] of (snapshot.plan?.ticketIds??[]).entries()) {const o=document.createElement('option');o.value=id;o.textContent=String(n+1);stepChoice.append(o);}}
    memberChoice.replaceChildren();
    for(const m of snapshot.members??[]) {const o=document.createElement('option');o.value=m.accountId;o.textContent=m.displayName??`${t('talent.roles.ui.copy19')} ${memberChoice.options.length+1}`;memberChoice.append(o);}
    optionChoice.replaceChildren();
    for(const item of snapshot.plan?.options?.[steps[nextIndex()]?.id]??[]) {const o=document.createElement('option');o.value=item.id;o.textContent=item.name[lang]??item.name.vi;optionChoice.append(o);}
  }
  const heartbeat=setInterval(async()=>{
    if(disposed||busy||!current||current.ownerId!==actorId||!['draft','forming','active'].includes(current.state)) return;
    try {
      if(pending) {await send(pending);return;}
      const snapshot=await transport.state();
      await send(current.state==='active'?{expectedRevision:snapshot.revision,kind:'role_action',instanceId:current.id,actionId:'ready',payload:{}}:
        {expectedRevision:snapshot.revision,kind:'role_join',instanceId:current.id});
    } catch { /* Refresh again next heartbeat; retain ambiguous mutation UUID. */ }
  },5000);
  return {send,update,destroy(){disposed=true;clearInterval(heartbeat);for(const b of root.querySelectorAll('button')) b.onclick=null;audio?.destroy?.()?.catch?.(()=>{});root.remove();}};
}
