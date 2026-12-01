import {RODS,BAITS,KITES,gearKind,atGearShop,nearestGearShops} from '../shared/life2.js';
import {bindActivityInput} from '../ui3/activity-overlay.js';
import {lang} from '../i18n.js';
import {icon} from '../ui3/icon.js';
import {gearThumbnail} from './gear_thumbs.js';
import {mountShuttleGearSection,shuttleDirectionsButton,shuttleCStyle} from '../ui3/shuttle-bag.js';
import COPY_C from '../../content/shuttle/copy_c.json' with {type:'json'};
import {contentTable,contentText,setUiText} from '../shared/ui_text.js';
const SHUTTLE_COPY=contentTable(COPY_C,'content/shuttle/copy_c.json');
const tr=(vi,en)=>lang==='en'?en:vi;
const name=row=>lang==='en'?row.en:row.vi;
const categories=[{slot:'rod',vi:'Cần câu',en:'Rods',rows:RODS},{slot:'bait',vi:'Mồi câu',en:'Bait',rows:BAITS},{slot:'kite',vi:'Diều',en:'Kites',rows:KITES},{slot:'shuttle',vi:'Cầu',en:'Shuttles'}];
const money=n=>n.toLocaleString(lang==='en'?'en-US':'vi-VN')+tr(' đ',' ₫');
export const gearDistance=metres=>metres>=1000?(metres/1000).toLocaleString(lang==='en'?'en-US':'vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1})+' km':Math.round(metres/10)*10+' m';
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
export function mountGearBag(host,api){
 const {game,mode,params,count,owns,equip,setEquip,command,balance,shopOptions,directions}=api;
 let disposed=false,category=gearKind(params.item)||'rod',cProgress=api.shuttleProgress?.()||{levels:[],totalStars:0};
 if(globalThis.document?.head)shuttleCStyle();
 const panel=el('section',null,'pc-kit gear-panel');panel.dataset.mode=mode;host.append(panel);
 const p=()=>game.pState.pos;
 const shop=()=>nearestGearShops(p(),20,shopOptions()).find(row=>row.id===params.shop)||nearestGearShops(p(),1,shopOptions())[0];
 function button(parent,label,fn,cls=''){const node=el('button',label,'pc-btn '+cls);node.type='button';bindActivityInput(node,fn);parent.append(node);return node;}
 function render(){
  if(disposed)return;panel.replaceChildren();
  const destination=shop(),distance=Math.hypot(p().x-destination.door.x,p().z-destination.door.z),here=atGearShop(p(),shopOptions());
  if(mode==='shop'&&category==='shuttle'&&!destination.market)category='rod';
  if(mode==='shop'){const header=el('header',null,'gear-shop-header'),title=el('h3',destination.market?null:name(destination));if(destination.market)setUiText(title,contentText(SHUTTLE_COPY,'shop',lang));header.append(title);const place=destination.market?name(destination):lang==='en'?destination.placeEn:destination.placeVi;header.append(el('p',[place,gearDistance(distance)].filter(Boolean).join(' · '),'gear-shop-meta gear-muted'));panel.append(header);const nav=el('nav',null,'gear-tabs');nav.setAttribute('aria-label',tr('Loại đồ','Gear category'));
   for(const {slot,vi,en}of categories){if(slot==='shuttle'&&!destination.market)continue;const b=button(nav,slot==='shuttle'?null:tr(vi,en),()=>{category=slot;render();});if(slot==='shuttle')setUiText(b,contentText(SHUTTLE_COPY,'category',lang));b.setAttribute('aria-pressed',String(slot===category));}panel.append(nav);
   if(!here||here.id!==destination.id)panel.append(el('p',tr('Lại gần sạp để mua','Get closer to buy'),'gear-muted'));
   if(!destination.market){const line=el('aside',null,'shuttle-c-market-only'),text=el('span');setUiText(text,contentText(SHUTTLE_COPY,'marketOnly',lang));line.append(text,shuttleDirectionsButton('life2_cau_phuong',directions));panel.append(line);}
  }
  for(const {slot,rows,vi,en}of categories){
   if(mode==='shop'&&slot!==category)continue;
   if(slot==='shuttle'){
    mountShuttleGearSection(panel,{...api,progress:()=>api.shuttleProgress?api.shuttleProgress()||{}:cProgress},{shop:mode==='shop',canBuy:!!here&&here.id===destination.id&&destination.market,params,rerender:render});continue;
   }
   const section=el('section',null,'gear-section');if(mode==='bag')section.append(el('h3',tr(vi,en)));panel.append(section);
   const ordered=[...rows].sort((a,b)=>Number(!!b.default)-Number(!!a.default)||Number(owns(b.id))-Number(owns(a.id))||Number(b.id===equip()[slot])-Number(a.id===equip()[slot]));
   for(const item of ordered){
    const owned=owns(item.id),row=el('article',null,'pc-card gear-row');row.dataset.item=item.id;row.dataset.owned=String(owned);row.tabIndex=-1;section.append(row);row.append(gearThumbnail(item.id));
    const words=el('div',null,'gear-words');words.append(el('strong',name(item)));row.append(words);
    const inUse=equip()[slot]===item.id,chipText=inUse?tr('Đang dùng','In use'):owns(item.id)&&mode==='shop'?tr('Đã có','Owned'):item.default?tr('Mặc định','Default'):null;if(chipText)words.append(el('span',chipText,'gear-chip'));
    if(slot==='bait')words.append(el('span',item.default?'∞':String(count(item.id)),'gear-quantity'));
    const note=mode==='shop'&&item.note?el('p',name(item.note),'gear-muted'):null;if(note)words.append(note);
    const controls=el('div',null,'gear-actions');row.append(controls);
    if(owned){
     if(!inUse)button(controls,params.justBought===item.id?tr('Dùng ngay','Use now'):tr('Dùng','Use'),()=>{setEquip(item.id);params.justBought=null;render();},params.justBought===item.id?'primary':'');
    }
    if(!item.default&&(!owned||slot==='bait')){
     words.append(el('span',money(item.price)+(item.pack?' / '+item.pack:''),'gear-price'));
     if(mode==='shop'){
      const buyLabel=tr('Mua','Buy');const buy=button(controls,buyLabel,async()=>{buy.disabled=true;params.justBought=item.id;const result=await command('buy',item.id);if(!result)params.justBought=null;if(!disposed)render();},'primary');buy.disabled=!here||here.id!==destination.id;
     }else{
      const go=button(controls,tr('Chỉ đường','Directions'),()=>void directions(item.id));go.prepend(icon('navigate',{size:18}));go.setAttribute('title',tr('Mua ở sạp · ','Buy at a stall · ')+gearDistance(distance));go.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+name(destination));
     }
    }
    if(controls.children.length>1&&note)row.append(note);
    if(params.item===item.id){row.dataset.selected='true';queueMicrotask(()=>{if(!disposed&&row.isConnected){row.scrollIntoView?.({block:'nearest'});row.focus({preventScroll:true});}});}
   }
  }
  const funds=balance();if(Number.isFinite(funds))panel.append(el('p',tr('Ví','Wallet')+' · '+money(funds),'gear-wallet'));
  if(mode==='bag'){
   const label=el('label',null,'gear-hint-toggle'),input=el('input');input.type='checkbox';input.checked=true;label.append(input,el('span',tr('Gợi ý mua đồ','Gear suggestions')));panel.append(label);
   void api.suggestions?.().then(value=>{if(!disposed&&typeof value==='boolean')input.checked=value;});input.addEventListener('change',()=>void api.setSuggestions?.(input.checked));
  }
 }
 render();if(game.shuttle?.getProgress)void game.shuttle.getProgress().then(value=>{if(!disposed&&value?.ok!==false){cProgress=value;render();}}).catch(()=>{});return {render,dispose(){disposed=true;}};
}
