import numberCopy from '../content/v2/ui/nametags.json' with { type: 'json' };
import { contentTable, contentText, uiFormat, drawUiText } from '../js/shared/ui_text.js';
import * as THREE from 'three';
import {on,addInteraction,addPose} from './gamehooks.js';
import {openPhone,closePhone,notify} from './phone/registry.js';
import {registerActivityApp as registerPhoneApp,openActivity} from './phone/activities.js';
import {closeActivity,bindActivityInput} from './ui3/activity-overlay.js';
import {addPoint,setDestination,registerLayer,unregisterLayer,map2State} from './map2/index.js';
import {FISH,GEAR,FISH_DAILY_CAP,FISHING_SPOTS,KITE_FIELDS,CHECKINS,MARKET,near,life2Now,castPhase,kiteWeatherOk,biteDelayMs,pickFish} from './shared/life2.js';
import {lang} from './i18n.js';
import {NIGHT_U} from './daynight.js';
import {makeHumanoid} from './character.js';
import {waterLevelAt} from './terrain.js';
import {event as audioEvent} from './audio.js';
import {icon as ui3Icon} from './ui3/icon.js';
import {createHobbySound} from './life2_sound.js';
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
 let lineReadout=null,lineSlider=null,shownLine=null,shownWind=null,renderedHobby='';
 let holdingKite=false,message='',rttEstimate=NaN;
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
 // Map images are loaded once. Layer contents refresh only on language/cityx changes.
 const fishingPins={};for(const theme of ['day','night'])for(const size of [24,48]){const img=document.createElement('img');img.src='assets/uikit/activities/pins/pin-cau-ca-'+theme+'-'+size+'.svg';fishingPins[theme+size]=img;}
 let mapCityx=!!game.world?.cityx,mapFish=[],mapClusters=[],mapLabel='';
 function drawFishing({ctx,width,height,project,metres,large}){
  const NUMBER_COPY = contentTable(numberCopy, 'content/v2/ui/nametags.json');
  const clustered=metres>1500,list=clustered?mapClusters:mapFish,size=large?24:16,img=fishingPins[(NIGHT_U.value>.5?'night':'day')+(large?48:24)];if(!img.complete||!img.naturalWidth)return;
  ctx.save();for(const spot of list){const [x,y]=project(spot.x,spot.z);if(x<-size||x>width+size||y<0||y>height+size)continue;ctx.drawImage(img,x-size/2,y-size,size,size);
   if(clustered){ctx.fillStyle=NIGHT_U.value>.5?'#13263A':'#FFF8EE';ctx.beginPath();ctx.arc(x+12,y-size+2,10,0,Math.PI*2);ctx.fill();ctx.fillStyle=NIGHT_U.value>.5?'#F2F6FA':'#2A1B17';ctx.font='600 12px "Be Vietnam Pro",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';if(Number.isSafeInteger(spot.count)&&spot.count>=0&&spot.count<=FISHING_SPOTS.length)drawUiText(ctx,uiFormat(contentText(NUMBER_COPY,'disc'),{d:spot.count}),x+12,y-size+2);}
  }ctx.restore();
 }
 function refreshFishingLayer(){mapCityx=!!game.world?.cityx;mapFish=activeFish();const groups=new Map();for(const s of mapFish){let g=groups.get(s.water);if(!g){g={x:0,z:0,count:0};groups.set(s.water,g);}g.x+=s.x;g.z+=s.z;g.count++;}mapClusters=[...groups.values()];for(const g of mapClusters){g.x/=g.count;g.z/=g.count;}const label=tr('Câu cá','Fishing');if(mapLabel!==label){mapLabel=label;registerLayer('fishing',{label,draw:drawFishing,enabled:typeof map2State==='undefined'||map2State.layers.fishing!==false});}if(typeof map2State!=='undefined')map2State.lastLargeFrame=0;}
 refreshFishingLayer();
 const languageObserver=new MutationObserver(()=>{for(const spot of CHECKINS)addPoint({id:'life2_'+spot.id,label:name(spot),icon:'camera',x:spot.x,z:spot.z,layer:'collectibles'});refreshFishingLayer();render();});
 languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 // The bait HUD reads count every frame; avoid allocating an online find callback.
 const count=id=>{if(!current())return Number(state.items[id]||0);const items=serverState?.items;if(items)for(let i=0;i<items.length;i++)if(items[i].item_id===id)return Number(items[i].quantity||0);return 0;};
 const stamps=()=>current()?serverState?.stamps||[]:state.stamps;
 game.life2={get stamps(){return [...stamps()];},count,
  progress(kind){return {...(state.progress?.[kind]||{})};},
  recordProgress(kind,patch){if(!/^[a-z][a-z0-9_]{0,31}$/.test(kind)||!patch||typeof patch!=='object')return;state.progress||={};state.progress[kind]={...(state.progress[kind]||{}),...patch};saveLocal();},
  useKite(provider){kiteProvider?.stop('unmount');if(kiteId)stopKite();kiteProvider=provider||null;clearGroup(kiteGroup);if(kiteProvider)kiteProvider.setRemote(current()?remote:[]);renderedHobby='';render();},
 };
 const issue=(text)=>{message=text;if(notice)notice.textContent=text;notify({app:'activities',title:text});};
 const nearest=(list,r)=>list.find(x=>near(p(),x,r));
 const saveLocal=()=>write(state);
 let fishWarmTimer=0,fishWarmIdle=false,nextFishWarmCheck=0;
 function loadFishWorld(){
  fishLoad||=import('./hobby/fish_world.js').then(async m=>{if(!destroyed){fishWorld=m.createFishWorld(game,{command,count,now,rtt:()=>current()?(Number.isFinite(rttEstimate)?rttEstimate:150):0,liveCast:()=>cast,endSession:()=>{if(!current())cast=null;},sound:hobbySound,message:()=>message,progress:game.life2.progress,recordProgress:game.life2.recordProgress});}await fishWorld?.prewarm?.();return fishWorld;});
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

 async function refresh(){online=!!game.net?.online;if(!online){serverState=null;syncRemote(null);render();return;}const r=await game.net.life2();if(r.ok){serverState=r.data;syncRemote(r.data);const c=r.data.cast;if(c&&(!Number.isFinite(now())||Date.parse(c.expires_at)>now())){cast={spotId:c.spot_id,castAt:c.cast_at,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;render();}}
 async function command(action,item,extra={}){
  const sound=()=>{if(action==='stamp')hobbySound.play('stamp');else if(action==='sell')void audioEvent('wallet.credit');};
  if(current()){
   const accountId=game.net.economyAccountId?.();if(!accountId)return issue(tr('Đợi đăng nhập xong đã nhá.','Wait for sign-in to finish.')),null;
   if(pending?.accountId!==accountId)pending=null;
   if(pending&&(pending.body.action!==action||pending.body.item!==item))return issue(tr('Giao dịch chờ, bấm Thử lại.','Pending transaction. Tap Retry.')),null;
   if(!pending){pending={accountId,body:{action,item,requestId:crypto.randomUUID(),...extra}};remember();}
   const sentAt=performance.now(),r=await game.net.life2(pending.body,accountId);rttEstimate=Math.max(0,performance.now()-sentAt);if(!r.ok){if(r.status&&r.status<500){pending=null;remember();}issue(({insufficient_funds:tr('Chưa đủ tiền trong túi.','Not enough money.'),market_required:tr('Ghé chợ Tam Bạc đã nhá.','Go to Tam Bạc market first.'),riverbank_required:tr('Ra đúng bờ kè mới câu được.','Go to the riverbank to fish.'),gear_required:tr('Thiếu đồ rồi, ghé chợ nhé.','You need gear from the market.'),daily_cap:tr('Hôm nay bán đủ rồi.','Daily sales limit reached.'),position_unavailable:tr('Đứng yên trên bờ một lát nhé.','Stand still on the bank.')})[r.error]||tr(`Chưa xong: ${r.error}`,`Could not complete: ${r.error}`));return null;}
   pending=null;remember();
   sound();
   await refresh();if(['stamp','cast'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&r.data?.caught)game.resident?.signal('life:activity');return r.data;
  }
  const today=vnDay();if(state.daily.day!==today)state.daily={day:today,earned:0};
  let out={action,item};
  if(action==='buy'){
   if(!nearest([MARKET],60)){issue(tr('Ghé chợ Tam Bạc để mua đồ nhá.','Go to Tam Bạc Market to buy gear.'));return null;}
   const offer=item===GEAR.rod.id?GEAR.rod:item===GEAR.bait.id?GEAR.bait:GEAR.kites.find(k=>k.id===item);
   if(!offer||state.coins<offer.price)return issue(tr('Chưa đủ tiền trong túi.','Not enough money.')),null;
   if(item!==GEAR.bait.id&&count(item))return issue(tr('Có món này rồi.','You already own this.')),null;
   state.coins-=offer.price;state.items[item]=(state.items[item]||0)+(item===GEAR.bait.id?5:1);
  }else if(action==='cast'){
   if(!count(GEAR.rod.id)||!count(GEAR.bait.id))return issue(tr('Mua cần với mồi ở chợ đã nhá.','Buy a rod and bait at the market.')),null;
   const spot=FISHING_SPOTS.find(s=>s.id===item);if(!spot||!activeSpot(spot)||!near(p(),spot,3))return issue(tr('Ra đúng bờ kè mới câu được.','Go to the riverbank to fish.')),null;
   if(cast&&Date.parse(cast.expiresAt)>now())return issue(tr('Phao còn trên nước đấy.','Your float is still in the water.')),null;
   const at=Date.now(),biteAt=at+biteDelayMs(n=>Math.floor(Math.random()*n),{hour:day(),kind:spot.kind,baitId:GEAR.bait.id});state.items[GEAR.bait.id]--;out={...out,castAt:new Date(at).toISOString(),biteAt:new Date(biteAt).toISOString(),expiresAt:new Date(biteAt+2800).toISOString()};cast={...out,spotId:item};
  }else if(action==='reel'){
   const spot=FISHING_SPOTS.find(s=>s.id===item),caught=!!(cast&&cast.spotId===item&&spot&&activeSpot(spot)&&near(p(),spot,3)&&Date.now()>=Date.parse(cast.biteAt)&&Date.now()<=Date.parse(cast.expiresAt));
   out={...out,caught};if(caught){const fish=pickFish(n=>Math.floor(Math.random()*n),spot.kind);state.items[fish.id]=(state.items[fish.id]||0)+1;out.fishId=fish.id;}cast=null;
  }else if(action==='sell'){
   const fish=FISH.find(f=>f.id===item);
   if(!nearest([MARKET],60))return issue(tr('Ra chợ mới bán được.','Go to the market to sell.')),null;
   if(!fish||!count(item))return issue(tr('Chưa có cá để bán.','No fish to sell.')),null;
   if(state.daily.earned+fish.price>FISH_DAILY_CAP)return issue(tr('Hôm nay bán đủ rồi.','Daily sales limit reached.')),null;
   state.items[item]--;state.coins+=fish.price;state.daily.earned+=fish.price;out.earned=fish.price;
  }else if(action==='stamp'){
   const spot=CHECKINS.find(x=>x.id===item);if(!spot||!near(p(),spot,12)||spot.night&&day()>=6&&day()<18)return issue(tr('Đứng đúng chỗ, đúng giờ nhé.','Right place, right time.')),null;
   if(!state.stamps.includes(item))state.stamps.push(item);
  }else if(action==='kite')return out;
  sound();saveLocal();render();if(['stamp','cast'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&out.caught)game.resident?.signal('life:activity');return out;
 }
 const kiteGroup=new THREE.Group();kiteGroup.name='life2_kites';game.scene.add(kiteGroup);
 // Small ambient company uses the same humanoid rig as the local crowd; poses are authored here.
 const company=[
  {site:KITE_FIELDS[0],dx:7,dz:1,shirt:0xd1684a,kind:'kite'},
 ].map(spec=>{const rig=makeHumanoid({shirt:spec.shirt,shorts:0x343d4d,hat:'cap'});const x=spec.site.x+spec.dx,z=spec.site.z+spec.dz;rig.group.position.set(x,game.surfaceY(x,z),z);rig.group.rotation.y=spec.kind==='fish'?.2:1.1;rig.armL.rotation.x=-.65;rig.armR.rotation.x=-.9;rig.foreL.rotation.x=-.4;rig.foreR.rotation.x=-.25;rig.group.visible=false;game.scene.add(rig.group);return {...spec,rig,x,z};});
 function line(group,a,b,color){const geo=new THREE.BufferGeometry().setFromPoints([a,b]),mat=new THREE.LineBasicMaterial({color});const obj=new THREE.Line(geo,mat);group.add(obj);return obj;}
 function clearGroup(group){for(const child of [...group.children]){child.geometry?.dispose();child.material?.dispose?.();group.remove(child);}}
 function paintKites(){if(kiteProvider)return;clearGroup(kiteGroup);const list=[];
  if(kiteId)list.push({kite_id:kiteId,x:p().x,z:p().z,line:flyingLine,own:true});for(const r of remote)if(Math.hypot(r.x-p().x,r.z-p().z)<220)list.push(r);
  for(const k of list){const item=GEAR.kites.find(i=>i.id===k.kite_id);if(!item)continue;const breeze=Math.max(.05,wind()),y=game.surfaceY(k.x,k.z)+1.7,h=k.line*(.35+.45*breeze),wx=breeze*k.line*.32+Math.sin(performance.now()*.002+k.x)*.5;
   const shape=new THREE.Shape();
   if(item.id==='life2_kite_sao'){for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.38:.95,x=Math.cos(a)*r,v=Math.sin(a)*r;if(i)shape.lineTo(x,v);else shape.moveTo(x,v);}shape.closePath();}
   else if(item.id==='life2_kite_song'){shape.moveTo(0,.95);shape.quadraticCurveTo(-.9,.7,-.6,.15);shape.quadraticCurveTo(-.45,-.2,0,-.35);shape.quadraticCurveTo(.45,-.2,.6,.15);shape.quadraticCurveTo(.9,.7,0,.95);}
   else {shape.moveTo(0,.8);shape.lineTo(-1.15,.2);shape.lineTo(-.6,-.15);shape.lineTo(0,-.35);shape.lineTo(.6,-.15);shape.lineTo(1.15,.2);shape.closePath();}
   const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:item.color,side:THREE.DoubleSide}));mesh.position.set(k.x+wx,y+h,k.z+2);kiteGroup.add(mesh);
   line(kiteGroup,new THREE.Vector3(k.x,y,k.z),new THREE.Vector3(mesh.position.x,mesh.position.y,mesh.position.z),0xece1bd);
  }
 }
 async function startKite(field,id){if(!canFly())return issue(tr('Chờ chiều ráo, có gió nhé.','Wait for a dry, breezy afternoon.'));if(!count(id))return issue(tr('Ghé chợ mua diều trước nhé.','Buy a kite at the market first.'));if(current()){const r=await game.net.life2({action:'kite',item:field.id,kiteId:id,line:5,requestId:crypto.randomUUID()});if(!r.ok)return issue(tr('Chưa thả được diều.','Could not fly the kite.'));}kiteId=id;kiteField=field.id;flyingLine=5;active='kite';render();paintKites();document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:field.id}}));}
 function stopKite(){holdingKite=false;kiteId=null;kiteField=null;flyingLine=5;windLine=12;if(current())game.net.life2({action:'kite_stop',item:'',requestId:crypto.randomUUID()}).catch(()=>{});paintKites();render();}
 function nav(label,target){button(root,label,()=>{setDestination({...target,label:name(target)});closeActivity();openPhone('maps');});}
 function section(title){root.append(box('h3',title));}
 function render(){
  if(!root?.isConnected)return;
  const location=active==='fish'?nearest(FISHING_SPOTS,22):active==='kite'?nearest(KITE_FIELDS,85):nearest(CHECKINS,12);
  const metres=location?Math.round(Math.hypot(p().x-location.x,p().z-location.z)):null;
  const signature=JSON.stringify([active,lang,current(),!!serverState,serverState?.items,serverState?.stamps,state.items,state.stamps,state.coins,state.daily,kiteId,location?.id,metres,nearest([MARKET],60)?.id,message,pending?.body?.requestId,canFly(),Math.round(wind()*100),day()>=6&&day()<18]);
  if(signature===renderedHobby)return;renderedHobby=signature;
  const focusCoach=root.contains?.(document.activeElement)?document.activeElement.dataset?.coach:null;
  const gearWasOpen=root.querySelector('.hobby-gear')?.open,bagWasOpen=root.querySelector('.hobby-bag')?.open,shopWasOpen=root.querySelector('.hobby-shop')?.open;
  lineReadout=null;lineSlider=null;
  root.replaceChildren();
  const overlayTitle=active==='fish'?tr('Câu cá','Fishing'):active==='kite'?tr('Thả diều','Kites'):tr('Dấu check-in','Check-in stamps');
  const overlaySub=location?name(location)+' · '+metres+' m':active==='fish'?tr('Chưa ở bờ kè','Away from riverbank'):active==='kite'?tr('Chưa ở bãi thả','Away from kite field'):tr('Chưa ở điểm dấu','Away from stamp spot');
  overlayContext?.overlay?.setTitle(overlayTitle,overlaySub,active==='fish'?'fishing':active==='kite'?'kite':'stamp');
  overlayContext?.overlay?.setParams?.({leisure:active});
  const shell=box('div',null,'hobby-shell');shell.dataset.reducedMotion=String(game.cam?.reduceMotion===true);
  const tabs=box('nav',null,'hobby-tabs');tabs.setAttribute('aria-label',tr('Chọn thú vui','Choose leisure'));shell.append(tabs);
  notice=box('p',message,'hobby-notice');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');shell.append(notice);
  if(current()&&pending?.accountId===game.net.economyAccountId?.()){
   const retry=button(shell,tr('Thử lại','Retry'),()=>command(pending.body.action,pending.body.item));retry.classList.add('hobby-secondary');retry.setAttribute('aria-label',tr('Thử lại giao dịch đang chờ','Retry pending transaction'));
  }
  for(const [id,label,glyph] of [['fish',tr('Câu cá','Fishing'),'fishing'],['kite',tr('Thả diều','Kites'),'kite'],['photo','Check-in','stamp']]){
   const tab=button(tabs,label,()=>{if(id!=='kite'&&kiteId)stopKite();if(id==='photo')kiteProvider?.stop('checkin');releaseHold();message='';active=id;render();});tab.prepend(ui3Icon(glyph,{size:18}));tab.dataset.coach=id==='photo'?'life.checkin.tab':'life.tab.'+id;tab.setAttribute('aria-pressed',String(id===active));
  }
  if(current()&&!serverState){shell.append(box('p',tr('Đang tải thú vui…','Loading leisure activities…'),'hobby-card'));root.append(shell);return;}
  if(active==='fish'){
   overlayContext?.overlay?.setHelp?.([tr('Mua cần và mồi tại Chợ Sắt.','Buy a rod and bait at Chợ Sắt.'),tr('Đi tới điểm câu, bấm E hoặc Câu cá trên bờ.','Walk to a fishing spot; press E or Fish on the bank.'),tr('Mang cá về chợ để bán.','Bring your fish to the market to sell.')]);
   const grid=box('div',null,'hobby-grid hobby-fish-grid'),main=box('div',null,'hobby-main');
   main.append(box('p',tr('Câu ngay trên bờ sông, bờ hồ.','Fish beside the real rivers and lakes.'),'hobby-card'));
   const target=nearestFish();if(target){const route=button(main,tr('Tới điểm câu','To fishing spot'),()=>{setDestination(fishingDestination(target));closeActivity();openPhone('maps');});route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));route.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+name(target));}
   grid.append(main);
   const side=box('aside',null,'hobby-sidebar');const gear=box('details',null,'hobby-card hobby-gear');gear.open=gearWasOpen??(!count(GEAR.rod.id)||!count(GEAR.bait.id));gear.append(box('summary',tr('Đồ câu · Mồi ','Gear · Bait ')+count(GEAR.bait.id)+(!count(GEAR.rod.id)?tr(' · Thiếu cần',' · No rod'):'')));
   const rod=box('div',null,'hobby-card-row');rod.append(box('span',tr('Cần tre','Bamboo rod')),box('strong',count(GEAR.rod.id)?tr('Đã có','Owned'):tr('Thiếu','Missing')));gear.append(rod);
   const bait=box('div',null,'hobby-card-row');bait.append(box('span',tr('Mồi','Bait')),box('strong',String(count(GEAR.bait.id))));gear.append(bait);
   if(nearest([MARKET],60)&&(!count(GEAR.rod.id)||!count(GEAR.bait.id))){
    if(!count(GEAR.rod.id))gear.append(button(gear,tr(`Mua cần · ${money(GEAR.rod.price)}`,`Buy rod · ${money(GEAR.rod.price)}`),()=>command('buy',GEAR.rod.id)));
    gear.append(button(gear,tr(`Mua 5 mồi · ${money(GEAR.bait.price)}`,`Buy 5 bait · ${money(GEAR.bait.price)}`),()=>command('buy',GEAR.bait.id)));
   }
   if(!current()){const wallet=box('div',null,'hobby-card-row');wallet.append(box('span',tr('Ví','Wallet')),box('strong',money(state.coins)));gear.append(wallet);}
   side.append(gear);
   const bag=box('details',null,'hobby-card hobby-bag');bag.open=bagWasOpen??false;const fishCount=FISH.reduce((sum,f)=>sum+count(f.id),0);bag.append(box('summary',tr('Túi cá · ','Fish bag · ')+fishCount+tr(' con',' fish')));if(!current())bag.append(box('small',`${money(state.daily.earned)} / ${money(FISH_DAILY_CAP)}`));
   const list=box('ul',null,'hobby-list');for(const f of FISH){const qty=count(f.id);if(!qty)continue;const li=box('li');li.append(box('span',`${name(f)} · ${qty}`),box('span',money(f.price),'hobby-money'));if(nearest([MARKET],60)){const sell=button(li,tr('Bán','Sell'),()=>command('sell',f.id));sell.classList.add('hobby-secondary');}list.append(li);}if(!list.children.length)list.append(box('li',tr('Chưa có cá.','No fish yet.')));bag.append(list);if(!nearest([MARKET],60)){const route=button(bag,tr('Tới chợ','To market'),()=>{setDestination({...MARKET,label:name(MARKET)});closeActivity();openPhone('maps');});route.setAttribute('aria-label',tr('Chỉ đường tới chợ','Directions to market'));route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}side.append(bag);grid.append(side);shell.append(grid);
  }else if(active==='kite'&&kiteProvider){
   overlayContext?.overlay?.setHelp?.([tr('Mua diều tại Chợ Sắt, mang tới bãi thả.','Buy a kite at Chợ Sắt and take it to a flying field.')]);
   const shop=box('section',null,'hobby-shop');for(const k of GEAR.kites){const card=box('section',null,'hobby-card hobby-kite-card');card.append(box('span',name(k)));if(count(k.id))card.append(box('span',tr('Đã có','Owned'),'hobby-chip'));else if(nearest([MARKET],60))button(card,tr('Mua · ','Buy · ')+money(k.price),()=>command('buy',k.id));else card.append(box('small',tr('Mua ở Chợ Sắt · ','Buy at Chợ Sắt · ')+money(k.price)));shop.append(card);}shell.append(shop);
   const target=kiteProvider.nearest(p());if(target){const route=button(shell,tr('Tới bãi thả','To kite field'),()=>{setDestination({...target,label:name(target)});closeActivity();openPhone('maps');});route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}
  }else if(active==='kite'){
   overlayContext?.overlay?.setHelp?.([tr('Giữ nút nhả dây để lên cao.','Hold to release line and climb.'),tr('Gió đổi, chỉnh lại dây.','Adjust the line as wind changes.'),tr('Thu diều để dừng.','Reel in the kite to stop.')]);
   const grid=box('div',null,'hobby-grid hobby-kite-grid');const main=box('div');main.className='hobby-main';const field=box('div',null,'hobby-playfield hobby-kite-field');field.setAttribute('aria-label',tr('Bãi thả diều','Kite field'));field.dataset.flying=String(!!kiteId);field.append(box('span',tr(`Gió ${Math.round(wind()*100)}%`,'Wind '+Math.round(wind()*100)+'%'),'hobby-kite-wind'),box('div',null,'hobby-kite-shape'),box('div',null,'hobby-kite-tail'));main.append(field);
   const lineCard=box('section',null,'hobby-card hobby-line-card');lineCard.append(box('h3',tr('Dây đã nhả','Released line')));const lineValue=box('strong',`${Math.round(flyingLine)} m`,'hobby-data');lineCard.append(lineValue);const range=document.createElement('input');range.type='range';range.min='5';range.max='45';range.value=String(Math.round(windLine));range.setAttribute('aria-label',tr('Độ dài dây diều','Kite line length'));range.oninput=()=>{windLine=Number(range.value);shownWind=Math.round(windLine);paintKites();};lineCard.append(range);lineReadout=lineValue;lineSlider=range;shownLine=Math.round(flyingLine);shownWind=Math.round(windLine);let stop;if(kiteId){stop=button(main,tr('Thu diều','Reel in kite'),stopKite);stop.classList.add('hobby-secondary');}grid.append(main);
   const side=box('aside',null,'hobby-sidebar');side.append(lineCard);const guide=box('section',null,'hobby-card');guide.append(box('p',canFly()?tr('Thả diều, giữ nút để lên cao.','Fly, then hold to climb.'):tr('Thả 14:00–18:00, ráo, có gió.','Fly 14:00–18:00, dry and breezy.')));if(!location){const route=button(guide,tr('Tới bãi thả','To kite field'),()=>{setDestination({...KITE_FIELDS[0],label:name(KITE_FIELDS[0])});closeActivity();openPhone('maps');});route.setAttribute('aria-label',tr('Chỉ đường tới bãi thả','Directions to kite field'));route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}if(!kiteId)side.append(guide);
   if(kiteId){const release=button(side,tr('Giữ để nhả dây','Hold to release line'),()=>{holdingKite=true;},{release:()=>{holdingKite=false;}});release.classList.add('hobby-primary');}
   if(stop)side.append(stop);const shop=box('details',null,'hobby-shop');shop.open=!!shopWasOpen;shop.append(box('summary',tr('Mua di\u1ec1u \u1edf ch\u1ee3','Buy kites at market')));for(const k of GEAR.kites){const card=box('section',null,'hobby-card hobby-kite-card');card.append(box('span',name(k)));const owned=count(k.id);if(owned){card.append(box('span',tr('Đã có','Owned'),'hobby-chip'));if(location&&!kiteId){const fly=button(card,tr('Thả diều','Fly kite'),()=>startKite(location,k.id));fly.classList.add('hobby-primary');fly.disabled=!canFly();fly.dataset.coach='life.kite.fly';}}else if(nearest([MARKET],60)){const buy=button(card,tr(`Mua · ${money(k.price)}`,`Buy · ${money(k.price)}`),()=>command('buy',k.id));buy.classList.add('hobby-secondary');}else card.append(box('small',tr(`Mua ở chợ · ${money(k.price)}`,`Buy at market · ${money(k.price)}`)));(owned?side:shop).append(card);}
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
 const app={id:'thu-vui',title:{vi:'Thú vui',en:'Leisure'},icon:'kite',order:9,solo:true,mount(host,_context,params){overlayContext=_context;root=host;message='';renderedHobby='';root.closest('.act-overlay')?.classList.add('act-hobby');if(params?.leisure==='photo'){if(kiteId)stopKite();kiteProvider?.stop('checkin');}if(['fish','kite','photo'].includes(params?.leisure))active=params.leisure;active||='fish';render();refresh();if(params?.overlay&&!params?.commerce&&(active==='fish'||active==='kite'&&kiteProvider))queueMicrotask(()=>{if(destroyed)return;const kind=active;closeActivity();closePhone();if(kind==='kite'){kiteProvider?.open(params);return;}const target=params?.spot?activeFish().find(s=>s.id===params.spot):nearestFish();if(target&&near(p(),target,3))void startFish(target);else if(target){setDestination(fishingDestination(target));openPhone('maps');}});},unmount(){kiteProvider?.stop('unmount');releaseHold();root?.closest('.act-overlay')?.classList.remove('act-hobby');root=null;notice=null;overlayContext=null;lineReadout=null;lineSlider=null;}};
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
  const progress=box('section',null,'hobby-card');progress.append(box('h3',tr('Đồ câu & túi cá','Fishing gear & bag')),box('p',FISH.reduce((sum,f)=>sum+count(f.id),0)+tr(' cá trong túi · ',' fish in bag · ')+tr('Mồi ','Bait ')+count(GEAR.bait.id)+' · '+(count(GEAR.rod.id)?tr('Đã có cần','Rod owned'):tr('Thiếu cần','No rod'))));if(!current())progress.append(box('small',tr('Đã bán hôm nay ','Sold today ')+money(state.daily.day===vnDay()?state.daily.earned:0)+' / '+money(FISH_DAILY_CAP)));
  button(progress,tr('Đồ câu & bán cá','Gear & fish sales'),()=>openActivity('thu-vui',{leisure:'fish',commerce:true}));const market=button(progress,tr('Tới Chợ Sắt','To Chợ Sắt'),()=>{setDestination({...MARKET,label:name(MARKET)});context.openApp('maps');});market.classList.add('hobby-direction');target.append(progress);
  if(kiteProvider){const kiteHost=box('section');target.append(kiteHost);kiteProvider.directory(kiteHost,context);}else{const sorted=[...KITE_FIELDS].sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z));sorted.forEach((s,i)=>row(s,'kite',tr('Thả diều','Kites'),'kite',i));}
  const sorted=[...CHECKINS].sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z));sorted.forEach((s,i)=>row(s,'photo','Check-in','camera',i));
 };
 const offInteract=addInteraction(pos=>{const hits=[];if(fishWorld?.active())return hits;for(const spot of FISHING_SPOTS){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);const facing=Math.cos((game.pState.yaw??spot.yaw)-spot.yaw)>.5;if(activeSpot(spot)&&(d<=3||d<=4.500001&&facing))hits.push({kind:'life2-fish',experienceSource:spot.id,experienceKind:'fish',label:`<b>E</b> — ${tr('Câu cá','Fish')}: ${name(spot)}`,d:facing?-1:d,run(){closeActivity();closePhone();void startFish(spot,4.500001);}});}for(const [list,kind,r] of [[kiteProvider?[]:KITE_FIELDS,'kite',85],[CHECKINS,'photo',12]])for(const spot of list){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);if(d<r)hits.push({kind:'life2',experienceSource:spot.id,experienceKind:kind==='photo'?'checkin':kind,label:`<b>E</b> — ${tr('Thử việc này','Try this')}: ${name(spot)}`,d,run(){active=kind;document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:spot.id}}));openActivity('thu-vui',{leisure:kind});}});}return hits;});
 let fishPrompt='',fishPromptTitle='',fishPromptBefore=null;
 const offFishPrompt=on('prompt',act=>{if(!game.isTouch?.())return;const b=document.getElementById('ctxBtn');if(!b)return;if(act?.kind==='life2-fish'){if(act.label===fishPrompt)return;if(!fishPrompt)fishPromptBefore={label:b.dataset.label,title:b.title,aria:b.getAttribute('aria-label')};fishPrompt=act.label;fishPromptTitle=act.label.replace(/<[^>]*>/g,'').replace(/^E\s*—\s*/,'');b.dataset.label=tr('Câu cá','Fish');b.title=fishPromptTitle;b.setAttribute('aria-label',fishPromptTitle);}else if(fishPrompt){if(b.title===fishPromptTitle&&fishPromptBefore){b.dataset.label=fishPromptBefore.label;b.title=fishPromptBefore.title;b.setAttribute('aria-label',fishPromptBefore.aria);}fishPrompt='';fishPromptBefore=null;}});
 const offPose=addPose(()=>fishWorld?.pose()||null);
 const offFrame=on('frame',(dt,time)=>{warmNearbyFish();fishWorld?.frame(dt,time);fishRemote?.update(time,now(),NIGHT_U.value>.5);if(mapCityx!==!!game.world?.cityx)refreshFishingLayer();if(cast&&Number.isFinite(now())&&now()>Date.parse(cast.expiresAt)+8000)cast=null;if(kiteId){const field=KITE_FIELDS.find(s=>s.id===kiteField);if(!field||!near(p(),field,85)||!canFly()){stopKite();if(field&&near(p(),field,85))issue(tr('Trời đổi, thu diều nhé.','Weather changed; kite reeled in.'));}else{flyingLine+=(windLine-flyingLine)*Math.min(1,dt*.8)*Math.max(.2,wind());if(Math.random()<.02)paintKites();}}for(const actor of company){actor.rig.group.visible=Math.hypot(p().x-actor.x,actor.z-p().z)<110;if(actor.rig.group.visible)actor.rig.head.rotation.y=Math.sin(performance.now()*.0007+actor.x)*.12;}
  if(holdingKite&&kiteId)windLine=Math.min(45,windLine+dt*8);
  if(root?.isConnected){if(kiteId){const rounded=Math.round(flyingLine);if(lineReadout&&rounded!==shownLine){shownLine=rounded;lineReadout.textContent=`${rounded} m`;}const roundedTarget=Math.round(windLine);if(lineSlider&&roundedTarget!==shownWind){shownWind=roundedTarget;lineSlider.value=String(roundedTarget);}}const key=[nearest([MARKET],60)?.id,nearest(FISHING_SPOTS,22)?.id,nearest(KITE_FIELDS,85)?.id,nearest(CHECKINS,12)?.id].join('|');if(key!==lastLocationKey){lastLocationKey=key;render();}}
 });
 const poll=setInterval(async()=>{if(game.net?.online){online=true;const r=await game.net.life2();if(r.ok){serverState=r.data;syncRemote(r.data);const c=r.data.cast;if(c&&(!Number.isFinite(now())||Date.parse(c.expires_at)>now())){cast={spotId:c.spot_id,castAt:c.cast_at,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;if(!kiteProvider&&kiteId&&kiteField){const flown=await game.net.life2({action:'kite',item:kiteField,kiteId,line:windLine,requestId:crypto.randomUUID()});if(!flown.ok){stopKite();issue(tr('Không giữ được diều trên trời.','Could not keep the kite flying.'));}}paintKites();if(root?.isConnected)render();}}else{kiteProvider?.setRemote([]);fishRemote?.setRemote([]);if(online){online=false;syncRemote(null);paintKites();render();}}},3500);
 return {destroy(){destroyed=true;if(fishWarmTimer){if(fishWarmIdle)globalThis.cancelIdleCallback?.(fishWarmTimer);else clearTimeout(fishWarmTimer);}fishWorld?.destroy();fishRemote?.destroy();unregisterLayer('fishing');kiteProvider?.stop('unmount');releaseHold();window.removeEventListener('keyup',releaseKey);window.removeEventListener('pointerup',releaseHold);window.removeEventListener('pointercancel',releaseHold);window.removeEventListener('blur',releaseHold);hobbySound.destroy();languageObserver.disconnect();clearInterval(poll);offInteract();offFishPrompt();offPose();offFrame();game.scene.remove(kiteGroup);for(const actor of company){game.scene.remove(actor.rig.group);actor.rig.mesh.geometry.dispose();}style.remove();}};
}
