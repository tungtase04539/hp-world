import * as THREE from 'three';
import {on,addInteraction,addPose} from './gamehooks.js';
import {openPhone,closePhone,notify} from './phone/registry.js';
import {registerActivityApp as registerPhoneApp,openActivity} from './phone/activities.js';
import {closeActivity,bindActivityInput} from './ui3/activity-overlay.js';
import {addPoint,setDestination} from './map2/index.js';
import {FISH,GEAR,FISH_DAILY_CAP,FISHING_SPOTS,KITE_FIELDS,CHECKINS,MARKET,near,life2Now,castPhase,kiteWeatherOk} from './shared/life2.js';
import {lang} from './i18n.js';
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
 let state=local(),online=false,serverState=null,active=null,cast=null,pull=0,windLine=12,flyingLine=5,kiteId=null,kiteField=null,root=null,notice=null,remote=[],lastLocationKey='',overlayContext=null;
 let lineReadout=null,lineSlider=null,shownLine=null,shownWind=null,reelMeter=null,shownPull=-1,renderedHobby='';
 let caughtFish=null,holdingReel=false,holdingKite=false,reelBusy=false,lastPhase='',message='';
 const hobbySound=createHobbySound();
 const releaseHold=()=>{holdingReel=false;holdingKite=false;};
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
 const money=n=>n.toLocaleString(lang==='en'?'en-US':'vi-VN')+tr(' đ',' ₫');
 const canFly=()=>kiteWeatherOk(day(),wind(),game.weather?.current?.precipitation??0);
 const languageObserver=new MutationObserver(()=>{for(const spot of CHECKINS)addPoint({id:'life2_'+spot.id,label:name(spot),icon:'camera',x:spot.x,z:spot.z,layer:'collectibles'});render();});
 languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const count=id=>current()?Number(serverState?.items?.find(i=>i.item_id===id)?.quantity||0):Number(state.items[id]||0);
 const stamps=()=>current()?serverState?.stamps||[]:state.stamps;
 game.life2={get stamps(){return [...stamps()];}};
 const issue=(text)=>{message=text;if(notice)notice.textContent=text;notify({app:'activities',title:text});};
 const nearest=(list,r)=>list.find(x=>near(p(),x,r));
 const saveLocal=()=>write(state);
 async function refresh(){online=!!game.net?.online;if(!online){serverState=null;render();return;}const r=await game.net.life2();if(r.ok){serverState=r.data;remote=r.data.nearbyKites||[];const c=r.data.cast;if(c&&(!Number.isFinite(now())||Date.parse(c.expires_at)>now())){if(c.spot_id!==cast?.spotId)pull=0;cast={spotId:c.spot_id,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;render();}}
 async function command(action,item,extra={}){
  const sound=()=>{if(action==='stamp')hobbySound.play('stamp');else if(action==='sell')void audioEvent('wallet.credit');};
  if(current()){
   const accountId=game.net.economyAccountId?.();if(!accountId)return issue(tr('Đợi đăng nhập xong đã nhá.','Wait for sign-in to finish.')),null;
   if(pending?.accountId!==accountId)pending=null;
   if(pending&&(pending.body.action!==action||pending.body.item!==item))return issue(tr('Thử lại giao dịch đang chờ trước nhé.','Retry the pending transaction first.')),null;
   if(!pending){pending={accountId,body:{action,item,requestId:crypto.randomUUID(),...extra}};remember();}
   const r=await game.net.life2(pending.body,accountId);if(!r.ok){if(r.status&&r.status<500){pending=null;remember();}issue(({insufficient_funds:tr('Chưa đủ tiền trong túi.','Not enough money.'),market_required:tr('Ghé chợ Tam Bạc đã nhá.','Go to Tam Bạc market first.'),riverbank_required:tr('Ra đúng bờ kè mới câu được.','Go to the riverbank to fish.'),gear_required:tr('Thiếu đồ rồi, ghé chợ nhé.','You need gear from the market.'),daily_cap:tr('Hôm nay bán vừa đủ rồi, để mai tiếp.','You have reached today’s fish sales limit.'),position_unavailable:tr('Đợi nhân vật đứng yên trên bờ một lát.','Wait on the bank for your position to sync.')})[r.error]||tr(`Chưa xong: ${r.error}`,`Could not complete: ${r.error}`));return null;}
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
   if(!count(GEAR.rod.id)||!count(GEAR.bait.id))return issue(tr('Mua cần với mồi ở chợ đã nhá.','Buy a rod and bait at the market first.')),null;
   state.items[GEAR.bait.id]--;out={...out,biteAt:new Date(Date.now()+3200).toISOString(),expiresAt:new Date(Date.now()+6100).toISOString()};
  }else if(action==='reel'){
   const caught=cast&&Date.now()>=Date.parse(cast.biteAt)&&Date.now()<=Date.parse(cast.expiresAt);
   out={...out,caught};if(caught){const fish=FISH[Math.floor(Math.random()*FISH.length)];state.items[fish.id]=(state.items[fish.id]||0)+1;out.fishId=fish.id;}
  }else if(action==='sell'){
   const fish=FISH.find(f=>f.id===item);
   if(!nearest([MARKET],60))return issue(tr('Ra chợ mới bán được.','Go to the market to sell.')),null;
   if(!fish||!count(item))return issue(tr('Chưa có cá để bán.','No fish to sell.')),null;
   if(state.daily.earned+fish.price>FISH_DAILY_CAP)return issue(tr('Hôm nay bán đủ rồi.','Daily sales limit reached.')),null;
   state.items[item]--;state.coins+=fish.price;state.daily.earned+=fish.price;out.earned=fish.price;
  }else if(action==='stamp'){
   const spot=CHECKINS.find(x=>x.id===item);if(!spot||!near(p(),spot,12)||spot.night&&day()>=6&&day()<18)return issue(tr('Đứng đúng chỗ và đúng giờ đã nhá.','Stand at the right spot at the right time.')),null;
   if(!state.stamps.includes(item))state.stamps.push(item);
  }else if(action==='kite')return out;
  sound();saveLocal();render();if(['stamp','cast'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&out.caught)game.resident?.signal('life:activity');return out;
 }
 const fishGroup=new THREE.Group(),kiteGroup=new THREE.Group();fishGroup.name='life2_fishing';kiteGroup.name='life2_kites';game.scene.add(fishGroup,kiteGroup);
 // Small ambient company uses the same humanoid rig as the local crowd; poses are authored here.
 const company=[
  {site:FISHING_SPOTS[0],dx:4,dz:0,shirt:0x476a7a,kind:'fish'},
  {site:FISHING_SPOTS[3],dx:5,dz:2,shirt:0x8c695a,kind:'fish'},
  {site:KITE_FIELDS[0],dx:7,dz:1,shirt:0xd1684a,kind:'kite'},
 ].map(spec=>{const rig=makeHumanoid({shirt:spec.shirt,shorts:0x343d4d,hat:'cap'});const x=spec.site.x+spec.dx,z=spec.site.z+spec.dz;rig.group.position.set(x,game.surfaceY(x,z),z);rig.group.rotation.y=spec.kind==='fish'?.2:1.1;rig.armL.rotation.x=-.65;rig.armR.rotation.x=-.9;rig.foreL.rotation.x=-.4;rig.foreR.rotation.x=-.25;rig.group.visible=false;game.scene.add(rig.group);return {...spec,rig,x,z};});
 function line(group,a,b,color){const geo=new THREE.BufferGeometry().setFromPoints([a,b]),mat=new THREE.LineBasicMaterial({color});const obj=new THREE.Line(geo,mat);group.add(obj);return obj;}
 function clearGroup(group){for(const child of [...group.children]){child.geometry?.dispose();child.material?.dispose?.();group.remove(child);}}
 function paintFishing(){clearGroup(fishGroup);if(!cast)return;const spot=FISHING_SPOTS.find(s=>s.id===cast.spotId);if(!spot)return;const pos=p(),y=pos.y||game.surfaceY(pos.x,pos.z);
  const dz=spot.waterDz,tipZ=spot.z+dz*2,bobZ=spot.z+dz*18,bobY=waterLevelAt(spot.x,bobZ)+.15;
  const grip=new THREE.Vector3(pos.x,y+1,pos.z),tip=new THREE.Vector3(spot.x,y+2.1,tipZ),rodVec=tip.clone().sub(grip);
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.025,.05,rodVec.length(),6),new THREE.MeshLambertMaterial({color:0x785638}));
  rod.position.copy(grip).add(tip).multiplyScalar(.5);rod.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),rodVec.normalize());fishGroup.add(rod);
  line(fishGroup,new THREE.Vector3(spot.x,y+2.1,tipZ),new THREE.Vector3(spot.x,bobY,bobZ),0xdad2aa);
  const bob=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),new THREE.MeshBasicMaterial({color:castPhase(cast,now())==='bite'?0xff7744:0xffffff}));bob.position.set(spot.x,bobY,bobZ);fishGroup.add(bob);
 }
 function paintKites(){clearGroup(kiteGroup);const list=[];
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
 async function startCast(spot){if(!spot)return issue(tr('Ra bờ kè để thả mồi nhé.','Go to the riverbank to cast.'));if(cast)return issue(tr('Phao còn trên nước đấy.','Your float is still in the water.'));caughtFish=null;message='';const r=await command('cast',spot.id);if(!r)return;cast={spotId:spot.id,biteAt:r.biteAt,expiresAt:r.expiresAt};pull=0;active='fish';paintFishing();render();for(const at of [r.biteAt,r.expiresAt]){const delay=Date.parse(at)-now();if(Number.isFinite(delay))setTimeout(render,Math.max(0,delay));}}
 async function reel(){if(!cast||reelBusy)return;reelBusy=true;holdingReel=false;const old=cast;try{const r=await command('reel',old.spotId);cast=null;pull=0;clearGroup(fishGroup);if(r){caughtFish=r.caught?FISH.find(f=>f.id===r.fishId)||null:null;if(r.caught)hobbySound.play('catch');issue(r.caught?tr(`Dính ${caughtFish?.vi||'cá'} rồi! Cất vào túi nhé.`,`Caught a ${name(caughtFish||{vi:'fish',en:'fish'})}! Added to your bag.`):tr('Trượt rồi, thả mồi lại nhé.','It got away. Cast again.'));}render();}finally{reelBusy=false;}}
 function hook(){if(!cast)return;const phase=castPhase(cast,now());if(phase==='unsynced')return issue(tr('Đợi đồng bộ giờ máy chủ một lát.','Waiting for the server clock to sync.'));if(phase==='waiting')return issue(tr('Phao còn yên, đợi chút nhá.','The float is still. Wait a moment.'));if(phase==='expired')return reel();if(!pull){pull=.05;hobbySound.play('hook');issue(tr('Giật trúng rồi! Giữ để kéo dây nhé.','Hooked! Hold to reel it in.'));render();return;}holdingReel=true;}
 async function startKite(field,id){if(!canFly())return issue(tr('Chờ chiều có gió, trời ráo hãy thả diều nhá.','Wait for a dry, breezy afternoon to fly a kite.'));if(!count(id))return issue(tr('Ghé chợ mua diều trước nhé.','Buy a kite at the market first.'));if(current()){const r=await game.net.life2({action:'kite',item:field.id,kiteId:id,line:5,requestId:crypto.randomUUID()});if(!r.ok)return issue(tr('Chưa thả được diều.','Could not fly the kite.'));}kiteId=id;kiteField=field.id;flyingLine=5;active='kite';render();paintKites();document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:field.id}}));}
 function stopKite(){holdingKite=false;kiteId=null;kiteField=null;flyingLine=5;windLine=12;if(current())game.net.life2({action:'kite_stop',item:'',requestId:crypto.randomUUID()}).catch(()=>{});paintKites();render();}
 function nav(label,target){button(root,label,()=>{setDestination({...target,label:name(target)});closeActivity();openPhone('maps');});}
 function section(title){root.append(box('h3',title));}
 function render(){
  if(!root?.isConnected)return;
  const location=active==='fish'?nearest(FISHING_SPOTS,22):active==='kite'?nearest(KITE_FIELDS,85):nearest(CHECKINS,12);
  const metres=location?Math.round(Math.hypot(p().x-location.x,p().z-location.z)):null;
  const signature=JSON.stringify([active,lang,current(),!!serverState,serverState?.items,serverState?.stamps,state.items,state.stamps,state.coins,state.daily,cast?.spotId,cast?.biteAt,cast?.expiresAt,cast&&castPhase(cast,now()),pull>0,caughtFish?.id,kiteId,location?.id,metres,nearest([MARKET],60)?.id,message,pending?.body?.requestId,canFly(),Math.round(wind()*100),day()>=6&&day()<18]);
  if(signature===renderedHobby)return;renderedHobby=signature;
  const focusCoach=root.contains?.(document.activeElement)?document.activeElement.dataset?.coach:null;
  const gearWasOpen=root.querySelector('.hobby-gear')?.open,bagWasOpen=root.querySelector('.hobby-bag')?.open,shopWasOpen=root.querySelector('.hobby-shop')?.open;
  lineReadout=null;lineSlider=null;reelMeter=null;shownPull=-1;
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
   const tab=button(tabs,label,()=>{if(id!=='kite'&&kiteId)stopKite();releaseHold();message='';active=id;render();});tab.prepend(ui3Icon(glyph,{size:18}));tab.dataset.coach=id==='photo'?'life.checkin.tab':'life.tab.'+id;tab.setAttribute('aria-pressed',String(id===active));
  }
  if(current()&&!serverState){shell.append(box('p',tr('Đang tải thú vui…','Loading leisure activities…'),'hobby-card'));root.append(shell);return;}
  if(active==='fish'){
   overlayContext?.overlay?.setHelp?.([tr('Đứng yên trên bờ để câu','Stay still on the bank.'),tr('Phao chìm thì bấm Giật ngay','Float dips: tap Hook now.'),tr('Giữ nút kéo dây tới đầy','Hold to fill the reel meter.')]);
   const grid=box('div',null,'hobby-grid hobby-fish-grid');const main=box('div');main.className='hobby-main';
   const surface=box('div',null,'hobby-playfield hobby-fishing-field');surface.setAttribute('aria-label',tr('Mặt nước câu cá','Fishing water'));
   surface.append(box('div',null,'hobby-water'),box('div',null,'hobby-waves'));
   if(cast){const lineEl=box('div',null,'hobby-line');lineEl.className+=' hobby-line';surface.append(lineEl);const bob=box('div',null,'hobby-bobber');bob.setAttribute('aria-hidden','true');bob.append(box('span'),box('span'));surface.append(bob);}
   const phase=cast?castPhase(cast,now()):'idle';const phaseText={unsynced:tr('Đang đồng bộ giờ máy chủ…','Syncing server clock…'),waiting:tr('Phao yên · đợi chút.','Float is still · wait a moment.'),bite:tr('Phao nhấp nháy! Giật ngay!','Float is moving! Hook it now!'),expired:tr('Cá đi rồi, thu cần thôi.','The fish is gone. Reel in.'),idle:tr('Bấm “Thả mồi” để câu.','Cast your bait to start fishing.')};
   const status=box('p',pull?tr('Giữ nút để kéo cá vào bờ.','Hold the button to reel in.'):phaseText[phase]||phaseText.idle,'hobby-status');status.dataset.hot=String(phase==='bite'&&!pull);surface.dataset.phase=phase;surface.append(status);main.append(surface);
   if(caughtFish){const reward=box('div',null,'hobby-caught');reward.setAttribute('role','status');reward.append(ui3Icon('fishing',{size:32}),box('strong',name(caughtFish)),box('span',tr('Đã cất vào túi','Added to your bag')));surface.append(reward);}
   if(cast&&pull){const meter=box('div',null,'hobby-reel');meter.setAttribute('role','progressbar');meter.setAttribute('aria-label',tr('Kéo dây','Reeling in'));meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','100');shownPull=Math.floor(pull*10);meter.setAttribute('aria-valuenow',String(shownPull*10));const fill=box('span');fill.style.width=`${shownPull*10}%`;meter.append(fill);surface.append(meter);reelMeter=meter;}
   const actionLabel=cast?(pull?tr('Giữ để kéo dây','Hold to reel in'):phase==='bite'?tr('Giật ngay!','Hook now!'):phase==='expired'?tr('Thu cần','Reel in'):tr('Canh giật','Watch float')):tr('Thả mồi','Cast');const primary=button(main,actionLabel,()=>cast?hook():startCast(nearest(FISHING_SPOTS,22)),{immediate:phase==='bite',release:pull?()=>{holdingReel=false;}:null});primary.classList.add('hobby-primary');primary.dataset.hot=String(phase==='bite'&&!pull);primary.dataset.coach='life.fish.cast';primary.disabled=reelBusy||!cast&&(!location||!count(GEAR.rod.id)||!count(GEAR.bait.id));

   if(!nearest(FISHING_SPOTS,22)){const target=FISHING_SPOTS.reduce((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)<Math.hypot(p().x-b.x,p().z-b.z)?a:b);const route=button(main,tr('Chỉ đường tới bờ kè','Directions to riverbank'),()=>{setDestination({...target,label:name(target)});closeActivity();openPhone('maps');});route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}
   grid.append(main);
   const side=box('aside',null,'hobby-sidebar');const gear=box('details',null,'hobby-card hobby-gear');gear.open=gearWasOpen??(!count(GEAR.rod.id)||!count(GEAR.bait.id));gear.append(box('summary',tr('Đồ câu · Mồi ','Gear · Bait ')+count(GEAR.bait.id)+(!count(GEAR.rod.id)?tr(' · Thiếu cần',' · No rod'):'')));
   const rod=box('div',null,'hobby-card-row');rod.append(box('span',tr('Cần câu tre','Bamboo rod')),box('strong',count(GEAR.rod.id)?tr('Đã có','Owned'):tr('Thiếu','Missing')));gear.append(rod);
   const bait=box('div',null,'hobby-card-row');bait.append(box('span',tr('Mồi','Bait')),box('strong',String(count(GEAR.bait.id))));gear.append(bait);
   if(nearest([MARKET],60)&&(!count(GEAR.rod.id)||!count(GEAR.bait.id))){
    if(!count(GEAR.rod.id))gear.append(button(gear,tr(`Mua cần · ${money(GEAR.rod.price)}`,`Buy rod · ${money(GEAR.rod.price)}`),()=>command('buy',GEAR.rod.id)));
    gear.append(button(gear,tr(`Mua 5 mồi · ${money(GEAR.bait.price)}`,`Buy 5 bait · ${money(GEAR.bait.price)}`),()=>command('buy',GEAR.bait.id)));
   }
   if(!current()){const wallet=box('div',null,'hobby-card-row');wallet.append(box('span',tr('Ví','Wallet')),box('strong',money(state.coins)));gear.append(wallet);}
   side.append(gear);
   const bag=box('details',null,'hobby-card hobby-bag');bag.open=bagWasOpen??false;const fishCount=FISH.reduce((sum,f)=>sum+count(f.id),0);bag.append(box('summary',tr('Túi cá · ','Fish bag · ')+fishCount+tr(' con',' fish')));if(!current())bag.append(box('small',`${money(state.daily.earned)} / ${money(FISH_DAILY_CAP)}`));
   const list=box('ul',null,'hobby-list');for(const f of FISH){const qty=count(f.id);if(!qty)continue;const li=box('li');li.append(box('span',`${name(f)} · ${qty}`),box('span',money(f.price),'hobby-money'));if(nearest([MARKET],60)){const sell=button(li,tr('Bán','Sell'),()=>command('sell',f.id));sell.classList.add('hobby-secondary');}list.append(li);}if(!list.children.length)list.append(box('li',tr('Chưa có cá.','No fish yet.')));bag.append(list);if(!nearest([MARKET],60)){const route=button(bag,tr('Tới chợ','To market'),()=>{setDestination({...MARKET,label:name(MARKET)});closeActivity();openPhone('maps');});route.setAttribute('aria-label',tr('Chỉ đường tới chợ','Directions to market'));route.classList.add('hobby-direction');route.prepend(ui3Icon('navigate',{size:18}));}side.append(bag);grid.append(side);shell.append(grid,primary);
  }else if(active==='kite'){
   overlayContext?.overlay?.setHelp?.([tr('Giữ nút để nhả dây, diều lên cao.','Hold to release line and climb.'),tr('Gió đổi, chỉnh lại dây.','Adjust the line as wind changes.'),tr('Thu diều để dừng.','Reel in the kite to stop.')]);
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
 const app={id:'thu-vui',title:{vi:'Thú vui',en:'Leisure'},icon:'assets/uikit/icons/quest.svg',order:9,solo:true,mount(host,_context,params){overlayContext=_context;root=host;message='';renderedHobby='';root.closest('.act-overlay')?.classList.add('act-hobby');if(['fish','kite','photo'].includes(params?.leisure))active=params.leisure;active||='fish';render();refresh();},unmount(){releaseHold();root?.closest('.act-overlay')?.classList.remove('act-hobby');root=null;notice=null;overlayContext=null;lineReadout=null;lineSlider=null;reelMeter=null;}};
 registerPhoneApp(app,game);
 app.directory=(host,context)=>{
  const target=box('section',null,'a4-life-list');host.append(target);
  for(const [id,title,list,glyph] of [['fish',tr('Câu cá','Fishing'),FISHING_SPOTS,'activities'],['kite',tr('Thả diều','Kites'),KITE_FIELDS,'kite'],['photo','Check-in',CHECKINS,'camera']]){
   const sorted=[...list].sort((a,b)=>Math.hypot(p().x-a.x,p().z-a.z)-Math.hypot(p().x-b.x,p().z-b.z));
   for(const [index,spot] of sorted.entries()){
    const row=box('article',null,'a4-life-row');row.append(ui3Icon(glyph));const words=box('div');
    const view=button(words,title+' · '+name(spot),()=>openActivity('thu-vui',{leisure:id}));view.classList.add('a4-life-name');view.dataset.coach=id==='photo'&&index===0?'life.checkin.tab':'life.view.'+spot.id;
    words.append(box('small',Math.round(Math.hypot(p().x-spot.x,p().z-spot.z))+' m'));row.append(words);
    const route=button(row,'',()=>{setDestination({...spot,label:name(spot)});context.openApp('maps');});route.classList.add('a4-life-route');route.append(ui3Icon('navigate',{size:20}));route.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+name(spot));target.append(row);
   }
  }
 };
 const offInteract=addInteraction(pos=>{const hits=[];for(const [list,kind,r] of [[FISHING_SPOTS,'fish',22],[KITE_FIELDS,'kite',85],[CHECKINS,'photo',12]])for(const spot of list){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);if(d<r)hits.push({kind:'life2',label:`<b>E</b> — ${tr('Thử việc này','Try this')}: ${name(spot)}`,d,run(){active=kind;document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:spot.id}}));openActivity('thu-vui',{leisure:kind});}});}return hits;});
 const offPose=addPose(()=>{const spot=cast&&castPhase(cast,now())!=='expired'&&FISHING_SPOTS.find(s=>s.id===cast.spotId);return spot&&near(p(),spot,8)?{x:p().x,z:p().z,yaw:spot.waterDz<0?0:Math.PI,sit:true}:null;});
 const offFrame=on('frame',(dt)=>{if(cast){if(Number.isFinite(now())&&now()>Date.parse(cast.expiresAt)+8000){cast=null;clearGroup(fishGroup);}else if(Math.random()<.02)paintFishing();}if(kiteId){const field=KITE_FIELDS.find(s=>s.id===kiteField);if(!field||!near(p(),field,85)||!canFly()){stopKite();if(field&&near(p(),field,85))issue(tr('Gió hoặc thời tiết đã đổi, thu diều nhé.','The wind or weather changed; kite reeled in.'));}else{flyingLine+=(windLine-flyingLine)*Math.min(1,dt*.8)*Math.max(.2,wind());if(Math.random()<.02)paintKites();}}for(const actor of company){actor.rig.group.visible=Math.hypot(p().x-actor.x,actor.z-p().z)<110;if(actor.rig.group.visible)actor.rig.head.rotation.y=Math.sin(performance.now()*.0007+actor.x)*.12;}
  if(holdingReel&&cast&&pull&&!reelBusy){pull=Math.min(1,pull+dt*1.8);const step=Math.floor(pull*10);if(reelMeter&&step!==shownPull){shownPull=step;reelMeter.setAttribute('aria-valuenow',String(step*10));reelMeter.firstElementChild.style.width=`${step*10}%`;}if(pull>=1)void reel();}
  if(holdingKite&&kiteId)windLine=Math.min(45,windLine+dt*8);
  if(root?.isConnected){const phase=cast?castPhase(cast,now()):'idle';if(phase!==lastPhase){if(phase==='bite')hobbySound.play('bite');lastPhase=phase;render();}if(kiteId){const rounded=Math.round(flyingLine);if(lineReadout&&rounded!==shownLine){shownLine=rounded;lineReadout.textContent=`${rounded} m`;}const roundedTarget=Math.round(windLine);if(lineSlider&&roundedTarget!==shownWind){shownWind=roundedTarget;lineSlider.value=String(roundedTarget);}}const key=[nearest([MARKET],60)?.id,nearest(FISHING_SPOTS,22)?.id,nearest(KITE_FIELDS,85)?.id,nearest(CHECKINS,12)?.id].join('|');if(key!==lastLocationKey){lastLocationKey=key;render();}}
 });
 const poll=setInterval(async()=>{if(game.net?.online){online=true;const r=await game.net.life2();if(r.ok){serverState=r.data;remote=r.data.nearbyKites||[];const c=r.data.cast;if(c&&(!Number.isFinite(now())||Date.parse(c.expires_at)>now())){if(c.spot_id!==cast?.spotId)pull=0;cast={spotId:c.spot_id,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;if(kiteId&&kiteField){const flown=await game.net.life2({action:'kite',item:kiteField,kiteId,line:windLine,requestId:crypto.randomUUID()});if(!flown.ok){stopKite();issue(tr('Không giữ được diều trên trời.','Could not keep the kite flying.'));}}paintKites();if(root?.isConnected)render();}}else if(online){online=false;remote=[];paintKites();render();}},3500);
 return {destroy(){releaseHold();window.removeEventListener('keyup',releaseKey);window.removeEventListener('pointerup',releaseHold);window.removeEventListener('pointercancel',releaseHold);window.removeEventListener('blur',releaseHold);hobbySound.destroy();languageObserver.disconnect();clearInterval(poll);offInteract();offPose();offFrame();game.scene.remove(fishGroup,kiteGroup);for(const actor of company){game.scene.remove(actor.rig.group);actor.rig.mesh.geometry.dispose();}style.remove();}};
}
