// Reusable, DOM-only directions. No layout reads in the scheduled update.
import {text,attribute,hidden,style} from './dom.js';
import {userText,setUiText,uiPlain,uiSlice} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';

export const ROUTE_COPY={
 arrow:{vi:'Đi theo mũi tên',en:'Follow the arrow'},
 ashore:{vi:'Lên bờ rồi đi tiếp',en:'Go ashore, then continue'},
 cancel:{vi:'Huỷ chỉ đường',en:'Cancel directions'},
 open:{vi:'Mở bản đồ: ',en:'Open map: '},
 destination:{vi:'Điểm đến',en:'Destination'},
 minute:{vi:'phút',en:'min'},
};
export function routeDistance(m,lang='vi'){
 const n=Math.max(0,Number.isFinite(m)?m:0);
 return n>=1000?(n/1000).toFixed(1).replace('.',lang==='en'?'.':',')+' km':Math.round(n/10)*10+' m';
}
export function routeUiHidden(body=document.body){
 return body.matches('.hobby-active,.kite-active,.interiorInside,.homeInside,.d4-photograph')||
  !!document.querySelector('#phone:not([hidden]),#activityOverlay[open]');
}
export function createRouteChip({cancel,open,local=(vi)=>vi}){
 const copy=key=>local(ROUTE_COPY[key].vi,ROUTE_COPY[key].en);
 const root=document.createElement('div');root.id='routeChip';root.setAttribute('role','status');root.hidden=true;
 const go=document.createElement('button');go.type='button';go.className='route-chip-body';
 const title=document.createElement('span'),summary=document.createElement('span'),turn=document.createElement('small');
 title.className='route-chip-title';summary.className='route-chip-summary';turn.className='route-chip-turn';
 go.append(title,summary,turn);go.onclick=open;
 const close=document.createElement('button');close.type='button';close.className='route-chip-close';close.textContent='✕';close.onclick=cancel;
 root.append(go,close);document.body.append(root);
 const edge=document.createElement('div');edge.id='routeEdge';edge.hidden=true;edge.setAttribute('aria-hidden','true');document.body.append(edge);
 let last=-Infinity,lastLabel=null,lastLang=null,edgeValue='';
 function hide(){hidden(root,true);hidden(edge,true);if(document.body.classList.contains('route-chip-on'))document.body.classList.remove('route-chip-on');}
 function update(info,{now=performance.now(),lang='vi',speed=1.4,turnText='',force=false}={}){
  if(!info.destination?.guide){hide();last=-Infinity;return;}
  if(!force&&now-last<500)return;last=now;
  const d=info.destination,isHidden=routeUiHidden();hidden(root,isHidden);
  if(document.body.classList.contains('route-chip-on')!==!isHidden)document.body.classList.toggle('route-chip-on',!isHidden);
  if(isHidden){hidden(edge,true);return;}
  if(d.label!==lastLabel||lang!==lastLang){
   lastLabel=d.label;lastLang=lang;
   // Destination names can originate in a saved player pin. Moderate at the boundary.
   const raw=d.label,freeSay=true,schoolNames=[];
   const safeLabel=userText(checkBoardText(raw,{freeSay,schoolNames}));
   if(safeLabel){
    const label=uiPlain(safeLabel),limit=lang==='en'?30:24;
    if([...label].length>limit){let end=0,count=0;for(const char of label){if(++count>limit-1)break;end+=char.length;}setUiText(title,uiSlice(safeLabel,0,end));title.append('…');}
    else setUiText(title,safeLabel);
   }else text(title,copy('destination'));
   attribute(go,'aria-label',copy('open')+(safeLabel?uiPlain(safeLabel):copy('destination')));
   attribute(close,'aria-label',copy('cancel'));
  }
  const remaining=info.remaining??Math.hypot(d.x-info.position.x,d.z-info.position.z),distance=routeDistance(remaining,lang);
  text(summary,info.mode==='boat'&&!info.route?copy('ashore'):info.route?
   distance+' · '+Math.ceil(remaining/Math.max(.5,speed)/60)+' '+copy('minute'):
   distance+' · '+copy('arrow'));
  // The existing turn text is authored by map2; only the optional street name is runtime text.
  if(turnText){const raw=turnText,freeSay=true,schoolNames=[];const safe=userText(checkBoardText(raw,{freeSay,schoolNames}));
   if(safe&&turn.textContent!==uiPlain(safe))setUiText(turn,safe);
  }
  hidden(turn,!info.route||!turnText);
  edgeValue=distance;
 }
 function setEdge(visible,x=0,y=0){
  visible=visible&&!root.hidden&&!routeUiHidden();hidden(edge,!visible);
  if(visible){text(edge,edgeValue);style(edge,'transform',`translate(${Math.round(x)}px,${Math.round(y)}px)`);}
 }
 function destroy(){hide();root.remove();edge.remove();}
 return {root,edge,update,hide,setEdge,destroy};
}
