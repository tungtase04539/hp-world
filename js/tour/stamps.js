import {registerPhoneApp,notify} from '../phone/registry.js';
import {createStampBook} from './progress.js';
import {icon} from '../ui3/icon.js';
import {cdeImage} from '../ui/cde_art.js';
import {stampSelection} from '../phone/quest-model.js';
import {openDialog} from '../ui/port-kit.js';
const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
const text=v=>v?.[document.documentElement.lang==='en'?'en':'vi']||v?.vi||'';
const el=(host,tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;host.append(n);return n;};
export function installTourStamps(game){
 let catalogs,host=null,view=0,disposed=false,factDialog=null,activeFact=null,selected=null;
 const queue=[],pendingManual=new Map();
 const load=()=>catalogs??=Promise.all(['stamps','facts'].map(async name=>{const r=await fetch(`content/tour/${name}.json`);if(!r.ok)throw Error('catalog_unavailable');return r.json();})).catch(e=>{catalogs=null;throw e;});
 let book,identityTimer;
 const owner=()=>game.net?.online?game.net.hudIdentity?.().playerId:'solo';
 async function getBook(){const [s]=await load();return book??=createStampBook({ids:new Set(s.stamps.map(x=>x.id)),storage:localStorage,owner,remote:(id,account)=>game.net.tourStamps(id,account),emit:detail=>{if(!disposed)window.dispatchEvent(new CustomEvent('hp3d:stamp-added',{detail}));}});}
 game.readTourStamps=async()=> (await getBook()).read();
 const stampIcons={theatre:'opera',bowl:'bowl',roofs:'temple',statue:'statue',lake:'waves',waves:'waves',cart:'market',market:'market',port:'port',crane:'port'};
 const stampArt={'stamp.opera':'opera','stamp.quanhoa':'quanhoa','stamp.lechan':'lechan','stamp.tambac':'lake','stamp.chosat':'market','stamp.port':'port'};
 const drawing=(stamp,owned,size)=>{const image=cdeImage('stamp',stampArt[stamp.id]);if(!image)return icon(stampIcons[stamp.shape]||'stamp',{size});image.className='tour-stamp-image '+(owned?'is-collected':'is-uncollected');image.width=image.height=64;return image;};
 async function render(){const target=host,revision=++view;if(!target)return;target.replaceChildren();target.classList.add('tour-book');el(target,'p',tr('Đang mở sổ…','Opening your album…'),'tour-status');
  try{const [catalog,facts]=await load(),stamps=await(await getBook()).read();if(disposed||host!==target||revision!==view)return;target.replaceChildren();
   const heading=el(target,'div',undefined,'tour-book-summary'),intro=el(heading,'div');
   const total=el(intro,'h2');el(total,'span',`${stamps.length}/${catalog.stamps.length}`,'tour-total');el(total,'span',' '+tr('tem đã đóng','stamps collected'));
   el(intro,'p',tr('Ghé phố, gom những dấu nhớ.','A little memory at every stop.'));
   const status=el(heading,'span',owner()==='solo'?tr('Lưu tại máy','Saved on this device'):tr('Lưu trên máy chủ','Saved on the server'),'tour-status');status.prepend(icon(owner()==='solo'?'check':'cloud-check',{size:16}));status.setAttribute('role','status');
   const grid=el(target,'section',undefined,'tour-grid'),viewOwner=owner();grid.setAttribute('aria-label',tr('Trang tem','Stamp page'));
   const chosen=stampSelection(catalog.stamps,stamps,selected);selected=chosen?.id;
   const next=catalog.stamps.find(s=>!stamps.includes(s.id));
   for(const s of [...catalog.stamps].sort((a,b)=>(a.displayOrder||0)-(b.displayOrder||0))){const owned=stamps.includes(s.id),card=el(grid,'article',undefined,'tour-stamp'+(owned?' collected':'')+(s===next?' is-next':''));card.dataset.stamp=s.id;
    card.dataset.order=String(s.displayOrder);const ready=!owned&&pendingManual.get(viewOwner)?.has(s.id);
    const art=el(card,'button',undefined,'tour-art'+(ready?' is-ready':''));art.type='button';art.dataset.order=String(s.displayOrder);art.setAttribute('aria-pressed',String(chosen===s));art.setAttribute('aria-label',text(s.name)+' · '+(ready?tr('Đóng tem','Stamp'):owned?tr('Đã đóng tem','Stamped'):tr('Chưa ghé','To visit')));art.append(drawing(s,owned,40));
    if(ready){el(art,'span',tr('Đóng tem','Stamp'));art.onclick=()=>owner()===viewOwner?stamp({detail:{id:s.id}},true):render();}
    else art.onclick=()=>{selected=s.id;render().then(()=>host?.querySelector(`[data-stamp="${s.id}"] button`)?.focus());};
    if(owned){const mark=el(art,'span',undefined,'tour-stamp-check');mark.append(icon('check',{size:16}));const postmark=el(art,'span',undefined,'tour-postmark');postmark.setAttribute('aria-hidden','true');postmark.append(icon('stamp',{size:22}));}
    if(s===next&&!ready)el(art,'span',tr('Đang tới','Next stop'),'tour-next-label');
    el(card,'h3',text(s.name));
   }
   const brand=el(grid,'div',undefined,'tour-brand');brand.setAttribute('aria-hidden','true');const mark=el(brand,'img');mark.src='assets/brand/mark-64.webp';mark.alt='';mark.width=40;mark.height=40;el(brand,'strong','Phố Cảng');
   if(chosen){const detail=el(target,'section',undefined,'tour-selected');detail.setAttribute('aria-label',text(chosen.name));const title=el(detail,'div',undefined,'tour-selected-title');title.append(drawing(chosen,stamps.includes(chosen.id),44));const copy=el(title,'div');el(copy,'h2',text(chosen.name));el(copy,'p',text(chosen.caption));const state=el(copy,'small',stamps.includes(chosen.id)?tr('Đã đóng tem','Stamped'):chosen.returnToOpera?tr('Về Nhà hát để đóng','Return to the Opera House to stamp'):tr('Chưa có dấu tem','Not stamped yet'),'tour-state');
    if(stamps.includes(chosen.id))state.prepend(icon('check',{size:16}));
    const fact=facts.facts.find(f=>f.landmarkId===chosen.landmarkId);if(fact){const aside=el(detail,'aside',undefined,'tour-book-fact');aside.append(icon('lightbulb-stamps',{size:24}));const words=el(aside,'div');el(words,'strong',tr('Bạn có biết?','Did you know?'));el(words,'p',text(fact.text));}
   }
   const postcard=el(target,'section',undefined,'tour-postcard'),postcardTop=el(postcard,'div',undefined,'tour-postcard-top');
   const preview=el(postcardTop,'span',undefined,'tour-postcard-preview');preview.setAttribute('aria-hidden','true');el(preview,'span',undefined,'tour-postcard-pictures');el(preview,'span',`${stamps.length}/${catalog.stamps.length}`,'tour-postcard-count');
   const postcardCopy=el(postcardTop,'div');el(postcardCopy,'h2',tr('Đủ 7 tem: bưu thiếp Phố Cảng','Seven stamps: a Phố Cảng postcard'));el(postcardCopy,'p',tr('Ghép tối đa 4 ảnh chuyến đi thành một tấm thiệp.','Compose a postcard with up to four trip photos.'));
   const send=el(postcard,'button',tr('Gửi bưu thiếp','Send a postcard'),'u3-button u3-button-primary');send.type='button';send.prepend(icon('send',{size:20}));send.disabled=stamps.length<catalog.stamps.length;send.setAttribute('aria-describedby','tour-postcard-reason');send.onclick=()=>window.dispatchEvent(new Event('hp3d:postcard-open'));
   const reason=el(postcard,'p',send.disabled?tr(`Còn ${catalog.stamps.length-stamps.length} tem nữa mới gửi được.`,`${catalog.stamps.length-stamps.length} more stamps to unlock.`):tr('Ảnh lưu trên máy của bạn.','Photos stay on your device.'),'tour-status');reason.id='tour-postcard-reason';reason.prepend(icon('info',{size:16}));
  }catch{if(host!==target||revision!==view)return;target.replaceChildren();el(target,'p',tr('Chưa mở được sổ. Kiểm tra kết nối rồi thử lại nhé.','Could not open your album. Check the connection and try again.'),'tour-status');const retry=el(target,'button',tr('Thử lại','Try again'),'u3-button');retry.type='button';retry.onclick=render;}
 }
 const unregister=registerPhoneApp({id:'tour-stamps',title:{vi:'Sổ tem Phố Cảng',en:'Port City Stamp Book'},icon:'assets/tour/stamps.svg',order:45,solo:true,mount(container,ctx){host=container;ctx?.shell?.setHeader({title:tr('Sổ tem Phố Cảng','Port City Stamp Book')});let last=owner(),connection=game.net?.conn;identityTimer=setInterval(()=>{const now=owner(),next=game.net?.conn;if(now!==last||next!==connection){last=now;connection=next;render();}},1000);render();},unmount(){clearInterval(identityTimer);view++;selected=null;host?.classList.remove('tour-book');host=null;}});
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
 return ()=>{disposed=true;delete game.readTourStamps;unregister();window.removeEventListener('hp3d:stamp',stamp);window.removeEventListener('hp3d:fact-card',fact);queue.length=0;factDialog?.close();};
}
