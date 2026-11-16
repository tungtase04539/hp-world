import COPY_JSON from '../../content/shuttle/copy.json' with {type:'json'};
import {contentTable,contentText,uiFormat,setUiText,isUiText,uiPlain} from '../shared/ui_text.js';
import {SHUTTLE_LEVELS,SHUTTLE_STAGES,levelGate} from '../shared/shuttle_levels.js';
import {starsOf} from '../shared/shuttle_score.js';
export const COPY=contentTable(COPY_JSON,'content/shuttle/copy.json');
export const copyText=(key,vars,lang=document.documentElement.lang==='en'?'en':'vi')=>vars?uiFormat(contentText(COPY,key,lang),vars):contentText(COPY,key,lang);
export function node(tag,text,cls) {const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined){if(isUiText(text))setUiText(n,uiFormat(text,{}));else n.textContent=String(text);}return n;}
export function button(text,fn,cls='') {const b=node('button',text,'shuttle-button '+cls);b.type='button';b.onclick=fn;return b;}
export function shuttleIcon(kind='shuttle',size=24) {
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width',size);s.setAttribute('height',size);s.setAttribute('aria-hidden','true');
 const path=(d,fill='none')=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('fill',fill);p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.7');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');s.append(p);};
 if(kind==='star')path('M12 2l3 6 7 .9-5 4.8 1.2 7-6.2-3.3L5.8 21 7 13.7 2 8.9 9 8z','currentColor');
 else if(kind==='close')path('M6 6l12 12M18 6L6 18');
 else if(kind==='lock')path('M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4z');
 else if(kind==='pause')path('M8 5v14M16 5v14');
 else if(kind==='high')path('M12 20V4M5 11l7-7 7 7');
 else if(kind==='thigh')path('M5 3l4 9 9-3 3 5-11 5-7-8');
 else if(kind==='heel')path('M6 2v10L3 19q6 4 13 1l4-4-5-2-3 3 1-6V2');
 else if(kind==='inside'||kind==='outside'||kind==='smash')path(kind==='outside'?'M13 2l-2 11 9 3q4 7-4 6L5 17 8 2':'M8 2l3 11 9 3q4 7-4 6L5 17 3 2');
 else {path('M8 16L3 4q9-4 18 0l-5 12M12 15V3M8 15L7 4m9 11 1-11');path('M8 17q4-4 8 0v3q-4 4-8 0z','var(--alert)');}
 return s;
}
export function ladderState(progress,id) {const l=progress.levels?.find(l=>l.level===id),gate=levelGate(id,progress.levels);return {bits:l?.bits||0,stars:starsOf(l?.bits||0),state:l?.bits&1?'passed':gate.open?'current':'locked',...gate};}
function stars(bits,size=16) {const n=node('span',undefined,'shuttle-stars');for(let bit=0;bit<3;bit++){const s=shuttleIcon('star',size);s.classList.add(bits&(1<<bit)?'earned':'empty');n.append(s);}return n;}
export function demo(kind='inside') {const n=node('div',undefined,'shuttle-demo');n.dataset.kind=kind;for(const cls of ['left','right']){const person=node('span',undefined,'shuttle-demo-person '+cls);n.append(person);}const flight=node('span',undefined,'shuttle-demo-flight');flight.append(shuttleIcon());n.append(flight);return n;}
export function mountLadder(host,phone,{registry,progress,start,openCircle,directions,close,api,selected:initial}={}) {
 let selected=initial||progress.levels.find(l=>levelGate(l.level,progress.levels).open&&!(l.bits&1))?.level||1,tab='ladder',external=null,destroyed=false;
 const lang=phone?.lang||'vi',ct=(key,vars)=>copyText(key,vars,lang);
 const root=node('section',undefined,'shuttle-kit shuttle-ladder');root.tabIndex=-1;root.dataset.reduced=String(api?.settings?.reducedMotion===true);root.setAttribute('aria-label',uiPlain(ct('title')));host.replaceChildren(root);
 const dialog=host.closest?.('dialog');dialog?.classList.add('shuttle-overlay');
 function details(detail) {
  const l=SHUTTLE_LEVELS[selected-1],s=ladderState(progress,l.id);detail.replaceChildren();detail.dataset.level=l.id;
  detail.append(node('span',ct('levelLine',{n:l.id,s:l.stage}),'shuttle-eyebrow'),node('h2',ct('l'+l.id+'Name'),'shuttle-level-name'),node('p',ct('l'+l.id+'Goal'),'shuttle-goal'));
  const skill=l.newSkill[0],skills={streak:'streak',aim:'aim',receiver:'aim',beat:'wind',net:'smash',team:'aim'};
  const skillNode=node('span',ct('skill',{name:ct(skills[skill]||skill)}),'shuttle-chip shuttle-skill');detail.append(skillNode,demo(skill));
  const list=node('div',undefined,'shuttle-star-lines');for(let i=0;i<3;i++){const r=node('div');r.append(shuttleIcon('star',18),node('span',ct('l'+l.id+'Star'+i)));r.classList.toggle('earned',!!(s.bits&(1<<i)));list.append(r);}detail.append(list,node('small',ct('minutes',{n:l.minutes}),'shuttle-duration'));
  const available=l.mode!=='net'||!!registry.playMode('net');
  const label=!s.open?s.code==='need_stars'?ct('needStars',{n:s.needStars,missing:s.missing}):ct('needLevel',{n:s.needLevel}):!available?ct('soon'):ct('play');
  const play=button(label,()=>start(l.id),'primary');play.disabled=!s.open||!available;play.dataset.action='play';detail.append(play);
 }
 function draw() {
  if(destroyed)return;external?.destroy?.();external=null;root.replaceChildren();
  const head=node('header',undefined,'shuttle-header'),logo=node('span',undefined,'shuttle-logo');logo.append(shuttleIcon('shuttle',27));const title=node('div');title.append(node('h1',ct('title')),node('small',ct('place')));const chip=node('span',undefined,'shuttle-chip shuttle-total');chip.append(shuttleIcon('star',16),node('span',ct('stars',{n:progress.totalStars})));head.append(logo,title,chip);
  for(const a of registry.headerActions()){const b=button(a[lang]||a.vi,()=>a.open(api),'shuttle-header-action');if(a.icon?.nodeType)b.prepend(a.icon);head.append(b);}
  const exit=button(undefined,close,'icon');exit.append(shuttleIcon('close',20));exit.setAttribute('aria-label',uiPlain(ct('close')));head.append(exit);root.append(head);
  const nav=node('nav',undefined,'shuttle-tabs');nav.setAttribute('role','tablist');const tabs=registry.tabs();if(!tabs.some(t=>t.id===tab))tab=tabs[0]?.id;
  for(const t of tabs){const b=button(t.id==='ladder'||t.id==='free'?ct(t.id):t[lang]||t.vi,()=>{tab=t.id;draw();},'shuttle-tab');b.setAttribute('role','tab');b.setAttribute('aria-selected',String(t.id===tab));b.tabIndex=t.id===tab?0:-1;b.onkeydown=e=>{const i=tabs.indexOf(t),next=e.key==='ArrowRight'?tabs[(i+1)%tabs.length]:e.key==='ArrowLeft'?tabs[(i+tabs.length-1)%tabs.length]:null;if(next){e.preventDefault();tab=next.id;draw();root.querySelector('[aria-selected="true"]')?.focus();}};nav.append(b);}root.append(nav);
  const body=node('div',undefined,'shuttle-ladder-body');body.setAttribute('role','tabpanel');root.append(body);
  if(tab==='free'){
   body.classList.add('shuttle-free-list');for(const which of ['solo','circle']){const c=node('article',undefined,'shuttle-mode-card');c.append(shuttleIcon('shuttle',48),node('h2',ct(which==='solo'?'soloName':'circleName')),node('p',ct(which==='solo'?'soloBest':'circleCount',{n:which==='solo'?progress.free.best:api?.circleCount?.()||0})),button(ct('enter'),()=>which==='solo'?start('free'):openCircle(),'primary'));if(which==='solo')c.append(node('small',ct('freeEnd')));else c.append(button(ct('directions'),directions));body.append(c);}return;
  }
  if(tab!=='ladder'){const spec=tabs.find(t=>t.id===tab);external=spec?.mount(body,phone,api)||null;return;}
  const scroll=node('div',undefined,'shuttle-ladder-scroll'),track=node('div',undefined,'shuttle-track'),detail=node('aside',undefined,'shuttle-detail');detail.setAttribute('aria-live','polite');body.append(scroll,detail);scroll.append(track);
  for(const stage of [...SHUTTLE_STAGES].reverse()){
   const band=node('div',ct('stageLine',{n:stage.id,name:ct('stage'+stage.id)}),'shuttle-stage-band');if(!progress.unlockedStages.includes(stage.id))band.append(node('small',ct('needStarsShort',{n:stage.needStars})));track.append(band);
   for(const id of [...stage.levels].reverse()){
    const s=ladderState(progress,id),r=node('div',undefined,'shuttle-level-row '+(id%2?'odd':'even'));r.dataset.level=id;
    const b=button(undefined,()=>{selected=id;for(const n of track.querySelectorAll('[aria-pressed]'))n.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');details(detail);},'shuttle-level-node '+s.state);b.setAttribute('aria-label',uiPlain(ct('levelName',{n:id,name:ct('l'+id+'Name')})));b.setAttribute('aria-pressed',String(id===selected));
    if(s.state==='locked')b.append(shuttleIcon('lock',16));b.append(node('span',ct('number',{n:id})));if(s.state==='current'){const perch=node('span',undefined,'shuttle-perch');perch.append(shuttleIcon('shuttle',24));b.append(perch);}if(s.bits)b.append(stars(s.bits));
    r.append(b,node('span',ct('l'+id+'Name'),'shuttle-node-name'));track.append(r);
   }
  }
  details(detail);queueMicrotask(()=>{const row=track.querySelector('[data-level="'+selected+'"]');if(row&&scroll.clientHeight)scroll.scrollTop=Math.max(0,row.offsetTop-scroll.clientHeight*.42);});
 }
 const key=e=>{if(e.key==='Enter'&&!e.repeat&&!e.target?.closest?.('input,select,textarea')&&(!e.target?.closest?.('button')||e.target?.closest?.('.shuttle-level-node'))){e.preventDefault();root.querySelector('[data-action="play"]')?.click();}};root.addEventListener('keydown',key);
 draw();setTimeout(()=>{if(!destroyed)root.focus();},0);return {root,update:p=>{progress=p;draw();},destroy(){destroyed=true;external?.destroy?.();root.removeEventListener('keydown',key);dialog?.classList.remove('shuttle-overlay');root.remove();}};
}
export function resultVariant(result) {return result.level==='free'?(result.newRecord?'record':'complete'):result.passed?'passed':'failed';}
export function mountResult(host,result,{registry,next,retry,back,how,lang='vi',reducedMotion=false}={}) {
 const ct=(key,vars)=>copyText(key,vars,lang),root=node('section',undefined,'shuttle-kit shuttle-result');root.dataset.variant=resultVariant(result);root.dataset.reduced=String(reducedMotion);root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 const close=button(undefined,back,'icon shuttle-result-close');close.append(shuttleIcon('close',20));close.setAttribute('aria-label',uiPlain(ct('close')));root.append(close,node('h1',ct(resultVariant(result))));
 if(result.level!=='free')root.append(stars(result.bits,64));else root.append(node('div',ct('points',{n:result.points}),'shuttle-record'));
 if(!result.passed&&result.level!=='free'){const cause=result.analysis?.cause||'late';root.append(node('p',ct(cause+'Analysis'),'shuttle-analysis'),node('p',ct(cause+'Tip'),'shuttle-tip'));}
 const grid=node('div',undefined,'shuttle-result-stats');for(const [label,value] of [['touches',ct('number',{n:result.touches})],['perfect',ct('number',{n:result.perfect})],['bestStreak',ct('number',{n:result.bestStreak})],['time',ct('timeValue',{m:Math.floor(result.simMs/60000),s:String(Math.floor(result.simMs/1000)%60).padStart(2,'0')})]]){const c=node('div');c.append(node('small',ct(label)),node('strong',value));grid.append(c);}root.append(grid);
 const chips=node('div',undefined,'shuttle-reward-chips');if(result.money>0)chips.append(node('span',ct('money',{n:result.money.toLocaleString(lang==='vi'?'vi-VN':'en-US')}),'shuttle-chip'));if(result.bonusXp>0||result.playXp>0)chips.append(node('span',ct('xp'),'shuttle-chip'));if(result.newStars>0)chips.append(node('span',ct('newStars',{n:result.newStars}),'shuttle-chip'));root.append(chips);
 for(const fn of registry?.resultSlots()||[]){const slot=fn(result);if(slot)root.append(slot);}
 const actions=node('div',undefined,'shuttle-result-actions');if(result.passed&&Number(result.level)<10)actions.append(button(ct('next'),next,'primary'));else actions.append(button(ct(result.passed||result.level==='free'?'retry':'tryAgain'),retry,'primary'));if(result.passed)actions.append(button(ct('retry'),retry));else if(result.level!=='free')actions.append(button(ct('how'),how));actions.append(button(ct('back'),back));root.append(actions);host.replaceChildren(root);
 const key=e=>{if(e.repeat||e.target?.closest?.('input,textarea,select'))return;if(e.key==='Enter'&&!e.target?.closest?.('button')){e.preventDefault();(result.passed&&Number(result.level)<10?next:retry)();}else if(e.code==='KeyR'){e.preventDefault();retry();}else if(e.key==='Escape'){e.preventDefault();back();}};root.addEventListener('keydown',key);actions.querySelector('button')?.focus();return {root,destroy(){root.removeEventListener('keydown',key);root.remove();}};
}
