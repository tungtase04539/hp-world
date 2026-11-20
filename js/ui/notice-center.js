// NQHUD2: the existing public notices and persistent owner cards share this lane.
import {createNoticeScheduler} from './notice-state.js';
import {icon} from '../ui3/icon.js';
import {lang} from '../i18n.js';
import copy from '../../content/nq/calm_hud2.json' with {type:'json'};
import {contentTable,contentText,uiFormat,isUiText,setUiText,uiJoin} from '../shared/ui_text.js';
const COPY=contentTable(copy,'content/nq/calm_hud2.json');
const instances=new WeakMap();
export const NOTICE_BLOCKERS='dialog[open],[role="dialog"],[aria-modal="true"],#dialogue:not(.hidden),#minigame:not(.hidden),#phone:not([hidden]),#chatBox.open,.voicePanel:not([hidden]),.shuttle-session,.m4-hud:not([hidden]),#story3-panel,#story30-breakfast,[data-tutorial-ride],.nqDrum,.nqBoardOverlay,[data-nq-teacher-id],[data-nq-timeline],[data-nq-reader],[data-nq-keepsake],.nq-classphoto-panel,.nq-classphoto-preview,.nq-classphoto-countdown-dock,.nq-id-overlay';
export const LEGACY_NOTICE_SURFACES='.shuttle-toast,#kiteNotice,.v2-event-toast,[data-nq-vase="toast"],[data-nq-vase="caption"]';
const ownerShown=node=>!!node&&!node.hidden&&!node.classList?.contains('hidden')&&node.style?.display!=='none'&&node.isConnected!==false;
export function noticesBlocked(doc){
  if(doc.hidden)return true;
  const input=doc.activeElement; // HUDFIX3: checkboxes, sliders and selects are not text entry.
  if(input?.isContentEditable||input?.matches?.('textarea,[contenteditable="true"],[role="textbox"]')||input?.tagName==='INPUT'&&/^(text|search|email|url|tel|password|number)$/.test(input.type||'text'))return true;
  return [...doc.querySelectorAll?.(NOTICE_BLOCKERS)??[]].some(node=>{
    for(let n=node;n&&n!==doc;n=n.parentElement??n.parentNode)if(!ownerShown(n))return false;
    return !node.getClientRects||node.getClientRects().length>0;
  });
}
export function noticeRewardText(reward,locale=lang){return uiFormat(contentText(COPY,'reward',locale),reward);}
export function parseNoticeReward(value){
  if(typeof value!=='string')return null;
  const matches=[...value.matchAll(/\+\s*(\d+)\s*(xu|coins?|XP)\b/gi)];
  if(!matches.length||value.replace(/\+\s*\d+\s*(?:xu|coins?|XP)\b/gi,'').replace(/[\s·,+]/g,''))return null;
  const reward={coins:0,xp:0};for(const [,amount,unit]of matches)reward[/^xp$/i.test(unit)?'xp':'coins']+=Number(amount);return reward;
}
export function createNoticeCenter({doc,win=globalThis.window,now=()=>performance.now(),later=setTimeout,cancel=clearTimeout,blocked=()=>noticesBlocked(doc),onShow,renderIcon=icon}={}){
  const queue=createNoticeScheduler({now}),cards=new Map(),captured=new WeakSet(),paintedNodes=new WeakSet();let current=null,timer=null,observer=null,dead=false,scheduled=false;
  function held(node,value){if(node.dataset.nqNoticeHeld!==String(value))node.dataset.nqNoticeHeld=String(value);}
  const surface=row=>row.node??row.surface??doc.getElementById(row.channel??'toast');
  const urgent=row=>row.priority===100||row.interrupt; // HUDFIX3: incoming voice actions must escape modal inertness.
  const parent=row=>urgent(row)?([...doc.querySelectorAll?.('dialog[open]')??[]].filter(ownerShown).at(-1)??doc.body):doc.body;
  const matchActive=()=>doc.body?.classList.contains('m4-playing')||[...doc.querySelectorAll?.('.m4-shade')??[]].some(ownerShown);
  function hide(row){if(!row)return;const node=surface(row);if(node){held(node,true);if(!row.node){node.classList.add('hidden');if(node.parentNode!==doc.body)doc.body?.append(node);}if(node.matches?.(':popover-open'))node.hidePopover();}}
  function paint(row){
    const node=surface(row);if(!node)return;row.surface=node;
    if(!row.node){
      const presentation=row.presentation??{},value=row.reward?noticeRewardText(row.reward):typeof row.message==='function'?row.message():row.message;
      if(isUiText(value)){
        const badge=doc.createElement('span');badge.className='u3-notice-icon';badge.append(renderIcon(row.priority===100?'warning':presentation.icon||'check-circle',{size:20}));
        const copy=doc.createElement('span');copy.className='u3-notice-copy';const title=doc.createElement('strong');setUiText(title,uiJoin([value]));copy.append(title);node.replaceChildren(badge,copy);
      }else row.renderLegacy?.(node,{...row,msg:value,presentation});
      for(const child of node.childNodes??node.children??[])paintedNodes.add(child);
      node.setAttribute('role',row.priority===100?'alert':'status');node.classList.remove('hidden');
    }
    // Native dialogs make outside nodes inert, including popovers. Keep critical actions inside that owner.
    const host=parent(row);if((!row.node||row.owned)&&node.parentNode!==host)host?.append(node);
    if(urgent(row)&&node.showPopover){node.setAttribute('popover','manual');if(!node.matches(':popover-open'))node.showPopover();}
    node.dataset.nqNotice='true';node.dataset.hudPriority=String(row.priority);held(node,false);node.classList.remove('hud-hint-muted');node.inert=false;
    onShow?.(row,node);
  }
  function pump(){
    if(dead)return;cancel(timer);timer=null;
    for(const [node,card]of cards){
      if(node.isConnected===false||!ownerShown(node)&&!blocked()){
        queue.finish(card.id);card.release();card.wrapper?.remove();cards.delete(node);
      }
    }
    const next=queue.tick({blocked:blocked(),hidden:!!doc.hidden});
    if(current!==next){hide(current);if(current?.owned&&!queue.snapshot().pending.some(r=>r.id===current.id))current.node.remove();current=next;if(current)paint(current);}
    else if(current&&(!current.node&&surface(current)?.classList.contains('hidden')||urgent(current)&&surface(current)?.parentNode!==parent(current)))paint(current);
    const state=queue.snapshot();
    for(const [node,card]of cards){
      if(state.active?.id===card.id||state.pending.some(r=>r.id===card.id))continue;
      card.retryAt??=now()+60000;
      if(now()>=card.retryAt&&ownerShown(node)){card.id=queue.push(card.item);card.retryAt=null;schedule();}
    }
    const retry=!current&&state.pending.length&&!doc.hidden?500:Infinity; // HUDFIX3: closing a blocker may stop matching its selector.
    const delay=Math.min(queue.delay(),retry,...Array.from(cards.values(),card=>card.retryAt?card.retryAt-now():Infinity));if(Number.isFinite(delay))timer=later(pump,Math.max(16,delay));
  }
  function schedule(){if(!scheduled&&!dead){scheduled=true;queueMicrotask(()=>{scheduled=false;discover();pump();});}}
  function enqueue(channel,message,ms,priority,presentation={},renderLegacy){
    const reward=typeof presentation.reward==='object'?presentation.reward:parseNoticeReward(message);
    const id=queue.push({channel,message,ms,renderLegacy,priority:reward&&priority!==100?'activity':priority,presentation:{...presentation,reward:typeof presentation.reward==='object'?null:presentation.reward},reward,source:presentation.source??channel});pump();return id;
  }
  function enqueueNode(node,{ms=3400,priority='info',source='legacy',interrupt=false}={}){
    held(node,true);node.dataset.nqNotice='true';
    const id=queue.push({node,owned:true,ms,priority,source,interrupt});pump();
    return {dismiss(){queue.finish(id,{withdraw:true});node.remove();pump();},pause(value){queue.hold(id,value);pump();}};
  }
  function snapshotActions(snapshot,originals,options){
    const queued=enqueueNode(snapshot,options),buttons=[...(snapshot.matches('button,a')?[snapshot]:[]),...snapshot.querySelectorAll('button,a')];
    buttons.forEach((button,i)=>button.onclick=e=>{e.preventDefault();queued.dismiss();originals[i]?.click();});
    snapshot.onmouseenter=snapshot.onfocusin=()=>queued.pause(true);snapshot.onmouseleave=snapshot.onfocusout=()=>queued.pause(false);
  }
  function capture(node,key=node,source=node.dataset.nqVase?'vase-'+node.dataset.nqVase:node.id||node.className){
    if(!node?.cloneNode||captured.has(key)||node.dataset?.nqNotice==='true')return;
    captured.add(key);
    // Owners may remove or replace their original after a wall-clock timeout.
    // Keep a rendered snapshot (no string re-minting) until the shared queue shows it.
    const snapshot=node.cloneNode(true);snapshot.removeAttribute('id');snapshot.removeAttribute('data-nq-vase');snapshot.hidden=false;
    for(const child of snapshot.querySelectorAll('[id]'))child.removeAttribute('id');
    held(node,true);
    const originals=[...(node.matches('button,a')?[node]:[]),...node.querySelectorAll('button,a')];
    snapshotActions(snapshot,originals,{ms:source==='phoneBanner'?4200:3200,priority:/shuttle|vase/.test(source)?'activity':'info',source});
  }
  function discover(){
    if(matchActive())for(const node of doc.querySelectorAll('.m4-toast'))held(node,false);
    for(const node of [doc.getElementById('updateNotice'),doc.getElementById('gpuHelp'),...doc.querySelectorAll?.('.pc-save')??[]]){
      if(!ownerShown(node)||cards.has(node))continue;const id=node.id||'save-character';
      let surface=node,wrapper=null;
      if(id==='gpuHelp'){
        wrapper=doc.createElement('details');wrapper.dataset.nqGpuNotice='';
        const summary=doc.createElement('summary');setUiText(summary,contentText(COPY,'gpu',lang));wrapper.append(summary);node.parentNode?.insertBefore(wrapper,node);wrapper.append(node);surface=wrapper;
      }
      held(surface,true);surface.dataset.nqNotice='true';
      const item={node:surface,source:id,priority:'info',ms:8000,available:()=>ownerShown(node)};
      const card={wrapper,item,id:queue.push(item)};
      let hovered=false,focused=false;
      const reading=()=>{queue.hold(card.id,hovered||focused||!!wrapper?.open);pump();};
      const enter=()=>{hovered=true;reading();},leave=()=>{hovered=false;reading();};
      const focus=()=>{focused=true;reading();},blur=e=>{focused=surface.contains(e.relatedTarget);reading();};
      const handlers={mouseenter:enter,mouseleave:leave,focusin:focus,focusout:blur,toggle:reading};
      for(const [event,fn]of Object.entries(handlers))surface.addEventListener(event,fn);
      card.release=()=>{for(const [event,fn]of Object.entries(handlers))surface.removeEventListener(event,fn);};
      cards.set(node,card);
    }
  }
  if(win?.MutationObserver&&doc.body){
    observer=new win.MutationObserver(records=>{
      const matches=[],latest=new Map();
      for(const record of records)if(record.type==='childList'){
        // Outside a match, this retained surface carries invites/errors. During
        // play its countdown/calibration is live activity state, like its score.
        if(record.target.matches?.('.m4-toast')&&!matchActive()){
          if([...record.addedNodes].some(n=>n.nodeType===3)){const row={node:record.target,parts:[]};latest.set(record.target,row);matches.push(row);}
          latest.get(record.target)?.parts.push(...record.addedNodes);
        }
        // HVT's rescue owner still writes the public status node directly.
        // Snapshot each external write and repair the active view after its timer.
        if(['toast','banner'].includes(record.target.id)&&record.addedNodes.length&&[...record.addedNodes].some(n=>!paintedNodes.has(n))){
          const snapshot=doc.createElement('aside');snapshot.setAttribute('role','alert');
          snapshot.append(...[...record.addedNodes].map(n=>n.cloneNode(true)));held(record.target,true);
          enqueueNode(snapshot,{ms:3200,priority:'critical',source:'direct-'+record.target.id});if(current)paint(current);
        }
        if(record.target.id==='phoneBanner')for(const node of record.addedNodes)if(node.nodeType===1)capture(node,node,'phoneBanner');
        for(const node of record.addedNodes)if(node.nodeType===1){if(node.matches(LEGACY_NOTICE_SURFACES))capture(node);for(const child of node.querySelectorAll(LEGACY_NOTICE_SURFACES))capture(child);}
      }
      for(const row of matches){
        const snapshot=doc.createElement('aside');snapshot.className='u3-toast';snapshot.setAttribute('role','status');snapshot.append(...row.parts.map(n=>n.cloneNode(true)));held(row.node,true);
        const buttons=row.parts.filter(n=>n.nodeType===1&&n.matches('button,a'));
        snapshotActions(snapshot,buttons,{ms:buttons.length?15000:4000,priority:'activity',source:'match4v4'});
      }
      if(records.some(r=>r.type==='childList'&&!r.target.closest?.('#toast,#banner')||r.target.matches?.(NOTICE_BLOCKERS+',#toast,#banner,#updateNotice,#gpuHelp,.pc-save')||r.target===doc.body))schedule();
    });
    observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','open','style','aria-modal']});
  }
  doc.addEventListener?.('visibilitychange',schedule);doc.addEventListener?.('focusin',schedule);doc.addEventListener?.('focusout',schedule);
  discover();for(const node of doc.querySelectorAll?.(LEGACY_NOTICE_SURFACES)??[])capture(node);for(const node of doc.getElementById('phoneBanner')?.children??[])capture(node,node,'phoneBanner');pump();
  return {enqueue,enqueueNode,pump,snapshot:()=>queue.snapshot(),dispose(){dead=true;cancel(timer);observer?.disconnect();for(const event of ['visibilitychange','focusin','focusout'])doc.removeEventListener?.(event,schedule);for(const card of cards.values())card.release();hide(current);}};
}
export function noticeCenter(doc=globalThis.document){
  if(!doc)return null;
  if(!instances.has(doc))instances.set(doc,createNoticeCenter({doc,win:doc.defaultView??globalThis.window}));
  return instances.get(doc);
}
export function enqueueHudNotice(channel,message,ms,priority,presentation,renderLegacy){return noticeCenter()?.enqueue(channel,message,ms,priority,presentation,renderLegacy);}
