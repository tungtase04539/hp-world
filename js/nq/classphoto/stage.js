import {Group,PerspectiveCamera,Vector3,WebGLRenderTarget,HalfFloatType,UnsignedByteType} from 'three';
import {FinalPass} from '../../post.js';
import {emit as emitGame} from '../../gamehooks.js';
import copyJson from '../../../content/nq/classphoto.json' with {type:'json'};
import {contentTable,contentText,uiFormat,uiPlain,drawUiText,setUiText} from '../../shared/ui_text.js';
import {classPhotoSlots,classPhotoCamera,CLASS_PHOTO_POSE} from './slots.js';
import {recoverFaces} from '../../shared/font_guard.js';

const COPY=contentTable(copyJson,'content/nq/classphoto.json');
export const CLASS_PHOTO_SIZE=Object.freeze({width:1600,height:900,aspect:16/9});
function cameraFor(site,aspect) {
  const v=classPhotoCamera(site,aspect),camera=new PerspectiveCamera(v.fov,v.aspect,.1,400);
  camera.position.set(v.x,v.y,v.z);camera.lookAt(v.target.x,v.target.y,v.target.z);camera.updateMatrixWorld(true);return camera;
}
function copyTarget(renderer,scene,camera,canvas,ctx) {
  const {width,height}=CLASS_PHOTO_SIZE,previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0;
  let linear=null,output=null,pass=null;
  try{
    linear=new WebGLRenderTarget(width,height,{type:renderer.extensions?.has?.('EXT_color_buffer_float')?HalfFloatType:UnsignedByteType});
    output=new WebGLRenderTarget(width,height,{depthBuffer:false});pass=new FinalPass();
    renderer.setRenderTarget(linear);renderer.render(scene,camera);
    // Keep the live scene's day/night lights and exposure, then encode sRGB.
    pass.render(renderer,output,linear);
    const pixels=new Uint8Array(width*height*4);renderer.readRenderTargetPixels(output,0,0,width,height,pixels);
    canvas.width=width;canvas.height=height;const image=ctx.createImageData(width,height),stride=width*4;
    for(let y=0;y<height;y++)image.data.set(pixels.subarray((height-1-y)*stride,(height-y)*stride),y*stride);
    ctx.putImageData(image,0,0);
  }finally{renderer.setRenderTarget(previous,face,mip);pass?.material.dispose();pass?.fsQuad.dispose();output?.dispose();linear?.dispose();}
}
export const classPhotoNpcLimit=tier=>tier===0?4:tier===1?8:11;
export function classPhotoFrame(khoa,lang='vi') {
  return typeof khoa==='string'&&/^\d{4}–\d{4}$/.test(khoa)?uiFormat(contentText(COPY,'frame',lang),{khoa}):contentText(COPY,'frameSchool',lang);
}
export function classPhotoSpec(session,net,slots) {
  const ra=net?.ra?.(),present=new Set((ra?.positions?.()??[]).filter(p=>!p.hidden&&!ra?.isHidden?.(p.netId)).map(p=>p.netId));
  const own=net?.social?.myNetId?.(),keep=new Set(),place=new Map(),emote=new Map();
  for(const p of session.participants)if(p.netId!==own&&present.has(p.netId)&&slots[p.slot]){
    keep.add(p.netId);place.set(p.netId,slots[p.slot]);emote.set(p.netId,CLASS_PHOTO_POSE.emote);
  }
  return {keep,place,emote};
}

