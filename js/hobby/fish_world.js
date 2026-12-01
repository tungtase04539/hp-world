import {on} from '../gamehooks.js';
import {bindActivityInput,activityIsOpen} from '../ui3/activity-overlay.js';
import {setDestination} from '../map2/index.js';
import {openPhone} from '../phone/registry.js';
import {icon} from '../ui3/icon.js';
import {lang} from '../i18n.js';
import {NIGHT_U} from '../daynight.js';
import {GEAR,MARKET,FISH,BAITS,RODS,ownsGear} from '../shared/life2.js';
import {FishSession,canFishAt} from './fish_state.js';
import {createFishMeshes} from './fish_mesh.js';
const tr=(vi,en)=>lang==='en'?en:vi;
const COPY={ready:['Sẵn sàng · thả câu','Ready · cast'],casting:['Đang thả câu','Casting'],floating:['Phao yên · chờ cá','Float still · waiting'],nibble:['Phao khẽ động','A little nibble'],bite:['Cá cắn! Giật!','Bite! Hook!'],hooked:['Giữ để kéo','Hold to reel'],reeling:['Giữ để kéo','Hold to reel'],run:['Thả lỏng một chút','Let the line relax'],settling:['Đang thu cá','Reeling in'],catch:['Được cá!','Got one!'],miss:['Cá sổng mất','It got away'],result:['Được cá!','Got one!'],returning:['Thu lại dây câu','Retrieving the line'],expired:['Cá đi rồi · thu dây','Fish gone · reel in'],unsynced:['Đang đồng bộ giờ','Syncing the clock'],gear:['Thiếu cần/mồi · ghé Chợ Sắt','Need rod/bait · visit Chợ Sắt']};
const LABELS={ready:['Thả câu','Cast'],casting:['Thả câu','Cast'],floating:['Chờ cá','Wait'],nibble:['Chờ cá','Wait'],bite:['Giật!','Hook!'],hooked:['Giữ để cuộn','Hold to reel'],reeling:['Giữ để cuộn','Hold to reel'],run:['Nhả tay','Release'],expired:['Thu dây','Reel in'],result:['Câu lại','Cast again'],returning:['Thu dây','Reel in'],settling:['Thu dây','Reel in'],unsynced:['Đợi chút','Wait']};
const PROGRESS=Array.from({length:101},(_,i)=>i+'%'),VALUES=Array.from({length:101},(_,i)=>String(i)),CATCH_VIBRATION=[20,40,20];
export function createFishWorld(game,api){
 let style=null;
 function loadStyle(){if(style)return;style=document.createElement('link');style.rel='stylesheet';style.href='css/ui3/hobby-world.css';document.head.append(style);}
 const meshes=createFishMeshes(game),poseValue={x:0,z:0,y:0,yaw:0,sit:false};
 let hud=null,status=null,statusText=null,primary=null,primaryText=null,primaryGlyph=null,reward=null,shown='',shownProgress=-1,shownLang='',lastStamp=0,poseOn=false,dead=false,stowing=0,rewardTimer=0,outcome='',spotText=null,baitText=null,shownBait=-1,oldCast=null,oldSeconds=-1,oldLang='';
 let rewardPending=false,reduced=false,acceptedCasts=0,sessionOpen=false,gearButton=null,gearPopover=null,shownRod='',shownBaitId='';
 const equipped=()=>api.equip?.()||{rod:'life2_rod',bait:'life2_bait_cam'};
 const owns=id=>api.owns?.(id)??ownsGear(id,api.count(id));
 let camSaved=null,camEase=0,camTarget=0,camDrag=0,camDist=0,night=false,gearNotice=false,gearWalk=0,gearX=0,gearZ=0;
 const session=new FishSession({command:api.command,now:api.now,rtt:api.rtt,event:signal,cleanup:endSession});
 function vibrate(value){if(!game.isTouch?.())return;try{if(localStorage.getItem('hp3d.vibrate')!=='0')navigator.vibrate?.(value);}catch{}}
 function signal(event){
  if(event==='authority')acceptedCasts++;
  if(event==='release')meshes.release();
  else if(event==='land'||event==='nibble')meshes.burst(event==='nibble');
  else if(event==='bite'){meshes.burst();api.sound.play('bite');vibrate(40);}
  else if(event==='hook')api.sound.play('hook');
  else if(event==='catch'){
   outcome='catch';shown='';const fish=FISH.find(f=>f.id===session.fishId);meshes.catchFish(session.fishId);api.sound.play('catch');vibrate(CATCH_VIBRATION);
   if(fish){showReward(fish);const old=api.progress('fish');api.recordProgress('fish',{caught:(old.caught||0)+1,lastFish:fish.id});}
  }else if(event==='miss'){outcome='miss';shown='';api.sound.play('miss');}
  else if(event==='error'){if(api.error?.()==='gear_required'){session.end('gear');showHud(true);return;}if(session.phase==='returning')meshes.retrieve();game.ui.toast(api.message()||tr('Chưa thả được · thử lại','Could not cast · try again'));}
  else if(event==='cast'){outcome='';closeReward();}
  else if(event==='ready'&&rewardPending)revealReward();
  updateHud();
 }
 function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
 function closeReward(){rewardPending=false;clearTimeout(rewardTimer);rewardTimer=0;if(reward)reward.hidden=true;}
 function showReward(fish){
  if(!reward)return;closeReward();reward.replaceChildren();const panel=element('div','fish-art'),img=element('img');img.src='assets/uikit/activities/fish/'+fish.id.replace('fish_','fish-').replaceAll('_','-')+'-256.png';img.alt='';panel.append(img);
  const minutes=Math.floor(((game.dayNight?.hours??9)%24)*60),time=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  reward.append(panel,element('strong','',lang==='en'?fish.en:fish.vi),element('p','fish-place',(lang==='en'?session.spot.en:session.spot.vi)+tr(' · lúc ',' · at ')+time));if(reduced)revealReward();else rewardPending=true;
 }
 function revealReward(){if(!reward)return;rewardPending=false;reward.hidden=false;rewardTimer=setTimeout(()=>{closeReward();updateHud();},8000);}
 function spotLabel(spot){const label=lang==='en'?spot.en:spot.vi,split=label.indexOf(' · '),suffix=split<0?'':label.slice(split+3);return suffix&&!/^\d+(?: · \d+)*$/.test(suffix)?suffix:label;}
 function input(){if(!session.active)return;closeReward();if(oldCast){refreshOldFloat();if(oldCast)return;}if(session.phase==='ready'||session.phase==='result'){const id=equipped().rod;meshes.setRod?.(id);shownRod=id;}gearPopover?.remove();gearPopover=null;session.press();updateHud();}
 function release(){session.release();}
 function showHud(missing=false){
  loadStyle();gearNotice=missing;gearWalk=0;gearX=game.pState.pos.x;gearZ=game.pState.pos.z;lastStamp=performance.now();hud?.remove();
  hud=element('div');const controls=element('div','fish-controls');hud.append(controls);hud.id='hobbyHud';hud.dataset.hud='';hud.dataset.hobby='fish';hud.dataset.touch=String(!!game.isTouch?.());
  status=element('p','fish-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');const glyph=element('img');glyph.src='assets/uikit/activities/icons/ic-phao-can-24.svg';glyph.alt='';statusText=element('span');status.append(glyph,statusText);controls.append(status);
  if(!missing){primary=element('button','fish-primary');primary.type='button';primary.dataset.coach='life.fish.cast';const inner=element('span','fish-primary-inner');primaryGlyph=element('img');primaryGlyph.alt='';primaryGlyph.src='assets/uikit/activities/icons/ic-cau-ca-24.svg';primaryText=element('span');inner.append(primaryGlyph);primary.append(inner);controls.append(primary);const label=element('div','fish-label');primaryText.className='fish-label-text';label.append(primaryText,element('kbd','fish-key','Space'));controls.append(label);}
  else{primary=null;const route=element('button','fish-market',tr('Tới Chợ Sắt','To Chợ Sắt'));route.type='button';bindActivityInput(route,()=>{setDestination({...MARKET,label:lang==='en'?MARKET.en:MARKET.vi});endSession('route');openPhone('maps');});hud.append(route);}
  if(!missing){gearButton=element('button','fish-gear',tr('Đồ','Gear'));gearButton.type='button';gearButton.setAttribute('aria-label',tr('Chọn đồ câu','Choose fishing gear'));bindActivityInput(gearButton,toggleGear);hud.append(gearButton);}
  const close=element('button','fish-exit');close.type='button';close.setAttribute('aria-label',tr('Cất cần','Stow rod'));close.title=tr('Cất cần','Stow rod');close.append(icon('close',{size:18}),element('span','',tr('Cất cần','Stow rod')));bindActivityInput(close,()=>session.active?session.end('close'):endSession('close'));hud.append(close);
  if(!missing){const place=element('div','fish-spot');spotText=element('span','fish-spot-name');baitText=element('span','fish-bait');place.append(spotText,baitText);hud.append(place);reward=element('div','fish-reward');reward.setAttribute('role','status');reward.hidden=true;hud.append(reward);}
  document.body.append(hud);document.body.classList.add('hobby-active');shown='';shownLang='';shownProgress=-1;shownBait=-1;
  if(missing){statusText.textContent=tr(...COPY.gear);hud.dataset.phase='gear';}else updateHud();
 }
 function toggleGear(){
  if(!hud||!['ready','result'].includes(session.phase))return;
  if(gearPopover){gearPopover.remove();gearPopover=null;return;}
  gearPopover=element('section','fish-gear-popover pc-kit');gearPopover.setAttribute('aria-label',tr('Chọn đồ câu','Choose fishing gear'));
  for(const item of [...RODS,...BAITS]){
   if(!owns(item.id)&&!BAITS.includes(item))continue;
   const row=element('div','fish-gear-row'),label=(lang==='en'?item.en:item.vi)+(BAITS.includes(item)?' · '+(item.default?'∞':api.count(item.id)):'');row.append(element('span','',label));
   const useLabel=tr('Dùng','Use'),routeLabel=tr('Chỉ đường','Directions');
   const b=element('button','pc-btn',owns(item.id)?useLabel:routeLabel);b.type='button';
   if(!owns(item.id))row.dataset.unowned='true';
   bindActivityInput(b,()=>{if(owns(item.id)){api.setEquip?.(item.id);meshes.setRod?.(equipped().rod);gearPopover?.remove();gearPopover=null;shownBait=-1;updateHud();}else void api.directions?.(item.id);});row.append(b);gearPopover.append(row);
  }hud.append(gearPopover);
 }
 function updateHud(){
  if(!hud||!primary)return;const phase=oldCast?'oldcast':session.runLock&&session.phase==='reeling'?'run':session.phase;
  if(shown!==phase||shownLang!==lang){shown=phase;shownLang=lang;hud.dataset.phase=phase;const words=COPY[phase==='result'?outcome:phase]||COPY.ready;if(!oldCast)statusText.textContent=tr(words[0],words[1]);const label=LABELS[phase]||LABELS.ready;primaryText.textContent=tr(label[0],label[1]);primaryGlyph.src='assets/uikit/activities/icons/'+(phase==='reeling'||phase==='run'?'ic-cuon-day-24.svg':phase==='bite'?'ic-phao-can-24.svg':'ic-cau-ca-24.svg');primary.setAttribute('aria-label',primaryText.textContent);primary.disabled=!['ready','bite','hooked','reeling','run','expired','result'].includes(phase);
   if(spotText)spotText.textContent=spotLabel(session.spot);shownBait=-1;
   bindActivityInput(primary,input,{immediate:phase==='bite',release:phase==='reeling'||phase==='hooked'||phase==='run'?release:null});
  }
  if(gearButton)gearButton.hidden=!['ready','result'].includes(phase);
  const baitId=equipped().bait,bait=api.count(baitId);if(baitText&&(shownBait!==bait||shownBaitId!==baitId)){shownBait=bait;shownBaitId=baitId;const entry=BAITS.find(row=>row.id===baitId)||BAITS[0];baitText.textContent=(lang==='en'?entry.en:entry.vi)+(entry.default?' ∞':' · '+bait);}
  const n=Math.round(session.progress*100);if(n!==shownProgress){shownProgress=n;primary.style.setProperty('--fish-progress',PROGRESS[n]);primary.setAttribute('aria-valuenow',VALUES[n]);}
 }
 function start(spot){
  if(dead||!canFishAt(spot,game.pState.pos,!!game.world.cityx)||game.pState.mounted||game.interior?.active||game.home?.active)return false;
  if(session.active)session.end('restart');
  const live=api.liveCast?.(),now=api.now(),valid=live&&(!Number.isFinite(now)||Date.parse(live.expiresAt)>now),resume=valid&&live.spotId===spot.id;oldCast=valid&&!resume?live:null;oldSeconds=-1;
  const gear=owns('life2_rod')&&owns('life2_bait_cam');
  if(!session.start(spot,game.pState.pos,!!game.world.cityx,gear)){if(!gear)showHud(true);return false;}
  poseValue.x=spot.x;poseValue.z=spot.z;poseValue.y=game.surfaceY(spot.x,spot.z);poseValue.yaw=spot.yaw;poseOn=true;game.releaseKeys();game.pState.pos.x=spot.x;game.pState.pos.y=poseValue.y;game.pState.pos.z=spot.z;game.pState.yaw=spot.yaw;game.player.group.position.copy(game.pState.pos);game.player.group.rotation.y=spot.yaw;
  reduced=game.cam?.reduceMotion===true||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true||document.documentElement?.dataset?.motion==='reduced';acceptedCasts=0;sessionOpen=true;shownRod=equipped().rod;meshes.setRod?.(shownRod);meshes.start(spot);showHud();if(resume){session.resume(live);acceptedCasts=0;}refreshOldFloat();lastStamp=performance.now();
  if(game.cam){camSaved={yaw:game.cam.yaw,pitch:game.cam.pitch,dist:game.cam.dist};camDrag=game.cam.lastDrag;camDist=game.cam.dist;camEase=performance.now()-camDrag>1500?.8:0;camTarget=spot.yaw+Math.PI+.12;}
  return true;
 }
 function endSession(reason){
  api.sound.fish?.(false,0,0);
  if(session.active){session.end(reason);return;}
  if(sessionOpen){sessionOpen=false;api.sessionEnded?.({reason,casts:acceptedCasts});}
  gearPopover?.remove();gearPopover=null;gearButton=null;api.endSession?.();closeReward();oldCast=null;outcome='';poseOn=false;gearNotice=false;gearWalk=0;game.player.setHold?.(null);meshes.stop();stowing=.4;hud?.remove();hud=status=statusText=primary=primaryText=reward=spotText=baitText=null;document.body.classList.remove('hobby-active');session.release();
  if(camSaved&&game.cam){game.cam.yaw=camSaved.yaw;game.cam.pitch=camSaved.pitch;game.cam.dist=camSaved.dist;}camSaved=null;camEase=0;
 }
 function refreshOldFloat(){
  if(!oldCast||!hud)return;const now=api.now();if(!Number.isFinite(now))return;const seconds=Math.max(0,Math.ceil((Date.parse(oldCast.expiresAt)-now)/1000));
  if(!seconds){oldCast=null;oldSeconds=-1;updateHud();return;}
  if(seconds!==oldSeconds||oldLang!==lang){oldSeconds=seconds;oldLang=lang;statusText.textContent=tr('Phao cũ còn '+seconds+' s','Old float: '+seconds+' s left');updateHud();}
 }
 function keyDown(e){if(!hud||e.target?.matches?.('input,textarea,select,[contenteditable]'))return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();session.active?session.end('escape'):endSession('escape');return;}if(e.code==='KeyE'||e.code==='Space'||e.code==='Enter'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)input();}}
 function keyUp(e){if(e.code==='KeyE'||e.code==='Space'||e.code==='Enter')release();}
 const overlayOpen=()=>{if(hud)session.active?session.end('overlay'):endSession('overlay');},phoneOpened=()=>{if(hud)session.active?session.end('phone'):endSession('phone');},interiorEnter=()=>{if(hud)session.active?session.end('interior'):endSession('interior');};
 window.addEventListener('keydown',keyDown,true);window.addEventListener('keyup',keyUp,true);window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);window.addEventListener('blur',release);
 document.addEventListener('hp3d:activity-open',overlayOpen);document.addEventListener('hp3d:phone-open',phoneOpened);window.addEventListener('hp3d:interior:entered',interiorEnter);
 const unload=()=>{if(hud)session.active?session.end('unload'):endSession('unload');};window.addEventListener('pagehide',unload);
 const offMount=on('mount',()=>{if(hud)session.active?session.end('mount'):endSession('mount');});
 // Interior/home rendering skips exterior frame hooks; this bounded guard also covers that branch.
 const guardTimer=setInterval(()=>{refreshOldFloat();if(hud&&(game.interior?.active||game.home?.active||game.photoMode||game.pState.phoneOpen))session.active?session.end(game.pState.phoneOpen?'phone':game.photoMode?'photo':'interior'):endSession('phone');},150);
 // @frame
 function pose(){
  if(!poseOn||!session.active)return null;
  if(Math.hypot(game.pState.pos.x-poseValue.x,game.pState.pos.z-poseValue.z)>1.5){session.end('relocation');return null;}
  return poseValue;
 }
 // @endframe
 // @frame
 function frame(dt,time){
  const stamp=performance.now(),realDt=Math.max(0,(stamp-lastStamp)/1000);lastStamp=stamp;
  if(gearNotice&&hud){gearWalk=Math.hypot(game.input.forward,game.input.right)>.5?gearWalk+realDt:0;if(gearWalk>=.25)endSession('walk');else if(Math.hypot(game.pState.pos.x-gearX,game.pState.pos.z-gearZ)>1.5)endSession('relocation');}
  if(session.active){
   session.guard(realDt,Math.hypot(game.input.forward,game.input.right),game.pState.phoneOpen,activityIsOpen(),!!game.photoMode,game.interior?.active||game.home?.active,!!game.pState.mounted,game.pState.pos.x,game.pState.pos.z);
   if(session.active){session.step(realDt,api.now());game.player.animate(dt,0,time);night=NIGHT_U.value>.5;}
   updateHud();
  }
  if(session.active||stowing>0){meshes.update(session,realDt,time,night);stowing-=realDt;}
  api.sound.fish?.(session.active&&session.phase==='reeling'&&!document.hidden,session.holding&&!session.runLock?1.25:0,session.tension);
  if(camEase>0&&game.cam){
   if(game.cam.lastDrag!==camDrag||Math.abs(game.cam.dist-camDist)>.0001){camEase=0;return;}
   const alpha=1-Math.exp(-6*realDt);game.cam.yaw+=Math.atan2(Math.sin(camTarget-game.cam.yaw),Math.cos(camTarget-game.cam.yaw))*alpha;game.cam.pitch+=(.22-game.cam.pitch)*alpha;game.cam.dist+=(6-game.cam.dist)*alpha;camDist=game.cam.dist;camEase-=realDt;
  }
 }
 // @endframe
 function destroy(){api.sound.fish?.(false,0,0);dead=true;session.active?session.end('destroy'):endSession('destroy');clearInterval(guardTimer);offMount();window.removeEventListener('keydown',keyDown,true);window.removeEventListener('keyup',keyUp,true);window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);window.removeEventListener('blur',release);window.removeEventListener('pagehide',unload);document.removeEventListener('hp3d:activity-open',overlayOpen);document.removeEventListener('hp3d:phone-open',phoneOpened);window.removeEventListener('hp3d:interior:entered',interiorEnter);meshes.destroy();style?.remove();}
 return {prewarm:meshes.prewarm,start,stop:endSession,pose,frame,active:()=>session.active,destroy,session,meshes};
}
