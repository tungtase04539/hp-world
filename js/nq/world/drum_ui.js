import json from '../../../content/nq/drum.json' with {type:'json'};
import {contentTable,contentText,setUiText,uiFormat} from '../../shared/ui_text.js';

const COPY=contentTable(json,'content/nq/drum.json'),styles=new WeakMap();
const CSS=`.nqDrum{position:fixed;z-index:145;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(540px,calc(100vw - 24px));box-sizing:border-box;padding:20px;border:1px solid #d8b987;border-radius:22px;background:#fff5e5;color:#35291f;box-shadow:0 12px 48px #0007;font-family:inherit;font-size:16px;line-height:1.5;max-height:88dvh;overflow:auto}.nqDrum h2{margin:0 0 8px;font-size:24px}.nqDrum p{margin:8px 0}.nqDrum button{font:inherit;cursor:pointer;border:1px solid #b67d57;border-radius:12px;padding:12px;color:#fff9ed;background:#853431;min-height:48px}.nqDrumMenu{display:grid;gap:10px;margin:16px 0}.nqDrumFoot{display:flex;gap:12px;margin-top:14px}.nqDrumFoot button{flex:1}.nqDrumLane{height:102px;position:relative;overflow:hidden;background:#362d2b;border-radius:12px;margin:14px 0}.nqDrumLine{position:absolute;left:18%;top:8px;bottom:8px;width:3px;background:#fff4c9}.nqDrumDot{box-sizing:border-box;position:absolute;top:28px;width:38px;height:38px;border-radius:50%;background:#f5d17b;transform:translateX(-50%);border:2px solid #fff9e7}.nqDrumDot.tang{top:65px;width:18px;height:18px;background:#9fd8bf}.nqDrumFeedback{min-height:28px;font-weight:bold;color:#843e2f}.nqDrumTouch{display:none;grid-template-columns:1fr 1fr;gap:12px}.touch .nqDrumTouch{display:grid}.touch .nqDrumKeys{display:none}.nqDrumTouch button{min-height:76px;touch-action:none;user-select:none;font-weight:bold;font-size:20px}.nqDrumTouch button:first-child{background:#27624f}.nqDrum progress{width:100%;accent-color:#843e2f}.nqDrum[hidden]{display:none}@media(max-width:400px){.nqDrum{padding:14px;bottom:12px}.nqDrum h2{font-size:21px}}@media(orientation:landscape) and (max-height:500px) and (max-width:950px){.nqDrum{bottom:8px;max-height:calc(100dvh - 16px);padding:10px 14px}.touch .nqDrum[data-mode=countdown]{display:grid;grid-template-columns:minmax(0,1fr) minmax(200px,.7fr);column-gap:14px;row-gap:4px}.touch .nqDrum[data-mode=countdown] h2{grid-column:1/-1;margin:0;font-size:21px}.touch .nqDrum[data-mode=countdown]>p{grid-column:1;margin:0}.touch .nqDrum[data-mode=countdown] .nqDrumLane{grid-column:1;height:80px;margin:4px 0}.touch .nqDrum[data-mode=countdown] .nqDrumFeedback,.touch .nqDrum[data-mode=countdown] progress{grid-column:1}.touch .nqDrum[data-mode=countdown] .nqDrumTouch{grid-column:2;grid-row:2/6;align-self:center}.touch .nqDrum[data-mode=countdown] .nqDrumFoot{grid-column:2;grid-row:6;margin:0;align-self:end}}@media(prefers-reduced-motion:reduce){.nqDrum *{transition:none!important}}body:has(.nqDrum) #coach-overlay,body:has(.nqDrum) #resident-coach{display:none!important}`;
function acquireStyle(doc) {
  let row=styles.get(doc);
  if(!row){const el=doc.createElement('style');el.textContent=CSS;doc.head.appendChild(el);row={el,refs:0};styles.set(doc,row);}
  row.refs++;return ()=>{if(--row.refs===0){row.el.remove();styles.delete(doc);}};
}
export function createDrumUI({doc=globalThis.document,lang=()=> 'vi',storage,onChoose,onClose,onAgain,onHit}={}) {
  let root=null,release=null,previous=null,mode=null,lane=null,feedback=null,status=null,bar=null,dots=[],lastPattern=null,minInterval=Infinity;
  let notice=null,noticeRelease=null,noticeTimer=null;
  function label(el,key,vars){if(vars)setUiText(el,uiFormat(contentText(COPY,key,lang()),vars));else setUiText(el,contentText(COPY,key,lang()));}
  const node=(tag,key,cls)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(key)setUiText(el,contentText(COPY,key,lang()));return el;};
  const button=(key,fn)=>{const el=node('button',key);el.type='button';el.addEventListener('click',fn);return el;};
  // NQLOW1: join the campus modal state in menu, playing and result phases.
  function ensure(){if(root)return;release=acquireStyle(doc);previous=doc.activeElement;root=node('section',null,'nqDrum');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','nq-drum-title');doc.body.appendChild(root);}
  function reset(next){ensure();mode=next;root.setAttribute('data-mode',next);root.replaceChildren();const title=node('h2','title');title.id='nq-drum-title';root.appendChild(title);dots=[];lane=null;feedback=null;status=null;bar=null;}
  function foot(again=false){const row=node('div',null,'nqDrumFoot');if(again)row.appendChild(button('again',()=>onAgain?.(lastPattern)));row.appendChild(button('close',()=>onClose?.()));root.appendChild(row);}
  function menu(){reset('menu');root.appendChild(node('p','help'));const buttons=node('div',null,'nqDrumMenu');for(const id of ['vao_lop','ra_choi','ba_hoi'])buttons.appendChild(button(id,()=>onChoose?.(id)));root.appendChild(buttons);foot();buttons.children[0]?.focus?.();}
  function session(pattern){reset('countdown');minInterval=Math.min(...pattern.notes.slice(1).map((n,i)=>n.t-pattern.notes[i].t));lastPattern=pattern.id;root.appendChild(node('p',pattern.id));status=node('p');root.appendChild(status);lane=node('div',null,'nqDrumLane');lane.appendChild(node('i',null,'nqDrumLine'));
    for(const note of pattern.notes){const dot=node('i',null,'nqDrumDot '+note.surface);dot.setAttribute('aria-hidden','true');lane.appendChild(dot);dots.push({el:dot,note});}root.appendChild(lane);
    feedback=node('div',null,'nqDrumFeedback');feedback.setAttribute('aria-live','polite');root.appendChild(feedback);bar=node('progress');bar.max=pattern.notes.length;bar.value=0;root.appendChild(bar);
    root.appendChild(node('p','keys','nqDrumKeys'));const touch=node('div',null,'nqDrumTouch');
    for(const surface of ['tang','mat']){const el=node('button',surface);el.type='button';el.addEventListener('pointerdown',event=>{event.preventDefault();onHit?.(surface,event.timeStamp);});touch.appendChild(el);}root.appendChild(touch);foot();
  }
  function update({state,t,result}){if(!root||!status)return;mode=state;
    if(state==='countdown')label(status,'countdown',{n:Math.max(1,Math.ceil(-t))});
    else label(status,'progress',{done:result.judged,total:result.total});
    bar.value=result.judged;
    const speed=(lane.clientWidth??lane.getBoundingClientRect?.().width??336)*.78/1.8;
    const diameter=Math.max(4,Math.min(38,speed*minInterval-4));
    for(const {el,note}of dots){const dt=note.t-t,size=note.surface==='tang'?diameter/2:diameter;el.hidden=dt<-.15||dt>1.8;el.style.width=size+'px';el.style.height=size+'px';el.style.left=(18+dt/1.8*78)+'%';}
  }
  function hit(row){if(feedback&&row)setUiText(feedback,contentText(COPY,row.grade,lang()));}
  function best(id,value){let old=0;try{old=Number(storage?.getItem('hp3d.nq.drum.best.'+id))||0;if(value>old)storage?.setItem('hp3d.nq.drum.best.'+id,String(value));}catch{}return Math.max(0,Math.min(1,Math.max(old,value)));}
  function result(pattern,row){reset('result');lastPattern=pattern.id;root.appendChild(node('p',pattern.id));root.appendChild(node('h3',row.label));const line=node('p');label(line,'score',{percent:Math.round(row.accuracy*100),perfect:row.perfect,good:row.good,miss:row.miss});root.appendChild(line);const record=node('p');label(record,'best',{percent:Math.round(best(pattern.id,row.accuracy)*100)});root.appendChild(record);foot(true);}
  function close(){root?.remove();root=null;release?.();release=null;mode=null;previous?.focus?.();previous=null;dots=[];}
  function clearNotice(){clearTimeout(noticeTimer);noticeTimer=null;notice?.remove();notice=null;noticeRelease?.();noticeRelease=null;}
  function toast(key){clearNotice();noticeRelease=acquireStyle(doc);notice=node('div',null,'nqDrum');notice.setAttribute('role','status');setUiText(notice,contentText(COPY,key,lang()));doc.body.appendChild(notice);noticeTimer=setTimeout(clearNotice,3200);noticeTimer.unref?.();}
  function dispose(){close();clearNotice();}
  function activateMenu(target){if(mode!=='menu'||!root?.contains?.(target)||target?.tagName!=='BUTTON'||target.disabled)return false;target.click();return true;}
  return {menu,session,update,hit,result,close,toast,dispose,activateMenu,state:()=>mode};
}
