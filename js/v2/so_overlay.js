import {scoreMissionShot} from '../shared/v2/so16/missions.js';
import {resolveSoPlace} from '../shared/v2/so16/places.js';
import {node,action} from '../phone/apps4-ui.js';

export const previewMission=(mission,shot,world)=>scoreMissionShot(mission,shot,world);
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
/** Never read the ordinary camera for a photo-mode preview. */
export function livePhotoShot(game,now=Date.now()){
 const c=game.photoMode?.camera,p=game.pState?.pos;
 if(!c?.position||!c?.quaternion||!p)return null;
 const target=game.renderer?.getRenderTarget?.(),size=target??game.renderer?.domElement;
 const q=c.quaternion;
 return freeze({capturedAtMs:now,width:size?.width,height:size?.height,position:{x:p.x,y:p.y,z:p.z},camera:{x:c.position.x,y:c.position.y,z:c.position.z,qx:q.x,qy:q.y,qz:q.z,qw:q.w,fov:c.fov},landmarkId:null,tags:[]});
}

/** Delay wraps only the existing shutter click. close/dispose cancels it. */
export function createShutterTimer({shutter,isOpen,capture,isCurrent,setTimeout=globalThis.setTimeout,clearTimeout=globalThis.clearTimeout,onChange=()=>{}}={}){
 let seconds=0,pending=null,armed=null,bypass=false,disposed=false;
 const api={
  get seconds(){return seconds;},get pending(){return pending!==null;},get bypass(){return bypass;},
  cycle(){api.cancel();seconds=seconds===0?3:seconds===3?10:0;onChange();return seconds;},
  arm(){
   api.cancel();if(disposed||!seconds||!isOpen?.())return false;
   const snap=capture?.();if(capture&&snap===null)return false;
   // Timer ids can be reused; only this arm may consume the pending state.
   const ticket={};armed=ticket;
   pending=setTimeout(()=>{
    if(ticket!==armed)return;
    armed=null;pending=null;
    if(disposed||!isOpen?.()||isCurrent&&!isCurrent(snap))return;
    const button=shutter?.(snap);if(!button)return;
    bypass=true;try{button.click();}finally{bypass=false;}onChange();
   },seconds*1000);
   onChange();return true;
  },
  cancel(){armed=null;if(pending!==null)clearTimeout(pending);pending=null;onChange();},
  dispose(){api.cancel();disposed=true;},
 };
 return api;
}
const copy={
 inFrame:['Chủ thể trong khung','Subject in frame'],size:['Đủ to trong khung','Subject size'],level:['Đường chân trời thẳng','Level horizon'],hour:['Giờ phố của đề chụp','Brief city hour'],weather:['Thời tiết của đề chụp','Brief weather'],distance:['Đủ gần chủ thể','Subject distance'],
};
export function createSoOverlay({game,service,content,now=Date.now}={}){
 const doc=game.soOptions?.document??globalThis.document;
 if(!doc?.querySelector||!doc?.body)return {update(){},result(){},dispose(){}};
 let root,box,brief,checks,resultBox,timerButton,status,guide,hideButton,lastRoot,lastStatus,lastPhotoMode,lastCamera,disposed=false;
 const lang=()=>doc.documentElement?.lang==='en'?'en':'vi',tr=(vi,en)=>lang()==='en'?en:vi;
 const timer=createShutterTimer({shutter:snap=>snap.root.querySelector('.a4-shutter'),isOpen:()=>!disposed&&!!game.photoMode?.camera&&root&&!root.hidden,
  capture:()=>{const photoMode=game.photoMode;return root?.isConnected&&!root.hidden&&photoMode?.camera?{root,photoMode,camera:photoMode.camera}:null;},
  isCurrent:snap=>!disposed&&root===snap.root&&snap.root.isConnected&&!snap.root.hidden&&game.photoMode===snap.photoMode&&game.photoMode?.camera===snap.camera,
  onChange:()=>{
  if(timerButton)timerButton.textContent=tr('Hẹn giờ: ','Timer: ')+(timer.seconds?timer.seconds+tr(' giây',' s'):tr('Tắt','Off'))+(timer.pending?tr(' · Đang đếm',' · Counting'):'');
 }});
 const intercept=event=>{
  if(!event.target?.closest?.('.a4-shutter')||timer.bypass||!timer.seconds)return;
  event.preventDefault();event.stopImmediatePropagation();timer.arm();
 };
 function attach(next){
  if(next!==lastRoot)timer.cancel();
  if(lastRoot){lastRoot.removeEventListener('click',intercept,{capture:true});lastRoot.classList.remove('so16-saving','so16-hide-ui');}
  box?.remove();status?.remove();
  root=lastRoot=next;if(!root)return;
  root.classList.add('so16-saving');root.addEventListener('click',intercept,{capture:true});
  box=node(root,'section',null,'so16-overlay');box.setAttribute('aria-label',tr('Đề chụp','Photo brief'));
  brief=node(box,'details',null,'so16-brief');brief.open=true;
  node(brief,'summary',tr('Đề chụp','Photo brief'));
  const select=node(brief,'select');select.setAttribute('aria-label',tr('Chọn đề chụp','Choose photo brief'));
  const blank=node(select,'option',tr('Ảnh tự do','Free photo'));blank.value='';
  for(const m of content.catalog.rows.filter(r=>r.kind==='mission')){const option=node(select,'option',m.title[lang()]??m.title.vi);option.value=m.id;}
  select.value=service.missionId??'';select.onchange=()=>select.value?service.selectMission(select.value):service.clearMission?.();
  node(brief,'h3',null,'so16-mission-title');checks=node(brief,'div',null,'so16-checks');
  guide=node(box,'div',null,'so16-guide');guide.setAttribute('aria-hidden','true');
  for(let i=0;i<4;i++)node(guide,'span',null,'so16-thirds so16-thirds-'+i);
  node(guide,'i',null,'so16-size-min');node(guide,'i',null,'so16-size-max');node(guide,'i',null,'so16-level');
  resultBox=node(box,'section',null,'so16-verdict');resultBox.setAttribute('role','status');resultBox.hidden=true;
  status=node(root,'p',null,'so16-save-status');status.setAttribute('role','status');
  timerButton=action(box,tr('Hẹn giờ: Tắt','Timer: Off'),()=>timer.cycle(),'clock');
  timerButton.classList.add('so16-timer');
  hideButton=action(box,tr('Ẩn giao diện','Hide UI'),()=>{const hide=!root.classList.contains('so16-hide-ui');if(hide)root.classList.add('so16-hide-ui');else root.classList.remove('so16-hide-ui');update();},'eye');hideButton.classList.add('so16-hide-toggle');
 }
 function update(){
  if(disposed)return;
  const photoMode=game.photoMode,camera=photoMode?.camera;
  if(photoMode!==lastPhotoMode||camera!==lastCamera){timer.cancel();lastPhotoMode=photoMode;lastCamera=camera;}
  const next=doc.querySelector('.d4-photo');
  if(!camera||!next||next.hidden){timer.cancel();if(box)box.hidden=true;return;}
  if(next!==root||!box?.isConnected)attach(next);
  root.classList.add('so16-saving');box.hidden=false;
  const hidden=root.classList.contains('so16-hide-ui')||game.soOptions?.isUIHidden?.()===true||doc.body.classList.contains('hide-ui')||doc.body.classList.contains('ui-hidden')||root.dataset.hideUi==='true';
  hideButton.textContent=hidden?tr('Hiện giao diện','Show UI'):tr('Ẩn giao diện','Hide UI');hideButton.setAttribute('aria-pressed',String(hidden));
  brief.hidden=hidden;guide.hidden=hidden;resultBox.hidden=hidden||!resultBox.textContent;timerButton.hidden=hidden;
  const s=service.status;
  if(s!==lastStatus&&['encoding','saving','scoring'].includes(s)){resultBox.replaceChildren();node(resultBox,'p',s==='scoring'?tr('Đang chấm…','Checking…'):tr('Đang lưu ảnh…','Saving photo…'));resultBox.hidden=hidden;}
  lastStatus=s;
  status.textContent=s==='encoding'||s==='saving'?tr('Đang lưu vào Album…','Saving to Album…'):
   s==='full'?tr('Chưa lưu được ảnh · Album đầy 100 ảnh.','Photo not saved · Album full (100).'):
   ['saved','scoring','pass','fail','saved_ungraded'].includes(s)?tr(service.online?'Đã lưu vào Album trên máy chủ.':'Đã lưu vào Album trên máy này.',service.online?'Saved to server Album.':'Saved to Album on this device.'):
   s==='unavailable'?tr('Album chưa khả dụng · ảnh v2 chưa được lưu.','Album unavailable · v2 photo has not been saved.'):
   tr(service.online?'Ảnh sẽ lưu vào Album trên máy chủ.':'Ảnh sẽ lưu vào Album trên máy này.',service.online?'Photos save to the server Album.':'Photos save to Album on this device.');
  status.hidden=hidden;
  const mission=content.catalog.byId[service.missionId];
  const title=brief.querySelector('.so16-mission-title');title.textContent=mission?(mission.title[lang()]??mission.title.vi):tr('Chọn một đề, hoặc chụp ảnh tự do.','Choose a brief, or take a free photo.');
  const picker=brief.querySelector('select');if(picker.value!==(service.missionId??''))picker.value=service.missionId??'';
  checks.replaceChildren();guide.hidden=hidden||!mission;
  if(!mission)return;
  const shot=livePhotoShot(game,now()),world={target:resolveSoPlace(content.catalog,mission.id),hour:game.dayNight?.hours,precipitation:game.weather?.current?.precipitation,rules:content.catalog.pages.layout.rules};
  const verdict=previewMission(mission,shot,world);
  const band=content.catalog.pages.layout.rules.sizeBands[mission.size];
  guide.style.setProperty('--so-min',String(band[0]*100)+'%');guide.style.setProperty('--so-max',String(band[1]*100)+'%');
  guide.dataset.level=String(verdict.checks.level);guide.dataset.size=String(verdict.checks.size);
  for(const key of Object.keys(copy)){
   if(key==='weather'&&mission.weather==='any')continue;
   const row=node(checks,'p');
   const pending=service.online&&['hour','weather'].includes(key)||!shot;
   const hourCopy=mission.hours==='any'?tr('Mọi giờ phố','Any city hour'):(content.catalog.pages.layout.rules.hours[mission.hours]??[]).map(([a,b])=>String(a).padStart(2,'0')+':00–'+String(b).padStart(2,'0')+':00').join(' / ')+tr(' giờ phố',' city hour');
   const condition=key==='hour'?' · '+hourCopy:key==='weather'?' · '+(mission.weather==='mua'?tr('Mưa','Rain'):tr('Khô ráo','Dry')):'';
   const label=copy[key][lang()==='en'?1:0]+condition+(key==='size'?' '+band.map(n=>new Intl.NumberFormat(lang()==='en'?'en':'vi-VN').format(n*100)).join('–')+' %':'');
   row.textContent=(pending?tr('Máy chủ sẽ chấm · ','Server checks · '):verdict.checks[key]?tr('Đạt · ','Pass · '):tr('Chưa đạt · ','Pending · '))+label;
   row.dataset.check=key;row.dataset.state=pending?'pending':verdict.checks[key]?'pass':'fail';
  }
  node(checks,'p',tr('Vị trí và ảnh sở hữu: kiểm tra khi lưu.','Position and photo ownership: checked on save.'),'so16-muted');
 }
 return {
  update,
  result(result){
   if(!resultBox||disposed||!service.current())return;
   resultBox.replaceChildren();resultBox.hidden=false;
   if(!result?.ok){node(resultBox,'p',tr('Ảnh đã lưu · chưa chấm được đề.','Photo saved · brief unavailable.'));return;}
   const verdict=result.data.verdict;
   node(resultBox,'strong',verdict.pass?tr('Đúng đề!','Brief passed!'):tr('Chưa đúng đề','Brief not met'));
   if(verdict.pass)node(resultBox,'p',tr('Đã ghi vào Sổ · Ảnh','Recorded in Journal · Photos'));
   else for(const reason of verdict.reasons.slice(0,2))node(resultBox,'p',reason[lang()]??reason.vi);
   action(resultBox,tr('Xem album','View Album'),async()=>{if(game.soOptions?.openAlbum){game.soOptions.openAlbum();return;}root?.querySelector('.a4-photo-top button')?.click();const {openPhone}=await import('../phone/registry.js');if(service.current())openPhone('album');},'camera');
   action(resultBox,verdict.pass?tr('Chụp tiếp','Continue'):tr('Chụp lại','Retry'),()=>{resultBox.hidden=true;resultBox.replaceChildren();},'camera');
  },
  dispose(){if(disposed)return;disposed=true;timer.dispose();root?.removeEventListener('click',intercept,{capture:true});root?.classList.remove('so16-saving','so16-hide-ui');box?.remove();status?.remove();},
 };
}
