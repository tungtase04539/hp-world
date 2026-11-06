import {node,action,loadApps4Style} from '../phone/apps4-ui.js';
const LEVELS={la:'Lạ',biet_mat:'Biết mặt',quen:'Quen',than:'Thân',tri_ky:'Tri kỷ'};
/** All author/player text is assigned to text nodes. No new audio. */
export function createNpcTalkView({document:doc=globalThis.document,onClose=()=>{}}={}){
 let root,disposed=false,previousFocus;
 function close(){if(!root)return;root.remove();root=null;previousFocus?.focus?.();onClose();}
 function show({record,line,level='la',playerName,lastJob,usesName=false,state,giftAvailable=false,onNext=()=>{},onGift}){
  if(disposed)return;
  if(!root){loadApps4Style();previousFocus=doc.activeElement;root=doc.createElement('section');root.className='u3-apps4 u3-card';root.dataset.npc80Talk='';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Trò chuyện / Conversation');Object.assign(root.style,{position:'fixed',zIndex:'1400',left:'50%',bottom:'max(16px, env(safe-area-inset-bottom))',transform:'translateX(-50%)',width:'min(560px, calc(100vw - 24px))',maxHeight:'70vh',overflow:'auto',padding:'16px',boxSizing:'border-box',background:'var(--u3-surface, #17242d)',color:'var(--u3-text, #f4f0e8)',borderRadius:'var(--u3-radius-lg, 16px)',boxShadow:'0 8px 32px #0008'});doc.body.append(root);}
  root.replaceChildren();root.dataset.npcId=record.id;root.dataset.lineId=line?.id??'';
  node(root,'h2',record.name.vi+' · '+(LEVELS[level]??level));
  if(usesName&&playerName)node(root,'p',playerName+(lastJob?' · '+lastJob:''));
  if(line?.vi){node(root,'p',line.vi,'u3-dialogue-text');const sub=node(root,'p',line.en,'u3-dialogue-subtitle');sub.lang='en';}
  else node(root,'p','Chưa có lời thoại phù hợp. / No matching line available.');
  if(state?.offHours){node(root,'p',record.offHoursSign.vi);const en=node(root,'p',record.offHoursSign.en);en.lang='en';}
  action(root,'Tiếp / Next',onNext,null,true);
  if(giftAvailable&&onGift)action(root,'Tặng quà / Gift',onGift);
  action(root,'Đóng / Close',close);root.querySelector('button')?.focus();
 }
 const key=e=>{if(root&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
 doc.addEventListener('keydown',key,true);
 return Object.freeze({show,close,dispose(){if(disposed)return;close();disposed=true;doc.removeEventListener('keydown',key,true);},get root(){return root;}});
}
