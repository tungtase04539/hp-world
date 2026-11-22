import * as THREE from 'three';
import {bindShuttleGear,shuttleOffer,shuttleUnlock} from './shared/shuttle_skins.js';
import {on,addInteraction,addPose} from './gamehooks.js';
import {openPhone,closePhone,notify} from './phone/registry.js';
import {registerActivityApp as registerPhoneApp,openActivity} from './phone/activities.js';
import {closeActivity,bindActivityInput,activityIsOpen} from './ui3/activity-overlay.js';
import {addPoint,setDestination,registerLayer,unregisterLayer,map2State} from './map2/index.js';
import {FISH,GEAR,KITES,RODS,BAITS,ownsGear,gearKind,gearOffer,atGearShop,nearestGearShops,gearStallsPreview,GEAR_STALLS_LIVE,gearShops,FISH_DAILY_CAP,FISHING_SPOTS,KITE_FIELDS,CHECKINS,MARKET,near,life2Now,castPhase,kiteWeatherOk,biteDelayMs,pickFish} from './shared/life2.js';
import {lang} from './i18n.js';
import {soloLifeWalletRef} from './life_solo.js';
import {createSoloFundsWallet,readSoloFunds} from './interior/solo-shop.js';
import {TIER} from './device.js';
import {PUBLIC_SOLO_SITE} from './site_mode.js';
import {mountGearBag} from './hobby/gear_bag.js';
import {NIGHT_U} from './daynight.js';
import {nearbyCast} from './cast/nearby.js';
import {makeHumanoid} from './character.js';
import {waterLevelAt} from './terrain.js';
import {event as audioEvent} from './audio.js';
import {icon as ui3Icon} from './ui3/icon.js';
import {createHobbySound} from './life2_sound.js';
import NAMETAGS from '../content/v2/ui/nametags.json' with {type:'json'};
import {contentTable,contentText,uiFormat,drawUiText} from './shared/ui_text.js';
const SAVE='hp3d.life2.solo.v1';
const local=()=>{try{return JSON.parse(localStorage.getItem(SAVE)||'null')||{coins:40000,items:{},stamps:[],daily:{day:'',earned:0}};}catch{return {coins:40000,items:{},stamps:[],daily:{day:'',earned:0}};}};
const write=s=>{try{localStorage.setItem(SAVE,JSON.stringify(s));}catch{}};
const vnDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
const box=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(host,label,fn,options)=>{const e=box('button',label,'pc-btn');e.type='button';bindActivityInput(e,fn,options);host.append(e);return e;};
export function initLife2(game){
 const style=document.createElement('link');style.rel='stylesheet';style.href='css/ui3/act-hobby.css';document.head.append(style);
 for(const p of CHECKINS)addPoint({id:'life2_'+p.id,label:(lang==='en'?p.en:p.vi),icon:'camera',x:p.x,z:p.z,layer:'collectibles'});
 let state=local(),online=false,serverState=null,active=null,cast=null,windLine=12,flyingLine=5,kiteId=null,kiteField=null,root=null,notice=null,remote=[],lastLocationKey='',overlayContext=null;
 // Capture legacy status before the one-time gear step; a late wallet is supported across reloads.
 let existed=false;try{existed=localStorage.getItem(SAVE)!==null;}catch{}
 const legacy=existed&&(state.coinsMerged!==true||Number.isSafeInteger(state.coins)&&state.coins>0);
 state.items||={};state.stamps||=[];state.daily||={day:'',earned:0};
 if(state.gearV!==2){if(Number(state.items.life2_rod)>0&&!state.items.life2_rod_son)state.items.life2_rod_son=1;state.gearV=2;}
 if(legacy||state.coinsMergePending===true){state.coinsMergePending=true;delete state.coinsMerged;}
 else{state.coins=0;state.coinsMerged=true;}
 write(state);
 const stallsLive=GEAR_STALLS_LIVE||(!game.net?.online&&gearStallsPreview(globalThis.location?.search,{hostname:globalThis.location?.hostname,publicBuild:PUBLIC_SOLO_SITE}));
 const shopOptions=()=>({stallsLive,cityx:false});
 const liveGearShops=gearShops(shopOptions());
 let stallWorld=null,stallLoad=null,stallMapLabel='',equipAccount=null,onlineEquip=null,hydratedEquipAccount=null,gearView=null,viewParams={},gearHint=null,hintLoad=null,soloFundsWallet=null;
 function mergeCoins(){
  let wallet=soloLifeWalletRef()||soloFundsWallet;
  if(!wallet){try{wallet=soloFundsWallet=createSoloFundsWallet();}catch{return null;}}
  if(state.coinsMerged)return wallet;
  const coins=state.coins;
  if(Number.isSafeInteger(coins)&&coins>=1&&coins<=2000000000){
   const transferred=readSoloFunds().life2Receipts||{};
   for(let left=coins,n=0;left>0;n++){
    const chunk=Math.min(1500000,left),key='life2:coins-merge:v1:'+n,receipt=transferred[key];
    if(!(receipt?.amount===chunk&&receipt.kind==='life2_merge'&&receipt.direction===1)&&!wallet.credit(key,chunk,'life2_merge')?.ok)return wallet;
    left-=chunk;
   }
  }
  state.coins=0;state.coinsMerged=true;delete state.coinsMergePending;write(state);return wallet;
 }
 const balance=()=>current()?null:mergeCoins()?.balance()??state.coins;
 let lineReadout=null,lineSlider=null,shownLine=null,shownWind=null,renderedHobby='';
 let holdingKite=false,message='',commandError=null,rttEstimate=NaN;
 const hobbySound=createHobbySound();
 let fishWorld=null,fishLoad=null,fishRemote=null,remoteLoad=null,kiteProvider=null,destroyed=false,nearbyCasts=[];
 const activeSpot=s=>s.zone==='core'||s.zone==='cityx'&&!!game.world?.cityx;
 const activeFish=()=>FISHING_SPOTS.filter(activeSpot);
 const nearestFish=()=>activeFish().sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z))[0];
 const releaseHold=()=>{holdingKite=false;};
 const releaseKey=event=>{if([' ','Enter'].includes(event.key))releaseHold();};
 window.addEventListener('keyup',releaseKey);
 window.addEventListener('pointerup',releaseHold);window.addEventListener('pointercancel',releaseHold);window.addEventListener('blur',releaseHold);
 const pendingKey='hp3d.life2.pending.v1';let pending=null;try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch{}
 const remember=()=>{try{if(pending)sessionStorage.setItem(pendingKey,JSON.stringify(pending));else sessionStorage.removeItem(pendingKey);}catch{}};
 const p=()=>game.pState.pos,day=()=>game.dayNight?.hours??9,wind=()=>game.weather?.current?.wind??0;
 const current=()=>!!game.net?.online;
 const now=()=>life2Now(game.net,current());
 const tr=(vi,en)=>lang==='en'?en:vi;
 const name=x=>lang==='en'&&x.en?x.en:x.vi;
 const fishingDestination=spot=>({x:spot.x,z:spot.z,id:spot.id,label:name(spot),kind:tr('Câu cá','Fishing')});
 const money=n=>n.toLocaleString(lang==='en'?'en-US':'vi-VN')+tr(' đ',' ₫');
 const canFly=()=>kiteWeatherOk(day(),wind(),game.weather?.current?.precipitation??0);
 function refreshStallLayer(){
  if(!stallsLive)return;
  const label=tr('Đồ câu & diều','Fishing & kites');if(label===stallMapLabel)return;stallMapLabel=label;
  registerLayer('gearshop',{label,draw({ctx,project}){ctx.save();ctx.fillStyle='#27847F';for(const shop of liveGearShops){const [x,y]=project(shop.x,shop.z);ctx.beginPath();ctx.arc(x,y-4,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(x-3,y-1);ctx.lineTo(x,y+5);ctx.lineTo(x+3,y-1);ctx.fill();}ctx.restore();}});
 }
 refreshStallLayer();
 if(stallsLive)stallLoad=import('./hobby/gear_stall.js').then(m=>{if(!destroyed)stallWorld=m.createGearStalls(game,gearShops(shopOptions()).filter(shop=>!shop.market),{tier:TIER});});
 // Map images are loaded once. Layer contents refresh only on language/cityx changes.
 const fishingPins={};for(const theme of ['day','night'])for(const size of [24,48]){const img=document.createElement('img');img.src='assets/uikit/activities/pins/pin-cau-ca-'+theme+'-'+size+'.svg';fishingPins[theme+size]=img;}
 let mapCityx=!!game.world?.cityx,mapFish=[],mapClusters=[],mapLabel='';
 function drawFishing({ctx,width,height,project,metres,large}){
  const clustered=metres>1500,list=clustered?mapClusters:mapFish,size=large?24:16,img=fishingPins[(NIGHT_U.value>.5?'night':'day')+(large?48:24)];if(!img.complete||!img.naturalWidth)return;
  ctx.save();for(const spot of list){const [x,y]=project(spot.x,spot.z);if(x<-size||x>width+size||y<0||y>height+size)continue;ctx.drawImage(img,x-size/2,y-size,size,size);
   if(clustered){const text=contentTable(NAMETAGS,'content/v2/ui/nametags.json');ctx.fillStyle=NIGHT_U.value>.5?'#13263A':'#FFF8EE';ctx.beginPath();ctx.arc(x+12,y-size+2,10,0,Math.PI*2);ctx.fill();ctx.fillStyle=NIGHT_U.value>.5?'#F2F6FA':'#2A1B17';ctx.font='600 12px "Be Vietnam Pro",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';drawUiText(ctx,uiFormat(contentText(text,'disc',lang),{d:spot.count}),x+12,y-size+2);}
  }ctx.restore();
 }
 function refreshFishingLayer(){mapCityx=!!game.world?.cityx;mapFish=activeFish();const groups=new Map();for(const s of mapFish){let g=groups.get(s.water);if(!g){g={x:0,z:0,count:0};groups.set(s.water,g);}g.x+=s.x;g.z+=s.z;g.count++;}mapClusters=[...groups.values()];for(const g of mapClusters){g.x/=g.count;g.z/=g.count;}const label=tr('Câu cá','Fishing');if(mapLabel!==label){mapLabel=label;registerLayer('fishing',{label,draw:drawFishing,enabled:typeof map2State==='undefined'||map2State.layers.fishing!==false});}if(typeof map2State!=='undefined')map2State.lastLargeFrame=0;}
 refreshFishingLayer();
 const languageObserver=new MutationObserver(()=>{for(const spot of CHECKINS)addPoint({id:'life2_'+spot.id,label:name(spot),icon:'camera',x:spot.x,z:spot.z,layer:'collectibles'});refreshFishingLayer();refreshStallLayer();render();});
 languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 // The bait HUD reads count every frame; avoid allocating an online find callback.
 const count=id=>{if(!current())return Number(state.items[id]||0);const items=serverState?.items;if(items)for(let i=0;i<items.length;i++)if(items[i].item_id===id)return Number(items[i].quantity||0);return 0;};
 let shuttleProgress=game.shuttle?.soloStore?.getProgress()||null,shuttleProgressAccount=null;
 const shuttleAccount=()=>current()?game.net.economyAccountId?.()||'':null;
 const shuttleProgressForAccount=()=>{const account=shuttleAccount();return account===null?game.shuttle?.soloStore?.getProgress()||(shuttleProgressAccount===null?shuttleProgress:null):shuttleProgressAccount===account?shuttleProgress:null;};
 const owns=id=>ownsGear(id,count(id),shuttleProgressForAccount());
 const defaults={rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay',shuttle:'life2_cau_do_pho'};
 function equipment(){
  if(!current()){if(!state.equip||!Object.isFrozen(state.equip))state.equip=Object.freeze({...defaults,...state.equip});return state.equip;}
  const account=game.net.economyAccountId?.()||'';
  if(equipAccount!==account||!onlineEquip){equipAccount=account;try{onlineEquip=JSON.parse(localStorage.getItem('hp3d.life2.equip.v1.'+account)||'null');}catch{}onlineEquip=Object.freeze({...defaults,...onlineEquip});}
  return onlineEquip;
 }
 function saveEquip(next){
  const value=Object.freeze({...next});if(current()){onlineEquip=value;try{localStorage.setItem('hp3d.life2.equip.v1.'+equipAccount,JSON.stringify(value));}catch{}}
  else{state.equip=value;saveLocal();}return value;
 }
 function validateEquip(){
  const before=equipment(),next={...before};let changed=false;
  for(const slot of ['rod','bait','kite','shuttle']){if(slot==='shuttle'&&!shuttleProgressForAccount()&&next[slot]==='life2_cau_anh_sao')continue;if(gearKind(next[slot])!==slot||!owns(next[slot])){next[slot]=defaults[slot];changed=true;}}
  return changed?saveEquip(next):before;
 }
 function setEquip(id){const slot=gearKind(id);if(!slot||!owns(id))return false;saveEquip({...equipment(),[slot]:id});renderedHobby='';render();return true;}
 function loadGearHint(){
  hintLoad||=import('./hobby/gear_hint.js').then(m=>{if(destroyed)return null;return gearHint=m.createGearHints(game,{count,owns,balance,bought:()=>state.gearBought||{},shopOptions,sessionActive:()=>!!fishWorld?.active()||!!kiteProvider?.active()||!!kiteId,openShop:(shop,item)=>openActivity('thu-vui',{leisure:'shop',shop:shop.id,item})});});return hintLoad;
 }
 function pauseHobby(hobby,event){if(hobby==='fish'&&(!['close','escape'].includes(event.reason)||event.casts<3)||hobby==='kite'&&(!['button','key','escape','stop','landed'].includes(event.reason)||event.seconds<60))return;void loadGearHint().then(h=>h?.pause(hobby,event));}
 const directions=id=>loadGearHint().then(h=>h?.directions(id));
 const stamps=()=>current()?serverState?.stamps||[]:state.stamps;
 game.life2={get stamps(){return [...stamps()];},count,owns,get equip(){return equipment();},setEquip,directions,kitePause:event=>pauseHobby('kite',event),
  progress(kind){return {...(state.progress?.[kind]||{})};},
  recordProgress(kind,patch){if(!/^[a-z][a-z0-9_]{0,31}$/.test(kind)||!patch||typeof patch!=='object')return;state.progress||={};state.progress[kind]={...(state.progress[kind]||{}),...patch};saveLocal();},
  useKite(provider){kiteProvider?.stop('unmount');if(kiteId)stopKite();kiteProvider=provider||null;clearGroup(kiteGroup);if(kiteProvider)kiteProvider.setRemote(current()?remote:[]);renderedHobby='';render();},
 };
 // Progress may arrive before the account's ACTGEAR inventory. Let its normal
 // hydration validate equipment; an empty/stale bag must not reset saved gear.
 const shuttleGearReady=()=>!current()||serverState&&hydratedEquipAccount===game.net.economyAccountId?.();
 const unbindShuttleGear=bindShuttleGear({game,count,owns,equip:equipment,setEquip,command,refresh,balance,shopOptions,directions,
  progress:shuttleProgressForAccount,setProgress(value){if(value?.ok!==false&&value){shuttleProgress=value;shuttleProgressAccount=shuttleAccount();if(shuttleGearReady())validateEquip();gearView?.render();}},
  async getProgress(){const account=shuttleAccount(),value=await game.shuttle?.getProgress();if(account===shuttleAccount()&&value?.ok!==false&&value){shuttleProgress=value;shuttleProgressAccount=account;if(shuttleGearReady())validateEquip();}return shuttleProgressForAccount();},
 });
 const issue=(text)=>{message=text;if(notice)notice.textContent=text;notify({app:'activities',title:text});};
 const nearest=(list,r)=>list.find(x=>near(p(),x,r));
 const saveLocal=()=>write(state);
 function rememberOwnedBaits(){
  let changed=false;
  for(const bait of BAITS){
   const stored=current()?serverState?.boughtBaits?.includes(bait.id)||serverState?.items?.some(row=>row.item_id===bait.id):Object.hasOwn(state.items,bait.id);
   if(!bait.default&&(stored||count(bait.id)>0)&&!state.gearBought?.[bait.id]){state.gearBought||={};state.gearBought[bait.id]=true;changed=true;}
  }
  if(changed)saveLocal();
 }
 if(!current()){rememberOwnedBaits();validateEquip();mergeCoins();}
 let fishWarmTimer=0,fishWarmIdle=false,nextFishWarmCheck=0;
 function loadFishWorld(){
  fishLoad||=import('./hobby/fish_world.js').then(async m=>{if(!destroyed){fishWorld=m.createFishWorld(game,{command,count,owns,equip:()=>equipment(),setEquip,directions,sessionEnded:event=>pauseHobby('fish',event),now,rtt:()=>current()?(Number.isFinite(rttEstimate)?rttEstimate:150):0,liveCast:()=>cast,endSession:()=>{if(!current())cast=null;},sound:hobbySound,message:()=>message,error:()=>commandError,progress:game.life2.progress,recordProgress:game.life2.recordProgress});}await fishWorld?.prewarm?.();return fishWorld;});
  return fishLoad;
 }
 async function prewarmFish(){fishWarmTimer=0;if(destroyed)return;try{await loadFishWorld();}catch{fishLoad=null;}}
 function warmNearbyFish(){
  if(fishLoad||fishWarmTimer||destroyed||performance.now()<nextFishWarmCheck)return;
  nextFishWarmCheck=performance.now()+500;
  for(const spot of FISHING_SPOTS)if(activeSpot(spot)&&Math.hypot(p().x-spot.x,p().z-spot.z)<=30){
   fishWarmIdle=typeof globalThis.requestIdleCallback==='function';fishWarmTimer=fishWarmIdle?globalThis.requestIdleCallback(prewarmFish,{timeout:1500}):setTimeout(prewarmFish,0);break;
  }
 }
 async function startFish(spot,radius=3){
  if(destroyed||!spot||!activeSpot(spot)||!near(p(),spot,radius)||game.pState.mounted)return;
  document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:spot.id}}));game.releaseKeys?.();if(kiteId)stopKite();if(kiteProvider?.active())kiteProvider.stop('fish');
  if(current())await refresh();
  try{const world=await loadFishWorld();if(!destroyed&&activeSpot(spot)&&near(p(),spot,radius)){if(!near(p(),spot,3)){p().x=spot.x;p().z=spot.z;}world?.start(spot);}}catch{fishLoad=null;issue(tr('Chưa lấy được cần · thử lại nhé','Could not take out the rod · try again'));}
 }
 function syncRemote(data){
  remote=data?.nearbyKites||[];nearbyCasts=data?.nearbyCasts||[];kiteProvider?.setRemote(remote);fishRemote?.setRemote(nearbyCasts);
  if(nearbyCasts.length&&!fishRemote&&!remoteLoad)remoteLoad=import('./hobby/fish_remote.js').then(m=>{if(!destroyed){fishRemote=m.createFishRemote(game);fishRemote.setRemote(nearbyCasts);}}).catch(()=>{remoteLoad=null;});
 }

 async function refresh(){online=!!game.net?.online;if(!online){serverState=null;hydratedEquipAccount=null;syncRemote(null);render();return;}const r=await game.net.life2();if(r.ok){serverState=r.data;rememberOwnedBaits();if(hydratedEquipAccount!==game.net.economyAccountId?.()){validateEquip();hydratedEquipAccount=game.net.economyAccountId?.();}syncRemote(r.data);const c=r.data.cast;if(c&&(!Number.isFinite(now())||Date.parse(c.expires_at)>now())){cast={spotId:c.spot_id,castAt:c.cast_at,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;render();}}
 async function command(action,item,extra={}){
  commandError=null;
  if(action==='cast'){
   const previous=equipment(),bait=BAITS.find(row=>row.id===previous.bait);
   if(bait&&!bait.default&&!count(bait.id)){saveEquip({...previous,bait:'life2_bait_cam'});const text=tr('Hết {name} · dùng Mồi cám','Out of {name} · bran bait').replace('{name}',name(bait));issue(text);game.ui?.toast?.(text);}
   const equipped=validateEquip();extra={rod:equipped.rod,bait:equipped.bait,...extra};
  }
  const sound=()=>{if(action==='stamp')hobbySound.play('stamp');else if(action==='sell')void audioEvent('wallet.credit');};
  if(current()){
   const accountId=game.net.economyAccountId?.();if(!accountId)return issue(tr('Đợi đăng nhập xong đã nhá.','Wait for sign-in to finish.')),null;
   if(pending?.accountId!==accountId)pending=null;
   if(pending&&(pending.body.action!==action||pending.body.item!==item))return issue(tr('Giao dịch chờ, bấm Thử lại.','Pending transaction. Tap Retry.')),null;
   if(!pending){pending={accountId,body:{action,item,requestId:crypto.randomUUID(),...extra}};remember();}
   const sentAt=performance.now(),r=await game.net.life2(pending.body,accountId);rttEstimate=Math.max(0,performance.now()-sentAt);if(!r.ok){commandError=r.error;if(r.status&&r.status<500){pending=null;remember();}issue(({stars_required:tr('Cần thêm sao đá cầu','Need more shuttle stars'),insufficient_funds:tr('Chưa đủ tiền trong túi.','Not enough money.'),market_required:tr('Lại gần sạp để mua.','Get closer to a stall.'),riverbank_required:tr('Ra đúng bờ kè mới câu được.','Go to the riverbank to fish.'),gear_required:tr('Chưa có món này.','You don’t own this yet.'),daily_cap:tr('Hôm nay bán đủ rồi.','Daily sales limit reached.'),position_unavailable:tr('Đứng yên trên bờ một lát nhé.','Stand still on the bank.')})[r.error]||tr(`Chưa xong: ${r.error}`,`Could not complete: ${r.error}`));return null;}
   pending=null;remember();
   if(action==='buy'){state.gearBought||={};state.gearBought[item]=true;saveLocal();}
   sound();
   await refresh();if(['stamp','cast'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&r.data?.caught)game.resident?.signal('life:activity');return r.data;
  }
  const wallet=mergeCoins(),requestId=extra.requestId||crypto.randomUUID();
  if(['buy','sell'].includes(action)&&state.gearReceipts?.[requestId]){const receipt=state.gearReceipts[requestId];return receipt.action===action&&receipt.item===item?receipt:null;}
  const today=vnDay();if(state.daily.day!==today)state.daily={day:today,earned:0};
  let out={action,item};
  if(action==='buy'){
   const shuttle=gearKind(item)==='shuttle';
   if(shuttle?!near(p(),MARKET,60):!atGearShop(p(),shopOptions()))return issue(shuttle?tr('Cầu chỉ bán ở Chợ Sắt','Shuttles are sold at Chợ Sắt'):tr('Lại gần sạp để mua.','Get closer to a stall.')),null;
   const offer=shuttle?shuttleOffer(item):gearOffer(item);
   if(!offer)return issue(tr('Món này có sẵn.','This item is included.')),null;
   if(shuttle&&!shuttleUnlock(item,game.shuttle?.soloStore?.getProgress()||{levels:[],totalStars:0}).ok)return issue(tr('Cần thêm sao đá cầu','Need more shuttle stars')),null;
   if(gearKind(item)!=='bait'&&owns(item))return issue(tr('Có món này rồi.','You already own this.')),null;
   const quantity=offer.pack||1;if(count(item)+quantity>1000)return issue(tr('Túi đã đầy.','Your bag is full.')),null;
   if(wallet){if(!wallet.debit('life2:buy:'+requestId,offer.price,'life2_buy')?.ok)return issue(tr('Chưa đủ tiền trong túi.','Not enough money.')),null;}
   else{if(state.coins<offer.price)return issue(tr('Chưa đủ tiền trong túi.','Not enough money.')),null;state.coins-=offer.price;}
   state.items[item]=(state.items[item]||0)+quantity;
   state.gearBought||={};state.gearBought[item]=true;
  }else if(action==='cast'){
   if(gearKind(extra.rod)!=='rod'||gearKind(extra.bait)!=='bait'||!owns(extra.rod)||!owns(extra.bait))return issue(tr('Chưa có món này.','You don’t own this yet.')),null;
   const spot=FISHING_SPOTS.find(s=>s.id===item);if(!spot||!activeSpot(spot)||!near(p(),spot,3))return issue(tr('Ra đúng bờ kè mới câu được.','Go to the riverbank to fish.')),null;
   if(cast&&Date.parse(cast.expiresAt)>now())return issue(tr('Phao còn trên nước đấy.','Your float is still in the water.')),null;
   const at=Date.now(),biteAt=at+biteDelayMs(n=>Math.floor(Math.random()*n),{hour:day(),kind:spot.kind,baitId:extra.bait});if(extra.bait!=='life2_bait_cam')state.items[extra.bait]--;out={...out,castAt:new Date(at).toISOString(),biteAt:new Date(biteAt).toISOString(),expiresAt:new Date(biteAt+2800).toISOString()};cast={...out,spotId:item,baitId:extra.bait};
  }else if(action==='reel'){
   const spot=FISHING_SPOTS.find(s=>s.id===item),caught=!!(cast&&cast.spotId===item&&spot&&activeSpot(spot)&&near(p(),spot,3)&&Date.now()>=Date.parse(cast.biteAt)&&Date.now()<=Date.parse(cast.expiresAt));
   out={...out,caught};if(caught){const fish=pickFish(n=>Math.floor(Math.random()*n),spot.kind,cast.baitId);state.items[fish.id]=(state.items[fish.id]||0)+1;out.fishId=fish.id;}cast=null;
  }else if(action==='sell'){
   const fish=FISH.find(f=>f.id===item);
   if(!nearest([MARKET],60))return issue(tr('Ra chợ mới bán được.','Go to the market to sell.')),null;
   if(!fish||!count(item))return issue(tr('Chưa có cá để bán.','No fish to sell.')),null;
   if(state.daily.earned+fish.price>FISH_DAILY_CAP)return issue(tr('Hôm nay bán đủ rồi.','Daily sales limit reached.')),null;
   if(wallet){if(!wallet.credit('life2:sell:'+requestId,fish.price,'life2_sell')?.ok)return null;}else state.coins+=fish.price;state.items[item]--;state.daily.earned+=fish.price;out.earned=fish.price;
  }else if(action==='stamp'){
   const spot=CHECKINS.find(x=>x.id===item);if(!spot||!near(p(),spot,12)||spot.night&&day()>=6&&day()<18)return issue(tr('Đứng đúng chỗ, đúng giờ nhé.','Right place, right time.')),null;
   if(!state.stamps.includes(item))state.stamps.push(item);
  }else if(action==='kite'){if(!KITES.some(row=>row.id===extra.kiteId)||!owns(extra.kiteId))return null;return out;}
  if(['buy','sell'].includes(action)){state.gearReceipts||={};state.gearReceipts[requestId]=out;}
  sound();saveLocal();render();if(['stamp','cast'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&out.caught)game.resident?.signal('life:activity');return out;
 }
 const kiteGroup=new THREE.Group();kiteGroup.name='life2_kites';game.scene.add(kiteGroup);
 // The kite companion stands on a raised grass bed over the square's paving.
 function companionGround(x,z){
   const floor=game.world?.footSurfaceY?.(x,z,game.surfaceY(x,z))??game.surfaceY(x,z);
   if(!game.scene?.isScene)return floor;
   const lawns=game.scene.getObjectsByProperty('name','garden_lawn');
   for(const lawn of lawns)lawn.updateWorldMatrix(true,false);
   const ray=new THREE.Raycaster(new THREE.Vector3(x,floor+.35,z),new THREE.Vector3(0,-1,0),0,.36);
   const hit=ray.intersectObjects(lawns,false)[0];
   return hit?Math.max(floor,hit.point.y):floor;
 }
 const company=[
  {site:KITE_FIELDS[0],dx:7,dz:1,shirt:0xd1684a,kind:'kite'},
 ].map(spec=>{const rig=makeHumanoid({shirt:spec.shirt,shorts:0x343d4d,hat:'cap'});const x=spec.site.x+spec.dx,z=spec.site.z+spec.dz;rig.group.position.set(x,companionGround(x,z),z);rig.group.rotation.y=spec.kind==='fish'?.2:1.1;rig.armL.rotation.x=-.65;rig.armR.rotation.x=-.9;rig.foreL.rotation.x=-.4;rig.foreR.rotation.x=-.25;rig.group.visible=false;game.scene.add(rig.group);const resident=game.scene?.isScene?nearbyCast(rig.group,'P12',game.tier??TIER,{standIn:rig.mesh}):null;return {...spec,rig,x,z,resident};});
 const kiteCompanion=company[0];
 let companionKite=null,companionString=null,kiteParts=null,buildingCompanion=false;
 function updateCompanionKite(distance,time){
   if(distance>55||!kiteCompanion.resident?.loaded){if(companionKite){companionKite.mesh.visible=false;companionString.line.visible=false;}return;}
   if(!companionKite){
     if(!buildingCompanion){buildingCompanion=true;import('./hobby/kite_mesh.js').then(async kit=>{
       const kite=await kit.createKiteMesh('life2_kite_sao',game.tier??TIER);
       if(destroyed){kite.geometry.dispose();kite.material.dispose();kite.map.dispose();return;}
       kiteParts=kit;companionKite=kite;companionString=kit.createKiteString();kiteCompanion.rig.group.add(kite.mesh,companionString.line);
       kite.mesh.scale.setScalar(.6);kite.mesh.rotation.set(-.15,-.35,.12);
     }).catch(()=>{buildingCompanion=false;});}
     return;
   }
   const group=kiteCompanion.rig.group,hand=kiteCompanion.resident.group.getObjectByName('RightHand');
   if(!hand)return;
   companionKite.mesh.visible=companionString.line.visible=true;
   const tip=companionKite.mesh.position;tip.set(-1.1+.13*Math.sin(time),2.7+.10*Math.sin(time*.8),-1.35);
   const palm=group.worldToLocal(hand.getWorldPosition(companionPalm));
   kiteParts.updateKiteString(companionString.points,0,palm,tip.x,tip.y,tip.z,3,.7);
   companionString.line.geometry.attributes.position.needsUpdate=true;
 }
 const companionPalm=new THREE.Vector3();
 function line(group,a,b,color){const geo=new THREE.BufferGeometry().setFromPoints([a,b]),mat=new THREE.LineBasicMaterial({color});const obj=new THREE.Line(geo,mat);group.add(obj);return obj;}
 function clearGroup(group){for(const child of [...group.children]){child.geometry?.dispose();child.material?.dispose?.();group.remove(child);}}
 function paintKites(){if(kiteProvider)return;clearGroup(kiteGroup);const list=[];
  if(kiteId)list.push({kite_id:kiteId,x:p().x,z:p().z,line:flyingLine,own:true});for(const r of remote)if(Math.hypot(r.x-p().x,r.z-p().z)<220)list.push(r);
  for(const k of list){const item=KITES.find(i=>i.id===k.kite_id);if(!item)continue;const breeze=Math.max(.05,wind()),y=game.surfaceY(k.x,k.z)+1.7,h=k.line*(.35+.45*breeze),wx=breeze*k.line*.32+Math.sin(performance.now()*.002+k.x)*.5;
   const shape=new THREE.Shape();
   if(item.id==='life2_kite_sao'){for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.38:.95,x=Math.cos(a)*r,v=Math.sin(a)*r;if(i)shape.lineTo(x,v);else shape.moveTo(x,v);}shape.closePath();}
   else if(item.id==='life2_kite_song'){shape.moveTo(0,.95);shape.quadraticCurveTo(-.9,.7,-.6,.15);shape.quadraticCurveTo(-.45,-.2,0,-.35);shape.quadraticCurveTo(.45,-.2,.6,.15);shape.quadraticCurveTo(.9,.7,0,.95);}
   else {shape.moveTo(0,.8);shape.lineTo(-1.15,.2);shape.lineTo(-.6,-.15);shape.lineTo(0,-.35);shape.lineTo(.6,-.15);shape.lineTo(1.15,.2);shape.closePath();}
   const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:item.color,side:THREE.DoubleSide}));mesh.position.set(k.x+wx,y+h,k.z+2);kiteGroup.add(mesh);
   line(kiteGroup,new THREE.Vector3(k.x,y,k.z),new THREE.Vector3(mesh.position.x,mesh.position.y,mesh.position.z),0xece1bd);
  }
 }
 async function startKite(field,id){if(!canFly())return issue(tr('Chờ chiều ráo, có gió nhé.','Wait for a dry, breezy afternoon.'));if(!owns(id))return issue(tr('Ghé chợ mua diều trước nhé.','Buy a kite at the market first.'));if(current()){const r=await game.net.life2({action:'kite',item:field.id,kiteId:id,line:5,requestId:crypto.randomUUID()});if(!r.ok)return issue(tr('Chưa thả được diều.','Could not fly the kite.'));}kiteId=id;kiteField=field.id;flyingLine=5;active='kite';render();paintKites();document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:field.id}}));}
 function stopKite(){holdingKite=false;kiteId=null;kiteField=null;flyingLine=5;windLine=12;if(current())game.net.life2({action:'kite_stop',item:'',requestId:crypto.randomUUID()}).catch(()=>{});paintKites();render();}
 function nav(label,target){button(root,label,()=>{setDestination({...target,label:name(target)});closeActivity();openPhone('maps');});}
 function section(title){root.append(box('h3',title));}
 function render(){
  if(!current())mergeCoins();
  if(!root?.isConnected)return;
  const location=active==='fish'?nearest(FISHING_SPOTS,22):active==='kite'?nearest(KITE_FIELDS,85):nearest(CHECKINS,12);
  const metres=location?Math.round(Math.hypot(p().x-location.x,p().z-location.z)):null;
  const signature=JSON.stringify([active,lang,current(),!!serverState,serverState?.items,serverState?.stamps,state.items,state.stamps,state.coins,balance(),equipment(),state.daily,kiteId,location?.id,metres,nearest([MARKET],60)?.id,message,pending?.body?.requestId,canFly(),Math.round(wind()*100),day()>=6&&day()<18]);
  if(signature===renderedHobby)return;renderedHobby=signature;
  const focusCoach=root.contains?.(document.activeElement)?document.activeElement.dataset?.coach:null;
  const gearWasOpen=root.querySelector('.hobby-gear')?.open,bagWasOpen=root.querySelector('.hobby-bag')?.open,shopWasOpen=root.querySelector('.hobby-shop')?.open;
  lineReadout=null;lineSlider=null;
  gearView?.dispose();gearView=null;root.replaceChildren();
  const overlayTitle=active==='bag'?tr('Túi đồ','Bag'):active==='shop'?tr('Xem hàng','Browse'):active==='fish'?tr('Câu cá','Fishing'):active==='kite'?tr('Thả diều','Kites'):tr('Dấu check-in','Check-in stamps');
  const overlaySub=active==='bag'?tr('Cần câu · Mồi · Diều','Rods · Bait · Kites'):active==='shop'?tr('Sạp đồ câu','Tackle stall'):location?name(location)+' · '+metres+' m':active==='fish'?tr('Chưa ở bờ kè','Away from riverbank'):active==='kite'?tr('Chưa ở bãi thả','Away from kite field'):tr('Chưa ở điểm dấu','Away from stamp spot');
  overlayContext?.overlay?.setTitle(overlayTitle,overlaySub,active==='fish'?'fishing':active==='kite'?'kite':'stamp');
  overlayContext?.overlay?.setParams?.({leisure:active});
  const shell=box('div',null,'hobby-shell');shell.dataset.leisure=active;shell.dataset.reducedMotion=String(game.cam?.reduceMotion===true);
  const tabs=box('nav',null,'hobby-tabs');tabs.setAttribute('aria-label',tr('Chọn thú vui','Choose leisure'));shell.append(tabs);
  notice=box('p',message,'hobby-notice');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');shell.append(notice);
  if(current()&&pending?.accountId===game.net.economyAccountId?.()){
   const retry=button(shell,tr('Thử lại','Retry'),()=>command(pending.body.action,pending.body.item));retry.classList.add('hobby-secondary');retry.setAttribute('aria-label',tr('Thử lại giao dịch đang chờ','Retry pending transaction'));
  }
  for(const [id,label,glyph] of [['bag',tr('Túi đồ','Bag'),'bag'],['fish',tr('Câu cá','Fishing'),'fishing'],['kite',tr('Thả diều','Kites'),'kite'],['photo','Check-in','stamp']]){
   const tab=button(tabs,label,()=>{if(id!=='kite'&&kiteId)stopKite();if(id==='photo')kiteProvider?.stop('checkin');releaseHold();message='';active=id;render();});tab.prepend(ui3Icon(glyph,{size:18}));tab.dataset.coach=id==='photo'?'life.checkin.tab':'life.tab.'+id;tab.setAttribute('aria-pressed',String(id===active));
  }
  if(current()&&!serverState){shell.append(box('p',tr('Đang tải thú vui…','Loading leisure activities…'),'hobby-card'));root.append(shell);return;}
  if(active==='bag'||active==='shop'){
   gearView=mountGearBag(shell,{game,mode:active,params:viewParams,count,owns,equip:equipment,setEquip,command,balance,shopOptions,directions,shuttleProgress:shuttleProgressForAccount,
    suggestions:async()=>{const h=await loadGearHint();return h?.enabled();},setSuggestions:async value=>{const h=await loadGearHint();h?.enable(value);}});
  }else if(active==='fish'){
   overlayContext?.overlay?.setHelp?.([tr('Cần, mồi có sẵn trong Túi đồ.','Your rod and bait are in your Bag.'),tr('Đi tới điểm câu, bấm E hoặc Câu cá trên bờ.','Walk to a fishing spot; press E or Fish on the bank.'),tr('Mang cá về chợ để bán.','Bring your fish to the market to sell.')]);
   const grid=box('div',null,'hobby-grid hobby-fish-grid'),main=box('div',null,'hobby-main');
   main.append(box('p',tr('Câu ngay trên bờ sông, bờ hồ.','Fish beside the real rivers and lakes.'),'hobby-card'));
   const target=nearestFish();if(target){const route=button(main,tr('Tới điểm câu','To fishing spot'),()=>{setDestination(fishingDestination(target));closeActivity();openPhone('maps');});route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));route.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+name(target));}
   grid.append(main);
   const side=box('aside',null,'hobby-sidebar');const gear=box('details',null,'hobby-card hobby-gear');gear.open=gearWasOpen??true;
   gear.append(box('summary',name(RODS.find(row=>row.id===equipment().rod)||RODS[0])));
   const bait=BAITS.find(row=>row.id===equipment().bait)||BAITS[0];gear.append(box('p',name(bait)+' · '+(bait.default?'∞':count(bait.id))));
   button(gear,tr('Túi đồ','Bag'),()=>openActivity('thu-vui',{leisure:'bag'}));
   if(atGearShop(p(),shopOptions()))button(gear,tr('Xem hàng','Browse'),()=>openActivity('thu-vui',{leisure:'shop',shop:atGearShop(p(),shopOptions()).id}));
   if(!current()){const wallet=box('div',null,'hobby-card-row');wallet.append(box('span',tr('Ví','Wallet')),box('strong',money(balance())));gear.append(wallet);}
   side.append(gear);
   const bag=box('details',null,'hobby-card hobby-bag');bag.open=bagWasOpen??false;const fishCount=FISH.reduce((sum,f)=>sum+count(f.id),0);bag.append(box('summary',tr('Túi cá · ','Fish bag · ')+fishCount+tr(' con',' fish')));if(!current())bag.append(box('small',`${money(state.daily.earned)} / ${money(FISH_DAILY_CAP)}`));
   const list=box('ul',null,'hobby-list');for(const f of FISH){const qty=count(f.id);if(!qty)continue;const li=box('li');li.append(box('span',`${name(f)} · ${qty}`),box('span',money(f.price),'hobby-money'));if(nearest([MARKET],60)){const sell=button(li,tr('Bán','Sell'),()=>command('sell',f.id));sell.classList.add('hobby-secondary');}list.append(li);}if(!list.children.length)list.append(box('li',tr('Chưa có cá.','No fish yet.')));bag.append(list);if(!nearest([MARKET],60)){const route=button(bag,tr('Tới chợ','To market'),()=>{setDestination({...MARKET,label:name(MARKET)});closeActivity();openPhone('maps');});route.setAttribute('aria-label',tr('Chỉ đường tới chợ','Directions to market'));route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}side.append(bag);grid.append(side);shell.append(grid);
  }else if(active==='kite'&&kiteProvider){
   overlayContext?.overlay?.setHelp?.([tr('Diều giấy sẵn; mua thêm ở sạp.','Paper kite ready; more at stalls.')]);
   const summary=box('section',null,'hobby-card');summary.append(box('p',name(KITES.find(row=>row.id===equipment().kite)||KITES[0])));button(summary,tr('Túi đồ','Bag'),()=>openActivity('thu-vui',{leisure:'bag'}));
   if(atGearShop(p(),shopOptions()))button(summary,tr('Xem hàng','Browse'),()=>openActivity('thu-vui',{leisure:'shop',shop:atGearShop(p(),shopOptions()).id}));
   for(const kite of KITES.filter(row=>owns(row.id))){const row=box('div',null,'hobby-card-row');row.append(box('span',name(kite)));if(kite.default)row.append(box('small',tr('Mặc định','Default')));button(row,tr('Thả diều','Fly kite'),()=>{setEquip(kite.id);const target=kiteProvider.nearest(p());if(target){closeActivity();closePhone();void kiteProvider.open({spotId:target.id,kiteId:kite.id});}});summary.append(row);}shell.append(summary);
   const target=kiteProvider.nearest(p());if(target){const route=button(shell,tr('Tới bãi thả','To kite field'),()=>{setDestination({...target,label:name(target)});closeActivity();openPhone('maps');});route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}
  }else if(active==='kite'){
   overlayContext?.overlay?.setHelp?.([tr('Giữ nút nhả dây để lên cao.','Hold to release line and climb.'),tr('Gió đổi, chỉnh lại dây.','Adjust the line as wind changes.'),tr('Thu diều để dừng.','Reel in the kite to stop.')]);
   const grid=box('div',null,'hobby-grid hobby-kite-grid');const main=box('div');main.className='hobby-main';const field=box('div',null,'hobby-playfield hobby-kite-field');field.setAttribute('aria-label',tr('Bãi thả diều','Kite field'));field.dataset.flying=String(!!kiteId);field.append(box('span',tr(`Gió ${Math.round(wind()*100)}%`,'Wind '+Math.round(wind()*100)+'%'),'hobby-kite-wind'),box('div',null,'hobby-kite-shape'),box('div',null,'hobby-kite-tail'));main.append(field);
   const lineCard=box('section',null,'hobby-card hobby-line-card');lineCard.append(box('h3',tr('Dây đã nhả','Released line')));const lineValue=box('strong',`${Math.round(flyingLine)} m`,'hobby-data');lineCard.append(lineValue);const range=document.createElement('input');range.type='range';range.min='5';range.max='45';range.value=String(Math.round(windLine));range.setAttribute('aria-label',tr('Độ dài dây diều','Kite line length'));range.oninput=()=>{windLine=Number(range.value);shownWind=Math.round(windLine);paintKites();};lineCard.append(range);lineReadout=lineValue;lineSlider=range;shownLine=Math.round(flyingLine);shownWind=Math.round(windLine);let stop;if(kiteId){stop=button(main,tr('Thu diều','Reel in kite'),stopKite);stop.classList.add('hobby-secondary');}grid.append(main);
   const side=box('aside',null,'hobby-sidebar');side.append(lineCard);const guide=box('section',null,'hobby-card');guide.append(box('p',canFly()?tr('Thả diều, giữ nút để lên cao.','Fly, then hold to climb.'):tr('Thả 14:00–18:00, ráo, có gió.','Fly 14:00–18:00, dry and breezy.')));if(!location){const route=button(guide,tr('Tới bãi thả','To kite field'),()=>{setDestination({...KITE_FIELDS[0],label:name(KITE_FIELDS[0])});closeActivity();openPhone('maps');});route.setAttribute('aria-label',tr('Chỉ đường tới bãi thả','Directions to kite field'));route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}if(!kiteId)side.append(guide);
   if(kiteId){const release=button(side,tr('Giữ để nhả dây','Hold to release line'),()=>{holdingKite=true;},{release:()=>{holdingKite=false;}});release.classList.add('hobby-primary');}
   if(stop)side.append(stop);const shop=box('details',null,'hobby-shop');shop.open=shopWasOpen??true;shop.append(box('summary',tr('Túi đồ','Bag')));button(shop,tr('Túi đồ','Bag'),()=>openActivity('thu-vui',{leisure:'bag'}));for(const k of KITES.filter(row=>owns(row.id))){const card=box('section',null,'hobby-card hobby-kite-card');card.append(box('span',name(k)));if(k.default)card.append(box('small',tr('Mặc định','Default')));if(location&&!kiteId){const fly=button(card,tr('Thả diều','Fly kite'),()=>{setEquip(k.id);return startKite(location,k.id);});fly.classList.add('hobby-primary');fly.disabled=!canFly();fly.dataset.coach='life.kite.fly';}side.append(card);}
   side.append(shop);grid.append(side);shell.append(grid);
  }else{
   overlayContext?.overlay?.setHelp?.([tr('Đứng gần điểm để đóng dấu.','Stand near a stamp spot.'),tr('Bấm Đóng dấu để lấy dấu.','Tap Stamp to collect it.'),tr('Ảnh chụp chỉ lưu trên máy bạn.','Photos stay on your device.')]);
   const heading=box('div',null,'hobby-progress');heading.append(box('span',tr('Dấu ','Stamps ')));heading.append(box('strong',`${stamps().length}/${CHECKINS.length}`));shell.append(heading);
   const board=box('div',null,'hobby-checkin-grid'),feature=box('section',null,'hobby-current');const grid=box('div',null,'hobby-stamps');grid.setAttribute('role','list');grid.setAttribute('aria-label',tr('Các dấu check-in','Check-in stamps'));
   for(const spot of CHECKINS){const done=stamps().includes(spot.id),here=near(p(),spot,12),night=spot.night&&day()>=6&&day()<18;const stateText=done?tr('Đã đóng dấu','Stamped'):here?tr('Ở đây','Here'):night?tr('Ghé khi lên đèn','Visit after dark'):tr('Chưa ghé','Not visited');const card=here?box('article',null,'hobby-stamp'):button(grid,'',()=>{setDestination({...spot,label:name(spot)});closeActivity();openPhone('maps');});card.className='hobby-stamp';if(!here&&!done)card.dataset.coach='life.checkin.route';if(!here)card.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+name(spot)+' · '+stateText);card.dataset.state=done?'done':here?'here':night?'night':'todo';const badge=box('span',null,'hobby-stamp-badge');badge.append(ui3Icon(done?'check-circle':night?'moon':'pin',{size:24}));card.append(badge,box('span',name(spot),'hobby-stamp-name'));card.append(box('span',stateText,'hobby-stamp-state'));if(here)card.append(box('p',lang==='en'?spot.frameEn:spot.frame));if(here&&!done&&!night){const stamp=button(card,tr('Đóng dấu','Stamp'),async()=>{if(await command('stamp',spot.id))issue(tr('Đã đóng dấu!','Stamped!'));});stamp.classList.add('hobby-primary');stamp.dataset.coach='life.checkin';}if(here){const photo=button(card,tr('Chụp ảnh','Photo'),()=>{closeActivity();closePhone();game.openPhoto?.();});photo.classList.add('hobby-secondary');photo.prepend(ui3Icon('camera',{size:16}));}if(here){feature.append(card);const tile=box('article',null,'hobby-stamp');tile.dataset.state=done?'done':'here';tile.setAttribute('role','listitem');const mark=box('span',null,'hobby-stamp-badge');mark.append(ui3Icon(done?'check-circle':'pin',{size:24}));tile.append(mark,box('span',name(spot),'hobby-stamp-name'),box('span',stateText,'hobby-stamp-state'));grid.append(tile);}else{const item=box('div');item.setAttribute('role','listitem');item.append(card);grid.append(item);}}
   if(feature.children.length)board.append(feature);else board.classList.add('hobby-no-current');board.append(grid);shell.append(board);
  }
  root.append(shell);
  if(focusCoach)[...root.querySelectorAll('[data-coach]')].find(e=>e.dataset.coach===focusCoach)?.focus({preventScroll:true});
 }
 const app={id:'thu-vui',title:{vi:'Thú vui',en:'Leisure'},icon:'kite',order:9,solo:true,mount(host,_context,params){overlayContext=_context;root=host;message='';renderedHobby='';root.closest('.act-overlay')?.classList.add('act-hobby');if(params?.leisure==='photo'){if(kiteId)stopKite();kiteProvider?.stop('checkin');}viewParams=params||{};if(['fish','kite','photo','bag','shop'].includes(params?.leisure))active=params.leisure;active||='fish';render();refresh();if(params?.overlay&&!params?.commerce&&(active==='fish'||active==='kite'&&kiteProvider))queueMicrotask(()=>{if(destroyed)return;const kind=active;closeActivity();closePhone();if(kind==='kite'){kiteProvider?.open(params);return;}const target=params?.spot?activeFish().find(s=>s.id===params.spot):nearestFish();if(target&&near(p(),target,3))void startFish(target);else if(target){setDestination(fishingDestination(target));openPhone('maps');}});},unmount(){gearView?.dispose();gearView=null;kiteProvider?.stop('unmount');releaseHold();root?.closest('.act-overlay')?.classList.remove('act-hobby');root=null;notice=null;overlayContext=null;lineReadout=null;lineSlider=null;}};
 registerPhoneApp(app,game);
 app.directory=(host,context)=>{
  const target=box('section',null,'a4-life-list');host.append(target);
  function row(spot,id,title,glyph,index,into=target,hero=false){
   const row=box('article',null,'a4-life-row');if(hero){row.classList.add('a4-fish-hero');Object.assign(row.style,{display:'flex',flexWrap:'wrap',padding:'16px',borderRadius:'var(--radius-card)',background:NIGHT_U.value>.5?'var(--glass-solid)':'var(--sun-soft)'});const badge=box('strong',tr('Gần bạn nhất','Nearest to you'));badge.style.width='100%';row.append(badge);}const glyphNode=ui3Icon(glyph);if(id==='fish'){glyphNode.style.background='var(--teal-soft)';glyphNode.style.color='var(--teal)';}row.append(glyphNode);const words=box('div');if(hero)words.style.flex='1 1 calc(100% - 64px)';
   const view=button(words,hero||id==='fish'?name(spot):title+' · '+name(spot),()=>openActivity('thu-vui',id==='fish'?{leisure:'fish',spot:spot.id}:{leisure:id}));view.classList.add('a4-life-name');view.dataset.coach=id==='photo'&&index===0?'life.checkin.tab':'life.view.'+spot.id;
   const meta=box('small',(hero?tr('Câu cá','Fishing')+' · ':id==='fish'?spot.water+' · ':'')+Math.round(Math.hypot(p().x-spot.x,p().z-spot.z))+' m');if(hero){view.style.font='700 18px/24px var(--font-display)';view.style.whiteSpace='normal';Object.assign(meta.style,{font:'500 13px/18px var(--font-ui)',color:'var(--ink-2)'});}words.append(meta);row.append(words);
   const route=button(row,hero?tr('Chỉ đường','Directions'):'',()=>{setDestination(id==='fish'?fishingDestination(spot):{...spot,label:name(spot)});context.openApp('maps');});route.classList.add(hero?'hobby-primary':'a4-life-route');if(hero){Object.assign(route.style,{font:'600 16px/20px var(--font-ui)',width:'auto',minHeight:'48px',maxWidth:'200px',flex:'1 1 auto',padding:'0 20px',background:'var(--accent)',color:'var(--on-accent)',borderRadius:'var(--radius-pill)',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'});route.style.setProperty?.('font','600 16px/20px var(--font-ui)','important');route.style.setProperty?.('min-height','48px','important');}route.append(ui3Icon('navigate',{size:hero?18:20}));route.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+name(spot));into.append(row);
  }
  const fish=activeFish().sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z));
  const nearby=box('section',null,'hobby-card');nearby.style.borderRadius='var(--radius-card)';nearby.style.padding='var(--space-3)';nearby.append(box('h3',tr('Điểm câu gần đây','Nearby fishing spots')));fish.slice(0,3).forEach((s,i)=>row(s,'fish',tr('Câu cá','Fishing'),'fishing',i,nearby,i===0));target.append(nearby);
  const all=box('details',null,'hobby-card'),allTitle=box('summary',tr('Tất cả điểm câu','All fishing spots')+' ('+fish.length+')'),allArrow=ui3Icon('chevron-down',{size:18});allArrow.style.marginLeft='auto';allTitle.append(allArrow);all.append(allTitle);all.ontoggle=()=>{allArrow.style.transform=all.open?'rotate(180deg)':'';};
  for(const water of [...new Set(fish.map(s=>s.water))].sort()){const group=box('section');group.append(box('h4',water));fish.filter(s=>s.water===water).forEach((s,i)=>row(s,'fish',tr('Câu cá','Fishing'),'fishing',i,group));all.append(group);}target.append(all);
  button(target,tr('Túi đồ','Bag'),()=>openActivity('thu-vui',{leisure:'bag'}));
  const progress=box('section',null,'hobby-card');progress.append(box('h3',tr('Đồ câu & túi cá','Fishing gear & bag')),box('p',FISH.reduce((sum,f)=>sum+count(f.id),0)+tr(' cá trong túi · ',' fish in bag · ')+tr('Mồi cám ∞','Bran bait ∞')+' · '+tr('Đã có cần','Rod owned')));if(!current())progress.append(box('small',tr('Đã bán hôm nay ','Sold today ')+money(state.daily.day===vnDay()?state.daily.earned:0)+' / '+money(FISH_DAILY_CAP)));
  button(progress,tr('Đồ câu & bán cá','Gear & fish sales'),()=>openActivity('thu-vui',{leisure:'fish',commerce:true}));const market=button(progress,tr('Tới Chợ Sắt','To Chợ Sắt'),()=>{setDestination({...MARKET,label:name(MARKET)});context.openApp('maps');});market.classList.add('hobby-direction');target.append(progress);
  if(kiteProvider){const kiteHost=box('section');target.append(kiteHost);kiteProvider.directory(kiteHost,context);}else{const sorted=[...KITE_FIELDS].sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z));sorted.forEach((s,i)=>row(s,'kite',tr('Thả diều','Kites'),'kite',i));}
  const sorted=[...CHECKINS].sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z));sorted.forEach((s,i)=>row(s,'photo','Check-in','camera',i));
 };
 const offInteract=addInteraction(pos=>{const hits=[];if(fishWorld?.active())return hits;if(!game.pState.mounted&&!game.interior?.active&&!game.home?.active&&!game.photoMode){for(const shop of liveGearShops){if(!shop.market&&current())continue;const d=Math.hypot(pos.x-shop.door.x,pos.z-shop.door.z);if(d<=Math.min(4,shop.r))hits.push({kind:'gearshop',label:'<b>E</b> — '+tr('Xem hàng: ','Browse: ')+name(shop),d,run(){openActivity('thu-vui',{leisure:'shop',shop:shop.id});}});}}for(const spot of FISHING_SPOTS){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);const facing=Math.cos((game.pState.yaw??spot.yaw)-spot.yaw)>.5;if(activeSpot(spot)&&(d<=3||d<=4.500001&&facing))hits.push({kind:'life2-fish',experienceSource:spot.id,experienceKind:'fish',label:`<b>E</b> — ${tr('Câu cá','Fish')}: ${name(spot)}`,d:facing?-1:d,run(){closeActivity();closePhone();void startFish(spot,4.500001);}});}for(const [list,kind,r] of [[kiteProvider?[]:KITE_FIELDS,'kite',85],[CHECKINS,'photo',12]])for(const spot of list){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);if(d<r)hits.push({kind:'life2',experienceSource:spot.id,experienceKind:kind==='photo'?'checkin':kind,label:`<b>E</b> — ${tr('Thử việc này','Try this')}: ${name(spot)}`,d,run(){active=kind;document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:spot.id}}));openActivity('thu-vui',{leisure:kind});}});}return hits;});
 let fishPrompt='',fishPromptTitle='',fishPromptBefore=null;
 const offFishPrompt=on('prompt',act=>{if(!game.isTouch?.())return;const b=document.getElementById('ctxBtn');if(!b)return;if(act?.kind==='life2-fish'||act?.kind==='gearshop'){if(act.label===fishPrompt)return;if(!fishPrompt)fishPromptBefore={label:b.dataset.label,title:b.title,aria:b.getAttribute('aria-label')};fishPrompt=act.label;fishPromptTitle=act.label.replace(/<[^>]*>/g,'').replace(/^E\s*—\s*/,'');b.dataset.label=act.kind==='gearshop'?tr('Xem hàng','Browse'):tr('Câu cá','Fish');b.title=fishPromptTitle;b.setAttribute('aria-label',fishPromptTitle);}else if(fishPrompt){if(b.title===fishPromptTitle&&fishPromptBefore){b.dataset.label=fishPromptBefore.label;b.title=fishPromptBefore.title;b.setAttribute('aria-label',fishPromptBefore.aria);}fishPrompt='';fishPromptBefore=null;}});
 const offPose=addPose(()=>fishWorld?.pose()||null);
 const offFrame=on('frame',(dt,time)=>{stallWorld?.update(p().x,p().z);warmNearbyFish();fishWorld?.frame(dt,time);fishRemote?.update(time,now(),NIGHT_U.value>.5);if(mapCityx!==!!game.world?.cityx)refreshFishingLayer();if(cast&&Number.isFinite(now())&&now()>Date.parse(cast.expiresAt)+8000)cast=null;if(kiteId){const field=KITE_FIELDS.find(s=>s.id===kiteField);if(!field||!near(p(),field,85)||!canFly()){stopKite();if(field&&near(p(),field,85))issue(tr('Trời đổi, thu diều nhé.','Weather changed; kite reeled in.'));}else{flyingLine+=(windLine-flyingLine)*Math.min(1,dt*.8)*Math.max(.2,wind());if(Math.random()<.02)paintKites();}}for(const actor of company){const distance=Math.hypot(p().x-actor.x,actor.z-p().z);actor.resident?.update(dt,distance,game.camera);updateCompanionKite(distance,time);actor.rig.group.visible=distance<110;if(actor.rig.group.visible)actor.rig.head.rotation.x=-.16+Math.sin(performance.now()*.0007+actor.x)*.12;}
  if(holdingKite&&kiteId)windLine=Math.min(45,windLine+dt*8);
  if(root?.isConnected){if(kiteId){const rounded=Math.round(flyingLine);if(lineReadout&&rounded!==shownLine){shownLine=rounded;lineReadout.textContent=`${rounded} m`;}const roundedTarget=Math.round(windLine);if(lineSlider&&roundedTarget!==shownWind){shownWind=roundedTarget;lineSlider.value=String(roundedTarget);}}const key=[nearest([MARKET],60)?.id,nearest(FISHING_SPOTS,22)?.id,nearest(KITE_FIELDS,85)?.id,nearest(CHECKINS,12)?.id].join('|');if(key!==lastLocationKey){lastLocationKey=key;render();}}
 });
 const poll=setInterval(async()=>{if(game.net?.online){online=true;const r=await game.net.life2();if(r.ok){serverState=r.data;syncRemote(r.data);const c=r.data.cast;if(c&&(!Number.isFinite(now())||Date.parse(c.expires_at)>now())){cast={spotId:c.spot_id,castAt:c.cast_at,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;if(!kiteProvider&&kiteId&&kiteField){const flown=await game.net.life2({action:'kite',item:kiteField,kiteId,line:windLine,requestId:crypto.randomUUID()});if(!flown.ok){stopKite();issue(tr('Không giữ được diều trên trời.','Could not keep the kite flying.'));}}paintKites();if(root?.isConnected)render();}}else{kiteProvider?.setRemote([]);fishRemote?.setRemote([]);if(online){online=false;syncRemote(null);paintKites();render();}}},3500);
 return {destroy(){destroyed=true;unbindShuttleGear();stallWorld?.dispose();if(stallsLive)unregisterLayer('gearshop');gearHint?.dispose();gearView?.dispose();if(fishWarmTimer){if(fishWarmIdle)globalThis.cancelIdleCallback?.(fishWarmTimer);else clearTimeout(fishWarmTimer);}fishWorld?.destroy();fishRemote?.destroy();unregisterLayer('fishing');kiteProvider?.stop('unmount');releaseHold();window.removeEventListener('keyup',releaseKey);window.removeEventListener('pointerup',releaseHold);window.removeEventListener('pointercancel',releaseHold);window.removeEventListener('blur',releaseHold);hobbySound.destroy();languageObserver.disconnect();clearInterval(poll);offInteract();offFishPrompt();offPose();offFrame();game.scene.remove(kiteGroup);if(companionKite){companionKite.geometry.dispose();companionKite.material.dispose();companionKite.map.dispose();companionString.geometry.dispose();companionString.material.dispose();}for(const actor of company){actor.resident?.dispose();game.scene.remove(actor.rig.group);actor.rig.mesh.geometry.dispose();}style.remove();}};
}
