import {icon} from '../../ui3/icon.js';
import {appTabs} from '../../ui3/apps3.js';
import {mountGroupView,mountGroupSession} from '../group/view.js';
import {describeEffect} from './effects.js';
import {branchChapter,chapterTitles} from '../../shared/talent/core.js';
import {v2EffectText} from '../../shared/talent/v2.js';
import {BRANCHES,validateCatalog,validateSnapshot,eligibility,spent,commandBody,createSoloAdapter,soloTrialEligible} from './model.js';
import {text} from './strings.js';
const cleanups=new Set();
const asset=id=>new URL(`../../../assets/talent/${id}.svg`,import.meta.url).href;
const branchIcon=Object.freeze({trade:'shop',social:'chat-pair',drive:'motorcycle',heritage:'home-talent',river:'fishing-boat',craft:'pot',sport:'target',arts:'spark'});
const el=(tag,content,cls)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=String(content);if(cls)e.className=cls;return e;};
const name=(value,lang)=>typeof value==='string'?value:value?.[lang]||value?.vi||'';
// This is presentation of a validated snapshot, never an authority or a wallet read.
const respecQuote=(snapshot,solo)=>{
 if(solo)return {kind:'local',fee:null};
 if(Object.hasOwn(snapshot,'freeRespecAvailable')&&typeof snapshot.freeRespecAvailable!=='boolean')return {kind:'unavailable',fee:null};
 if(snapshot.freeRespecAvailable===true)return {kind:'free',fee:0};
 const fee=snapshot.respec?.fee;
 return Number.isSafeInteger(fee)&&fee>=0?{kind:'paid',fee}:{kind:'unavailable',fee:null};
};
export function renderRoleBadge(container,profile,{lang='vi'}={}) {
 container.replaceChildren();
 if(profile?.showRoleIcon!==true||!BRANCHES.includes(profile.primaryRole))return ()=>{};
 const image=icon(branchIcon[profile.primaryRole],{size:24,label:name(profile.roleTitle,lang)||text(lang,'role.'+profile.primaryRole)});image.classList.add('talent-role-badge');container.append(image);
 return ()=>image.remove();
}
export function renderTalentProfile(container,profile,{lang='vi'}={}) {
 container.replaceChildren();const root=el('section',undefined,'talent-public pc-kit');root.lang=lang;root.setAttribute('aria-label',text(lang,'public'));
 root.append(el('strong',`${text(lang,'level')} ${Number.isInteger(profile?.level)?profile.level:0}${profile?.level===20?' · '+text(lang,'mastery')+' '+(profile.mastery||0):''}`));
 root.append(el('p',lang==='vi'?'XP tính trên thời gian hoạt động hợp lệ. Chơi cùng 2/3/4 người thêm 20/35/50%; cùng Hội thêm 25%, đủ bốn vai thêm 25%, tối đa 100%.':'XP comes from verified active time. Playing with 2/3/4 people adds 20/35/50%; a guildmate adds 25%, four roles add 25%, up to 100%.'));
 const badge=el('span');renderRoleBadge(badge,profile,{lang});root.append(badge);
 root.append(el('p',name(profile?.roleTitle,lang)||(BRANCHES.includes(profile?.primaryRole)?text(lang,'role.'+profile.primaryRole):'')||name(profile?.title,lang)||(profile?.branchName||profile?.primaryRole?`${text(lang,'studying')} · ${name(profile.branchName,lang)||profile.primaryRole}`:text(lang,'empty'))));
 for(const id of new Set(profile?.titles||[])){const branchId=typeof id==='string'?id.replace(/\.t5$/,''):'';if(BRANCHES.includes(branchId))root.append(el('span',text(lang,'role.'+branchId),'talent-title'));}
 for(const reward of profile?.masteryRewards||[]){
  if(reward.bound!==true||![1,5,10,25,50].includes(reward.rank))continue;
  const cosmetic=el('span',name(reward.name,lang),'talent-mastery');cosmetic.dataset.rank=String(reward.rank);root.append(cosmetic);
  if(reward.kind==='name_frame')root.dataset.masteryFrame=String(reward.rank);
 }
 // Public rendering deliberately ignores private XP, fee, receipts and activity evidence.
 container.append(root);return ()=>root.remove();
}
export function registerTalentPhone(registerPhoneApp,deps={}) {
 let disposeMount=()=>{},current=null;
 const app={id:'talents',title:{vi:'Thiên phú',en:'Talents'},order:65,solo:true,icon:asset('talents'),mount(container,ctx,params){disposeMount();current={container,ctx};disposeMount=mountTalentApp(container,{...deps,...ctx,params,talents:ctx.solo?undefined:(deps.talents||ctx.net?.talents)});},onParams(params){if(current)app.mount(current.container,current.ctx,params);},unmount(){disposeMount();disposeMount=()=>{};current=null;}};
 const unregister=registerPhoneApp(app)||(()=>{});
 let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;app.unmount();unregister();cleanups.delete(dispose);};cleanups.add(dispose);return dispose;
}
export function destroy(){for(const dispose of [...cleanups])dispose();}
export function mountTalentApp(container,deps={}) {
 const lang=deps.lang==='en'?'en':'vi',t=k=>text(lang,k);
 let alive=true,epoch=0,snapshot=null,catalog=null,selected=null,branch='trade',tab='tree',allocation=[],preview=false,pending=null,uncertain=false,busy=false,message=t('loading'),confirmed=false;
 let quote=null,currentConsentKey=null,consentKey=null,pendingRespecFee=null;
 const clearConsent=()=>{confirmed=false;consentKey=null;};
 const feeText=fee=>new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-US').format(fee)+'\u00a0đ';
 const withFee=(key,fee)=>t(key).replace('{fee}',feeText(fee));
 function receiveSnapshot(next){
  validateSnapshot(next);
  const nextQuote=respecQuote(next,!!deps.solo),key=`${next.revision}|${nextQuote.kind}|${nextQuote.fee}`;
  if(key!==currentConsentKey)clearConsent();
  snapshot=next;quote=nextQuote;currentConsentKey=key;
 }
 if(BRANCHES.includes(deps.params?.branchId))branch=deps.params.branchId;
 if(typeof deps.params?.nodeId==='string'&&new RegExp('^'+branch+'\\.t[1-5]$').test(deps.params.nodeId))selected=deps.params.nodeId;
 if(['tree','profile','respec','group'].includes(deps.params?.tab))tab=deps.params.tab;
 let focusKey=null,accountChanged=false,groupPanels=[],groupSessions=[],groupAccount=null,groupPolling=false,showXpHelp=false;
 const clearGroups=()=>{for(const panel of groupPanels)panel.destroy();groupPanels=[];};
 const canApply=()=>alive&&!accountChanged&&!deps.solo&&confirmed&&consentKey===currentConsentKey&&preview&&!busy&&!pending&&quote&&quote.kind!=='unavailable';
 function changeAccount(){
  epoch++;accountChanged=true;busy=false;pending=null;pendingRespecFee=null;uncertain=false;
  snapshot=null;catalog=null;quote=null;currentConsentKey=null;clearConsent();groupSessions=[];groupAccount=null;
  message=t('account_changed');render();
 }
 let adapter=deps.talents;
 const soloV2=deps.solo&&deps.game?.v2?.getV2Enabled?.()===true;
 const root=el('section',undefined,'talent-app pc-kit u3-apps3');root.lang=lang;root.dataset.coach='app.talents';container.replaceChildren(root);
 deps.shell?.setHeader({action:{label:lang==='vi'?'Về XP':'About XP',icon:'info-talents',onClick:()=>{if(alive){showXpHelp=!showXpHelp;render();}}}});
 const button=(label,fn,disabled=false)=>{const b=el('button',label,'talent-button');b.dataset.focus=encodeURIComponent(label);b.type='button';b.disabled=disabled;b.onclick=fn;return b;};
 const say=key=>{message=t(key);render();};
 const focusRender=()=>render();
 function render(){
  if(root.contains(document.activeElement)&&document.activeElement.dataset.focus)focusKey=document.activeElement.dataset.focus;
  draw();
  const tools=root.querySelector('.u3-app-tools');if(tools)root.append(tools);
  if(focusKey){let target=[...root.querySelectorAll('[data-focus]')].find(e=>e.dataset.focus===focusKey);if(target?.disabled)target=selected?[...root.querySelectorAll('[data-focus]')].find(e=>e.dataset.focus===selected):null;target?.focus({preventScroll:true});}
 }

 async function load(){
  if(!alive||accountChanged)return;
  const token=++epoch;busy=true;say('loading');
  try {
   if(deps.solo){catalog=validateCatalog(await (typeof deps.soloCatalog==='function'?deps.soloCatalog():deps.soloCatalog));let storage=deps.storage;try{storage??=globalThis.localStorage;}catch{}adapter=createSoloAdapter(storage,catalog,undefined,soloV2?{enabled:true,content:deps.game?.quest3Content}:undefined);}
   if(!adapter?.catalog||!adapter?.state||!adapter?.command)throw Error('service_unavailable');
   const [c,s]=await Promise.all([adapter.catalog(),adapter.state()]);if(!alive||token!==epoch)return;
   const failure=[c,s].find(value=>value?.ok===false);if(failure)throw Error(failure.code||'service_unavailable');
   validateCatalog(c);receiveSnapshot(s);
   catalog=c;message='';
   if(!deps.solo&&typeof adapter.groups==='function'){
    const groups=await adapter.groups();if(!alive||token!==epoch)return;
    if(groups?.code==='account_changed'){changeAccount();return;}
    if(groups?.ok===true){groupSessions=groups.groups;groupAccount=groups.accountId;}
    else {groupSessions=[];groupAccount=null;}
   }
   if(deps.game?.tourQuest==='story.6.3'&&s.milestones.includes('talent.trial.chosen')){message=lang==='en'?'See your branch in Phone → Talents.':'Xem nhánh của bạn trong Điện thoại → Thiên phú.';window.dispatchEvent(new CustomEvent('hp3d:talent:chosen',{detail:{existing:true}}));}
   return true;
  }catch(e){if(alive&&token===epoch){const code=e.code||e.message;if(code==='account_changed')changeAccount();else message=t(['service_unavailable','unauthorized','rate_limited'].includes(code)?code:'offline');}}
  finally{if(alive&&token===epoch){busy=false;render();}}
 }
 async function send(kind,payload={}) {
  if(!alive||accountChanged||busy||!snapshot)return;
  if(!pending){
   if(!kind)return;
   if(kind==='respec_apply'&&!canApply())return;
   pending=commandBody(snapshot,kind,payload);
   pendingRespecFee=kind==='respec_apply'?quote.fee:null;
  }
  busy=true;uncertain=false;say('pending');const token=epoch;
  try {
   const response=await adapter.command(pending);if(!alive||token!==epoch)return;
   if(response?.ok===true&&response.reqId===pending.reqId&&response.snapshot?.apiVersion===1){receiveSnapshot(response.snapshot);if(pending.kind==='choose_branch')window.dispatchEvent(new CustomEvent('hp3d:talent:chosen',{detail:{branch:pending.branchId}}));if(pending.kind==='respec_apply')tab='tree';if(pending.kind.startsWith('group_')){if(response.result?.instanceId){groupSessions=[response.result];}await load();if(!alive||accountChanged)return;}pending=null;pendingRespecFee=null;preview=false;clearConsent();message=t(deps.solo?'localSaved':'saved');if(alive)render();return response;}
   else if(response?.ok!==false||typeof response?.code!=='string'){uncertain=true;message=t('unknown');}
   else if(response?.code==='account_changed'){changeAccount();}
   else if(['revision_conflict','req_reused','active_session'].includes(response?.code)||response?.status===409){pending=null;pendingRespecFee=null;clearConsent();const refreshed=await load();if(alive&&!accountChanged&&refreshed){message=t('refresh')+(response.code==='revision_conflict'?'':' '+t(response.code));render();}}
   else if(response?.code==='service_unavailable'||response?.retryable){uncertain=true;message=t('unknown')+' '+t(response?.code);}
   else {const fee=pendingRespecFee;pending=null;pendingRespecFee=null;message=response.code==='insufficient_money'&&fee!==null?withFee('insufficientMoneyFee',fee):t(response?.code||'service_unavailable');}
  }catch{if(alive&&token===epoch){uncertain=true;message=t('unknown');}}
  finally{if(alive&&token===epoch){busy=false;focusRender();}}
 }
 let publishedSnapshot=null;
 function draw(){
  if(!alive)return;clearGroups();root.replaceChildren();root.setAttribute('aria-busy',String(busy));if(!deps.shell)root.append(el('h2',t('title')));
  if(deps.solo)root.append(el('p',t('solo'),'talent-local'),el('p',t('local')));
  if(showXpHelp)root.append(el('p',lang==='vi'?'Hoàn thành nghề, nhiệm vụ và hoạt động để nhận XP. Tiến độ trực tuyến do máy chủ xác nhận; điểm thiên phú dùng để học các bậc đã mở.':'Complete jobs, missions and activities to earn XP. The server confirms online progress; spend talent points on unlocked tiers.','talent-xp-help'));
  const status=el('p',message,'talent-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');root.append(status);
  if(uncertain){const retry=button(t('retry'),()=>send(),busy);retry.dataset.focus='retry';root.append(retry);}
  if(accountChanged)return;
  if(!snapshot||!catalog){root.append(button(t('retry'),load,busy));return;}
  if(deps.solo&&snapshot!==publishedSnapshot){publishedSnapshot=snapshot;window.dispatchEvent(new CustomEvent('hp3d:talent-state',{detail:{apiVersion:1,revision:snapshot.revision,snapshot}}));}
  const summary=el('section',undefined,'talent-summary');summary.setAttribute('aria-label',t('level')+' '+snapshot.level);
  const level=el('span',snapshot.level,'talent-level');level.prepend(icon('star',{size:18}));
  const number=new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-US'),info=el('div',undefined,'talent-xp');info.append(el('strong',`${t('level')} ${snapshot.level}${snapshot.level===20?' · '+t('mastery')+' '+(snapshot.mastery||0):''}`),el('span',`${number.format(snapshot.xp)}/${snapshot.nextXp==null?'—':number.format(snapshot.nextXp)} XP`,'u3-app-data'));
  const progress=el('progress');progress.max=Math.max(1,snapshot.nextXp||snapshot.xp||1);progress.value=snapshot.xp;progress.setAttribute('aria-label',t('xp'));info.append(progress);
  summary.append(level,info,el('span',`${snapshot.earnedPoints-snapshot.spentPoints} ${lang==='vi'?'điểm chưa dùng':'unspent points'}`,'talent-points'));root.append(summary);
  if(snapshot.groupXpBonusPct>0)root.append(el('small',`${t('groupBonus')} +${snapshot.groupXpBonusPct}% XP`));
  const nav=el('nav');nav.dataset.appTabs='talents';nav.setAttribute('aria-label',t('title'));
  for(const id of ['tree','group','profile']){const b=button(id==='group'?(lang==='en'?'Group missions':'Nhiệm vụ nhóm'):t(id),()=>{tab=id;clearConsent();focusRender();},busy||!!pending);b.dataset.page=id;b.dataset.focus='tab-'+id;nav.append(b);}appTabs(nav,tab==='respec'?'tree':tab);root.append(nav);
  const tools=el('div',undefined,'u3-app-tools');tools.append(button(t('respec'),()=>{tab='respec';clearConsent();focusRender();},busy||!!pending),button(t('reload'),load,busy||!!pending));root.append(tools);
  if(deps.solo)root.append(button(t('practice'),async()=>{if(!alive||busy||pending)return;const token=epoch;busy=true;render();try{const next=await adapter.practice();if(!alive||token!==epoch)return;receiveSnapshot(next);message=t('local');}catch{if(alive&&token===epoch)message=t('storage');}finally{if(alive&&token===epoch){busy=false;render();}}},busy||!!pending));
  if(tab==='group'){
   const box=el('div');box.inert=busy||!!pending;root.append(box);
   if(!deps.solo){
    const join=el('form'),label=el('label',lang==='en'?'Mission code':'Mã nhiệm vụ'),code=el('input'),role=el('select');
    code.required=true;code.maxLength=36;code.pattern='[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';label.append(code);
    role.setAttribute('aria-label',lang==='en'?'Your role':'Vai của bạn');
    for(const id of BRANCHES){const option=el('option',t('branch.'+id));option.value=id;role.append(option);}
    const submit=button(lang==='en'?'Join mission':'Vào nhiệm vụ',()=>{},busy||!!pending);submit.type='submit';
    join.append(label,role,submit);join.onsubmit=e=>{e.preventDefault();if(join.reportValidity())send('group_join',{instanceId:code.value.trim(),roleId:role.value});};box.append(join);
    for(const instance of groupSessions){const label=el('p',(lang==='en'?'Mission code: ':'Mã nhiệm vụ: ')+instance.instanceId);box.append(label);}
   }

   // The shared sender retains UUID/revision for uncertain retries. Session controls
   // change only after an authoritative response; solo keeps the preview read only.
   const sendIntent=async(kind,payload)=>(await send(kind,payload))||{ok:false,code:'service_unavailable'};
   const selectGroupPhoto=typeof deps.selectPhoto==='function'?deps.selectPhoto:async(options={})=>{
    if(typeof deps.game?.openPhoto!=='function')throw Object.assign(Error('service_unavailable'),{code:'service_unavailable'});
    return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{cleanup();reject(Object.assign(Error('photo_timeout'),{code:'service_unavailable'}));},125000);
     const cleanup=()=>{clearTimeout(timer);window.removeEventListener('hp3d:talent-group-photo',onPhoto);};
     const onPhoto=event=>{const detail=event.detail||{};if(detail.instanceId!==options.instanceId)return;cleanup();resolve(detail.photoId);};
     window.addEventListener('hp3d:talent-group-photo',onPhoto);
     try{Promise.resolve(deps.game.openPhoto({groupCapture:options})).catch(error=>{cleanup();reject(error);});}
     catch(error){cleanup();reject(error);}
    });
   };
   groupPanels.push(mountGroupView(box,{lang,solo:!!deps.solo,sendIntent}));
   for(const instance of groupSessions)groupPanels.push(mountGroupSession(box,{instance,accountId:groupAccount,lang,solo:!!deps.solo,sendIntent,selectPhoto:selectGroupPhoto}));
   return;
  }
  if(tab==='profile'){
   const profile=el('div');const r=(catalog.roles||[]).find(r=>(r.id||r.roleId)===snapshot.primaryRole);renderTalentProfile(profile,{...snapshot,roleTitle:r?.title||r?.name,titles:snapshot.nodes.filter(id=>id.endsWith('.t5')),branchName:snapshot.nodes.length?branchName(snapshot.nodes[0].split('.')[0]):null},{lang});root.append(profile);
   const label=el('label',t('primary'));const select=el('select');select.dataset.focus='primary';select.disabled=busy||!!pending;
   for(const id of [null,...BRANCHES.filter(id=>snapshot.nodes.includes(id+'.t5'))]){const o=el('option',id?branchName(id):t('none'));o.value=id||'';select.append(o);}select.value=snapshot.primaryRole||'';select.onchange=()=>send('set_primary',{branchId:select.value||null});label.append(select);root.append(label);
   const toggle=el('input');toggle.type='checkbox';toggle.dataset.focus='icon';toggle.checked=snapshot.showRoleIcon;toggle.disabled=busy||!!pending;toggle.onchange=()=>send('set_icon',{visible:toggle.checked});const toggleLabel=el('label',t('icon'));toggleLabel.prepend(toggle);root.append(toggleLabel,el('p',t('server')));return;
  }
  if(tab==='respec'){
   if(!deps.solo)root.append(el('p',t('warning')));
   const offerKey={free:'respecFree',paid:'respecPaid',unavailable:'respecUnavailable',local:'respecLocal'}[quote.kind];
   const confirmKey={free:'confirmFree',paid:'confirmPaid',unavailable:'confirmUnavailable',local:'confirmLocal'}[quote.kind];
   root.append(el('p',quote.kind==='paid'?withFee(offerKey,quote.fee):t(offerKey)));
   root.append(button(t('preview'),()=>{preview=true;allocation=[];selected=null;render();},busy||!!pending));
   if(preview)root.append(el('p',`${t('allocation')}: ${spent(allocation,catalog.nodes)} / ${snapshot.earnedPoints}`),button(t('reset'),()=>{allocation=[];render();},busy||!!pending));
   const key=currentConsentKey,check=el('input');check.type='checkbox';check.checked=confirmed;check.disabled=busy||!!pending||quote.kind==='unavailable';check.onchange=()=>{if(!alive||accountChanged||busy||pending||key!==currentConsentKey||quote.kind==='unavailable')return;confirmed=check.checked;consentKey=confirmed?key:null;focusRender();};check.dataset.focus='consent';const label=el('label',quote.kind==='paid'?withFee(confirmKey,quote.fee):t(confirmKey),'talent-consent');label.prepend(check);root.append(label);
   root.append(button(t('apply'),()=>{if(canApply())return send('respec_apply',{nodes:[...allocation],primaryRole:null});},!canApply()));
   if(!preview)return;
  }
  const cards=el('div',undefined,'talent-branches');cards.setAttribute('aria-label',t('tree'));
  for(const id of BRANCHES){const b=button('',()=>{branch=id;selected=null;focusRender();});b.dataset.coach='talent.branch.'+id;b.dataset.focus='branch-'+id;b.setAttribute('aria-pressed',String(branch===id));const top=el('span',undefined,'talent-branch-top'),well=el('span',undefined,'talent-branch-icon');well.append(icon(branchIcon[id],{size:20}));top.append(well);
   const learned=preview?allocation:snapshot.nodes,count=learned.filter(node=>node.startsWith(id+'.')).length,unlocked=snapshot.unlockedBranches.includes(id);
   const available=catalog.nodes.find(node=>node.branchId===id&&eligibility(node,snapshot,catalog.nodes,learned)==='available');
   const dots=el('span',undefined,'talent-branch-dots');dots.setAttribute('aria-hidden','true');
   for(let tier=1;tier<=5;tier++){const dot=el('i');dot.dataset.state=learned.includes(`${id}.t${tier}`)?'learned':available?.tier===tier?'available':'locked';dots.append(dot);}top.append(dots);
   if(!unlocked){b.dataset.locked='true';const lock=icon('lock-talents',{size:14});lock.classList.add('talent-branch-lock');top.replaceChildren(well,lock);}
   const description=!unlocked?(lang==='vi'?'Mở ở chương ':'Opens in chapter ')+branchChapter(id):available?(lang==='vi'?'Học được bậc ':'Tier available: ')+available.tier:count?`${count}/5 ${lang==='vi'?'bậc':'tiers'}`:lang==='vi'?'Chưa học':'Not learned';
   const caption=el('span',description,'talent-branch-count');if(unlocked&&available)caption.classList.add('is-available');b.append(top,el('span',branchName(id),'talent-branch-name'),caption);b.setAttribute('aria-label',`${branchName(id)} · ${count}/5 · ${description}`);cards.append(b);}root.append(cards);
  const trialOpen=!preview&&(soloV2?soloTrialEligible(snapshot):(snapshot.milestones.includes('story.6.3.claimed')||deps.game?.tourQuest==='story.6.3')&&!snapshot.milestones.includes('talent.trial.chosen'));
  if(!snapshot.unlockedBranches.includes(branch)&&!preview&&!trialOpen){
   const chapter=branchChapter(branch);
   const title=name(chapterTitles[chapter],lang);
   root.append(el('p',`${lang==='vi'?'Xong chương':'Finish chapter'} ${chapter}${title?' · '+title:''} ${lang==='vi'?'để mở nhánh.':'to unlock this branch.'}`));
  }
  if(trialOpen)root.append(button(t('choose'),()=>send('choose_branch',{branchId:branch}),busy||!!pending));
  const layout=el('div',undefined,'talent-layout'),list=el('ol',undefined,'talent-tree');list.setAttribute('aria-label',branchName(branch));
  const nodes=catalog.nodes.filter(n=>n.branchId===branch).sort((a,b)=>a.tier-b.tier);
  if(!selected||!nodes.some(node=>node.id===selected))selected=(nodes.find(node=>eligibility(node,snapshot,catalog.nodes,preview?allocation:snapshot.nodes)==='available')||nodes[0])?.id;
  const branchHeading=el('div',undefined,'talent-tree-heading');branchHeading.append(el('h3',branchName(branch)),el('span',`${(preview?allocation:snapshot.nodes).filter(id=>id.startsWith(branch+'.')).length}/5 ${lang==='vi'?'bậc':'tiers'}`,'talent-tree-count'));layout.append(branchHeading);
  for(const [index,node] of nodes.entries()){
   const state=eligibility(node,snapshot,catalog.nodes,preview?allocation:snapshot.nodes),li=el('li');const b=button('',()=>{selected=node.id;focusRender();});b.setAttribute('aria-label',`${node.tier}. ${name(node.name,lang)} · ${t(state)}`);b.dataset.state=state;b.append(icon(state==='learned'?'check':state==='available'?'plus':'lock-talents',{size:20}));b.dataset.coach='talent.node.'+node.id;b.dataset.focus=node.id;b.setAttribute('aria-pressed',String(selected===node.id));
   b.onkeydown=e=>{let next;if(e.key==='ArrowDown'||e.key==='ArrowRight')next=Math.min(4,index+1);if(e.key==='ArrowUp'||e.key==='ArrowLeft')next=Math.max(0,index-1);if(e.key==='Home')next=0;if(e.key==='End')next=4;if(next!==undefined){e.preventDefault();list.querySelectorAll('button')[next]?.focus();}};
   const nextState=nodes[index+1]&&eligibility(nodes[index+1],snapshot,catalog.nodes,preview?allocation:snapshot.nodes);li.dataset.link=state==='learned'&&nextState==='learned'?'learned':state==='learned'&&nextState==='available'?'available':'locked';li.append(b,el('span',name(node.name,lang),'talent-node-label'));list.append(li);
  }
  layout.append(list);
  const node=catalog.nodes.find(n=>n.id===selected);
  if(node){const panel=el('section',undefined,'talent-detail');panel.setAttribute('aria-label',name(node.name,lang));const title=el('div',undefined,'talent-detail-title');title.append(el('h3',name(node.name,lang)),el('span',`${lang==='vi'?'Bậc':'Tier'} ${node.tier}`,'talent-tier'));panel.append(title);
   const v2=deps.solo?soloV2:typeof snapshot.freeRespecAvailable==='boolean';
   if(v2){const description=v2EffectText(node.id,lang);panel.append(el('p',typeof description==='string'?description:t('effectUnavailable')));}
   else panel.append(el('p',name(node.description,lang)));
   panel.append(el('p',`${t('gate')}: ${node.minLevel} / ${node.tier===1?t('branchGate'):t('chapter')+' '+({2:2,3:3,4:4,5:6}[node.tier])}`));
   if(!v2)for(const effect of node.effects){const description=deps.describeEffect?.(effect,{lang,node,snapshot});panel.append(el('p',description||describeEffect(effect,lang)));}
   const action=button(`${t(preview?'preview':'learn')} (${node.cost} ${lang==='vi'?'điểm':'points'})`,()=>{if(preview){allocation.push(node.id);focusRender();}else send('learn',{nodeId:node.id});},busy||!!pending||eligibility(node,snapshot,catalog.nodes,preview?allocation:snapshot.nodes)!=='available');action.dataset.coach='talent.confirm';action.dataset.focus='confirm';panel.append(action);layout.append(panel);
  }
  root.append(layout);
 }
 function branchName(id){const def=(catalog.branches||[]).find(b=>b.id===id);return name(def?.name,lang)||t('branch.'+id);}
 const groupPoll=setInterval(async()=>{
  if(!alive||accountChanged||deps.solo||tab!=='group'||busy||pending||groupPolling||typeof adapter?.groups!=='function')return;
  const token=epoch;groupPolling=true;try{
   const result=await adapter.groups();
   if(!alive||token!==epoch||busy||pending||tab!=='group')return;
   if(result?.code==='account_changed'){changeAccount();return;}
   if(result?.ok===true&&(JSON.stringify(groupSessions)!==JSON.stringify(result.groups)||groupAccount!==result.accountId)){
    groupSessions=result.groups;groupAccount=result.accountId;render();
   }
  }catch{}finally{groupPolling=false;}
 },3000);
 render();load();
 return ()=>{alive=false;epoch++;clearInterval(groupPoll);clearGroups();root.replaceChildren();root.remove();};
}
