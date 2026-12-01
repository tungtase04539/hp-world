import {v2Online,v2NpcAccount} from '../v2/net_binding.js';
import {node,action,loadApps4Style} from '../phone/apps4-ui.js';
import {on} from '../gamehooks.js';
import {npcInstant} from './schedule.js';
import {nextStreetNews} from './street_news.js';
import {npcmEnabled} from '../npcm/flag.js';
const LEVELS={la:'Lạ',biet_mat:'Biết mặt',quen:'Quen',than:'Thân',tri_ky:'Tri kỷ'};
/** All author/player text is assigned to text nodes. No new audio. */
export function createNpcTalkView({document:doc=globalThis.document,onClose=()=>{},search=globalThis.location?.search??'',loadPortraits=()=>import('../npcm/portraits.js')}={}){
 let root,disposed=false,previousFocus,offFrame,shown,newsHost,newsRow,newsClock,newsVi,newsEn,newsKey,binding,stale=false;
 const portraitsEnabled=npcmEnabled(search);
 let portrait,portraitRecord,portraitDone=false,portraitLookup,portraitLoading;
 function clearPortrait(){if(portrait){portrait.onerror=null;portrait.remove();portrait=null;}}
 function showPortrait(record){
  if(portraitRecord!==record.id){clearPortrait();portraitRecord=record.id;portraitDone=false;}
  if(!portraitDone&&!portrait){
   const img=portrait=node(root,'img');img.dataset.npcmPortrait='';
   for(const [key,value]of Object.entries({alt:'','aria-hidden':'true',width:'64',height:'64'}))img.setAttribute(key,value);
   Object.assign(img.style,{width:'64px',height:'64px',borderRadius:'12px',objectFit:'cover',display:'inline-block',verticalAlign:'middle',marginRight:'10px'});
   img.onerror=()=>{if(portrait===img){portraitDone=true;clearPortrait();}};
  }else if(portrait)root.append(portrait);
  if(!portraitLoading)portraitLoading=Promise.resolve().then(loadPortraits).then(module=>{portraitLookup=module.npcmPortrait;}).catch(()=>{portraitLookup=()=>null;});
 }
 function clearNews(){newsRow?.remove();newsRow=newsClock=newsVi=newsEn=null;newsKey=null;}
 function close(){
  clearPortrait();portraitRecord=null;portraitDone=false;
  offFrame?.();offFrame=null;clearNews();shown=newsHost=binding=null;stale=false;
  if(!root)return;root.remove();root=null;previousFocus?.focus?.();previousFocus=null;onClose();
 }
 function frame(dt,time,gameCtx){
  if(!root||!shown)return;
  // This runs before the v2/news gates and never changes controls or focus.
  if(portrait&&!portraitDone&&gameCtx&&portraitLookup){
   portraitDone=true;let result=null;
   try{result=portraitLookup(shown.record.id,gameCtx.tier);}catch{ /* Optional art may be unavailable. */ }
   if(result)portrait.src=result.src;else clearPortrait();
  }
  let news=null;
  try{
   if(!gameCtx){clearNews();return;}
   const client=gameCtx.i1Client;
   if(gameCtx.v2?.getV2Enabled?.()!==true||client?.current?.()!==true){clearNews();return;}
   const online=!!v2Online(gameCtx);
   const account=v2NpcAccount(gameCtx);
   if(!binding)binding={game:gameCtx,client,online,account};
   else if(binding.game!==gameCtx||binding.online!==online||binding.account!==account||binding.client&&binding.client!==client)stale=true;
   if(stale){clearNews();return;}
   binding.client=client;
   const nowMs=Math.floor(npcInstant(gameCtx));
   if(Number.isFinite(nowMs))news=nextStreetNews({tables:client.content?.tables,record:shown.record,level:shown.level,nowMs});
  }catch{ /* An unavailable context or synchronized clock supplies no news. */ }
  if(!news){clearNews();return;}
  const key=JSON.stringify([news.id,news.day,news.gameDay,shown.level,news.zone,news.startHour,news.title.vi,news.title.en]);
  if(key===newsKey)return;
  if(!newsRow){
   newsRow=node(newsHost,'div');newsRow.dataset.npc80News='';Object.assign(newsRow.style,{borderLeft:'3px solid #d9a441',paddingLeft:'10px',margin:'0 0 12px',opacity:'.85',fontSize:'.9em',overflowWrap:'anywhere'});
   newsClock=node(newsRow,'p');Object.assign(newsClock.style,{margin:'0 0 2px',fontWeight:'600',fontSize:'.85em'});
   newsVi=node(newsRow,'p');newsEn=node(newsRow,'p');newsEn.lang='en';
  }
  const minutes=Math.floor(news.startHour*60+1e-8),pad=n=>String(n).padStart(2,'0');
  newsClock.textContent=pad(Math.floor(minutes/60)%24)+':'+pad(minutes%60);
  newsVi.textContent=news.title.vi;newsEn.textContent=news.title.en;newsRow.dataset.eventId=news.id;newsKey=key;
 }
 function show({record,line,level='la',playerName,lastJob,usesName=false,state,giftAvailable=false,onNext=()=>{},onGift}){
  if(disposed)return;
  if(!root){loadApps4Style();previousFocus=doc.activeElement;root=doc.createElement('section');root.className='u3-apps4 u3-card';root.dataset.npc80Talk='';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Trò chuyện / Conversation');Object.assign(root.style,{position:'fixed',zIndex:'1400',left:'50%',bottom:'max(16px, env(safe-area-inset-bottom))',transform:'translateX(-50%)',width:'min(560px, calc(100vw - 24px))',maxHeight:'70vh',overflow:'auto',overflowWrap:'anywhere',padding:'16px',boxSizing:'border-box',background:'var(--u3-surface, #17242d)',color:'var(--u3-text, #f4f0e8)',borderRadius:'var(--u3-radius-lg, 16px)',boxShadow:'0 8px 32px #0008'});doc.body.append(root);offFrame=on('frame',frame);}
  // Same NPC with an equal or higher level keeps the cached row, so Next does not shift the layout.
  const keep=shown?.record?.id===record.id&&Object.keys(LEVELS).indexOf(level)>=Object.keys(LEVELS).indexOf(shown.level);
  if(!keep)clearNews();shown={record,level};
  root.replaceChildren();root.dataset.npcId=record.id;root.dataset.lineId=line?.id??'';
  if(portraitsEnabled)showPortrait(record);
  const head=node(root,'h2',record.name.vi+' ');if(portrait)Object.assign(head.style,{display:'inline-block',verticalAlign:'middle',margin:'0'});const badge=node(head,'span',LEVELS[level]??level);Object.assign(badge.style,{display:'inline-block',marginLeft:'6px',padding:'1px 10px',borderRadius:'999px',border:'1px solid currentColor',fontSize:'.6em',fontWeight:'600',verticalAlign:'middle'});
  if(record.role){const role=node(root,'p',record.role.vi??record.role);Object.assign(role.style,{margin:'0 0 10px',opacity:'.7',fontSize:'.85em'});}
  if(usesName&&playerName)node(root,'p',playerName+(lastJob?' · '+lastJob:''));
  if(line?.vi){const vi=node(root,'p',line.vi,'u3-dialogue-text');Object.assign(vi.style,{fontSize:'1.05em',fontWeight:'600',margin:'0 0 4px'});const sub=node(root,'p',line.en,'u3-dialogue-subtitle');sub.lang='en';Object.assign(sub.style,{opacity:'.75',fontSize:'.9em',fontStyle:'italic',margin:'0 0 12px'});}
  else node(root,'p','Chưa có lời thoại phù hợp. / No matching line available.');
  if(state?.offHours){const sign=node(root,'div');Object.assign(sign.style,{borderLeft:'3px solid #d9a441',paddingLeft:'10px',margin:'0 0 12px',opacity:'.85',fontSize:'.9em'});node(sign,'p',record.offHoursSign.vi);const en=node(sign,'p',record.offHoursSign.en);en.lang='en';}
  newsHost=node(root,'div');if(keep&&newsRow)newsHost.append(newsRow);
  action(root,'Tiếp / Next',onNext,null,true);
  if(giftAvailable&&onGift)action(root,'Tặng quà / Gift',onGift);
  action(root,'Đóng / Close',close);root.querySelector('button')?.focus();
 }
 const key=e=>{if(root&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
 doc.addEventListener('keydown',key,true);
 return Object.freeze({show,close,dispose(){if(disposed)return;disposed=true;close();doc.removeEventListener('keydown',key,true);},get root(){return root;}});
}
