import COPY_JSON from '../../content/shuttle/copy_b.json' with {type:'json'};
import {contentTable,contentText,uiFormat,setUiText,userText,uiPlain} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';
import {friendInviteTarget} from '../shared/shuttle_duo.js';
export const COPY_B=contentTable(COPY_JSON,'content/shuttle/copy_b.json');
export const bText=(key,vars,lang=document.documentElement.lang==='en'?'en':'vi')=>vars?uiFormat(contentText(COPY_B,key,lang),vars):contentText(COPY_B,key,lang);
export function playerText(raw,lang){const freeSay=true,schoolNames=[];return typeof raw==='string'&&raw.trim()?userText(checkBoardText(raw,{freeSay,schoolNames})):bText('partner',null,lang);}
export function bNode(tag,text,cls){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)setUiText(n,uiFormat(text,{}));return n;}
export function bButton(text,run,cls=''){const b=bNode('button',text,cls);b.type='button';b.onclick=run;return b;}
export function installModesStyle(){if(document.getElementById('shuttle-b-style'))return;const link=document.createElement('link');link.id='shuttle-b-style';link.rel='stylesheet';link.href=new URL('../../css/ui3/shuttle-modes.css',import.meta.url).href;document.head.append(link);}
export function networkChip(rtt,lang){return bNode('span',bText(Number.isFinite(rtt)?rtt>150?'poorNetwork':'goodNetwork':'unknownNetwork',Number.isFinite(rtt)?{n:Math.round(rtt)}:null,lang),'shuttle-network'+(rtt>150?' poor':''));}
export function mountDaily(host,{api,lang='vi',start,route}={}) {
 const root=bNode('section',undefined,'shuttle-modes'),status=bNode('p',bText('unavailable',null,lang));host.append(root);root.append(status);let dead=false;
 async function refresh(){
  const state=await api.command({action:'daily_state'});if(dead)return;
  root.replaceChildren();if(!state?.ok){root.append(bNode('p',bText('today',null,lang)),bNode('p',bText('unavailable',null,lang)));return;}
  const date=state.day.slice(8,10)+'/'+state.day.slice(5,7),card=bNode('article',undefined,'shuttle-mode-card-b');
  card.append(bNode('h2',bText('dailyTitle',{date},lang)),bNode('p',bText('dailyRules.'+state.template,null,lang)),bNode('strong',bText('attempts',{n:state.attemptsLeft},lang)),bNode('p',bText(state.template===7||state.template===11?'bestPoints':'best',{n:state.best},lang)),bNode('strong',bText('dailyReward',null,lang)));
  const play=bButton(bText('tryDaily',null,lang),()=>start('daily'),'primary');play.disabled=state.attemptsLeft<=0;card.append(play);
  if(state.template===11)card.append(bButton(bText('route',null,lang),route));root.append(card,bNode('h3',bText('boardTitle',null,lang)));
  const list=bNode('ol',undefined,'shuttle-mode-list');for(const row of state.board){const li=bNode('li');li.append(bNode('strong',row.self?bText('you',null,lang):playerText(row.displayName,lang)),bNode('span',bText('number',{n:row.best},lang)));list.append(li);}root.append(list);
  if(state.topPct!==null)root.append(bNode('p',bText('top',{n:state.topPct},lang)));root.append(bNode('small',bText('rewardCap',null,lang)));
 }
 void refresh();return {root,refresh,destroy(){dead=true;root.remove();}};
}
export function mountDuo(host,{ctx,duo,lang='vi',route}={}) {
 const root=bNode('section',undefined,'shuttle-modes'),cards=bNode('div',undefined,'shuttle-mode-cards'),status=bNode('p'),friends=bNode('div'),quick=bNode('div',undefined,'shuttle-quick');host.append(root);let dead=false,mode=duo.mode||'rally';
 const ct=(k,v)=>bText(k,v,lang),paintMode=()=>{for(const c of cards.children)c.classList.toggle('selected',c.dataset.mode===mode);duo.mode=mode;};
 for(const id of ['rally','net']){const c=bNode('article',undefined,'shuttle-mode-card-b');c.dataset.mode=id;c.append(bNode('h2',ct(id==='rally'?'duoRally':'duoNet')),bNode('p',ct(id==='rally'?'duoRallyRule':'netRule')),bNode('p',ct(id==='rally'?'rallyReward':'netReward')),bButton(ct('choose'),()=>{mode=id;paintMode();}));cards.append(c);}
 const wait=bButton(ct('wait'),async()=>{const result=await duo.send('INVITE',0,mode==='net'?1:0);if(!dead)setUiText(status,uiFormat(ct(result?.ok?'waiting':'comeCloser',{n:60}),{}));});
 root.append(cards,bNode('p',ct('playedReward')),bNode('h3',ct('friends')),friends,wait,bButton(ct('cancelWait'),()=>duo.send('ANSWER',0,3)),bButton(ct('route'),route),status,networkChip(duo.rtt,lang));
 for(let i=0;i<6;i++)quick.append(bButton(ct('quick.'+i),()=>duo.session&&duo.send('QUICK',duo.session.match,i+1)));root.append(quick,bNode('small',ct('rewardCap')));paintMode();
 void (async()=>{const response=await ctx.net?.social?.http?.friends?.();if(dead)return;const rows=response?.friends||response?.data?.friends||[];
  for(const row of rows.filter(r=>r.online).slice(0,6)){const line=bNode('div',undefined,'shuttle-mode-friend'),dot=bNode('span',undefined,'shuttle-mode-dot'),name=playerText(row.displayName,lang);line.append(dot,bNode('strong',name));const invite=bButton(ct('invite'),async()=>{const r=await duo.send('INVITE',friendInviteTarget(row.fno),mode==='net'?1:0);if(!dead)setUiText(status,uiFormat(ct(r?.ok?'invited':'unavailable'),{}));});line.append(invite);friends.append(line);}
 })();
 return {root,destroy(){dead=true;root.remove();}};
}
