// One room-owned atlas for every inked face except the independently updated chalkboard.
import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import HISTORY_IMPORT from '../../../content/nq/history.json' with {type:'json'};
import {contentTable,contentText,drawUiText,uiPlain,uiWrap,uiFormat} from '../../shared/ui_text.js';
import {canvasTexture,fontReady} from '../kit.js';
import {exhibitEntries} from './exhibit.js';
import {drawNamesakeMotif} from './namesake_motifs.js';

const COPY=contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const HISTORY=contentTable(HISTORY_IMPORT,'content/nq/history.json');
export const CLASSROOM_ATLAS_KEYS=Object.freeze(['portrait','teach','learn','clock','tv','stencil','number','memory','corner','picture_0','picture_1','picture_2','picture_3','picture_4','round_clock','spare','picture_5','picture_6','picture_7','picture_8']);
const regions=Object.fromEntries(CLASSROOM_ATLAS_KEYS.slice(0,16).map((key,i)=>[key,[i%4/4,Math.floor(i/4)/4,1/4,1/4]]));
// Split only the four old school-photo tiles. Every text face retains its full
// resolution; nine unique photographs still share the same 1024/2048 atlas.
for(let i=0;i<4;i++){
  const region=regions['picture_'+i];region[2]/=2;
  regions['picture_'+(i+5)]=[region[0]+region[2],region[1],region[2],region[3]];
}
export const CLASSROOM_ATLAS_REGIONS=Object.freeze(Object.fromEntries(Object.entries(regions).map(([key,region])=>[key,Object.freeze(region)])));
const ASPECTS=[.40/.55,.65/.28,.75/.30,1,1.4/.8,2.5,2,1.5,1,...Array(5).fill(.29/.39),1,...Array(5).fill(.29/.39)];
export function classroomEntries(lang='vi') {return exhibitEntries(HISTORY,COPY.strings,lang);}

