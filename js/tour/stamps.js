import {registerPhoneApp,notify} from '../phone/registry.js';
import {createStampBook} from './progress.js';
import {stampSvg} from './art.js';
import {openDialog} from '../ui/port-kit.js';
const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
const text=v=>v?.[document.documentElement.lang==='en'?'en':'vi']||v?.vi||'';
const el=(host,tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;host.append(n);return n;};
export function installTourStamps(game){
 let catalogs,host=null,view=0,disposed=false,factDialog=null,activeFact=null;
 const queue=[],pendingManual=new Map();
 const load=()=>catalogs??=Promise.all(['stamps','facts'].map(async name=>{const r=await fetch(`content/tour/${name}.json`);if(!r.ok)throw Error('catalog_unavailable');return r.json();})).catch(e=>{catalogs=null;throw e;});
 let book,identityTimer;
 const owner=()=>game.net?.online?game.net.hudIdentity?.().playerId:'solo';
 async function getBook(){const [s]=await load();return book??=createStampBook({ids:new Set(s.stamps.map(x=>x.id)),storage:localStorage,owner,remote:(id,account)=>game.net.tourStamps(id,account),emit:detail=>{if(!disposed)window.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail}));}});}
 async function render(){const target=host,revision=++view;if(!target)return;target.replaceChildren();target.classList.add('tour-book');el(target,'p',tr('Đang mở sổ…','Opening your album…'),'tour-status');
  try{const [catalog]=await load(),stamps=await(await getBook()).read();if(disposed||host!==target||revision!==view)return;target.replaceChildren();
   el(target,'h2',tr('Sổ tem Phố Cảng','Port City Stamp Book'));
   el(target,'p',tr('Ghé phố, gom những dấu nhớ.','A little memory at every stop.'));
   const history=el(target,'button',tr('Ảnh xưa · Phố nay — thử ba góc Nhà hát','Then & now — try three Opera House views'),'pc-btn');history.type='button';history.onclick=async()=>{const {openPhone}=await import('../phone/registry.js');openPhone('photo',{history:true});};
   const status=el(target,'p',`${stamps.length} / ${catalog.stamps.length} \u00b7 ${owner()==='solo'?tr('Lưu tại máy','Saved on this device'):tr('Lưu trên máy chủ','Saved on the server')}`,'tour-status');status.setAttribute('role','status');
   const grid=el(target,'div',undefined,'tour-grid'),viewOwner=owner();
   for(const s of [...catalog.stamps].sort((a,b)=>(a.displayOrder||0)-(b.displayOrder||0))){const owned=stamps.includes(s.id),card=el(grid,'article',undefined,'tour-stamp'+(owned?' collected':''));card.dataset.stamp=s.id;
    const ready=!owned&&pendingManual.get(viewOwner)?.has(s.id);
    const art=el(card,ready?'button':'div',undefined,'tour-art');art.innerHTML=stampSvg(s);
    if(ready){art.type='button';art.setAttribute('aria-label',tr('Đóng tem ','Stamp ')+text(s.name));el(art,'span',tr('Đóng tem','Stamp'));art.onclick=()=>owner()===viewOwner?stamp({detail:{id:s.id}},true):render();}
    el(card,'h3',text(s.name));el(card,'p',owned?text(s.caption):s.returnToOpera?tr('Về Nhà hát để đóng','Return to the Opera House to stamp'):tr('Chưa có dấu tem','Not stamped yet'));
    el(card,'span',owned?tr('✓ Đã đóng tem','✓ Stamped'):tr('○ Chưa ghé','○ Still to visit'),'tour-state');
   }
  }catch{if(host!==target||revision!==view)return;target.replaceChildren();el(target,'p',tr('Chưa mở được sổ. Kiểm tra kết nối rồi thử lại nhé.','Could not open your album. Check the connection and try again.'),'tour-status');const retry=el(target,'button',tr('Thử lại','Try again'),'pc-btn');retry.onclick=render;}
 }
 const unregister=registerPhoneApp({id:'tour-stamps',title:{vi:'Sổ tem Phố Cảng',en:'Port City Stamp Book'},icon:'assets/tour/stamps.svg',order:45,solo:true,mount(container){host=container;let last=owner(),connection=game.net?.conn;identityTimer=setInterval(()=>{const now=owner(),next=game.net?.conn;if(now!==last||next!==connection){last=now;connection=next;render();}},1000);render();},unmount(){clearInterval(identityTimer);view++;host?.classList.remove('tour-book');host=null;}});
 async function stamp(event,confirmed=false){const id=event.detail?.id,expected=owner();try{
  const [catalog]=await load(),b=await getBook();if(expected!==owner())throw Error('account_changed');
  const definition=catalog.stamps.find(s=>s.id===id);
  if(definition?.manual&&!(await b.read()).includes(id)){
   if(!pendingManual.has(expected))pendingManual.set(expected,new Set());
   const pending=pendingManual.get(expected);
   if(!confirmed||!pending.has(id)){pending.add(id);await render();notify({app:'tour-stamps',title:tr('Mở sổ, chạm tem Quán Hoa để đóng nhé.','Open your book and tap the Quán Hoa stamp.')});return;}
  }
  if(expected!==owner())throw Error('account_changed');await b.add(id);pendingManual.get(expected)?.delete(id);
  if(disposed)return;await render();host?.querySelector(`[data-stamp="${id}"]`)?.classList.add('tour-pressed');notify({app:'tour-stamps',title:tr('Đã đóng tem vào sổ!','A new stamp in your book!')});
 }catch{if(!disposed)notify({app:'tour-stamps',title:tr('Chưa lưu được tem. Thử lại nhé.','Could not save the stamp. Please try again.'),action:()=>stamp({detail:{id}},confirmed)});}}
 async function nextFact(){if(activeFact||disposed||!queue.length)return;activeFact=queue.shift();const id=activeFact;
  try{const [,catalog]=await load();if(disposed)return;const fact=catalog.facts.find(x=>x.id===id);if(!fact){activeFact=null;nextFact();return;}
   const dialog=document.createElement('dialog');factDialog=dialog;dialog.className='pc-kit pc-dialog tour-fact';dialog.setAttribute('aria-labelledby','tour-fact-heading');
   el(dialog,'p',tr('Bạn có biết?','Did you know?'),'tour-eyebrow');const heading=el(dialog,'h2',text(fact.title));heading.id='tour-fact-heading';el(dialog,'p',text(fact.text));
   const source=el(dialog,'a',fact.source.label);try{const u=new URL(fact.source.url);if(u.protocol==='https:'){source.href=u.href;source.target='_blank';source.rel='noopener noreferrer';}}catch{}
   const close=el(dialog,'button',tr('Tiếp tục','Continue'),'pc-btn primary');close.onclick=()=>dialog.close();
   dialog.addEventListener('close',()=>{dialog.remove();factDialog=null;activeFact=null;window.dispatchEvent(new CustomEvent('hp3d:fact-card-closed',{detail:{id}}));nextFact();},{once:true});document.body.append(dialog);openDialog(dialog,document.activeElement);
  }catch{activeFact=null;notify({app:'tour-stamps',title:tr('Chưa tải được thẻ kiến thức. Thử lại nhé.','Could not load this fact. Please try again.')});nextFact();}
 }
 const fact=e=>{if(typeof e.detail?.id==='string'&&e.detail.id!==activeFact&&!queue.includes(e.detail.id)){queue.push(e.detail.id);nextFact();}};
 window.addEventListener('hp3d:stamp',stamp);window.addEventListener('hp3d:fact-card',fact);
 const refresh=()=>{book=null;void render();};window.addEventListener('hp3d:history-saved',refresh);
 return ()=>{disposed=true;unregister();window.removeEventListener('hp3d:history-saved',refresh);window.removeEventListener('hp3d:stamp',stamp);window.removeEventListener('hp3d:fact-card',fact);queue.length=0;factDialog?.close();};
}
