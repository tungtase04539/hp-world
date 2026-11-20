// NQHUD2: the existing public notices and persistent owner cards share this lane.
import {createNoticeScheduler} from './notice-state.js';
import {icon} from '../ui3/icon.js';
import {lang} from '../i18n.js';
import copy from '../../content/nq/calm_hud2.json' with {type:'json'};
import {contentTable,contentText,uiFormat,isUiText,setUiText,uiPlain} from '../shared/ui_text.js';
const COPY=contentTable(copy,'content/nq/calm_hud2.json');
const instances=new WeakMap();
export const NOTICE_BLOCKERS='dialog[open],[role="dialog"][aria-modal="true"],#dialogue:not(.hidden),#minigame:not(.hidden),#phone:not([hidden]),#chatBox.open,#story3-panel,#story30-breakfast,[data-tutorial-ride],.nqDrum,.nqBoardOverlay,[data-nq-teacher-id],[data-nq-timeline],[data-nq-reader],[data-nq-keepsake],.nq-classphoto-panel,.nq-classphoto-preview,.nq-classphoto-countdown-dock,.nq-id-overlay';
const ownerShown=node=>!!node&&!node.hidden&&!node.classList?.contains('hidden')&&node.style?.display!=='none'&&node.isConnected!==false;
export function noticesBlocked(doc){
  if(doc.hidden)return true;
  if(doc.activeElement?.matches?.('input,textarea,select,[contenteditable="true"],[role="textbox"]'))return true;
  return [...doc.querySelectorAll?.(NOTICE_BLOCKERS)??[]].some(node=>{
    for(let n=node;n&&n!==doc;n=n.parentElement??n.parentNode)if(!ownerShown(n))return false;
    return !node.getClientRects||node.getClientRects().length>0;
  });
}
const clean=value=>String(value??'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim();
// Legacy JS callers keep their string contract; typed content never loses its gate.
function put(node,value){if(isUiText(value))setUiText(node,value);else node.textContent=clean(value);}
export function noticeRewardText(reward,locale=lang){return uiFormat(contentText(COPY,'reward',locale),reward);}
export function parseNoticeReward(value){
  if(typeof value!=='string')return null;
  const matches=[...value.matchAll(/\+\s*(\d+)\s*(xu|coins?|XP)\b/gi)];
  if(!matches.length||value.replace(/\+\s*\d+\s*(?:xu|coins?|XP)\b/gi,'').replace(/[\s·,+]/g,''))return null;
  const reward={coins:0,xp:0};for(const [,amount,unit]of matches)reward[/^xp$/i.test(unit)?'xp':'coins']+=Number(amount);return reward;
}
export function createNoticeCenter({doc,win=globalThis.window,now=()=>performance.now(),later=setTimeout,cancel=clearTimeout,blocked=()=>noticesBlocked(doc),onShow,renderIcon=icon}={}){
  const queue=createNoticeScheduler({now}),cards=new Map();let current=null,timer=null,observer=null,dead=false,scheduled=false;
  function held(node,value){if(node.dataset.nqNoticeHeld!==String(value))node.dataset.nqNoticeHeld=String(value);}
  function hide(row){if(!row)return;const node=row.node??doc.getElementById(row.channel??'toast');if(node){held(node,true);if(!row.node){node.classList.add('hidden');if(node.matches?.(':popover-open'))node.hidePopover();}}}
  function paint(row){
    const node=row.node??doc.getElementById(row.channel??'toast');if(!node)return;
    if(!row.node){
      const presentation=row.presentation??{},value=row.reward?noticeRewardText(row.reward):typeof row.message==='function'?row.message():row.message;
      const badge=doc.createElement('span');badge.className='u3-notice-icon';badge.append(renderIcon(row.priority===100?'warning':presentation.icon||'check-circle',{size:20}));
      const copy=doc.createElement('span');copy.className='u3-notice-copy';const title=doc.createElement('strong');put(title,presentation.title||value);copy.append(title);
      if(presentation.detail){const detail=doc.createElement('span');put(detail,presentation.detail);copy.append(detail);}
      node.replaceChildren(badge,copy);
      if(presentation.reward){const reward=doc.createElement('span');reward.className='u3-notice-reward';put(reward,presentation.reward);node.append(reward);}
      node.setAttribute('role',row.priority===100?'alert':'status');node.classList.remove('hidden');
      if(node.parentNode!==doc.body)doc.body?.append(node);
      // A critical strip must remain above native modal dialogs as well as DOM overlays.
      if(row.priority===100&&node.showPopover){node.setAttribute('popover','manual');if(!node.matches(':popover-open'))node.showPopover();}
    }
    node.dataset.nqNotice='true';node.dataset.hudPriority=String(row.priority);held(node,false);node.classList.remove('hud-hint-muted');node.inert=false;
    onShow?.(row,node);
  }
  function pump(){
    if(dead)return;cancel(timer);timer=null;
    for(const [node,card]of cards){
      if(node.isConnected===false||!ownerShown(node)&&!blocked()){
        queue.finish(card.id);card.wrapper?.remove();cards.delete(node);
      }
    }
    const next=queue.tick({blocked:blocked()});
    if(current!==next){hide(current);current=next;if(current)paint(current);}
    const state=queue.snapshot();
    for(const [node,card]of cards){
      if(state.active?.id===card.id||state.pending.some(r=>r.id===card.id))continue;
      card.retryAt??=now()+60000;
      if(now()>=card.retryAt&&ownerShown(node)){card.id=queue.push(card.item);card.retryAt=null;schedule();}
    }
    const delay=Math.min(queue.delay(),...Array.from(cards.values(),card=>card.retryAt?card.retryAt-now():Infinity));if(Number.isFinite(delay))timer=later(pump,Math.max(16,delay));
  }
  function schedule(){if(!scheduled&&!dead){scheduled=true;queueMicrotask(()=>{scheduled=false;discover();pump();});}}
  function enqueue(channel,message,ms,priority,presentation={}){
    const reward=typeof presentation.reward==='object'?presentation.reward:parseNoticeReward(message);
    const id=queue.push({channel,message,ms,priority:reward&&priority!==100?'activity':priority,presentation:{...presentation,reward:typeof presentation.reward==='object'?null:presentation.reward},reward,source:presentation.source??channel});pump();return id;
  }
  function discover(){
    for(const id of ['updateNotice','gpuHelp']){
      const node=doc.getElementById(id);if(!ownerShown(node)||cards.has(node))continue;
      let surface=node,wrapper=null;
      if(id==='gpuHelp'){
        wrapper=doc.createElement('details');wrapper.dataset.nqGpuNotice='';
        const summary=doc.createElement('summary');setUiText(summary,contentText(COPY,'gpu',lang));wrapper.append(summary);node.parentNode?.insertBefore(wrapper,node);wrapper.append(node);surface=wrapper;
      }
      held(surface,true);surface.dataset.nqNotice='true';
      const item={node:surface,source:id,priority:'info',ms:8000,available:()=>ownerShown(node)};
      const card={wrapper,item,id:queue.push(item)};cards.set(node,card);
    }
  }
  if(win?.MutationObserver&&doc.body){
    observer=new win.MutationObserver(records=>{
      if(records.some(r=>r.type==='childList'&&!r.target.closest?.('#toast,#banner')||r.target.matches?.(NOTICE_BLOCKERS+',#updateNotice,#gpuHelp')||r.target===doc.body))schedule();
    });
    observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','open','style','aria-modal']});
  }
  doc.addEventListener?.('visibilitychange',schedule);doc.addEventListener?.('focusin',schedule);doc.addEventListener?.('focusout',schedule);
  discover();pump();
  return {enqueue,pump,snapshot:()=>queue.snapshot(),dispose(){dead=true;cancel(timer);observer?.disconnect();for(const event of ['visibilitychange','focusin','focusout'])doc.removeEventListener?.(event,schedule);hide(current);}};
}
export function noticeCenter(doc=globalThis.document){
  if(!doc)return null;
  if(!instances.has(doc))instances.set(doc,createNoticeCenter({doc,win:doc.defaultView??globalThis.window}));
  return instances.get(doc);
}
export function enqueueHudNotice(channel,message,ms,priority,presentation){return noticeCenter()?.enqueue(channel,message,ms,priority,presentation);}
