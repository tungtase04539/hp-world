// NQHUD1: optional typed notice bridge for sibling UI, using the school FIFO.
import copy from '../../../content/nq/calm_hud.json' with {type:'json'};
import {contentTable,contentText,uiFormat,uiPlain,isUiText} from '../../shared/ui_text.js';
const COPY=contentTable(copy,'content/nq/calm_hud.json');
export function renderCampusNotice(item,lang){return item.reward?uiPlain(uiFormat(contentText(COPY,'reward',lang),item.reward)):item.render();}
export function installNoticeBridge({win,queue,inside,flush}){
  const receive=e=>{
    if(!inside())return;const d=e.detail;if(!d)return;
    if(d.reward){const {coins=0,xp=0}=d.reward;if(![coins,xp].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)||coins+xp===0)return;queue.push({reward:{coins,xp},critical:d.critical===true});}
    else if(isUiText(d.text))queue.push({render:()=>uiPlain(d.text),id:typeof d.id==='string'?d.id:undefined,critical:d.critical===true});
    flush();
  };
  win.addEventListener('hp:nq-notice',receive);return ()=>win.removeEventListener('hp:nq-notice',receive);
}
