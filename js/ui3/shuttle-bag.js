import COPY_JSON from '../../content/shuttle/copy_c.json' with {type:'json'};
import {contentTable,contentText,uiFormat,setUiText,uiPlain} from '../shared/ui_text.js';
import {lang} from '../i18n.js';
import {SHUTTLES,DEFAULT_SHUTTLE,shuttleBagState,crossedShuttleUnlocks,getShuttleGear} from '../shared/shuttle_skins.js';
import {shuttleThumbnail} from '../shared/shuttle_skins.js';
import {icon} from './icon.js';
import {bindActivityInput} from './activity-overlay.js';

const COPY=contentTable(COPY_JSON,'content/shuttle/copy_c.json');
export const copyC=(key,vars,language=lang==='en'?'en':'vi')=>vars?uiFormat(contentText(COPY,key,language),vars):contentText(COPY,key,language);
export function shuttleCStyle(){
 if(!document.getElementById?.('shuttle-c-style')){const link=document.createElement('link');link.id='shuttle-c-style';link.rel='stylesheet';link.href=new URL('../../css/ui3/shuttle-bag.css',import.meta.url).href;document.head.append(link);}
}
const node=(tag,key,cls,vars)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(key)setUiText(n,vars?uiFormat(contentText(COPY,key,lang),vars):contentText(COPY,key,lang));return n;};
function control(key,fn,cls='',vars){
 const b=node('button',key,'shuttle-c-button '+cls,vars);b.type='button';bindActivityInput(b,fn);return b;
}
export const shuttlePrice=n=>copyC('price',{n:n.toLocaleString(lang==='en'?'en-US':'vi-VN')});
export function shuttleStates(ports){return shuttleBagState({progress:ports.progress?.()||{},items:Object.fromEntries(SHUTTLES.map(item=>[item.id,ports.count(item.id)])),equipped:ports.equip().shuttle||DEFAULT_SHUTTLE});}
export function shuttleDirectionsButton(itemId,directions){
 const b=control('directions',()=>void directions(itemId),'shuttle-c-directions');b.prepend(icon('navigate',{size:18}));b.setAttribute('aria-label',uiPlain(copyC('directionsAria')));b.setAttribute('title',uiPlain(copyC('buyAtStall')));return b;
}
export function shuttleCell(item,state,ports,{shop=false,canBuy=false,selected=false,rerender=()=>{},params={}}={}){
 const cell=node('article',undefined,'shuttle-c-cell');cell.dataset.item=item.id;cell.dataset.state=state.state;cell.dataset.owned=String(state.owned);cell.tabIndex=-1;cell.append(shuttleThumbnail(item.id,96),node('strong',item.id,'shuttle-c-name'));
 if(state.state==='buy')cell.append(node('span','price','shuttle-c-price',{n:item.price.toLocaleString(lang==='en'?'en-US':'vi-VN')}));
 const controls=node('div',undefined,'shuttle-c-state');cell.append(controls);
 if(state.state==='equipped'){const chip=node('span','equipped','shuttle-c-equipped');chip.prepend(icon('check',{size:16}));controls.append(chip);}
 else if(state.state==='use')controls.append(control(params.justBought===item.id?'useNow':'use',()=>{ports.setEquip(item.id);rerender();}));
 else if(state.state==='gift')controls.append(node('span','gift','shuttle-c-locked'));
 else if(state.state==='locked'){const text=node('span',state.needStage?'needStage':'needStars','shuttle-c-locked',{n:state.needStage||state.needStars});text.prepend(icon('lock',{size:16}));controls.append(text);}
 else if(shop){
  const buy=control('buy',async()=>{buy.disabled=true;const result=await ports.command('buy',item.id);if(result)params.justBought=item.id;rerender();},'primary');buy.disabled=!canBuy;controls.append(buy);
 }else controls.append(shuttleDirectionsButton(item.id,ports.directions));
 if(selected){cell.dataset.selected='true';queueMicrotask(()=>{if(cell.isConnected){cell.scrollIntoView?.({block:'nearest'});cell.focus({preventScroll:true});}});}
 return cell;
}
export function mountShuttleGearSection(host,ports,options={}){
 const section=node('section',undefined,'gear-section shuttle-c-gear');section.dataset.category='shuttle';if(!options.shop)section.append(node('h3','category'));host.append(section);
 const grid=node('div',undefined,'shuttle-c-grid');section.append(grid);const states=shuttleStates(ports);
 SHUTTLES.forEach((item,i)=>grid.append(shuttleCell(item,states[i],ports,{...options,selected:options.params?.item===item.id})));
 return section;
}
export function mountShuttleBag(host,ports,{close=()=>{}}={}){
 const root=node('section',undefined,'shuttle-kit shuttle-c-bag'),head=node('header',undefined,'shuttle-c-header');head.append(node('h1','title'));
 const exit=control(undefined,close,'shuttle-c-close');exit.append(icon('close',{size:20}));exit.setAttribute('aria-label',uiPlain(copyC('close')));head.append(exit);root.append(head);
 const grid=node('div',undefined,'shuttle-c-grid'),suggestion=node('footer',undefined,'shuttle-c-bag-suggestion');root.append(grid,suggestion);host.replaceChildren(root);
 function render(){grid.replaceChildren();suggestion.replaceChildren();const states=shuttleStates(ports);SHUTTLES.forEach((item,i)=>grid.append(shuttleCell(item,states[i],ports,{rerender:render})));const offered=SHUTTLES.find((item,i)=>states[i].buyable);if(offered)suggestion.append(mountShuttleSuggestion(offered,ports));suggestion.hidden=!offered;}
 render();return {root,render,destroy(){root.remove();}};
}
export async function openShuttleBag({back}={}){
 shuttleCStyle();const ports=getShuttleGear();if(!ports)return null;
 const previous=document.activeElement,dialog=node('dialog',undefined,'shuttle-c-dialog');dialog.id='shuttle-c-dialog';dialog.setAttribute('aria-label',uiPlain(copyC('title')));document.body.append(dialog);
 let routed=false,closed=false,view;
 function close(){if(closed)return;closed=true;view?.destroy();dialog.close();dialog.remove();previous?.focus?.({preventScroll:true});if(!routed)back?.();}
 const uiPorts={...ports,directions:async id=>{routed=true;close();return ports.directions(id);}};
 view=mountShuttleBag(dialog,uiPorts,{close});dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.showModal();dialog.querySelector('button')?.focus();
 try{await ports.getProgress();await ports.refresh();if(!closed)view.render();}catch{}
 return {close,view};
}
export const SUGGESTION_KEY='hp3d.shuttle.suggestions.v1';
export function suggestionMemory(storage){
 try{storage??=globalThis.localStorage;}catch{}
 let values=[];try{const v=JSON.parse(storage?.getItem(SUGGESTION_KEY)||'[]');if(Array.isArray(v))values=v.filter(id=>SHUTTLES.some(row=>row.id===id));}catch{}
 const seen=new Set(values);return {has:id=>seen.has(id),mark(id){seen.add(id);try{storage?.setItem(SUGGESTION_KEY,JSON.stringify([...seen]));}catch{}}};
}
export function suggestionFor(result,progress,states,memory){return crossedShuttleUnlocks(result,progress).find(item=>states.some(row=>row.id===item.id&&row.buyable)&&!memory.has(item.id))||null;}
export function mountShuttleSuggestion(item,ports){
 const card=node('aside',undefined,'shuttle-c-suggestion');card.dataset.item=item.id;card.append(shuttleThumbnail(item.id,64));const words=node('div',undefined,'shuttle-c-suggestion-words');
 words.append(node('strong','available',undefined,{name:contentText(COPY,item.id,lang)}),node('small','salePrice',undefined,{price:shuttlePrice(item.price)}));card.append(words,shuttleDirectionsButton(item.id,ports.directions));return card;
}
