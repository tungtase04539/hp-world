import {copyText,node,button,shuttleIcon} from './shuttle-ladder.js';
import {setUiText,uiPlain,uiFormat} from '../shared/ui_text.js';
import {SHUTTLE_LEVELS} from '../shared/shuttle_levels.js';
const gradeKeys={perfect:'hitPerfect',good:'hitGood',ok:'hitOk',miss:'hitMiss'};
export function createShuttleHud(host,{level,pause,reducedMotion=false,lang='vi',tier=3}={}) {
 const ct=(key,vars)=>copyText(key,vars,lang),l=SHUTTLE_LEVELS[Number(level)-1],root=node('div',undefined,'shuttle-kit shuttle-hud');
 root.dataset.tier=tier;root.dataset.reduced=String(reducedMotion);
 const top=node('div',undefined,'shuttle-hud-top'),info=node('div',undefined,'shuttle-hud-box'),heading=node('strong',l?ct('levelName',{n:l.id,name:ct('l'+l.id+'Name')}):ct('soloName')),progress=node('span',undefined,'shuttle-hud-progress'),bar=node('progress');bar.max=l?.goal||100;bar.value=0;
 info.append(heading,progress,bar);const streak=node('div',undefined,'shuttle-hud-box shuttle-streak'),streakN=node('strong'),mult=node('span',undefined,'shuttle-chip');streak.append(streakN,node('small',ct('streak')),mult);
 const right=node('div',undefined,'shuttle-hud-right'),lives=node('span',undefined,'shuttle-lives'),pauseButton=button(undefined,pause,'icon');pauseButton.append(shuttleIcon('pause'));pauseButton.setAttribute('aria-label',uiPlain(ct('pause')));right.append(lives,pauseButton);top.append(info,streak,right);root.append(top);
 const coach=node('aside',undefined,'shuttle-coach'),portrait=node('span',undefined,'shuttle-portrait'),coachLine=node('span',ct(Number(level)===3?'coachOutside':Number(level)===4?'coachThigh':Number(level)===5?'coachHeel':Number(level)===6?'coachAim':Number(level)===7?'coachCircle':Number(level)===8?'coachBeat':'coachTime'));coach.append(portrait,coachLine);root.append(coach);
 // The header and coach share normal flow, including when the level name wraps.
 root.dataset.touch=String(document.body.classList.contains('touch'));
 const hint=node('div',undefined,'shuttle-key-hints');for(const key of ['spaceHint','mouseHint','highHint','pauseHint'])hint.append(node('span',ct(key)));root.append(hint);
 const thumb=node('div',undefined,'shuttle-thumb');thumb.append(shuttleIcon('inside',32),node('strong',ct('thumbKick')),node('small',ct('thumbAim')));root.append(thumb);
 const timing=node('div',undefined,'shuttle-timing'),rim=node('div',undefined,'shuttle-timing-rim'),disc=node('div',undefined,'shuttle-target'),glyph=node('span'),needle=node('span',undefined,'shuttle-heel-needle'),fill=node('div',undefined,'shuttle-fill');disc.append(glyph,needle);timing.append(rim,disc,fill);root.append(timing);
 const wind=node('div',undefined,'shuttle-wind');wind.append(shuttleIcon('high'),node('span',ct('wind')));root.append(wind);
 const fan=node('div',undefined,'shuttle-swipe-fan');for(let i=0;i<3;i++){const arrow=shuttleIcon('high',22);arrow.style.transform='rotate('+((i-1)*35)+'deg)';fan.append(arrow);}root.append(fan);
 const popup=node('div',undefined,'shuttle-grade'),popupMain=node('strong'),popupSub=node('small');popup.setAttribute('aria-live','polite');popup.append(popupMain,popupSub);root.append(popup);host.append(root);
 const skillUses={};let lastKind='',popupUntil=-1,coachUntil=4000;
 return {root,timing,thumb,fan,setReduced(value){root.dataset.reduced=String(value);},setCountdown(n){root.dataset.countdown=n>0?String(n):'';},
  update(s,f,simTime,projection={}) {
   setUiText(progress,uiFormat(l?ct('progress',{n:l.mode==='beat'?s.beats:s.progress,goal:l.goal}):ct('points',{n:s.points}),{}));bar.value=l?.mode==='beat'?s.beats:s.progress;setUiText(streakN,uiFormat(ct('number',{n:s.streak}),{}));setUiText(mult,uiFormat(ct('multiplier',{n:Math.min(2,1+Math.floor(s.streak/10)/10).toFixed(1)}),{}));
   if(s.lives!==null){while(lives.children.length<s.lives)lives.append(shuttleIcon('shuttle',24));while(lives.children.length>s.lives)lives.lastChild.remove();}else lives.replaceChildren();
   coach.hidden=simTime>coachUntil;thumb.hidden=s.kicks>=3;hint.hidden=(skillUses[f?.kind]||0)>=2;wind.hidden=!f?.wind.xMm;wind.style.setProperty('--wind-direction',f?.wind.xMm<0?'-90deg':'90deg');fan.hidden=!host.classList.contains('is-swiping');
   timing.hidden=!f||tier===0;
   if(f){const phase=Math.max(0,Math.min(1,(simTime-f.at)/f.T));timing.style.setProperty('--phase',phase);timing.style.setProperty('--ring-scale',1+(1-phase)*1.96);const sweep=Math.max(1,f.heelSweepMs||f.T),needlePhase=Math.max(0,Math.min(1,(simTime-f.due+sweep)/sweep));timing.style.setProperty('--needle-angle',(-60+120*needlePhase)+'deg');timing.dataset.kind=f.kind;timing.dataset.beat=f.beat;
    if(lastKind!==f.kind){glyph.replaceChildren(shuttleIcon(f.kind,30));lastKind=f.kind;}
    if(projection.landing){timing.style.left=projection.landing.x+'px';timing.style.top=projection.landing.y+'px';}
   }
   popup.hidden=simTime>popupUntil;if(projection.head){popup.style.left=projection.head.x+'px';popup.style.top=(projection.head.y-80)+'px';}
  },
  grade(verdict,simTime) {if(verdict.ignored)return;setUiText(popupMain,uiFormat(ct(gradeKeys[verdict.grade]),{}));popup.dataset.grade=verdict.grade;popup.hidden=false;popupUntil=simTime+850;
   if(verdict.grade==='miss'){setUiText(popupSub,uiFormat(ct(verdict.early?'missEarly':'missLate',{n:(Math.abs(verdict.errMs)/1000).toFixed(2).replace(lang==='vi'?'.':'',lang==='vi'?',':'')}),{}));setUiText(coachLine,uiFormat(ct(verdict.cause==='pigeon'?'pigeonTip':verdict.wrongTarget?'correctCall':'toss'),{}));coachUntil=simTime+4000;}
   else{popupSub.replaceChildren();skillUses[verdict.kind]=(skillUses[verdict.kind]||0)+1;}
  },destroy(){root.remove();}};
}
export function mountPause(host,{settings,onResume,onRestart,onLeave,onSettings,onCalibrate,lang='vi',daily=false}={}) {
 const ct=key=>copyText(key,undefined,lang),root=node('section',undefined,'shuttle-kit shuttle-pause');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.append(node('h2',ct('pause')),button(ct('resume'),onResume,'primary'),button(ct('restart'),onRestart),button(ct('leave'),onLeave));
 const note=node('small',ct('settingsNext'),'shuttle-tip');root.append(note);
 const field=(key,type,value,change)=>{const label=node('label',undefined,'shuttle-setting'),input=node('input');input.type=type;input.setAttribute('aria-label',uiPlain(ct(key)));if(type==='checkbox')input.checked=value;else{input.min='-80';input.max='80';input.step='1';input.value=String(value);}input.onchange=()=>change(type==='checkbox'?input.checked:Number(input.value));label.append(node('span',ct(key)),input);root.append(label);return input;};
 if(!daily){field('assist','checkbox',settings.assist,value=>onSettings({assist:value}));root.append(node('small',ct('assistNote')));}
 field('calibration','range',settings.offsetMs,value=>onSettings({offsetMs:value}));root.append(button(ct('calibrate'),onCalibrate));field('reduceMotion','checkbox',settings.reducedMotion,value=>onSettings({reducedMotion:value}));
 host.append(root);root.querySelector('button')?.focus();const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onResume();}if(e.key==='Tab'){const items=[...root.querySelectorAll('button,input')],a=items[0],b=items.at(-1);if(e.shiftKey&&e.target===a){e.preventDefault();b.focus();}else if(!e.shiftKey&&e.target===b){e.preventDefault();a.focus();}}};root.addEventListener('keydown',key);return {root,destroy(){root.removeEventListener('keydown',key);root.remove();}};
}
