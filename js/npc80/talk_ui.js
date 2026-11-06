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
  const head=node(root,'h2',record.name.vi+' ');const badge=node(head,'span',LEVELS[level]??level);Object.assign(badge.style,{display:'inline-block',marginLeft:'6px',padding:'1px 10px',borderRadius:'999px',border:'1px solid currentColor',fontSize:'.6em',fontWeight:'600',verticalAlign:'middle'});
  if(record.role){const role=node(root,'p',record.role.vi??record.role);Object.assign(role.style,{margin:'0 0 10px',opacity:'.7',fontSize:'.85em'});}
  if(usesName&&playerName)node(root,'p',playerName+(lastJob?' · '+lastJob:''));
  if(line?.vi){const vi=node(root,'p',line.vi,'u3-dialogue-text');Object.assign(vi.style,{fontSize:'1.05em',fontWeight:'600',margin:'0 0 4px'});const sub=node(root,'p',line.en,'u3-dialogue-subtitle');sub.lang='en';Object.assign(sub.style,{opacity:'.75',fontSize:'.9em',fontStyle:'italic',margin:'0 0 12px'});}
  else node(root,'p','Chưa có lời thoại phù hợp. / No matching line available.');
  if(state?.offHours){const sign=node(root,'div');Object.assign(sign.style,{borderLeft:'3px solid #d9a441',paddingLeft:'10px',margin:'0 0 12px',opacity:'.85',fontSize:'.9em'});node(sign,'p',record.offHoursSign.vi);const en=node(sign,'p',record.offHoursSign.en);en.lang='en';}
  action(root,'Tiếp / Next',onNext,null,true);
  if(giftAvailable&&onGift)action(root,'Tặng quà / Gift',onGift);
  action(root,'Đóng / Close',close);root.querySelector('button')?.focus();
 }
 const key=e=>{if(root&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
 doc.addEventListener('keydown',key,true);
 return Object.freeze({show,close,dispose(){if(disposed)return;close();disposed=true;doc.removeEventListener('keydown',key,true);},get root(){return root;}});
}