export function createClassPhotoStage({game,hooks,doc,win,site,tier,makeHumanoid,identity,lang=()=> 'vi',emit=()=>{},canCapture=()=>true,onPreviewChange=()=>{}}) {
  const slots=classPhotoSlots(site),root=new Group(),rigs=[],hiddenNodes=[],urls=new Set(),previews=new Set();
  root.name='nq_classphoto_students';root.userData.dyn=true;
  let dead=false,current=null,layoutKey='',warmed=false,warmElapsed=0,spec=null,pending=null,armed=null,mode=null,captureCamera=null,ownSaved=null,oldEmote=0;
  const font=()=>doc.fonts?.load?.('600 32px "Be Vietnam Pro"')??Promise.resolve();
  let fontReady=null;
  const localEmote=id=>(hooks.emit??emitGame)('emote',id);
  const applyStage=spec=>{
    if(typeof game.net?.photoStage==='function'&&game.net.photoStage(spec)!==false)return true;
    return !game.net?.online&&!game.net?.ra?.();
  };
  function begin(session) {
    if(dead)return;
    const key=session.participants.map(p=>p.netId+':'+p.slot).join(',');
    if(current?.id===session.id&&layoutKey===key){current=session;return;}
    clear();current=session;layoutKey=key;fontReady=Promise.resolve(font()).catch(error=>new Promise(resolve=>recoverFaces({set:doc.fonts,tag:'class photo',faces:[['Be Vietnam Pro',600]],failed:error,onFail:resolve,onReady:resolve}))); // FONT2 19/11; NQV5FIX: one warning, shared retry — the next capture uses the reloaded face
    const occupied=new Set(session.participants.map(p=>p.slot));
    for(let i=0;i<slots.length&&rigs.length<Math.min(classPhotoNpcLimit(tier),12-session.participants.length);i++)if(!occupied.has(i)){
      const rig=makeHumanoid({...COPY.npcLook,shortsLong:true,hat:null,backpack:null}),p=slots[i];
      rig.group.position.set(p.x,p.y,p.z);rig.group.rotation.y=p.yaw;rig.group.userData.dyn=true;
      root.add(rig.group);rigs.push(rig);
    }
    game.scene.add(root);
  }
  function warm(session) {
    if(dead||warmed||!current)return;
    current=session;spec=classPhotoSpec(session,game.net,slots);
    // Stage owns visibility only; the network and pState never move.
    if(!applyStage(spec))throw Error('classphoto_stage_unavailable');
    oldEmote=game.player?.emoteId?.()??0;localEmote(CLASS_PHOTO_POSE.emote);
    for(let i=0;i<rigs.length;i++)rigs[i].playEmote?.(i%2?3:1);
    warmElapsed=0;warmed=true;
  }
  function restore() {
    if(ownSaved&&game.player?.group){const g=game.player.group;g.position.copy(ownSaved.position);g.quaternion.copy(ownSaved.quaternion);g.updateMatrixWorld(true);}
    ownSaved=null;
    for(const [node,visible]of hiddenNodes)node.visible=visible;hiddenNodes.length=0;
    if(game.photoMode===mode)game.photoMode=null;mode=null;captureCamera=null;
    if(spec)game.net?.photoStage?.(null);spec=null;
    if(warmed){localEmote(oldEmote);warmed=false;}
  }
  function clear() {
    restore();current=null;layoutKey='';armed=null;
    root.removeFromParent();
    for(const rig of rigs.splice(0)){
      rig.group.removeFromParent();rig.mesh?.geometry.dispose();rig.mesh?.skeleton?.dispose();rig.blob?.geometry.dispose();rig.blob?.material.dispose();
    }
    root.clear();
    if(pending){const p=pending;pending=null;p.resolve(false);}
  }
  function frame(dt=0) {
    if(dead)return;
    if(current&&!canCapture()){clear();return;}
    if(warmed)warmElapsed+=Math.max(0,Math.min(.1,dt));
    for(const rig of rigs){rig.animate?.(dt,0,0,0);rig.tickEmote?.(dt);}
    if(!armed||ownSaved||warmElapsed<CLASS_PHOTO_POSE.settleSeconds)return;
    if(game.photoMode){clear();return;}
    const g=game.player?.group;
    if(!g){clear();return;}
    ownSaved={position:g.position.clone(),quaternion:g.quaternion.clone()};
    // Movement during the countdown must not leave the local N1 walking in
    // the saved frame. Its normal locomotion update resumes after restore.
    game.player.animate?.(0,0,0,0);game.player.tickN1?.(.25,0);
    const p=slots[current.self.slot],point=new Vector3(p.x,p.y,p.z);
    g.parent?.worldToLocal?.(point);g.position.copy(point);g.rotation.set(0,p.yaw,0);g.updateMatrixWorld(true);
    // Hide the local role tag and unrelated campus actors for this render only.
    g.traverse(node=>{if(node.isSprite){hiddenNodes.push([node,node.visible]);node.visible=false;}});
    // NQA34: the wayfinding plaques/chevrons stay out of the keepsake picture too.
    game.scene.traverse(node=>{if(node.name==='nq_crowd'||node.name==='nq_door_signs'||node.userData?.nqTeacherId){hiddenNodes.push([node,node.visible]);node.visible=false;}});
    if(spec&&!applyStage(spec)){clear();return;}
    const surface=game.renderer.domElement;captureCamera=cameraFor(site,CLASS_PHOTO_SIZE.aspect);
    mode={camera:cameraFor(site,surface.width/surface.height)};game.photoMode=mode;
  }
  function preview(blob) {
    const url=win.URL.createObjectURL(blob);urls.add(url);
    const dialog=doc.createElement('section');dialog.className='nq-classphoto-preview';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    const message=doc.createElement('p');setUiText(message,contentText(COPY,'labels.saved',lang()));
    const img=doc.createElement('img');img.src=url;img.alt=uiPlain(contentText(COPY,'labels.saved',lang()));
    const link=doc.createElement('a');link.href=url;link.download='NgoQuyen-AnhLop-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';setUiText(link,contentText(COPY,'labels.download',lang()));
    const close=doc.createElement('button');close.type='button';setUiText(close,contentText(COPY,'labels.close',lang()));
    close.onclick=()=>{close.onclick=null;dialog.remove();previews.delete(dialog);win.URL.revokeObjectURL(url);urls.delete(url);onPreviewChange(previews.size>0);};
    dialog.append(message,img,link,close);doc.body.append(dialog);previews.add(dialog);onPreviewChange(true);link.click();close.focus?.();
  }
  function rendered() {
    if(!armed||!ownSaved)return;
    if(game.photoMode!==mode||!canCapture()){clear();return;}
    const request=pending;pending=null;armed=null;
    try{
      const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');
      copyTarget(game.renderer,game.scene,captureCamera,canvas,ctx);
      // Phố Cảng night bg / accent / day bg from design/v3/ds/tokens.json.
      const h=Math.max(42,Math.round(canvas.height*.095)),top=canvas.height-h;ctx.fillStyle='#0E1B2A';ctx.fillRect(0,top,canvas.width,h);
      ctx.fillStyle='#FFB347';ctx.fillRect(0,top,canvas.width,5);
      for(const x of [48,canvas.width-48]){
        const y=top+h/2;ctx.beginPath();ctx.moveTo(x,y-10);ctx.lineTo(x+10,y);ctx.lineTo(x,y+10);ctx.lineTo(x-10,y);ctx.closePath();ctx.fill();
      }
      let fontSize=Math.max(16,Math.round(h*.42));ctx.font='600 '+fontSize+'px "Be Vietnam Pro"';ctx.fillStyle='#FFF6E6';ctx.textAlign='center';ctx.textBaseline='middle';
      const khoa=identity?.get?.()?.khoa;
      const line=typeof khoa==='string'&&/^\d{4}–\d{4}$/.test(khoa)?uiFormat(contentText(COPY,'frame',lang()),{khoa}):contentText(COPY,'frameSchool',lang());
      const measured=ctx.measureText(uiPlain(line)).width;
      if(measured>canvas.width*.92){fontSize=Math.max(12,Math.floor(fontSize*canvas.width*.92/measured));ctx.font='600 '+fontSize+'px "Be Vietnam Pro"';}
      drawUiText(ctx,line,canvas.width/2,canvas.height-h/2,canvas.width*.92);
      // The fixed 16:9 target is copied; immediately restore actors and camera.
      clear();
      canvas.toBlob(blob=>{
        if(dead||!blob){request?.resolve(false);return;}
        try{preview(blob);emit('photo_taken',{spot:'nq_class_photo'});request?.resolve(true);}catch{request?.resolve(false);}
      },'image/png');
    }catch{clear();request?.resolve(false);}
  }
  const offFrame=hooks.on('frame',frame),offRendered=hooks.on('rendered',rendered);
  async function capture(session) {
    if(dead||pending)return false;
    begin(session);
    return new Promise(resolve=>{
      const request={resolve};pending=request;
      Promise.resolve(fontReady).then(()=>{
        if(dead||pending!==request||!current||current.id!==session.id)return;
        if(!canCapture()){clear();return;}
        if(!warmed)warm(session);
        current=session;
        const latest=classPhotoSpec(session,game.net,slots);
        if(spec){spec.keep.clear();for(const id of latest.keep)spec.keep.add(id);spec.place=latest.place;spec.emote=latest.emote;}
        armed=session;
      }).catch(()=>{if(pending===request)clear();});
    });
  }
  return {begin,warm,capture,clear,ownsPhoto:()=>!!mode&&game.photoMode===mode,stats:()=>({npcs:rigs.length,keep:[...(spec?.keep??[])],staged:!!mode}),
    dispose(){if(dead)return;dead=true;clear();offFrame();offRendered();for(const node of previews)node.remove();previews.clear();for(const url of urls)win.URL.revokeObjectURL(url);urls.clear();onPreviewChange(false);}};
}
