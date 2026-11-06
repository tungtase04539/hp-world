import {node,action,appBody} from './apps4-ui.js';
const levelName={biet_mat:'Biết mặt',quen:'Quen',than:'Thân',tri_ky:'Tri kỷ'};
/** Declared npc-contacts phone module. Reopening reuses the live world service. */
export function mount(host,ctx,params={}){
 const root=appBody(host,'npc-contacts'),lang=ctx.lang==='en'?'en':'vi';let dead=false,off,service,lastView;
 const render=s=>{
  if(dead)return;
  const view=JSON.stringify([s?.status,s?.relationshipStatus,s?.contacts?.map(c=>[c.id,c.points,c.level])]);
  if(view===lastView)return;lastView=view;
  root.replaceChildren();node(root,'h2',lang==='en'?'Contacts':'Người quen');
  if(!s||s.status==='loading'||s.relationshipStatus==='loading')node(root,'p',lang==='en'?'Loading contacts…':'Đang tải người quen…');
  else if(s.status!=='ready'||s.relationshipStatus!=='ready'){
   node(root,'p',lang==='en'?'Contacts are unavailable. Try again.':'Chưa tải được người quen. Bạn thử lại nhé.');
   action(root,lang==='en'?'Retry':'Thử lại',()=>service?.refresh());
  }else if(!s.contacts.length)node(root,'p',lang==='en'?'Talk to people around town to get acquainted.':'Trò chuyện với người trong phố để làm quen.');
  else for(const contact of s.contacts){
   const card=node(root,'article',null,'u3-card');card.dataset.npcId=contact.id;
   node(card,'h3',contact.name[lang]);node(card,'p',(lang==='en'?contact.level:levelName[contact.level])+' · '+contact.points);
   node(card,'p',contact.role[lang]);
   for(const message of contact.messages){const p=node(card,'p',message[lang]);p.dataset.lineId=message.id;}
   if(contact.stories.length)node(card,'p',lang==='en'?'Personal story available':'Có chuyện riêng để kể');
  }
  action(root,lang==='en'?'Close':'Đóng',()=>ctx.close?.());
 };
 render(null);
 const game=ctx.game??ctx;
 Promise.resolve(params.service??game.npc80??game.npcs?.npc80?.ready).then(async value=>{
  service=value??game.npc80;if(service?.ready)await service.ready;if(dead)return;
  if(!service?.subscribe){render({status:'unavailable'});return;}
  off=service.subscribe(render);
 }).catch(()=>render({status:'unavailable'}));
 return ()=>{dead=true;off?.();root.remove();};
}
export default mount;
