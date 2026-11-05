import * as THREE from '../../lib/three.module.js';
import { on, emit } from '../gamehooks.js';
import { icon } from '../ui3/icon.js';
import { loadApps4Style, node, choices } from '../phone/apps4-ui.js';
import { CONTENT4_COSMETICS } from '../shared/content4.js';
import { rememberPhoto } from './tour-photos.js';
import { event as audioEvent } from '../audio.js';
import {EMOTES,emoteAllowed} from '../shared/emotes.js';
import {MODE} from '../shared/constants.js';

// Camera always stays within a 12 m sphere around the live authoritative avatar.
// GROUP uploads bind a server-issued capture ticket; the renderer supplies no
// movement/quest position evidence.
export function createPhotoMode({ ctx, entitlements, lang }) {
  loadApps4Style();
  let tourTag = false, landmarkId, firstPerson = false;
  let groupCapture=null;
  let previewImage=null,previewOff=()=>{},gallery=[],returnFocus=null;
  const root = document.createElement('section'); root.className = 'd4-photo u3-photo4'; root.hidden = true;
  root.setAttribute('aria-label','Phố Cảng'); document.body.append(root);
  let active = false, yaw = 0, pitch = .12, distance = 7, filter = 'none', frame = '', selectedTitle = '', pending = false, generation = 0, shootingMode='photo';
  const camera = ctx.camera.clone(), filters = { none:'none', warm:'sepia(0.12) saturate(1.04)', soft:'saturate(0.88) contrast(0.96)', phuong:'sepia(0.35) saturate(1.7) hue-rotate(-22deg)', sunset:'sepia(0.6) saturate(1.5) hue-rotate(-8deg) brightness(1.08)', film:'grayscale(0.6) sepia(0.45) contrast(1.15)', harbor:'saturate(1.12) contrast(1.06)' };
  const labelImages=new Map();let captureLabels=null;
  async function prepareLabels(){
    const theme=document.documentElement.dataset.theme==='night'?'night':'day',language=lang()==='en'?'en':'vi',key=theme+'-'+language;
    if(!labelImages.has(key)){const image=new Image();image.src=new URL(`../../assets/ui3/photo-labels-${key}.webp`,import.meta.url).href;labelImages.set(key,image.decode().then(()=>image).catch(error=>{labelImages.delete(key);throw error;}));}
    return labelImages.get(key);
  }
  const tr = (vi,en) => lang() === 'en' ? en : vi;
  const titleName = id => {
    if(id === 'd4_title_lamplighter') return tr('Người giữ đèn','Lamp keeper');
    const match = /^d4_title_(\d+)$/.exec(id);
    const q = ctx.quest3Content.collections?.quests?.find(q => q.id === `achievement.d4.${match?.[1]}`);
    return q?.title?.[lang()] ?? id;
  };
  let controlsTarget=root;
  function button(label, name, run) { const b=document.createElement('button');b.type='button';b.className='pc-btn';b.append(icon(name),document.createTextNode(label));b.onclick=run;b.dataset.coach='photo.'+name;controlsTarget.append(b);return b; }
  function field(label, type, min, max, value, change) {const l=document.createElement('label');l.className='pc-field';l.append(document.createTextNode(label));const input=document.createElement('input');input.type=type;input.min=min;input.max=max;input.step='.01';input.value=value;input.className='pc-slider';input.oninput=()=>change(Number(input.value));l.append(input);controlsTarget.append(l);}
  const status=document.createElement('p');status.setAttribute('role','status');
  function render() {
    status.textContent='';
    root.replaceChildren();
    const top=node(root,'div',null,'a4-photo-top');controlsTarget=top;const exit=button('','back',hide);exit.setAttribute('aria-label',tr('Thoát máy ảnh','Close camera'));
    const clock=node(top,'span',null,'a4-photo-clock');clock.append(icon(document.documentElement.dataset.theme==='night'?'moon':'sun',{size:16}),document.createTextNode((ctx.dayNight?.clockString?.match(/\d{2}:\d{2}/)?.[0]||'')+' · '+(ctx.net?.online?tr('Trực tuyến','Online'):tr('Độc lập','Solo'))));
    const optionsButton=button('','settings',()=>{controls.hidden=!controls.hidden;optionsButton.setAttribute('aria-expanded',String(!controls.hidden));});optionsButton.setAttribute('aria-label',tr('Góc nhìn & khung ảnh','Angle & frames'));optionsButton.setAttribute('aria-expanded','false');optionsButton.setAttribute('aria-controls','a4-photo-controls');
    const grid=node(root,'div',null,'a4-viewfinder');grid.setAttribute('aria-hidden','true');node(grid,'span',null,'a4-focus-reticle');node(grid,'span',null,'a4-horizon');
    const gridButton=button('','grid',()=>{grid.hidden=!grid.hidden;gridButton.setAttribute('aria-pressed',String(!grid.hidden));});gridButton.setAttribute('aria-label',tr('Lưới bố cục','Composition grid'));gridButton.setAttribute('aria-pressed','true');
    const dock=node(root,'div',null,'a4-photo-dock');
    const controls=node(root,'div',null,'a4-photo-controls');controls.id='a4-photo-controls';controls.hidden=true;
    controlsTarget=controls;
    button(tr('Đóng tuỳ chọn','Close options'),'close',()=>{controls.hidden=true;optionsButton.setAttribute('aria-expanded','false');optionsButton.focus();});
    if(!firstPerson){
      field(tr('Xoay ngang','Orbit'),'range',-Math.PI,Math.PI,yaw,v=>yaw=v);
      field(tr('Góc nhìn','Elevation'),'range',-.2,1.15,pitch,v=>pitch=v);
      field(tr('Khoảng cách (2–12 m)','Distance (2–12 m)'),'range',2,12,distance,v=>distance=v);
    }
    const l=document.createElement('label');l.className='pc-field';l.textContent=tr('Bộ lọc nhẹ','Gentle filter');const s=document.createElement('select');s.className='pc-input';
    for(const [v,name] of [['none',tr('Tự nhiên','Natural')],['phuong',tr('Phượng','Flamboyant')],['sunset',tr('Hoàng hôn','Sunset')],['film',tr('Phim cũ','Film')],['harbor',tr('Đêm cảng','Harbour night')],['warm',tr('Ấm nhẹ','Warm')],['soft',tr('Dịu','Soft')]]){const o=document.createElement('option');o.value=v;o.textContent=name;s.append(o);}s.value=filter;s.onchange=()=>{filter=s.value;document.body.style.setProperty('--d4-photo-filter',filters[filter]);for(const input of filterChoices.querySelectorAll('input'))input.checked=input.value===filter;};l.append(s);controls.append(l);
    const tourLabel=document.createElement('label');tourLabel.className='pc-field';tourLabel.textContent=tr('Ảnh chuyến làm quen','Tour photo');const tourCheck=document.createElement('input');tourCheck.type='checkbox';tourCheck.checked=tourTag;tourCheck.onchange=()=>tourTag=tourCheck.checked;tourLabel.append(tourCheck);controls.append(tourLabel);
    const owned=entitlements().filter(id=>CONTENT4_COSMETICS.includes(id));
    const choice=(label,ids,current,select)=>{const l=document.createElement('label');l.className='pc-field';l.textContent=label;const s=document.createElement('select');s.className='pc-input';for(const id of ['',...ids]){const o=document.createElement('option');o.value=id;o.textContent=!id?tr('Không dùng','None'):id.startsWith('d4_title_')?titleName(id):({d4_frame_leaf:tr('Viền lá','Leaf border'),d4_frame_window:tr('Khung cửa sổ','Window frame'),d4_frame_notebook:tr('Lề cuốn sổ','Notebook margin')})[id];s.append(o);}s.value=current;s.onchange=()=>select(s.value);l.append(s);controls.append(l);};
    choice(tr('Khung đã nhận','Owned frame'),owned.filter(id=>id.startsWith('d4_frame_')),frame,v=>frame=v);
    choice(tr('Danh hiệu đã nhận','Owned title'),owned.filter(id=>id.startsWith('d4_title_')),selectedTitle,v=>selectedTitle=v);
    controlsTarget=dock;
    if(!firstPerson){const zoom=choices(dock,tr('Thu phóng','Zoom'),[['wide','0,5'],['normal','1×'],['close','2']],distance>=10?'wide':distance<=4?'close':'normal',value=>{distance=({wide:12,normal:7,close:3.5})[value];});zoom.classList.add('a4-photo-zoom');}
    if(!firstPerson){const modes=choices(dock,tr('Chế độ chụp','Photo mode'),[['photo',tr('Ảnh','Photo')],['portrait',tr('Chân dung','Portrait')],['selfie',tr('Tự sướng','Selfie')]],shootingMode,value=>{shootingMode=value;distance=value==='photo'?7:3.5;pitch=value==='selfie'?.2:.12;yaw=value==='selfie'?Math.PI:0;render();});modes.classList.add('a4-photo-modes');}
    const filterChoices=choices(dock,tr('Bộ lọc','Filters'),[['none',tr('Gốc','Natural')],['phuong',tr('Phượng','Flamboyant')],['sunset',tr('Hoàng hôn','Sunset')],['film',tr('Phim cũ','Film')],['harbor',tr('Đêm cảng','Harbour night')]],filter,value=>{filter=value;s.value=value;document.body.style.setProperty('--d4-photo-filter',filters[filter]);});filterChoices.classList.add('a4-photo-filters');
    for(const input of filterChoices.querySelectorAll('input')){const image=node(input.nextElementSibling,'img',null,'a4-filter-preview');image.alt='';image.style.filter=filters[input.value];if(previewImage)image.src=previewImage;input.nextElementSibling.prepend(image);}
    const shutterRow=node(dock,'div',null,'a4-photo-shutter-row');controlsTarget=shutterRow;
    const library=button(tr('Thư viện','Library'),'history',()=>{render();const sheet=root.querySelector('.a4-photo-gallery');sheet.hidden=false;root.querySelector('.a4-photo-library').setAttribute('aria-expanded','true');sheet.querySelector('button').focus();});library.classList.add('a4-photo-library');library.setAttribute('aria-label',tr('Thư viện, '+gallery.length+' ảnh','Library, '+gallery.length+' photos'));library.setAttribute('aria-expanded','false');
    const shutter=button('','camera',async()=>{if(pending||shutter.disabled)return;shutter.disabled=true;status.textContent=tr('Đang lưu…','Saving…');const token=generation;try{const labels=await prepareLabels();if(!active||token!==generation)return;captureLabels=labels;pending=true;}catch{status.textContent=tr('Chưa tải được chữ ký ảnh. Thử lại nhé.','Could not load the photo signature. Please retry.');}finally{shutter.disabled=false;}});shutter.classList.add('a4-shutter');shutter.setAttribute('aria-label',tr('Chụp và lưu ảnh có chữ ký Phố Cảng','Capture and save signed Phố Cảng photo'));
    const pose=button(tr('Tạo dáng','Pose'),'pose',()=>{poses.hidden=!poses.hidden;pose.setAttribute('aria-expanded',String(!poses.hidden));});pose.classList.add('a4-photo-pose');pose.setAttribute('aria-expanded','false');
    const poses=node(root,'div',null,'a4-photo-poses');poses.hidden=true;controlsTarget=poses;
    const mode=ctx.pState?.mounted?MODE.MOTO:ctx.pState?.sit?MODE.SIT:MODE.WALK;
    for(const gesture of EMOTES.filter(g=>emoteAllowed(g.id,mode)).slice(0,8))button(lang()==='en'?gesture.en:gesture.vi,'pose',()=>{emit('emote',gesture.id);const social=ctx.net?.social;if(social?.enabled?.())social.emote(gesture.id);poses.hidden=true;pose.setAttribute('aria-expanded','false');});
    const gallerySheet=node(root,'section',null,'a4-photo-gallery');gallerySheet.hidden=true;gallerySheet.setAttribute('aria-label',tr('Ảnh của phiên chơi','This session’s photos'));controlsTarget=gallerySheet;button(tr('Đóng thư viện','Close library'),'close',()=>{gallerySheet.hidden=true;library.setAttribute('aria-expanded','false');library.focus();});
    if(!gallery.length)node(gallerySheet,'p',tr('Chưa có ảnh. Chụp một góc phố nhé.','No photos yet. Capture a city view.'));
    for(const photo of gallery){const link=node(gallerySheet,'a');link.href=photo.url;link.download=photo.name;const img=node(link,'img');img.src=photo.url;img.alt=tr('Ảnh Phố Cảng đã chụp','Captured Phố Cảng photo');node(link,'span',tr('Lưu ảnh','Save photo'));}
    const hint=node(root,'div',null,'a4-photo-hint');hint.append(status);status.textContent=tourTag?tr('Ảnh chuyến làm quen · chọn một góc phố bạn thích.','Tour photo · find a city view you like.'):tr('Ảnh lưu trên máy của bạn, không tải lên đâu.','Photos save on your device.');
    if(groupCapture)status.textContent=tr('Ảnh nhiệm vụ nhóm · chỉ ảnh lượt này được gửi cho nhóm.','Group task photo · only this capture is shared with your group.');
  }
  const offFrame=on('frame',()=>{
    if(!active)return;if(firstPerson){camera.aspect=ctx.renderer.domElement.width/ctx.renderer.domElement.height;camera.updateProjectionMatrix();return;}const p=ctx.pState.pos;
    const dx=Math.sin(yaw)*Math.cos(pitch)*distance,dy=Math.sin(pitch)*distance,dz=Math.cos(yaw)*Math.cos(pitch)*distance;
    camera.position.set(p.x+dx,p.y+1.7+dy,p.z+dz);
    // The public surface is a floor, never an invitation to move through it.
    camera.position.y=Math.max(camera.position.y,ctx.surfaceY(camera.position.x,camera.position.z)+.5);
    const anchor=new THREE.Vector3(p.x,p.y+1.7,p.z);const delta=camera.position.clone().sub(anchor);if(delta.length()>12)camera.position.copy(anchor).add(delta.setLength(12));
    camera.aspect=ctx.renderer.domElement.width/ctx.renderer.domElement.height;camera.updateProjectionMatrix();camera.lookAt(anchor);
  });
  const offRender=on('rendered',()=>{
    if(!active||!pending)return;pending=false;const epoch=generation,photoLandmark=landmarkId,tags=tourTag?['tour']:[];
    void audioEvent('job.photo.shutter');
    try {
      const source=ctx.renderer.domElement,canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
      const g=canvas.getContext('2d');g.filter=filters[filter];g.drawImage(source,0,0);g.filter='none';
      const margin=Math.max(16,canvas.width*.02),size=Math.max(18,canvas.width*.025),tokens=getComputedStyle(root);
      const color=name=>tokens.getPropertyValue(`--${name}`).trim();
      g.fillStyle=color('bg-deep');g.fillRect(0,canvas.height-size*2.8-margin,canvas.width,size*2.8+margin);
      // Labels were rendered as HTML with the shipped Vietnamese fonts at build
      // time. Canvas composites pixels only; it never shapes Vietnamese text.
      const label=(row,y,scale)=>g.drawImage(captureLabels,0,row*48,1024,48,margin,y,1024*scale,48*scale);
      label(0,canvas.height-margin-size*2.1,size/32);
      if(selectedTitle&&entitlements().includes(selectedTitle)){const row=selectedTitle==='d4_title_lamplighter'?1:Number(selectedTitle.slice(9))+1;if(Number.isInteger(row)&&row>=1&&row<=31)label(row,canvas.height-margin-size*.85,size*.6/32);}
      if(frame&&entitlements().includes(frame)){g.strokeStyle=color(frame==='d4_frame_leaf'?'green':'sun');g.lineWidth=Math.max(4,margin*.3);g.strokeRect(margin*.5,margin*.5,canvas.width-margin,canvas.height-margin);if(frame==='d4_frame_window'){g.beginPath();g.moveTo(canvas.width/2,margin*.5);g.lineTo(canvas.width/2,margin*2);g.stroke();}if(frame==='d4_frame_notebook'){g.setLineDash([6,8]);g.strokeRect(margin,margin,canvas.width-2*margin,canvas.height-2*margin);}}
      const shot=ctx.v2?.getV2Enabled?.()?Object.freeze({capturedAtMs:Date.now(),width:canvas.width,height:canvas.height,
        position:Object.freeze({x:ctx.pState.pos.x,y:ctx.pState.pos.y,z:ctx.pState.pos.z}),
        camera:Object.freeze({x:camera.position.x,y:camera.position.y,z:camera.position.z,qx:camera.quaternion.x,qy:camera.quaternion.y,qz:camera.quaternion.z,qw:camera.quaternion.w,fov:camera.fov}),
        landmarkId:photoLandmark??null,tags:Object.freeze([...tags])}):null;
      const capture=groupCapture;
      canvas.toBlob(async blob=>{if(!blob||!active||generation!==epoch)return;const photo=rememberPhoto(blob,{tags,landmarkId:photoLandmark});
        if(shot&&ctx.v2?.getV2Enabled?.())window.dispatchEvent(new CustomEvent('hp-photo-shot',{detail:Object.freeze({version:1,photoId:photo.photoId,blob,...shot})}));
        const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Pho-Cang-${new Date().toISOString().replace(/[:.]/g,'-')}.png`;a.click();ctx.resident?.signal('photo:saved');gallery.push({url,name:a.download});while(gallery.length>8)URL.revokeObjectURL(gallery.shift().url);root.querySelector('.a4-photo-library')?.setAttribute('aria-label',tr('Thư viện, '+gallery.length+' ảnh','Library, '+gallery.length+' photos'));status.textContent=tr('Ảnh đã lưu.','Photo saved.');
        if(capture)try {
          const thumb=document.createElement('canvas');thumb.width=384;thumb.height=216;thumb.getContext('2d').drawImage(canvas,0,0,384,216);
          const result=await ctx.net.platform('photos','POST',{image:thumb.toDataURL('image/webp',.7),groupCapture:capture});
          if(!result.ok||!result.data?.id)throw Error('photo_upload');
          window.dispatchEvent(new CustomEvent('hp3d:talent-group-photo',{detail:{instanceId:capture.instanceId,photoId:result.data.id}}));
        }catch{if(active&&generation===epoch)status.textContent=tr('Ảnh đã lưu tại máy; chưa gửi được cho nhóm. Hãy thử lại.','Photo saved locally; could not send it to the group. Please retry.');}
      },'image/png');
    }catch{status.textContent=tr('Chưa lưu được ảnh. Hãy thử lại.','Could not save. Please try again.');}
  });
  function hide(){active=false;pending=false;generation++;previewOff();previewOff=()=>{};ctx.photoMode=null;root.hidden=true;document.body.classList.remove('d4-photograph');document.body.style.removeProperty('--d4-photo-filter');ctx.releaseKeys?.();if(returnFocus?.isConnected)returnFocus.focus();}
  const key=e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();const sheet=root.querySelector('.a4-photo-controls:not([hidden]),.a4-photo-poses:not([hidden]),.a4-photo-gallery:not([hidden])');if(sheet){sheet.hidden=true;for(const b of root.querySelectorAll('[aria-expanded=true]'))b.setAttribute('aria-expanded','false');root.querySelector('button').focus();}else hide();}if(e.key==='Tab'){const controls=[...root.querySelectorAll('button,a,input,select')].filter(n=>!n.disabled&&n.getClientRects().length),first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',key);
  return {show(options={}){returnFocus=document.activeElement;options={...ctx.tourPhoto,...options};groupCapture=options.groupCapture?{instanceId:options.groupCapture.instanceId,captureId:options.groupCapture.captureId}:null;tourTag=Array.isArray(options.tags)&&options.tags.includes('tour');landmarkId=typeof options.landmarkId==='string'?options.landmarkId:undefined;firstPerson=!!ctx.fpv?.selected;if(firstPerson){ctx.fpv.copyEyeCamera(camera);camera.userData.fpv=true;}else camera.userData.fpv=false;ctx.releaseKeys?.();active=true;ctx.photoMode={camera};root.hidden=false;document.body.classList.add('d4-photograph');document.body.style.setProperty('--d4-photo-filter',filters[filter]);previewImage=null;render();previewOff();previewOff=on('rendered',()=>{previewOff();previewOff=()=>{};if(!active)return;try{const thumb=document.createElement('canvas');thumb.width=104;thumb.height=104;thumb.getContext('2d').drawImage(ctx.renderer.domElement,0,0,104,104);previewImage=thumb.toDataURL('image/webp',.65);for(const image of root.querySelectorAll('.a4-filter-preview'))image.src=previewImage;}catch{}});root.querySelector('button').focus();},hide,destroy(){hide();offFrame();offRender();for(const photo of gallery)URL.revokeObjectURL(photo.url);gallery=[];document.removeEventListener('keydown',key);root.remove();}};
}
