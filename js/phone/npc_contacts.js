import {mountI1Phone} from '../v2/phone/lifecycle.js';
import {REL_LEVELS} from '../shared/v2/npc.js';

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
  let lastView,lastSnapshot;
  // A solo adapter deliberately returns null until the world's service exists.
  const read=()=>typeof service.state==='function'?service.state():service.snapshot?.();
  const refresh=async()=>{await service.refresh?.();if(!view.current())return;render(read());};
  const focus=key=>[...view.content.querySelectorAll('[data-i1-key]')].find(el=>el.dataset.i1Key===key)?.focus?.({preventScroll:true});
  function back(){
   const id=selectedId;selectedId=null;render(lastSnapshot);
   focus([...view.content.querySelectorAll('[data-npc-id]')].some(el=>el.dataset.npcId===id)?'contact:'+id:'refresh');
   view.root.scrollTop=listTop;
  }
  function select(id){
   listTop=view.root.scrollTop;selectedId=id;render(lastSnapshot);focus('back');view.root.scrollTop=0;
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
  function detail(contact,zone){
   const profile=view.node(view.content,'section',undefined,'i1-phone-panel nx45-profile');profile.dataset.npcId=contact.id;
   avatar(profile,contact);const info=view.node(profile,'div',undefined,'nx45-contact-text');
   view.node(info,'h3',text(contact.name),'nx45-name');view.node(info,'p',text(contact.role),'nx45-role');
   if(zone)view.node(info,'p',zone,'nx45-zone');
   view.card('RelationMeter',{points:contact.points,levels:REL_LEVELS});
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
   // Only static published contact fields invalidate this view. Schedule states
   // and runtime stats change every 250 ms and must not replace its controls.
   const signature=JSON.stringify([s?.status,s?.relationshipStatus,contacts.map(c=>[
    c.id,c.name?.vi,c.name?.en,c.role?.vi,c.role?.en,c.points,c.level,
    (c.messages??[]).map(m=>[m.id,m.vi,m.en]),(c.stories??[]).map(story=>story.id),zones.get(c.id),
   ]),selectedId]);
   if(signature===lastView)return;lastView=signature;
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
    else if(selectedId){const contact=contacts.find(c=>c.id===selectedId);detail(contact,zones.get(contact.id));}
    else list(contacts,zones);
   });
   if(returnKey){focus(returnKey);view.root.scrollTop=listTop;}
  }
  view.own(service.subscribe(render));render(read());
 }});
}
export default mount;
