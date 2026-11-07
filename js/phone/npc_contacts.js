import {mountI1Phone} from '../v2/phone/lifecycle.js';
import {REL_LEVELS} from '../shared/v2/npc.js';

/** Reopening borrows the world's relationship service; no NPC runtime is made. */
export function mount(host,ctx={},params={}){
 const lang=ctx.lang==='en'?'en':'vi';
 return mountI1Phone(host,ctx,params,{app:'npc-contacts',title:lang==='en'?'Contacts':'Người quen',async initialize(view){
  const service=view.adapter('npc')??params.service??view.game.npc80??await view.game.npcs?.npc80?.ready;
  if(service?.ready)await service.ready;if(!view.current())return;
  if(!service?.subscribe)throw Error('contacts_unavailable');
  let lastView;
  const refresh=async()=>{await service.refresh?.();if(view.current())render(service.state?.()??service.snapshot?.());};
  function render(s){
   if(!view.current())return;
   const signature=JSON.stringify([s?.status,s?.relationshipStatus,s?.contacts?.map(c=>[c.id,c.points,c.level])]);
   if(signature===lastView)return;lastView=signature;
   view.paint(view.content,()=>{
    if(!s||s.status==='loading'||s.relationshipStatus==='loading')view.card('SkeletonRows',{elapsedMs:3000});
    else if(s.status!=='ready'||s.relationshipStatus!=='ready'){
     const e=view.card('ErrorChip',{message:lang==='en'?'Contacts are unavailable. Try again.':'Chưa tải được người quen. Bạn thử lại nhé.'});
     e.querySelector('[data-action="retry"]').onclick=()=>view.run(refresh);
    }else if(!s.contacts.length)view.card('EmptyState',{title:lang==='en'?'No contacts yet':'Chưa có người quen',body:lang==='en'?'Talk to people around town to get acquainted.':'Trò chuyện với người trong phố để làm quen.',action:false});
    else for(const contact of s.contacts){
     const panel=view.node(view.content,'section',undefined,'i1-phone-panel');panel.dataset.npcId=contact.id;
     view.node(panel,'h3',contact.name[lang]);view.card('RelationMeter',{points:contact.points,levels:REL_LEVELS},panel);
     view.node(panel,'p',contact.role[lang]);for(const message of contact.messages??[]){const p=view.node(panel,'p',message[lang]);p.dataset.lineId=message.id;}
     if(contact.stories?.length)view.node(panel,'p',lang==='en'?'Personal story available':'Có chuyện riêng để kể');
    }
    view.button(view.content,lang==='en'?'Refresh':'Tải lại',refresh,{key:'refresh'});
    view.button(view.content,lang==='en'?'Close':'Đóng',()=>ctx.close?.(),{key:'close'});
   });
  }
  view.own(service.subscribe(render));render(service.state?.()??service.snapshot?.());
 }});
}
export default mount;
