import * as THREE from '../../lib/three.module.js';
import { on } from '../gamehooks.js';
import { icon } from '../ui3/icon.js';
import { loadApps4Style, node, choices } from '../phone/apps4-ui.js';
import { CONTENT4_COSMETICS } from '../shared/content4.js';
import { rememberPhoto } from './tour-photos.js';
import { event as audioEvent } from '../audio.js';

// Camera always stays within a 12 m sphere around the live authoritative avatar.
// GROUP uploads bind a server-issued capture ticket; the renderer supplies no
// movement/quest position evidence.
export function createPhotoMode({ ctx, entitlements, lang }) {
  loadApps4Style();
  let tourTag = false, landmarkId, firstPerson = false;
  let groupCapture=null;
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
    const top=node(root,'div',null,'a4-photo-top');controlsTarget=top;button(tr('Quay lại','Back'),'back',hide);
    const grid=node(root,'div',null,'a4-viewfinder');grid.setAttribute('aria-hidden','true');
    const gridButton=button(tr('Lưới','Grid'),'grid',()=>{grid.hidden=!grid.hidden;gridButton.setAttribute('aria-pressed',String(!grid.hidden));});gridButton.setAttribute('aria-pressed','true');
    const dock=node(root,'div',null,'a4-photo-dock');
    const heading=node(dock,'h2',tr('Chụp ảnh Phố Cảng','Phố Cảng photography'));
    const controls=node(dock,'div',null,'a4-photo-controls');controls.id='a4-photo-controls';controls.hidden=true;
    controlsTarget=controls;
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
    if(!firstPerson)choices(dock,tr('Thu phóng','Zoom'),[['wide','0,5'],['normal','1×'],['close','2×']],distance>=10?'wide':distance<=4?'close':'normal',value=>{distance=({wide:12,normal:7,close:3.5})[value];});
    if(!firstPerson)choices(dock,tr('Chế độ chụp','Photo mode'),[['photo',tr('Ảnh','Photo')],['portrait',tr('Chân dung','Portrait')],['selfie',tr('Tự sướng','Selfie')]],shootingMode,value=>{shootingMode=value;distance=value==='photo'?7:3.5;pitch=value==='selfie'?.2:.12;yaw=value==='selfie'?Math.PI:0;});
    const filterChoices=choices(dock,tr('Bộ lọc','Filters'),[['none',tr('Gốc','Natural')],['phuong',tr('Phượng','Flamboyant')],['sunset',tr('Hoàng hôn','Sunset')],['film',tr('Phim cũ','Film')],['harbor',tr('Đêm cảng','Harbour night')]],filter,value=>{filter=value;s.value=value;document.body.style.setProperty('--d4-photo-filter',filters[filter]);});filterChoices.classList.add('a4-photo-filters');
    const options=button(tr('Góc nhìn & khung ảnh','Angle & frames'),'settings',()=>{controls.hidden=!controls.hidden;options.setAttribute('aria-expanded',String(!controls.hidden));});options.setAttribute('aria-expanded','false');options.setAttribute('aria-controls',controls.id);
    const shutter=button('','camera',async()=>{if(pending||shutter.disabled)return;shutter.disabled=true;status.textContent=tr('Đang lưu…','Saving…');const token=generation;try{const labels=await prepareLabels();if(!active||token!==generation)return;captureLabels=labels;pending=true;}catch{status.textContent=tr('Chưa tải được chữ ký ảnh. Thử lại nhé.','Could not load the photo signature. Please retry.');}finally{shutter.disabled=false;}});shutter.classList.add('a4-shutter');shutter.setAttribute('aria-label',tr('Chụp và lưu ảnh có chữ ký Phố Cảng','Capture and save signed Phố Cảng photo'));
    node(dock,'p',tr('Ảnh lưu trên máy của bạn.','Photos save on your device.'),'a4-note');dock.append(status);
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
      const capture=groupCapture;
      canvas.toBlob(async blob=>{if(!blob||!active||generation!==epoch)return;rememberPhoto(blob,{tags,landmarkId:photoLandmark});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Pho-Cang-${new Date().toISOString().replace(/[:.]/g,'-')}.png`;a.click();ctx.resident?.signal('photo:saved');setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent=tr('Ảnh đã lưu.','Photo saved.');
        if(capture)try {
          const thumb=document.createElement('canvas');thumb.width=384;thumb.height=216;thumb.getContext('2d').drawImage(canvas,0,0,384,216);
          const result=await ctx.net.platform('photos','POST',{image:thumb.toDataURL('image/webp',.7),groupCapture:capture});
          if(!result.ok||!result.data?.id)throw Error('photo_upload');
          window.dispatchEvent(new CustomEvent('hp3d:talent-group-photo',{detail:{instanceId:capture.instanceId,photoId:result.data.id}}));
        }catch{if(active&&generation===epoch)status.textContent=tr('Ảnh đã lưu tại máy; chưa gửi được cho nhóm. Hãy thử lại.','Photo saved locally; could not send it to the group. Please retry.');}
      },'image/png');
    }catch{status.textContent=tr('Chưa lưu được ảnh. Hãy thử lại.','Could not save. Please try again.');}
  });
  function hide(){active=false;pending=false;generation++;ctx.photoMode=null;root.hidden=true;document.body.classList.remove('d4-photograph');document.body.style.removeProperty('--d4-photo-filter');ctx.releaseKeys?.();}
  const key=e=>{if(active&&e.key==='Escape'){e.preventDefault();hide();}};document.addEventListener('keydown',key);
  return {show(options={}){options={...ctx.tourPhoto,...options};groupCapture=options.groupCapture?{instanceId:options.groupCapture.instanceId,captureId:options.groupCapture.captureId}:null;tourTag=Array.isArray(options.tags)&&options.tags.includes('tour');landmarkId=typeof options.landmarkId==='string'?options.landmarkId:undefined;firstPerson=!!ctx.fpv?.selected;if(firstPerson){ctx.fpv.copyEyeCamera(camera);camera.userData.fpv=true;}else camera.userData.fpv=false;ctx.releaseKeys?.();active=true;ctx.photoMode={camera};root.hidden=false;document.body.classList.add('d4-photograph');document.body.style.setProperty('--d4-photo-filter',filters[filter]);render();root.querySelector('button').focus();},hide,destroy(){hide();offFrame();offRender();document.removeEventListener('keydown',key);root.remove();}};
}
