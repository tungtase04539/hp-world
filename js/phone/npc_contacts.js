import {v2Online,v2Account} from '../v2/net_binding.js';
import {mountI1Phone,phoneRequest} from '../v2/phone/lifecycle.js';
import {REL_LEVELS} from '../shared/v2/npc.js';
import {triKyEligible,triKyTitleText} from '../shared/v2/npc80/tri_ky.js';
import {createSoloTriKy} from '../v2/solo/tri_ky.js';
import {contactDetails,meetingFor} from '../npc80/contacts.js';
import {npcInstant,npcRain} from '../npc80/schedule.js';
import {gameTime,vnDay} from '../shared/v2/clock.js';
import {createNpcMeet} from '../v2/npc_meet.js';
import {on} from '../gamehooks.js';

// A reminder belongs to the game session, so walking after phone close works.
// The frame listener exists only while armed; account/flag changes cancel it.
const meetingSessions=new WeakMap();
function meetingSession(game,ports,lang,signal){
 const identity=()=>v2Online(game)?v2Account(game)??null:'solo';
 const owner=identity(),online=!!v2Online(game);
 const current=()=>!signal?.aborted&&identity()===owner&&!!v2Online(game)===online&&
  (game.v2?.getV2Enabled?.()??true)===true;
 let session=meetingSessions.get(game);
 if(session&&!session.current()){session.dispose();session=null;}
 if(session){session.lang=lang;return session;}
 let offFrame;
 session={lang,current,plan:record=>runtime.plan(record),async arm(contact,record,profile){
  if(!current())return {ok:false,code:'MEETING_UNAVAILABLE'};
  const result=await runtime.arm(contact,record,profile);
  if(!current()){session.dispose();return {ok:false,code:'MEETING_UNAVAILABLE'};}
  if(result.ok!==false&&!offFrame)offFrame=on('frame',(_dt,_time,ctx)=>{
   if(ctx!==game)return;
   if(!current()){session.dispose();return;}
   if(!runtime.tick(game.pState?.pos)){offFrame();offFrame=null;}
  });
  return result;
 },dispose(){
  offFrame?.();offFrame=null;runtime.dispose();signal?.removeEventListener('abort',session.dispose);
  if(meetingSessions.get(game)===session)meetingSessions.delete(game);
 }};
 const runtime=createNpcMeet({fetch:ports.fetch??globalThis.fetch,now:ports.now??(()=>npcInstant(game)),
  raining:ports.raining??(()=>npcRain(game)),shelter:ports.shelter??game.npc80?.streetShelter,lang:()=>session.lang,
  notify:ports.notify??(notice=>{void import('./registry.js').then(module=>{if(current())module.notify(notice);}).catch(()=>{});}),
  setDestination:ports.setDestination??(async point=>{
   const module=await import('../map2/index.js');return current()?module.setDestination(point):false;
  })});
 meetingSessions.set(game,session);signal?.addEventListener('abort',session.dispose,{once:true});return session;
}
const meetingHours=plan=>{
 const hour=value=>{const minutes=Math.round(value*60);return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');};
 return hour(plan.fromHour)+'⁠–⁠'+hour(plan.toHour);
};

const styles=new WeakMap();
const contactsCss=new URL('../../css/v2/npc_contacts.css',import.meta.url).href;
function leaseStyles(doc){
 let style=styles.get(doc),disposed=false;
 if(!style){
  const previous=doc.querySelector('link[data-nx45-contacts]'),link=previous??doc.createElement('link');
  if(!previous){link.rel='stylesheet';link.href=contactsCss;link.dataset.nx45Contacts='';doc.head.append(link);}
  style={count:0,link:previous?null:link};styles.set(doc,style);
 }
 style.count++;
 return ()=>{if(disposed)return;disposed=true;if(--style.count===0){style.link?.remove();styles.delete(doc);}};
}

/** Reopening borrows the world's relationship service; no NPC runtime is made. */
export function mount(host,ctx={},params={}){
 const lang=ctx.lang==='en'?'en':'vi';
 const tr=(vi,en)=>lang==='en'?en:vi;
 const text=value=>value?.[lang]??value?.vi??'';
 let selectedId=null,listTop=0,previousIds=[];
 return mountI1Phone(host,ctx,params,{app:'npc-contacts',title:lang==='en'?'Contacts':'Người quen',async initialize(view){
  if(!view.current())return;
  let service=view.adapter('npc')??params.service??view.game.npc80;
  if(service==null){service=await view.game.npcs?.npc80?.ready;if(!view.current())return;}
  if(service?.ready){await service.ready;if(!view.current())return;}
  if(!view.current())return;
  view.own(leaseStyles(view.doc));
  if(!service?.subscribe)throw Error('contacts_unavailable');
  let lastView,lastSnapshot,updateMeeting,awardKey;
  const npcAdapter=view.adapter('npc');
  const soloTitles=npcAdapter?.store?createSoloTriKy({store:npcAdapter.store,accountId:npcAdapter.accountId,
   current:()=>view.current()&&npcAdapter.current?.()!==false}):null;
  // Award failures must not block contact navigation or the meeting controls.
  const awardTitles=()=>Promise.resolve().then(()=>{
   if(!view.current())return;
   if(soloTitles)return soloTitles.read();
   if(v2Online(view.game)&&view.readyClient?.ports?.request)return phoneRequest(view,'/v1/npc/tri-ky');
  }).catch(()=>{});
  // A solo adapter deliberately returns null until the world's service exists.
  const read=()=>typeof service.state==='function'?service.state():service.snapshot?.();
  const refresh=async()=>{await service.refresh?.();if(!view.current())return;render(read());};
  const focus=key=>[...view.content.querySelectorAll('[data-i1-key]')].find(el=>el.dataset.i1Key===key)?.focus?.({preventScroll:true});
  function back(){
   const id=selectedId;selectedId=null;awardKey=null;render(lastSnapshot);
   focus([...view.content.querySelectorAll('[data-npc-id]')].some(el=>el.dataset.npcId===id)?'contact:'+id:'refresh');
   view.root.scrollTop=listTop;
  }
  function select(id){
   listTop=view.root.scrollTop;selectedId=id;awardKey=null;render(lastSnapshot);focus('back');view.root.scrollTop=0;
  }
  function avatar(parent,contact){
   const el=view.node(parent,'span',Array.from(text(contact.name).trim())[0]??'','nx45-avatar');el.setAttribute('aria-hidden','true');
  }
  function list(contacts,zones){
   const rows=view.node(view.content,'ul',undefined,'nx45-contacts');
   for(const contact of contacts){
    const li=view.node(rows,'li'),row=view.button(li,'',()=>select(contact.id),{key:'contact:'+contact.id});
    row.classList.add('nx45-contact');row.dataset.npcId=contact.id;avatar(row,contact);
    const info=view.node(row,'span',undefined,'nx45-contact-text');
    view.node(info,'span',text(contact.name),'nx45-name');view.node(info,'span',text(contact.role),'nx45-role');
    if(zones.get(contact.id))view.node(info,'span',zones.get(contact.id),'nx45-zone');
    if(contact.messages?.length)view.node(info,'span',lang==='en'?'Messages available':'Có lời nhắn','nx45-availability');
    if(contact.stories?.length)view.node(info,'span',lang==='en'?'Personal story available':'Có chuyện riêng','nx45-availability');
    view.card('RelationMeter',{points:contact.points,levels:REL_LEVELS,compact:true},row);
   }
  }
  // Self-contained meeting section; the existing contact projections stay read-only.
  function meetingSection(contact,record,profile){
   if(!meetingFor(contact))return;
   const copy={
    title:{vi:'Hẹn gặp',en:'Arrange a meeting'},
    action:{vi:'Đặt điểm hẹn',en:'Set meeting point'},
    loading:{vi:'Đang tìm giờ gặp…',en:'Finding a meeting window…'},
    failed:{vi:'Chưa đặt được điểm hẹn. Bạn thử lại nhé.',en:'Could not set the meeting waypoint. Please retry.'},
    confirmed:{vi:'Đã đặt điểm hẹn: ',en:'Meeting waypoint set: '},
    unavailable:{vi:'Hiện chưa tìm được giờ gặp ở nơi công cộng.',en:'No public meeting window is available right now.'},
    hours:{vi:'Giờ trong game',en:'Game hours'},
   };
   const section=view.node(view.content,'section',undefined,'i1-phone-panel nx45-messages nx116-today');
   view.node(section,'h3',text(copy.title));
   const place=view.node(section,'p',text(copy.loading),'nx116-note');
   const note=view.node(section,'p','','nx116-note');
   const showHours=(parent,plan)=>{
    parent.textContent=text(copy.hours)+': ';
    view.node(parent,'span',meetingHours(plan)).style.whiteSpace='nowrap';
   };
   const actions=view.node(section,'div',undefined,'i1-phone-actions nx45-actions');
   actions.style.marginBlockStart='var(--space-2)';
   const meetings=()=>meetingSession(view.game,params.meetPorts??{},lang,view.game.i1Client?.signal??view.readyClient?.signal);
   const button=view.button(actions,text(copy.action),async()=>{
    const result=await meetings().arm(contact,record,profile);
    if(!view.current())return;
    if(result.ok===false){view.message(text(copy.failed));return;}
    view.message(text(copy.confirmed)+text(result.label));
    const hours=view.node(view.status.querySelector('[role="status"]'),'span');
    hours.style.display='block';showHours(hours,result);
   },{key:'meet',disabled:true});
   button.classList.remove('u3-button-secondary');button.classList.add('u3-button-primary');
   let generation=0;
   updateMeeting=async()=>{
    const token=++generation,result=await meetings().plan(record);
    if(!view.current()||!section.isConnected||token!==generation)return;
    button.disabled=result.ok===false;
    place.textContent=result.ok===false?text(copy.unavailable):text(result.label);
    if(result.ok===false)note.textContent='';else showHours(note,result);
   };
   void updateMeeting();
  }
  function detail(contact,zone,details,record,author){
   const profile=view.node(view.content,'section',undefined,'i1-phone-panel nx45-profile');profile.dataset.npcId=contact.id;
   avatar(profile,contact);const info=view.node(profile,'div',undefined,'nx45-contact-text');
   view.node(info,'h3',text(contact.name),'nx45-name');view.node(info,'p',text(contact.role),'nx45-role');
   if(zone)view.node(info,'p',zone,'nx45-zone');
   const eligible=triKyEligible(contact.points),nextAwardKey=contact.id+':'+eligible;
   if(eligible){
    const badge=view.node(info,'span',triKyTitleText(text(contact.name),lang),'nx45-availability nx202-tri-ky');badge.dataset.triKy='';
   }
   if(awardKey!==nextAwardKey){awardKey=nextAwardKey;void awardTitles();}
   view.card('RelationMeter',{points:contact.points,levels:REL_LEVELS});
   const today=view.node(view.content,'section',undefined,'i1-phone-panel nx45-messages nx116-today');
   view.node(today,'h3',tr('Hôm nay','Today'));
   const counters=view.node(today,'dl',undefined,'nx116-counters');
   const row=(key,label,value,reward)=>{
    const item=view.node(counters,'div',undefined,'nx116-counter');item.dataset.nx116Counter=key;
    view.node(item,'dt',label+': ');const state=view.node(item,'dd');
    view.node(state,'strong',value);
    if(reward)view.node(state,'span',` (${reward})`,'nx116-reward');
    return item;
   };
   const talked=details.talked===null?tr('Chưa rõ hôm nay','Today’s record is unknown'):
    details.talked?tr('Đã nói hôm nay','Talked today'):tr('Chưa nói hôm nay','Not talked today');
   row('talk',tr('Trò chuyện','Talk'),talked,'+2');
   const purchases=details.purchases===null?tr('Chưa rõ số lượt hôm nay','Today’s count is unknown'):
    `${details.purchases}/3 ${tr('hôm nay','today')}`;
   row('purchase',tr('Mua hàng','Buy'),purchases,tr('+1 mỗi lần','+1 each'));
   const gift=details.giftUsed===null?tr('Chưa rõ lượt quà hôm nay','Today’s gift record is unknown'):
    details.giftUsed?tr('Đã dùng lượt hôm nay','Gift use recorded today'):
    tr('Chưa ghi nhận tặng quà hôm nay','No gift recorded today');
   const giftRow=row('gift',tr('Quà','Gift'),gift);
   view.node(giftRow,'dd',tr(' Tặng quà chưa khả dụng — đúng sở thích +6, bình thường +1, không thích +0; 1 lần/ngày thật Việt Nam.',
    ' Gifts are not available yet — liked +6, neutral +1, disliked +0; once per Vietnam real day.'),'nx116-note nx116-gift-rule');
   const total=details.completedFavours??tr('Chưa rõ tổng số','Total is unknown');
   row('favours',tr('Tổng việc nhờ đã hoàn thành','Total completed favours'),total,tr('+10 mỗi việc','+10 each'));
   view.node(today,'p',tr('Trò chuyện +2 (1 lần/ngày game) · Mua hàng +1 (tối đa 3 lần/ngày game) · Việc nhờ +10 mỗi việc · Không mất điểm khi vắng',
    'Talk +2 (once per game day) · Buy +1 (up to 3 per game day) · Favours +10 each · No points lost while away'),'nx116-note');
   const likes=view.node(view.content,'section',undefined,'i1-phone-panel nx45-messages nx116-likes');
   view.node(likes,'h3',tr('Sở thích','Likes'));
   if(!details.likesUnlocked)view.node(likes,'p',tr('Thân hơn để biết sở thích của người này.','Get to know this person better to learn their likes.'));
   else if(!details.likes.length)view.node(likes,'p',tr('Chưa có thông tin sở thích.','No likes recorded.'));
   else{
    const labels=view.node(likes,'ul');
    for(const label of details.likes)view.node(labels,'li',label);
   }
   meetingSection(contact,record,author);
   if(contact.messages?.length){
    const messages=view.node(view.content,'section',undefined,'i1-phone-panel nx45-messages');
    view.node(messages,'h3',lang==='en'?'Messages':'Lời nhắn');
    for(const message of contact.messages){const p=view.node(messages,'p',text(message));p.dataset.lineId=message.id;}
   }
   if(contact.stories?.length){
    const story=view.node(view.content,'section',undefined,'i1-phone-panel nx45-story');
    view.node(story,'h3',lang==='en'?'Personal story':'Chuyện riêng');
    const open=view.game.openV2Book,available=typeof open==='function';
    // view.button already guards this body with view.run. A nested run would
    // suppress the notebook call while the outer guard is busy.
    view.button(story,lang==='en'?'Open story notebook':'Mở sổ truyện',async()=>{
     await open();if(!view.current())return;ctx.close?.();
    },{key:'story',disabled:!available});
    if(!available)view.node(story,'p',lang==='en'?'The story notebook is unavailable right now.':'Hiện chưa mở được sổ truyện.');
   }
  }
  function render(s){
   if(!view.current())return;
   lastSnapshot=s;
   const contacts=s?.contacts??[],zones=new Map((s?.records??[]).map(record=>[record.id,record.zone]));
   const ready=s?.status==='ready'&&s?.relationshipStatus==='ready';
   let returnKey;
   if(ready&&selectedId&&!contacts.some(c=>c.id===selectedId)){
    const index=previousIds.indexOf(selectedId),survives=id=>contacts.some(c=>c.id===id);
    for(let d=1;d<=previousIds.length&&!returnKey;d++){
     const id=[previousIds[index+d],previousIds[index-d]].find(survives);if(id)returnKey='contact:'+id;
    }
    returnKey??='refresh';selectedId=null;
   }
   const record=(s?.records??[]).find(record=>record.id===selectedId),at=npcInstant(view.game);
   const details=selectedId?contactDetails(record,s?.relationship,{gameDay:gameTime(at).day,vnDay:vnDay(at),lang}):null;
   // Include projected counters, likes and both day keys for the open detail.
   // Schedule states and runtime stats must not replace unchanged controls.
   const signature=JSON.stringify([s?.status,s?.relationshipStatus,contacts.map(c=>[
    c.id,c.name?.vi,c.name?.en,c.role?.vi,c.role?.en,c.points,c.level,meetingFor(c),
    (c.messages??[]).map(m=>[m.id,m.vi,m.en]),(c.stories??[]).map(story=>story.id),zones.get(c.id),
   ]),selectedId,details]);
   if(signature===lastView){void updateMeeting?.();return;}lastView=signature;updateMeeting=null;
   if(ready)previousIds=contacts.map(c=>c.id);
   view.paint(view.content,()=>{
    const actions=view.node(view.content,'div',undefined,'i1-phone-actions nx45-actions');
    if(selectedId)view.button(actions,lang==='en'?'Back':'Lùi',back,{key:'back'});
    view.button(actions,lang==='en'?'Refresh':'Tải lại',refresh,{key:'refresh'});
    view.button(actions,lang==='en'?'Close':'Đóng',()=>ctx.close?.(),{key:'close'});
    if(!s||s.status==='loading'||s.relationshipStatus==='loading')view.card('SkeletonRows',{elapsedMs:3000});
    else if(s.status!=='ready'||s.relationshipStatus!=='ready'){
     const e=view.card('ErrorChip',{message:lang==='en'?'Contacts are unavailable. Try again.':'Chưa tải được người quen. Bạn thử lại nhé.'});
     const retry=e.querySelector('[data-action="retry"]');retry.dataset.i1Key='retry';retry.onclick=()=>view.run(refresh);
    }else if(!contacts.length)view.card('EmptyState',{title:lang==='en'?'No contacts yet':'Chưa có người quen',body:lang==='en'?'Talk to people around town to get acquainted.':'Trò chuyện với người trong phố để làm quen.',action:false});
    else if(selectedId){const contact=contacts.find(c=>c.id===selectedId);detail(contact,zones.get(contact.id),details,record,(s.profiles??[]).find(p=>p.id===record?.interimId));}
    else list(contacts,zones);
   });
   if(returnKey){focus(returnKey);view.root.scrollTop=listTop;}
  }
  view.own(service.subscribe(render));render(read());
 }});
}
export default mount;
