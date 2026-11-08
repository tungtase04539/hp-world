// Only identity, deterministic time/funds and lost transport responses are QA.
// DOM, registry, localisation, wallet, SoloStore and Fleet transitions are shipped.
import {mount} from '/js/phone/fleet.js';
import {createV2Registry} from '/js/v2/registry.js';
import {initPhone,registerPhoneApp,openPhone,closePhone} from '/js/phone/registry.js';
import {createLocalSoloStore} from '/js/v2/solo/store.js';
import {createSoloWallet,applyInternal} from '/js/v2/solo/wallet.js';
import {createSoloFleet} from '/js/v2/solo/fleet.js';
import {setLang} from '/js/i18n.js';
const params=new URLSearchParams(location.search),lang=params.get('lang')==='en'?'en':'vi',shell=params.get('shell')==='1';
document.documentElement.lang=lang;setLang(lang);hp3dTheme.setMode(params.get('theme')==='night'?'night':'day');hp3dTheme.setSolid(true);
const registry=createV2Registry();registry.init({v2:{search:location.search}});
const v2={getV2Enabled:()=>registry.enabled(),solo:registry.solo};
const tables=Object.fromEntries(await Promise.all(['economy','fleet','shops','jobs'].map(async name=>{
 const response=await fetch(`/content/v2/${name}.json`);if(!response.ok)throw Error(`${name}: ${response.status}`);return [name,await response.json()];
})));
let at=Date.UTC(2026,10,5,0),seq=0,ambiguous=false,lastRequest,dispose;
const store=createLocalSoloStore({storage:localStorage}),wallet=createSoloWallet({store,tables,now:()=>at});
const seeded=applyInternal(wallet,{kind:'solo_merge',key:'merge:nx08-phone',balance:50000000,pendingCredit:0,inputs:[]});if(!seeded.ok)throw Error(seeded.code);
const fleet=createSoloFleet({store,wallet,tables,now:()=>at,transportLevel:()=>10});
if(shell){
 const step=(action,extra={})=>{const r=fleet.transact({requestId:`nx08-seed-${++seq}`,action,...extra});if(!r.ok)throw Error(r.code);};
 step('licence');step('level_up');step('buy',{kind:'motorbike'});step('assign',{vehicleId:'vehicle.1',slot:1});step('driver_hire',{vehicleId:'vehicle.1'});
 step('buy',{kind:'car'});step('assign',{vehicleId:'vehicle.2',slot:2});step('buy',{kind:'small_truck'});at+=12*3600000;
}
registry.registerSolo('fleet',{store,state:()=>fleet.state(),transact(body){lastRequest=structuredClone(body);const result=fleet.transact(body);if(ambiguous&&result.ok){ambiguous=false;throw Error('QA: committed response lost');}return result;}});
const game={v2,tables,tier:0,isTouch:()=>shell,pState:{},net:{online:false}};
if(shell){
 document.body.classList.add('touch');initPhone({game});
 registerPhoneApp({id:'fleet',solo:true,title:{vi:'Đội xe',en:'Fleet'},icon:'car',mount(host,ctx){dispose=mount(host,ctx);},unmount(){dispose?.();dispose=null;}});openPhone('fleet');
}else{
 document.body.classList.add('direct');
 const phone=document.createElement('section');phone.id='phone';phone.setAttribute('aria-label',lang==='vi'?'Đội xe QA':'Fleet QA');
 phone.innerHTML='<div class="phoneShell"><header class="phoneAppHeader"><div class="phoneHeading"><h1 id="phoneTitle"></h1></div></header><main id="phoneScreen"></main></div>';
 document.body.append(phone);document.getElementById('phoneTitle').textContent=lang==='vi'?'Đội xe':'Fleet';
 dispose=mount(document.getElementById('phoneScreen'),{lang,solo:true,shell:{},game});await dispose.ready;
}
window.g9Phone={fleet,store,wallet,game,dispose:()=>shell?closePhone():dispose?.(),advance:ms=>{at+=ms;},state:()=>fleet.state(),
 open:()=>openPhone('fleet'),close:closePhone,loseNextResponse:()=>{ambiguous=true;},lastRequest:()=>lastRequest};
