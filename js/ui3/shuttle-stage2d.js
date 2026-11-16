import {node,shuttleIcon,copyText} from './shuttle-ladder.js';
import {setUiText,uiPlain} from '../shared/ui_text.js';
import {flightAt} from '../shared/shuttle_flight.js';
// Same controller.next/press/tick as the 3D court; this renderer never judges.
export function createShuttleStage2d(host,{level,select,skin,lang='vi'}={}) {
 const root=node('div',undefined,'shuttle-stage2d act-life-stage act-life-shuttle-stage');root.dataset.sharedEngine='shuttle_sim';
 if(skin?.css)for(const [key,value] of Object.entries(skin.css))if(key.startsWith('--'))root.style.setProperty(key,value);
 const track=node('div',undefined,'act-life-shuttle-track');root.append(track);
 const receivers=Number(level)>=7?['my','tung','na']:['my'],dots=[];
 for(let i=0;i<receivers.length;i++){const n=node('button',undefined,'shuttle-receiver act-life-seat-wrap');n.type='button';n.dataset.aim=i;n.setAttribute('aria-label',uiPlain(copyText(receivers[i],undefined,lang)));const dot=node('span',undefined,'act-life-seat'),name=node('span',copyText(receivers[i],undefined,lang),'act-life-seat-label');dot.append(shuttleIcon('inside',22));n.append(dot,name);n.onclick=e=>{e.stopPropagation();select(i);};n.style.left=receivers.length===1?'50%':(18+i*32)+'%';n.style.top=receivers.length===1?'20%':(i===1?'12%':'31%');root.append(n);dots.push(n);}
 const you=node('span',undefined,'shuttle-you act-life-seat-wrap');you.style.left='50%';you.style.top='77%';const dot=node('span',undefined,'act-life-seat is-you');dot.append(shuttleIcon('inside'));you.append(dot,node('span',copyText('you',undefined,lang),'act-life-seat-label'));root.append(you);
 const ball=node('div',undefined,'act-life-shuttle');ball.append(shuttleIcon());const ring=node('div',undefined,'act-life-ring'),target=node('div',undefined,'shuttle-2d-target'),glyph=node('span'),bar=node('div',undefined,'shuttle-2d-bar');const needle=node('span',undefined,'shuttle-heel-needle');target.append(glyph,needle);root.append(ball,ring,target,bar,node('small',copyText('layer0',undefined,lang),'shuttle-2d-caption'));host.append(root);
 let lastKind='';
 return {root,dots,
  update(s,f,t,aim,settings={}) {root.dataset.reduced=String(settings.reducedMotion);for(let i=0;i<dots.length;i++){dots[i].classList.toggle('selected',i===aim);dots[i].classList.toggle('called',i===f?.calledReceiver);}
   if(!f){ball.hidden=ring.hidden=target.hidden=true;return;}ball.hidden=ring.hidden=target.hidden=false;const phase=Math.max(0,Math.min(1,(t-f.at)/f.T)),landing={x:50+f.landing.xMm/50,y:72+f.landing.zMm/60};
   const p=flightAt({from:{x:0,y:f.beat===2?.9:.5,z:0},to:{x:f.landing.xMm/1000,y:f.landing.yMm/1000,z:1},T:f.T,wind:{x:f.wind.xMm/1000,z:0}},Math.max(0,t-f.at));
   ball.style.left=(50+p.x*20)+'%';ball.style.top=(24+phase*48-p.y*9)+'%';ring.style.left=target.style.left=landing.x+'%';ring.style.top=target.style.top=landing.y+'%';ring.style.setProperty('--ring-scale',1+(1-phase)*1.96);bar.style.setProperty('--phase',phase);target.dataset.kind=root.dataset.kind=f.kind;const sweep=Math.max(1,f.heelSweepMs||f.T),needlePhase=Math.max(0,Math.min(1,(t-f.due+sweep)/sweep));target.style.setProperty('--needle-angle',(-60+120*needlePhase)+'deg');
   if(lastKind!==f.kind){glyph.replaceChildren(shuttleIcon(f.kind,28));lastKind=f.kind;}
  },destroy(){root.remove();}};
}