export function createClassroomAtlas({tier,tracker,lang='vi',now=Date.now,isDisposed=()=>false,room={card:COPY.strings.namesake,cardDecor:'star_ribbon',number:COPY.strings.room_number,stencil:COPY.strings.stencil}}={}) {
  const size=tier<2?1024:2048,tile=size/4;
  const texture=canvasTexture({width:size,height:size,tracker,draw:ctx=>{ctx.fillStyle='#eee9dc';ctx.fillRect(0,0,size,size);}});
  const canvas=texture.image,ctx=canvas.getContext('2d'),entries=classroomEntries(lang);
  let disposed=false,image=null,tv=false,slide=0,lastMinute=null;
  const photos=new Map(),pendingImages=new Set(),photoStatus={};
  const schoolTiles=COPY.galleryFrames.filter(f=>f.photoId).map(f=>[f.key,{id:f.photoId,crop:f.crop}]);
  function disposeImages() {
    for(const pending of pendingImages){pending.onload=null;pending.onerror=null;pending.removeAttribute?.('src');}
    pendingImages.clear();photos.clear();image=null;
  }
  tracker.own({dispose:disposeImages});
  function withTile(key,paint) {
    if(disposed||isDisposed())return;
    const index=CLASSROOM_ATLAS_KEYS.indexOf(key),aspect=ASPECTS[index],height=512/aspect;
    const [x,y,w,h]=CLASSROOM_ATLAS_REGIONS[key];
    ctx.save();ctx.translate(x*size,y*size);ctx.scale(w*size/512,h*size/height);
    ctx.clearRect(0,0,512,height);ctx.textBaseline='top';ctx.textAlign='left';
    paint(512,height);ctx.restore();texture.needsUpdate=true;
  }
  function lines(t,x,y,w,font=38,colour='#302a23',leading=1.25) {
    ctx.font='600 '+font+'px "Be Vietnam Pro", sans-serif';ctx.fillStyle=colour;
    const wrapped=uiWrap(t,w,s=>ctx.measureText(s).width);
    for(let i=0;i<wrapped.length;i++)drawUiText(ctx,wrapped[i],x,y+i*font*leading,w);
    return y+wrapped.length*font*leading;
  }
  function portrait() {withTile('portrait',(w,h)=>{
    ctx.fillStyle='#c48a4a';ctx.fillRect(0,0,w,h);ctx.fillStyle='#fffdf5';ctx.fillRect(38,38,w-76,h-76);
    ctx.fillStyle='#b9dbe8';ctx.fillRect(68,60,w-136,h*.64);
    if(image)ctx.drawImage(image,68,60,w-136,h*.64);
    ctx.fillStyle='#161513';ctx.textAlign='center';ctx.font='bold 25px Georgia, serif';
    drawUiText(ctx,contentText(COPY.strings,'portrait_name',lang),w/2,h*.80,w-62);ctx.font='bold 22px Georgia, serif';drawUiText(ctx,contentText(COPY.strings,'portrait_years',lang),w/2,h*.88,w-62);
  });}
  function clock(key='clock') {withTile(key,(w,h)=>{
    const round=key==='round_clock',radius=224,cx=w/2,cy=h/2;
    ctx.fillStyle=round?'#f0ead6':'#c4b198';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#725c40';ctx.lineWidth=8;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#5b4b36';ctx.lineWidth=4;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(cx+Math.sin(a)*radius*.83,cy-Math.cos(a)*radius*.83);ctx.lineTo(cx+Math.sin(a)*radius*.95,cy-Math.cos(a)*radius*.95);ctx.stroke();}
    const date=new Date(now()+7*3600000),hours=date.getUTCHours(),minutes=date.getUTCMinutes();
    for(const [angle,length,width] of [[((hours%12)+minutes/60)*Math.PI/6,.56,11],[minutes*Math.PI/30,.79,7]]){
      ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(angle)*radius*length,cy-Math.cos(angle)*radius*length);ctx.stroke();
    }
    lastMinute=Math.floor(now()/60000);
  });}
  function television() {withTile('tv',(w,h)=>{
    ctx.fillStyle='#172b2b';ctx.fillRect(0,0,w,h);
    if(tv&&entries.length){const row=entries[slide%entries.length];lines(uiFormat(contentText(COPY.strings,'history_year',lang),{year:row.year}),24,16,w-48,36,'#dfc38a');lines(row.text,24,66,w-48,23,'#fff6df',1.24);}
    else {ctx.strokeStyle='#688d79';ctx.lineWidth=3;for(let i=0;i<6;i++)ctx.strokeRect(22+i*79,h*.36,57,h*.37);lines(contentText(COPY.strings,'tv_idle',lang),24,18,w-48,34,'#ecdbb8');}
    lines(contentText(COPY.strings,'tv_hint',lang),24,h-27,w-48,16,'#d6d2b9');
  });}
  function cover(photo,x,y,w,h,crop=[0,0,1,1]) {
    const iw=photo.naturalWidth*crop[2],ih=photo.naturalHeight*crop[3],aspect=w/h;
    const sw=Math.min(iw,ih*aspect),sh=sw/aspect;
    ctx.drawImage(photo,photo.naturalWidth*crop[0]+(iw-sw)/2,photo.naturalHeight*crop[1]+(ih-sh)/2,sw,sh,x,y,w,h);
  }
  function picture(key,{id,crop}) {withTile(key,(w,h)=>{
    ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,w,h);
    const photo=photos.get(id);
    // Keep a factual caption visible while the local JPEG decodes; loading never blocks ready.
    if(photo)cover(photo,10,10,w-20,h-20,crop);
    else lines(contentText(COPY.schoolPhotos[id],'caption',lang),32,h*.38,w-64,38);
    ctx.strokeStyle='#e7ddca';ctx.lineWidth=6;ctx.strokeRect(4,4,w-8,h-8);
  });}
  function namesake(key) {withTile(key,(w,h)=>{
    ctx.fillStyle='#f7edda';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#ad8a4e';ctx.lineWidth=5;ctx.strokeRect(14,14,w-28,h-28);
    const blocks=[['title',46],['origin',37],['honour',37]].map(([field,font])=>{
      ctx.font='600 '+font+'px "Be Vietnam Pro", sans-serif';
      return {font,rows:uiWrap(contentText(room.card,field,lang),w-68,s=>ctx.measureText(s).width)};
    });
    const textHeight=blocks.reduce((sum,b)=>sum+b.rows.length*b.font*1.22+20,0);
    // Text and the ribbon/star are centred together (star is 1.6x the first version).
    let y=Math.max(24,(h-textHeight-110)/2);
    ctx.fillStyle='#342f27';
    for(const b of blocks){
      ctx.font='600 '+b.font+'px "Be Vietnam Pro", sans-serif';
      for(const row of b.rows){drawUiText(ctx,row,34,y,w-68);y+=b.font*1.22;}
      y+=20;
    }
    // Original generic ribbon and star, not a reproduction of military insignia.
    const cy=y+56;
    if(room.cardDecor!=='star_ribbon'){drawNamesakeMotif(ctx,room.cardDecor,w/2-90,cy-65,180,130);return;}
    ctx.fillStyle='#8e3e35';ctx.fillRect(w/2-50,cy-50,34,64);ctx.fillRect(w/2+16,cy-50,34,64);
    ctx.fillStyle='#b88c38';ctx.beginPath();
    for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?24:58;const x=w/2+Math.cos(a)*r,y=cy+Math.sin(a)*r;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
    ctx.closePath();ctx.fill();
  });}
  function paint() {
    if(disposed||isDisposed())return;
    portrait();
    for(const key of ['teach','learn'])withTile(key,(w,h)=>{ctx.fillStyle='#f4f0e6';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#b69a72';ctx.lineWidth=8;ctx.strokeRect(10,10,w-20,h-20);ctx.font='700 73px "Saira Condensed", sans-serif';ctx.fillStyle='#ab3332';ctx.textAlign='center';drawUiText(ctx,contentText(COPY.strings,key,lang),w/2,(h-87)/2,w-32);});
    clock();clock('round_clock');television();
    withTile('stencil',(w,h)=>{ctx.fillStyle='#43322f';ctx.fillRect(0,0,w,h);ctx.font='600 140px "Saira Condensed", sans-serif';ctx.fillStyle='#e9e5d8';ctx.textAlign='center';if(room.stencil)drawUiText(ctx,contentText(room.stencil,lang,lang),w/2,20,w-48);});
    withTile('number',(w,h)=>{ctx.fillStyle='#262c6e';ctx.fillRect(0,0,w,h);ctx.font='600 195px "Be Vietnam Pro",sans-serif';ctx.fillStyle='#fffdf4';ctx.textAlign='center';if(room.number)drawUiText(ctx,contentText(room.number,lang,lang),w/2,8,w-32);});
    withTile('memory',(w,h)=>{ctx.fillStyle='#f3e6c7';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#6b7357';ctx.lineWidth=5;ctx.strokeRect(13,13,w-26,h-26);lines(contentText(COPY.strings,'memory_title',lang),30,28,w-60,36);lines(contentText(COPY.strings,'memory_detail',lang),30,99,w-60,27);ctx.strokeStyle='#9d8460';for(let i=0;i<4;i++)ctx.strokeRect(42+i*111,h-96,84,65);});
    withTile('corner',(w,h)=>{ctx.fillStyle=COPY.palette.paper;ctx.fillRect(0,0,w,h);const blocks=[[contentText(COPY.strings,'corner',lang),76,480],[contentText(COPY.strings,'corner_detail',lang),80,448]].map(([t,font,width])=>{ctx.font='400 '+font+'px "Be Vietnam Pro",sans-serif';return {font,width,rows:uiWrap(t,width,s=>ctx.measureText(s).width)};});let y=(h-blocks.reduce((s,b)=>s+b.rows.length*b.font*1.2,16))/2;for(const b of blocks){ctx.font='400 '+b.font+'px "Be Vietnam Pro",sans-serif';ctx.fillStyle='#3d5b4a';for(const t of b.rows){const width=Math.min(b.width,ctx.measureText(uiPlain(t).trimEnd()).width);drawUiText(ctx,t,(w-width)/2,y,width+1);y+=b.font*1.2;}y+=16;}});
    for(const [key,photo]of schoolTiles)picture(key,photo);
    namesake('picture_4');
  }
  const ready=fontReady(paint).then(paint);paint();
  // An Image is not a Three texture. Only the atlas is tracked; late load cannot revive a disposed room.
  if(typeof Image==='function') {
    function load(src,onload,onerror=()=>{}) {
      const pending=new Image();pendingImages.add(pending);
      pending.onload=()=>{if(disposed||isDisposed())return;onload(pending);};
      pending.onerror=()=>{if(!disposed&&!isDisposed())onerror();};pending.src=src;
    }
    load(new URL('../../../assets/nhahat_portrait.jpg',import.meta.url).href,pending=>{image=pending;portrait();});
    const sources=new Map();
    for(const [,photo]of schoolTiles){
      const src=COPY.schoolPhotos[photo.id].src;
      if(!sources.has(src))sources.set(src,new Set());sources.get(src).add(photo.id);photoStatus[photo.id]='loading';
    }
    for(const [src,ids]of sources)load(new URL('../../../'+src,import.meta.url).href,pending=>{
      for(const id of ids){photos.set(id,pending);photoStatus[id]='loaded';}
      for(const [key,photo]of schoolTiles)if(ids.has(photo.id))picture(key,photo);
    },()=>{for(const id of ids)photoStatus[id]='error';});
  }
  return {texture,canvas,entries,ready,photoStatus,drawMemory(target,w,h){const index=CLASSROOM_ATLAS_KEYS.indexOf('memory');target.drawImage(canvas,index%4*tile,Math.floor(index/4)*tile,tile,tile,0,0,w,h);},update(ms){if(disposed||isDisposed())return;const minute=Math.floor(ms/60000);if(lastMinute!==minute){clock();clock('round_clock');}if(tv){const next=Math.floor(ms/6500)%Math.max(1,entries.length);if(next!==slide){slide=next;television();}}},setTv(on){tv=!!on;television();},dispose(){disposed=true;disposeImages();}};
}

export {atlasFaces} from './faces.js';
