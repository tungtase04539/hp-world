import {HISTORY_SHOTS,historyShot,historyPose,createHistoryHold} from '../shared/history7.js';
import {createHistoryProgress} from '../history7_progress.js';
import {openPhone} from '../phone/registry.js';
import {historyPhotos} from './tour-photos.js';

const append=(parent,tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;parent.append(e);return e;};
export function createHistoryView({ctx,root,lang,save,hide,back}){
 const tr=(vi,en)=>lang()==='en'?en:vi;
 const owner=()=>ctx.net?.online?ctx.net.status?.().account?.id??ctx.net.hudIdentity?.().playerId??'unavailable':'solo';
 const progress=createHistoryProgress({storage:localStorage,owner,remote:(body,id)=>ctx.net?.historyPhotos(body,id)});
 let active=false,shot,completed=[],generation=0,yaw=18,pitch=10,hold,ready=false,started=0,timed=true,expired=false,lease=null,beginning=false,busy=false,armed=false,viewOwner;
 let cue,meter,clock,shutter,select,heading,reference,img,hint,source,readError=false,openedAt=0,previewUrl=null;
 const metrics={attempts:0,completed:0,retries:0,cueChanges:0,choices:0,durationMs:0};
 const guide=document.createElement('div');guide.className='history7-guide';guide.hidden=true;guide.setAttribute('aria-hidden','true');document.body.append(guide);
 function button(text,run){const b=append(root,'button',text,'pc-btn');b.type='button';b.onclick=run;return b;}
 function setCue(text){if(cue?.textContent!==text){cue.textContent=text;metrics.cueChanges++;}}
 function reset(){generation++;yaw=18;pitch=10;hold=createHistoryHold(shot);ready=false;started=0;expired=false;lease=null;beginning=false;busy=false;armed=false;guide.dataset.state='search';}
 function selectShot(id){readError=false;shot=historyShot(id)??HISTORY_SHOTS[0];reset();render();}
 function field(text,value,min,max,change){const l=append(root,'label',text,'pc-field');const input=append(l,'input');input.type='range';input.min=min;input.max=max;input.step=1;input.value=value;input.className='pc-slider';input.oninput=()=>{change(Number(input.value));ready=false;armed=false;};return input;}
 function render(){
  root.replaceChildren();root.classList.add('history7-panel');
  button(tr('← Máy ảnh thường','← Camera'),()=>{close();back();});
  heading=append(root,'h2',tr('Ảnh xưa · Phố nay','Then & now · Phố Cảng'));
  append(root,'p',`${completed.length}/3 · `+tr('Album lưu niệm · Nhà hát lớn','Souvenir album · Opera House'),'history7-eyebrow');
  const l=append(root,'label',tr('Chọn bưu ảnh','Choose a postcard'),'pc-field');select=append(l,'select',null,'pc-input');select.dataset.history='shot';
  for(const s of HISTORY_SHOTS){const o=append(select,'option',(completed.includes(s.id)?'✓ ':'')+s.title[lang()==='en'?'en':'vi']);o.value=s.id;o.disabled=HISTORY_SHOTS.slice(0,s.tier-1).some(p=>!completed.includes(p.id));}select.value=shot.id;select.onchange=()=>{metrics.choices++;selectShot(select.value);};
  reference=append(root,'figure',null,'history7-reference');img=append(reference,'img');img.src=new URL(`../../assets/history7/${shot.image}`,import.meta.url).href;img.alt=tr('Bưu ảnh Nhà hát lớn Hải Phòng đầu thế kỷ XX','Early 20th century postcard of Hải Phòng Opera House');
  img.onerror=()=>{shutter.disabled=true;readError=true;setCue(tr('Chưa tải được bưu ảnh. Bấm Thử lại.','Postcard unavailable. Press Retry.'));};img.onload=()=>{readError=false;};
  source=append(reference,'figcaption',tr('Xưa · Đầu thế kỷ XX · Public domain · ','Then · Early 20th century · Public domain · '));const a=append(source,'a',tr('Nguồn ảnh','Image source'));a.href='https://commons.wikimedia.org/?curid='+({'opera-front':137124790,'opera-side':137124787,'opera-time':137124788})[shot.id];a.target='_blank';a.rel='noopener noreferrer';
  const current=historyPhotos().filter(p=>p.tags.includes(shot.id)).at(-1);
  if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
  if(current){
   const comparison=append(root,'figure',null,'history7-reference');const photo=append(comparison,'img');previewUrl=URL.createObjectURL(current.blob);photo.src=previewUrl;photo.alt=tr('Ảnh phố nay bạn vừa chụp','Your present-day photo');append(comparison,'figcaption',tr('Nay · ảnh của bạn trong phiên này','Now · your photo from this session'));
  }
  hint=append(root,'p',shot.hint[lang()==='en'?'en':'vi'],'history7-hint');
  button(tr('Đi tới mốc chụp','Walk to the photo mark'),async()=>{
   const target={x:shot.x,z:shot.z,label:tr('Mốc ảnh xưa · Nhà hát','Then & now · Opera House')};
   const map=await import('../map2/index.js');map.setDestination(target);hide();openPhone('maps');
  });
  field(tr('Ngang · ← trái / phải →','Horizontal · ← left / right →'),yaw,-30,30,v=>yaw=v).dataset.history='yaw';
  field(tr('Cao · ↓ hạ / nâng ↑','Vertical · ↓ lower / raise ↑'),pitch,-20,20,v=>pitch=v).dataset.history='pitch';
  if(shot.seconds){const l=append(root,'label',tr('Không đếm giờ','No time limit'),'pc-field');const c=append(l,'input');c.type='checkbox';c.checked=!timed;c.onchange=()=>{timed=!c.checked;metrics.choices++;reset();render();};}
  cue=append(root,'p',tr('Đứng ở mốc rồi chỉnh hai góc về giữa khung.','Stand on the mark, then centre both angles.'),'history7-cue');cue.setAttribute('role','status');cue.setAttribute('aria-live','polite');
  meter=append(root,'progress',null,'pc-progress');meter.max=1;meter.value=0;meter.setAttribute('aria-label',tr('Giữ khung ổn định','Steady framing'));
  clock=append(root,'p',null,'history7-clock');
  shutter=button(tr('Chụp & tải ảnh','Capture & download'),()=>{if(!ready||busy||readError)return;busy=true;shutter.disabled=true;save();});shutter.classList.add('primary');shutter.dataset.history='capture';shutter.disabled=true;
  button(tr('Thử lại','Retry'),()=>{metrics.retries++;selectShot(shot.id);});
  button(tr('Mở Sổ tem','Open Stamp Book'),()=>{hide();openPhone('tour-stamps');});
  append(root,'p',tr('Ảnh PNG tải về máy; ảnh trong album phiên sẽ mất khi tải lại trang. Tem và các bậc đã xong được lưu.','PNG downloads to your device; session photos disappear on reload. Stamps and completed tiers are saved.'),'history7-note');
  guide.hidden=false;
  root.querySelector('button')?.focus({preventScroll:true});
 }
 function close(){active=false;generation++;guide.hidden=true;root.classList.remove('history7-panel');if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}}
 async function show(){active=true;shot=null;cue=null;viewOwner=owner();openedAt=performance.now();readError=false;root.classList.add('history7-panel');root.replaceChildren();const loading=append(root,'p',tr('Đang mở album…','Opening album…'));const epoch=++generation;
  try{completed=await progress.read();if(!active||epoch!==generation)return;selectShot(HISTORY_SHOTS.find(s=>!completed.includes(s.id))?.id??HISTORY_SHOTS[0].id);}
  catch{if(!active||epoch!==generation)return;loading.textContent=tr('Chưa mở được album. Kiểm tra kết nối rồi thử lại.','Album unavailable. Check your connection and retry.');button(tr('Thử lại','Retry'),show);button(tr('← Máy ảnh thường','← Camera'),()=>{close();back();});}
 }
 function frame(camera){
  if(!active||!shot||!cue)return;
  const at=performance.now(),p=ctx.pState.pos;
  const heading=Math.atan2(-p.x,5-p.z)+yaw*Math.PI/180;
  const elevation=Math.atan2(10-(p.y+1.7),Math.hypot(p.x,p.z-5))+pitch*Math.PI/180;
  camera.position.set(p.x,p.y+1.7,p.z);camera.lookAt(p.x+Math.sin(heading)*Math.cos(elevation)*100,p.y+1.7+Math.sin(elevation)*100,p.z+Math.cos(heading)*Math.cos(elevation)*100);
  camera.aspect=ctx.renderer.domElement.width/ctx.renderer.domElement.height;camera.fov=55;
  // Move the optical centre above the phone controls without altering the saved
  // camera orientation or treating touch devices as low quality.
  const small=innerWidth<=600,w=ctx.renderer.domElement.width,h=ctx.renderer.domElement.height;
  camera.setViewOffset(w,h,0,small?h*.24:0,w,h);camera.updateProjectionMatrix();
  if(owner()!==viewOwner||document.hidden){hold.reset();ready=false;lease=null;shutter.disabled=true;setCue(tr('Phiên thay đổi. Mở lại album nhé.','Session changed. Reopen the album.'));return;}
  if(busy||readError)return;
  const pose=historyPose(shot,p,yaw,pitch);
  if(pose.kind==='position'){started=0;hold.reset();ready=false;shutter.disabled=true;setCue(tr(`Còn ${Math.ceil(pose.distance)} m tới mốc · bấm Đi tới mốc chụp.`,`${Math.ceil(pose.distance)} m to the mark · press Walk to the photo mark.`));guide.dataset.state='search';return;}
  if(!started){started=at;metrics.attempts++;}
  const remaining=shot.seconds&&timed?Math.max(0,shot.seconds-(at-started)/1000):null;
  clock.textContent=remaining===null?tr('Tự do quan sát · không vội','Take your time'):tr(`Còn ${Math.ceil(remaining)} giây`,`${Math.ceil(remaining)} seconds left`);
  if(remaining===0){expired=true;hold.reset();ready=false;shutter.disabled=true;guide.dataset.state='search';setCue(tr('Hết giờ · thử lại hoặc bật Không đếm giờ.','Time is up · Retry or choose No time limit.'));return;}
  const cues={left:tr('← Xoay trái một chút','← Turn a little left'),right:tr('Xoay phải một chút →','Turn a little right →'),up:tr('↑ Nâng góc lên một chút','↑ Raise the camera a little'),down:tr('↓ Hạ góc xuống một chút','↓ Lower the camera a little'),aligned:tr('◎ Đúng góc · giữ yên…','◎ Aligned · hold steady…')};
  const held=hold.sample(at,pose.kind==='aligned');meter.value=held.progress;guide.dataset.state=pose.kind==='aligned'?'hold':'search';ready=held.ready;
  if(pose.kind==='aligned'&&!lease&&!beginning&&viewOwner!=='solo'){
   beginning=true;const epoch=generation;progress.begin(shot.id).then(r=>{if(active&&epoch===generation)lease=r?.lease??'done';}).catch(()=>{if(active&&epoch===generation){hold.reset();setCue(tr('Chưa có kết nối. Bấm Thử lại khi đã nối lại.','Connection unavailable. Retry after reconnecting.'));readError=true;}}).finally(()=>{if(epoch===generation)beginning=false;});
  }
  // Server timer starts after ACK. Keep a full visible hold after it arrives.
  if(viewOwner!=='solo'&&!lease){hold.reset();ready=false;}
  shutter.disabled=!ready;guide.dataset.state=ready?'ready':pose.kind==='aligned'?'hold':'search';
  const message=ready?tr('✓ Khung đã chắc · chụp để giữ ảnh','✓ Frame is steady · capture your photo'):cues[pose.kind];
  if(message)setCue(message);
  if(ready&&!armed){armed=true;guide.dataset.state='ready';try{if(localStorage.getItem('hp3d.vibrate')!=='0')navigator.vibrate?.(35);}catch{}}
 }
 function captureContext(){if(!active||!ready||expired||readError)return null;return {id:shot.id,lease,epoch:generation,owner:viewOwner};}
 async function saved(token){
  if(!token||token.owner!==owner())return;
  try{
   completed=await progress.finish(token.id,token.lease);
   if(token.owner==='solo')window.dispatchEvent(new CustomEvent('hp3d:stamp',{detail:{id:'stamp.opera'}}));
   window.dispatchEvent(new CustomEvent('hp3d:history-saved',{detail:{id:token.id}}));
   metrics.completed++;metrics.durationMs+=Math.round(performance.now()-openedAt);
   window.dispatchEvent(new CustomEvent('hp3d:history-metrics',{detail:{...metrics}}));
   if(!active||token.epoch!==generation)return;
   render();
   setCue(tr('✓ Ảnh đã tải · đã ghi album. Mở Sổ tem hoặc chọn bậc tiếp theo.','✓ Photo downloaded · album saved. Open Stamp Book or choose the next tier.'));
   for(const o of select.options){const s=historyShot(o.value);o.disabled=HISTORY_SHOTS.slice(0,s.tier-1).some(p=>!completed.includes(p.id));o.textContent=(completed.includes(s.id)?'✓ ':'')+s.title[lang()==='en'?'en':'vi'];}
  }catch{if(active&&token.epoch===generation){busy=false;shutter.disabled=false;setCue(tr('Ảnh đã tải; album chưa lưu. Bấm Chụp để thử lưu lại sau khi nối mạng.','Photo downloaded; album not saved. Capture again after reconnecting to retry.'));}}
 }
 return {get active(){return active;},show,close,frame,captureContext,saved,failed(){busy=false;shutter.disabled=false;setCue(tr('Chưa tạo được PNG. Bấm Chụp để thử lại.','PNG unavailable. Press Capture to retry.'));},destroy(){close();guide.remove();}};
}
