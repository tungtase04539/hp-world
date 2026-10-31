import {on} from '../gamehooks.js';
import {bindActivityInput,activityIsOpen} from '../ui3/activity-overlay.js';
import {setDestination} from '../map2/index.js';
import {openPhone} from '../phone/registry.js';
import {icon} from '../ui3/icon.js';
import {lang} from '../i18n.js';
import {NIGHT_U} from '../daynight.js';
import {GEAR,MARKET,FISH} from '../shared/life2.js';
import {FishSession,canFishAt} from './fish_state.js';
import {createFishMeshes} from './fish_mesh.js';
const tr=(vi,en)=>lang==='en'?en:vi;
const COPY={ready:['Thả câu trên bờ thật','Cast onto the water'],casting:['Đang thả câu','Casting'],floating:['Phao yên · chờ cá','Float still · waiting'],nibble:['Phao khẽ động','A little nibble'],bite:['Cá cắn! Giật!','Bite! Hook!'],hooked:['Giữ để kéo','Hold to reel'],reeling:['Giữ để kéo','Hold to reel'],run:['Thả lỏng một chút','Let the line relax'],settling:['Đang thu cá','Reeling in'],result:['Đã thu cần','Reeled in'],returning:['Thu lại dây câu','Retrieving the line'],expired:['Cá đi rồi · thu dây','Fish gone · reel in'],unsynced:['Đang đồng bộ giờ','Syncing the clock'],gear:['Thiếu cần/mồi · ghé Chợ Sắt','Need rod/bait · visit Chợ Sắt']};
const LABELS={ready:['Thả câu','Cast'],casting:['Thả câu','Cast'],floating:['Chờ cá','Wait'],nibble:['Chờ cá','Wait'],bite:['Giật!','Hook!'],hooked:['Giữ để kéo','Hold to reel'],reeling:['Giữ để kéo','Hold to reel'],run:['Nhả tay','Release'],expired:['Thu dây','Reel in'],result:['Thả câu lại','Cast again'],returning:['Thu dây','Reel in'],settling:['Thu dây','Reel in'],unsynced:['Đợi chút','Wait']};
const PROGRESS=Array.from({length:101},(_,i)=>i+'%'),VALUES=Array.from({length:101},(_,i)=>String(i)),CATCH_VIBRATION=[20,40,20];
export function createFishWorld(game,api){
 const style=document.createElement('link');style.rel='stylesheet';style.href='css/ui3/hobby-world.css';document.head.append(style);
 const meshes=createFishMeshes(game),poseValue={x:0,z:0,y:0,yaw:0,sit:false};
 let hud=null,status=null,statusText=null,primary=null,primaryText=null,primaryGlyph=null,reward=null,shown='',shownProgress=-1,shownLang='',lastStamp=0,poseOn=false,dead=false,stowing=0;
 let camSaved=null,camEase=0,camTarget=0,camDrag=0,camDist=0,night=false,gearNotice=false,gearWalk=0,gearX=0,gearZ=0;
 const session=new FishSession({command:api.command,now:api.now,event:signal,cleanup:endSession});
 function vibrate(value){if(!game.isTouch?.())return;try{if(localStorage.getItem('hp3d.vibrate')!=='0')navigator.vibrate?.(value);}catch{}}
 function signal(event){
  if(event==='release')meshes.release();
  else if(event==='land'||event==='nibble')meshes.burst();
  else if(event==='bite'){meshes.burst();api.sound.play('bite');vibrate(40);}
  else if(event==='hook')api.sound.play('hook');
  else if(event==='catch'){
   const fish=FISH.find(f=>f.id===session.fishId);meshes.catchFish(session.fishId);api.sound.play('catch');vibrate(CATCH_VIBRATION);
   if(fish){const name=lang==='en'?fish.en:fish.vi;game.ui.toast(tr('Dính ','Caught ')+name+'!');showReward(fish);const old=api.progress('fish');api.recordProgress('fish',{caught:(old.caught||0)+1,lastFish:fish.id});}
  }else if(event==='miss')game.ui.toast(tr('Cá đã đi mất','The fish got away'));
  else if(event==='error'){if(session.phase==='returning')meshes.retrieve();game.ui.toast(api.message()||tr('Chưa thả được · thử lại','Could not cast · try again'));}
  else if(event==='ready'&&reward)reward.hidden=true;
  updateHud();
 }
 function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
 function showReward(fish){if(!reward)return;reward.replaceChildren();const img=element('img');img.src='assets/uikit/activities/fish/'+fish.id.replace('fish_','fish-').replaceAll('_','-')+'-256.png';img.alt='';reward.append(img,element('strong','',tr('Dính ','Caught ')+(lang==='en'?fish.en:fish.vi)));reward.hidden=false;}
 function input(){if(!session.active)return;if(session.phase==='ready'&&(!api.count(GEAR.rod.id)||!api.count(GEAR.bait.id))){session.end('gear');showHud(true);return;}session.press();updateHud();}
 function release(){session.release();}
 function showHud(missing=false){
  gearNotice=missing;gearWalk=0;gearX=game.pState.pos.x;gearZ=game.pState.pos.z;lastStamp=performance.now();hud?.remove();const rect=document.getElementById('ctxBtn')?.getBoundingClientRect();
  hud=element('div');hud.id='hobbyHud';hud.dataset.hud='';hud.dataset.hobby='fish';hud.dataset.touch=String(!!game.isTouch?.());
  status=element('p','fish-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');const glyph=element('img');glyph.src='assets/uikit/activities/icons/ic-phao-can-24.svg';glyph.alt='';statusText=element('span');status.append(glyph,statusText);hud.append(status);
  if(game.isTouch?.()&&rect?.width){hud.style.setProperty('--fish-right',Math.max(12,innerWidth-rect.right)+'px');hud.style.setProperty('--fish-bottom',Math.max(12,innerHeight-rect.bottom)+'px');}
  if(!missing){primary=element('button','fish-primary');primary.type='button';primary.dataset.coach='life.fish.cast';const inner=element('span','fish-primary-inner');primaryGlyph=element('img');primaryGlyph.alt='';primaryGlyph.src='assets/uikit/activities/icons/ic-cau-ca-24.svg';primaryText=element('span');inner.append(primaryGlyph,primaryText);primary.append(inner);hud.append(primary);}
  else{primary=null;const route=element('button','fish-market',tr('Tới Chợ Sắt','To Chợ Sắt'));route.type='button';bindActivityInput(route,()=>{setDestination({...MARKET,label:lang==='en'?MARKET.en:MARKET.vi});endSession('route');openPhone('maps');});hud.append(route);}
  const close=element('button','fish-exit');close.type='button';close.setAttribute('aria-label',tr('Thu cần','Stow rod'));close.title=tr('Thu cần','Stow rod');close.append(icon('close',{size:20}));bindActivityInput(close,()=>session.active?session.end('close'):endSession('close'));hud.append(close);
  if(!missing){hud.append(element('p','fish-hint',tr('E thả/giật · giữ E kéo · Esc thu cần','E cast/hook · hold E to reel · Esc stow')));reward=element('div','fish-reward');reward.hidden=true;hud.append(reward);}
  document.body.append(hud);document.body.classList.add('hobby-active');shown='';shownLang='';shownProgress=-1;
  if(missing){statusText.textContent=tr(...COPY.gear);hud.dataset.phase='gear';}else updateHud();
 }
 function updateHud(){
  if(!hud||!primary)return;const phase=session.runLock?'run':session.phase;
  if(shown!==phase||shownLang!==lang){shown=phase;shownLang=lang;hud.dataset.phase=phase;const words=COPY[phase]||COPY.ready;statusText.textContent=tr(words[0],words[1]);const label=LABELS[phase]||LABELS.ready;primaryText.textContent=tr(label[0],label[1]);primaryGlyph.src='assets/uikit/activities/icons/'+(phase==='reeling'||phase==='run'?'ic-cuon-day-24.svg':phase==='bite'?'ic-phao-can-24.svg':'ic-cau-ca-24.svg');primary.setAttribute('aria-label',primaryText.textContent);primary.disabled=!['ready','bite','hooked','reeling','run','expired'].includes(phase);
   bindActivityInput(primary,input,{immediate:phase==='bite',release:phase==='reeling'||phase==='hooked'||phase==='run'?release:null});
  }
  const n=Math.round(session.progress*100);if(n!==shownProgress){shownProgress=n;primary.style.setProperty('--fish-progress',PROGRESS[n]);primary.setAttribute('aria-valuenow',VALUES[n]);}
 }
 function start(spot){
  if(dead||!canFishAt(spot,game.pState.pos,!!game.world.cityx)||game.pState.mounted||game.interior?.active||game.home?.active)return false;
  if(session.active)session.end('restart');
  const gear=api.count(GEAR.rod.id)>0&&api.count(GEAR.bait.id)>0;
  if(!session.start(spot,game.pState.pos,!!game.world.cityx,gear)){if(!gear)showHud(true);return false;}
  poseValue.x=spot.x;poseValue.z=spot.z;poseValue.y=game.surfaceY(spot.x,spot.z);poseValue.yaw=spot.yaw;poseOn=true;game.releaseKeys();game.pState.pos.x=spot.x;game.pState.pos.y=poseValue.y;game.pState.pos.z=spot.z;game.pState.yaw=spot.yaw;game.player.group.position.copy(game.pState.pos);game.player.group.rotation.y=spot.yaw;
  meshes.start(spot);showHud();lastStamp=performance.now();
  if(game.cam){camSaved={yaw:game.cam.yaw,pitch:game.cam.pitch,dist:game.cam.dist};camDrag=game.cam.lastDrag;camDist=game.cam.dist;camEase=performance.now()-camDrag>1500?.8:0;camTarget=spot.yaw+Math.PI+.12;}
  return true;
 }
 function endSession(reason){
  if(session.active){session.end(reason);return;}
  poseOn=false;gearNotice=false;gearWalk=0;game.player.setHold?.(null);meshes.stop();stowing=.4;hud?.remove();hud=status=statusText=primary=primaryText=reward=null;document.body.classList.remove('hobby-active');session.release();
  if(camSaved&&game.cam){game.cam.yaw=camSaved.yaw;game.cam.pitch=camSaved.pitch;game.cam.dist=camSaved.dist;}camSaved=null;camEase=0;
 }
 function keyDown(e){if(!hud||e.target?.matches?.('input,textarea,select,[contenteditable]'))return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();session.active?session.end('escape'):endSession('escape');return;}if(e.code==='KeyE'||e.code==='Space'||e.code==='Enter'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)input();}}
 function keyUp(e){if(e.code==='KeyE'||e.code==='Space'||e.code==='Enter')release();}
 const overlayOpen=()=>{if(hud)session.active?session.end('overlay'):endSession('overlay');},phoneOpened=()=>{if(hud)session.active?session.end('phone'):endSession('phone');},interiorEnter=()=>{if(hud)session.active?session.end('interior'):endSession('interior');};
 window.addEventListener('keydown',keyDown,true);window.addEventListener('keyup',keyUp,true);window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);window.addEventListener('blur',release);
 document.addEventListener('hp3d:activity-open',overlayOpen);document.addEventListener('hp3d:phone-open',phoneOpened);window.addEventListener('hp3d:interior:entered',interiorEnter);
 const unload=()=>{if(hud)session.active?session.end('unload'):endSession('unload');};window.addEventListener('pagehide',unload);
 const offMount=on('mount',()=>{if(hud)session.active?session.end('mount'):endSession('mount');});
 // Interior/home rendering skips exterior frame hooks; this bounded guard also covers that branch.
 const guardTimer=setInterval(()=>{if(hud&&(game.interior?.active||game.home?.active||game.photoMode||game.pState.phoneOpen))session.active?session.end(game.pState.phoneOpen?'phone':game.photoMode?'photo':'interior'):endSession('phone');},150);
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
  meshes.updateRemote(time,api.now());
  if(camEase>0&&game.cam){
   if(game.cam.lastDrag!==camDrag||Math.abs(game.cam.dist-camDist)>.0001){camEase=0;return;}
   const alpha=1-Math.exp(-6*realDt);game.cam.yaw+=Math.atan2(Math.sin(camTarget-game.cam.yaw),Math.cos(camTarget-game.cam.yaw))*alpha;game.cam.pitch+=(.22-game.cam.pitch)*alpha;game.cam.dist+=(6-game.cam.dist)*alpha;camDist=game.cam.dist;camEase-=realDt;
  }
 }
 // @endframe
 function destroy(){dead=true;session.active?session.end('destroy'):endSession('destroy');clearInterval(guardTimer);offMount();window.removeEventListener('keydown',keyDown,true);window.removeEventListener('keyup',keyUp,true);window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);window.removeEventListener('blur',release);window.removeEventListener('pagehide',unload);document.removeEventListener('hp3d:activity-open',overlayOpen);document.removeEventListener('hp3d:phone-open',phoneOpened);window.removeEventListener('hp3d:interior:entered',interiorEnter);meshes.destroy();style.remove();}
 return {start,stop:endSession,pose,frame,setRemote:meshes.setRemote,active:()=>session.active,destroy,session,meshes};
}
