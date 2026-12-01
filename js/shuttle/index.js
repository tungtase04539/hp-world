import {registry} from './registry.js';
import {createSoloShuttle} from './solo_store.js';
import {createShuttleController} from './controller.js';
import {shuttleFailure} from './errors.js';
import {install as installB} from './ext_b.js';
import {install as installC} from './ext_c.js';
import {createI1ClientPorts} from '../v2/integration/ports.js';
import {mountLadder,copyText,node,button} from '../ui3/shuttle-ladder.js';
import {uiPlain} from '../shared/ui_text.js';
import {openActivity} from '../phone/activities.js';
import {closeActivity} from '../ui3/activity-overlay.js';
import {setDestination} from '../map2/index.js';
import {on} from '../gamehooks.js';
const defaultSettings=()=>({assist:false,offsetMs:0,reducedMotion:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true});
const TAB_COPY={ladder:{vi:'Bậc thang',en:'Ladder'},free:{vi:'Tự do',en:'Free play'}};
let current=null;
export function getShuttle(){return current;}
export function initShuttle(ctx) {
 if(ctx.shuttle)return ctx.shuttle;
 if(!document.getElementById('shuttle-style')){const link=document.createElement('link');link.id='shuttle-style';link.rel='stylesheet';link.href=new URL('../../css/ui3/shuttle.css',import.meta.url).href;document.head.append(link);}
 const solo=createSoloShuttle(),settings=defaultSettings();try{const s=JSON.parse(localStorage.getItem('hp3d.shuttle.settings'));if(s){settings.assist=s.assist===true;settings.offsetMs=Math.max(-80,Math.min(80,Math.round(s.offsetMs)||0));settings.reducedMotion=s.reducedMotion===true||settings.reducedMotion;}}catch{}
 const saveSettings=()=>{try{localStorage.setItem('hp3d.shuttle.settings',JSON.stringify(settings));}catch{}};
 let ports=null,net=null,view=null,mountTicket=0,refreshCard=null;
 const ineligible=new Set();
 async function command(body) {
  if(!ctx.net?.online){ports?.dispose();ports=null;net=null;return solo.command(body);}
  // PUBFIX1: online mode precedes READY. Only an ACTIVE gameplay session can answer eligibility.
  if(ctx.net.conn!=='live')return {ok:false,error:'offline',code:'offline',status:503};
  if(net!==ctx.net||!ports?.current()){ports?.dispose();net=ctx.net;ports=createI1ClientPorts(ctx);}
  const requestPorts=ports,account=requestPorts.account??net;
  if(ineligible.has(account))return {ok:false,error:'not_eligible',code:'not_eligible',status:403};
  const reply=await requestPorts.request({method:'POST',path:'/v1/shuttle',body});
  // Keep the account refusal across reconnects, but never adopt a stale reply
  // from a replaced account/transport. Other failures remain retryable.
  if(reply.status===403&&reply.error==='not_eligible'&&ports===requestPorts&&requestPorts.current()&&ctx.net.conn==='live')ineligible.add(account);
  return reply.ok?reply.data:{ok:false,error:reply.error,code:reply.error,status:reply.status};
 }
 async function getProgress() {const p=await command({action:'state'});if(p.ok)registry.events.dispatchEvent(new CustomEvent('progress',{detail:p}));return p;}
 registry.bindProgress(getProgress);
 let wasLive=ctx.net?.conn==='live';
 const offReady=on('frame',()=>{const live=!!ctx.net?.online&&ctx.net.conn==='live';if(live&&!wasLive)void getProgress().then(p=>refreshCard?.(p));wasLive=live;});
 const controller=createShuttleController(ctx,{registry,command,getProgress,open:level=>api.open('shuttle-opera',level?{level}:undefined),settings,saveSettings});
 const api={registry,controller,settings,command,getProgress,soloStore:solo,open(pointId='shuttle-opera',params={}){return openActivity('activities',{...params,point:pointId});},
  circleCount:()=>ctx.life?.states.get('shuttle-opera')?.players||0,
  mountCard(host,phone,params){const ticket=++mountTicket;let dead=false;const render=p=>{if(dead||ticket!==mountTicket)return;view?.destroy?.();if(!p?.ok){const lang=phone?.lang||'vi',failure=p&&shuttleFailure(p,lang),panel=node('section',undefined,'shuttle-kit shuttle-progress');panel.setAttribute('aria-live','polite');panel.append(node('p',failure?failure.text:copyText('loading',undefined,lang)));if(failure?.retryable)panel.append(button(copyText('tryAgain',undefined,lang),()=>{render(null);void getProgress().then(render);},'primary'));host.replaceChildren(panel);view={destroy:()=>panel.remove()};return;}view=mountLadder(host,phone,{registry,progress:p,selected:params?.level,api,start:level=>controller.start(level),openCircle:()=>openActivity('activities',{point:'shuttle-opera',view:'circle'}),directions:()=>{setDestination({x:-9,z:102,id:'shuttle-opera',kind:'activity',label:uiPlain(copyText('title')),guide:true});closeActivity();},close:()=>phone?.close?.()});};refreshCard=render;render(ctx.net?.online?null:solo.getProgress());void getProgress().then(render);return {destroy(){dead=true;if(ticket===mountTicket){refreshCard=null;mountTicket++;view?.destroy?.();view=null;}}};},
  start:level=>controller.start(level),get active(){return controller.active;},destroy(){offReady();refreshCard=null;controller.destroy();ports?.dispose();view?.destroy?.();}};
 ctx.shuttle=api;current=api;
 registry.registerTab({id:'ladder',order:1,...TAB_COPY.ladder,mount(){}});registry.registerTab({id:'free',order:2,...TAB_COPY.free,mount(){}});
 installB(api);installC(api);return api;
}
