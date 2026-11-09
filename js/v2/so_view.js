import {node,action,toggle,loadApps4Style} from '../phone/apps4-ui.js';
import {icon} from '../ui3/icon.js';
import {resolveSoPlace} from '../shared/v2/so16/places.js';
import {requestId} from './so_http.js';

const glyphs=Object.freeze({landmarks:'opera',cong_trinh:'museum',stories:'guide',am_thuc:'bowl',ca:'fishing',dieu:'kite',rare:'box',photos:'camera'});
const text=(value,lang='vi')=>typeof value==='string'?value:value?.[lang]??value?.vi??'';
const number=(v,lang='vi')=>new Intl.NumberFormat(lang==='en'?'en':'vi-VN',{maximumFractionDigits:1}).format(v);
const tr=(lang,vi,en)=>lang==='en'?en:vi;
const src=path=>new URL('../../'+path,import.meta.url).href;
export function loadSoStyle(){
 loadApps4Style();
 if(document.querySelector('link[data-so16-css]'))return;
 const link=node(document.head,'link');link.rel='stylesheet';link.href=src('css/v2/so.css');link.dataset.so16Css='';
}
export function entryPresentation(row,state,catalog,lang='vi',labels={}){
 const entry=state?.entries?.[row.id],waiting=row.waiting===true;
 const mode=waiting?'locked':entry?.state==='confirmed'?'open':entry?.state==='seen_unconfirmed'?'pending':'unseen';
 const place=resolveSoPlace(catalog,row.id),showArt=mode==='open'||mode==='pending';
 let hint=mode==='locked'?tr(lang,'Mở khi vùng mới mở','Opens with the new region'):mode==='pending'?
  place?tr(lang,'Đi ngang qua để xác nhận','Visit to confirm'):
  tr(lang,'Chờ hành động xác nhận','Awaiting confirmed action'):mode==='unseen'&&['landmarks','cong_trinh'].includes(row.page)&&row.zone?
  tr(lang,'Ở khu ','In area ')+row.zone:'';
 if(row.legacySource==='flowers'&&mode==='pending'&&!place)hint=tr(lang,'Chờ xác định điểm hoa','Flower location pending');
 const title=mode==='unseen'?tr(lang,'Chưa mở','Unopened'):text(row.title??labels[row.id],lang)||tr(lang,'Mục đã ghi','Recorded entry');
 const stamps=['tim','nem','hoc'].map(k=>Number.isSafeInteger(entry?.stamps?.[k])&&entry.stamps[k]>=0);
 const weight=state?.evidence?.fishMaxG?.[row.id];
 return {state:mode,title,hint,showArt,opacity:mode==='pending'?.4:1,stamps,record:row.page==='ca'&&Number.isSafeInteger(weight)&&weight>0?tr(lang,'Kỷ lục ','Record ')+number(weight/1000,lang)+' kg':null};
}
export function frameStyle(frame){
 const [t,r,b,l]=frame.slice;
 return {borderStyle:'solid',borderWidth:[t,r,b,l].map(n=>n/2+'px').join(' '),borderImageSource:'url("'+src(frame.file)+'")',borderImageSlice:frame.slice.join(' '),borderImageRepeat:frame.repeat};
}
export function frameChoices(state,catalog,lang='vi'){
 return (state?.rewards?.frames??[]).filter(id=>Object.hasOwn(catalog.pages.frames.frames,id)).map(id=>({id,label:text(catalog.pages.frames.frames[id],lang)}));
}
/** D1: 3 columns, 11px gaps; only visible rows and the following row. */
export function tileRange({count,width,height,scrollTop,extra=36}){
 const rowHeight=(Math.max(width,1)-22)/3+11+extra;
 const first=Math.max(0,Math.floor(Math.max(0,scrollTop)/rowHeight));
 const rows=Math.ceil(Math.max(1,height)/rowHeight)+1;
 const start=Math.min(count,first*3),end=Math.min(count,start+Math.min(39,rows*3));
 return {start,end,rowHeight};
}
export function albumImageLease({api,id,size,document:doc=globalThis.document,urls=URL,metrics}){
 const element=doc.createElement('img');element.alt='';element.decoding='async';
 let closed=false,url=null,counted=false;
 const dispose=()=>{
  if(closed)return;closed=true;element.removeAttribute('src');
  if(url){urls.revokeObjectURL(url);url=null;}if(counted&&metrics){metrics.active--;counted=false;}
 };
 const ready=(async()=>{
  try{
   if(metrics)metrics.fetches++;
   const result=await api.albumImage(id,size);
   if(closed||!result?.ok)return false;
   const blob=result.data instanceof Blob?result.data:new Blob([result.data],{type:'image/jpeg'});
   url=urls.createObjectURL(blob);element.src=url;
   await element.decode();
   if(closed)return false;
   if(metrics){counted=true;metrics.active++;metrics.max=Math.max(metrics.max,metrics.active);}
   return true;
  }catch{dispose();return false;}
 })();
 return {element,ready,dispose};
}
function assetLease(path,doc,metrics){
 const element=doc.createElement('img');element.alt='';element.decoding='async';let closed=false,counted=false;
 element.src=src(path);
 if(metrics)metrics.fetches++;
 Promise.resolve(element.decode?.()).then(()=>{
  if(!closed&&metrics){counted=true;metrics.active++;metrics.max=Math.max(metrics.max,metrics.active);}
 }).catch(()=>{});
 return {element,dispose(){if(closed)return;closed=true;element.removeAttribute('src');if(counted&&metrics)metrics.active--;}};
}
function d2(parent,name,size=45){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width',String(size));svg.setAttribute('height',String(size));svg.setAttribute('aria-hidden','true');svg.classList.add('so16-d2');
 const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href',src('assets/v2/d2-icons.svg')+'#d2-'+name);svg.append(use);parent.append(svg);
}
function art(parent,row,detail,metrics,cleanups){
 const a=row.art,box=node(parent,'div',null,'so16-art'+(detail?' so16-art-detail':''));
 const file=detail?(a.plate??a.plateFile):a.tile;
 if(file){const lease=assetLease(file,document,metrics);box.append(lease.element);cleanups.push(lease.dispose);}
 const over=detail?a.overlay:a.overlayTile;
 if(over){const lease=assetLease(over,document);lease.element.className='so16-art-overlay';box.append(lease.element);cleanups.push(lease.dispose);}
 if(a.filter==='sepia')box.classList.add('so16-sepia');
 if(a.icon)d2(box,a.icon,detail?96:45);
 return box;
}
function createVirtualGrid(host,items,render,{extra=36,metrics}={}){
 const scroll=node(host,'div',null,'so16-scroll');scroll.tabIndex=0;scroll.setAttribute('aria-label',host.getAttribute('aria-label')??'');
 const grid=node(scroll,'div',null,'so16-entry-grid'),top=node(grid,'div',null,'so16-grid-space'),bottom=node(grid,'div',null,'so16-grid-space');
 let range='',cleanups=[],stopped=false;
 const clear=()=>{for(const clean of cleanups)clean();cleanups=[];};
 function update(){
  if(stopped)return;
  const height=scroll.clientHeight||Math.min(globalThis.innerHeight??600,600),width=scroll.clientWidth||358;
  const next=tileRange({count:items.length,width,height,scrollTop:scroll.scrollTop,extra});
  grid.style.setProperty('--so-cell',(Math.max(width,1)-22)/3+'px');
  const key=next.start+':'+next.end;if(key===range)return;range=key;clear();grid.replaceChildren(top);
  top.hidden=next.start===0;top.style.height=Math.max(0,Math.floor(next.start/3)*next.rowHeight-11)+'px';
  for(const item of items.slice(next.start,next.end)){const value=render(item);grid.append(value.element);if(value.dispose)cleanups.push(value.dispose);}
  bottom.hidden=next.end>=items.length;bottom.style.height=Math.max(0,Math.ceil((items.length-next.end)/3)*next.rowHeight-11)+'px';grid.append(bottom);
  if(metrics){metrics.retained=next.end-next.start;metrics.maxRetained=Math.max(metrics.maxRetained??0,metrics.retained);}
 }
 scroll.addEventListener('scroll',update,{passive:true});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(update):null;observer?.observe(scroll);
 update();
 return ()=>{stopped=true;clear();observer?.disconnect();scroll.removeEventListener('scroll',update);};
}
function statusLine(root,service,lang){
 const p=node(root,'p',null,'so16-storage-note');p.setAttribute('role','status');
 const update=()=>{
  const status=service.status;
  p.textContent=status==='unavailable'?tr(lang,'Sổ và Album chưa khả dụng. Thử lại khi kết nối sẵn sàng.','Journal and Album unavailable. Retry when the connection is ready.'):
   service.online?tr(lang,'Tiến độ được xác nhận trên máy chủ.','Progress is verified by the server.'):
   tr(lang,'Chơi một mình · tiến độ và ảnh lưu trên máy này.','Solo · progress and photos stay on this device.');
  const persistence=service.api?.persistence?.();
  if(persistence?.persistent===null)p.textContent=tr(lang,'Tiến độ trong phiên này · chưa xác nhận lưu trên máy.','Progress in this session · saving to this device is unverified.');
  if(persistence?.persistent===false)p.textContent=tr(lang,'Kho lưu không khả dụng · chưa lưu tiến độ.','Storage unavailable · progress has not been saved.');
  if(service.importResult?.ok===false)p.textContent+=' '+tr(lang,'Dấu cũ đang chờ nhập; chọn Thử lại.','Old marks await import; choose Retry.');
 };
 update();return update;
}
function shell(host,service,ctx,title){
 const lang=ctx.lang==='en'?'en':'vi';host.replaceChildren();
 if(!service.enabled){node(host,'p',tr(lang,'Tính năng v2 đang tắt.','v2 is disabled.'));return null;}
 loadSoStyle();host.classList.add('so16-host');
 const phone=host.closest?.('#phone');phone?.classList.add('so16-phone');
 const root=node(host,'section',null,'so16 u3-apps4'),head=node(root,'header',null,'so16-heading');
 node(head,'p',tr(lang,'GÓC PHỐ · SƯU TẦM','CITY CORNERS · COLLECTION'),'so16-eyebrow');
 node(head,'h2',title);
 const status=statusLine(root,service,lang);
 return {root,lang,status,dispose(){host.classList.remove('so16-host');phone?.classList.remove('so16-phone');}};
}
function filterSelect(host,label,values,value,change){
 const wrap=node(host,'label');node(wrap,'span',label,'so16-sr-only');
 const select=node(wrap,'select');select.setAttribute('aria-label',label);
 for(const [id,name]of values){const option=node(select,'option',name);option.value=id;}
 select.value=value;select.onchange=()=>change(select.value);return select;
}
function dayLabel(ms,lang){return new Intl.DateTimeFormat(lang==='en'?'en-GB':'vi-VN',{day:'2-digit',month:'2-digit'}).format(new Date(ms));}

export function mountJournal(host,ctx,params,service){
 const base=shell(host,service,ctx,tr(ctx.lang,'Sổ Hải Phòng','Hải Phòng Journal'));if(!base)return ()=>{};
 const {root,lang}=base;let disposed=false,page=params?.page??null,entryId=params?.entryId??null,zone='all',filter='all',pageClean=()=>{},detailGeneration=0;
 let lessonRoot=null,lessonMount=null,lessonEntry=null,restoreJournal=null,foodActionPending=false;
 const metrics={fetches:0,active:0,max:0,retained:0,maxRetained:0};service.journalTiles=metrics;
 const spread=node(root,'div',null,'so16-spread'),index=node(spread,'aside',null,'so16-index'),book=node(spread,'section',null,'so16-book');
 const retry=action(root,tr(lang,'Thử lại','Retry'),()=>service.refresh(),'refresh');retry.hidden=true;
 function releaseLesson(){
  const mount=lessonMount,overlay=lessonRoot;lessonMount=lessonRoot=lessonEntry=null;
  mount?.dispose();overlay?.remove();restoreJournal?.();restoreJournal=null;
 }
 const learningError=code=>tr(lang,{
  npc_absent:'Hãy đến gần người bán trong giờ làm việc.',teacher_absent:'Hãy đến gần người hướng dẫn trong giờ làm việc.',
  recipe_stage_required:'Tìm quán và nếm món trước khi học.',work_slot_conflict:'Hãy kết thúc việc hoặc hoạt động đang làm trước.',
  lesson_busy:'Bạn đang học một món khác.',lesson_abandoned:'Lượt học trước đã dừng. Bạn có thể bắt đầu lại.',
  submission_pending:'Bài đã gửi đang chờ xác nhận. Hãy thử hoàn tất lại.',
 }[code]??'Chưa thực hiện được. Hãy thử lại; thao tác đã lưu sẽ được tiếp tục.',{
  npc_absent:'Approach the seller during working hours.',teacher_absent:'Approach the teacher during working hours.',
  recipe_stage_required:'Find and taste the food before learning.',work_slot_conflict:'Finish your current work or activity first.',
  lesson_busy:'Another lesson is in progress.',lesson_abandoned:'The previous lesson ended. You can start again.',
  submission_pending:'Your saved submission awaits confirmation. Retry finishing.',
 }[code]??'Could not continue. Retry to resume your saved action.');
 function learningDetail(sheet,row,cleanups){
  const learning=service.foodLearning;if(!learning?.enabled)return;
  const food=learning.catalog.foods.find(food=>food.soId===row.id);
  if(!food)return;
  const section=node(sheet,'section',null,'so16-food-learning');section.dataset.foodId=food.id;
  const guide=node(section,'p',null,'so16-muted'),status=node(section,'p');status.setAttribute('role','status');
  const controls=node(section,'div'),buttons=[];
  const learned=node(section,'p',tr(lang,'Đã học món · có thể đưa vào thực đơn.','Food learned · available for your menu.'),'so16-reward');
  learned.dataset.foodLearning='learned';
  let closed=false;
  const focus=()=>{if(!disposed&&service.current())Array.from(book.querySelectorAll('.so16-food-learning button'))
   .find(button=>!button.hidden&&!button.disabled)?.focus?.();};
  async function run(kind,button){
   if(foodActionPending||button.disabled)return;
   foodActionPending=true;update();status.textContent=tr(lang,'Đang lưu…','Saving…');
   try{
    const snapshot=learning.describe(food.id),id=snapshot.lesson?.lessonId;
    const result=await (kind==='finish'?learning.finishLesson(id):learning[kind==='learn'?'startLesson':kind](food.id));
    if(disposed||!service.current()||entryId!==row.id){
     // A detached detail cannot retain the input slot after its start reply.
     if(kind==='learn'&&result.ok)void learning.abortLesson(result.lessonId);
     return;
    }
    if(!result.ok){if(!closed)status.textContent=learningError(result.code);return;}
    if(kind==='learn'){
     releaseLesson();
     const overlay=node(document.body,'section');overlay.dataset.foodLearningLesson=result.lessonId;
     overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',tr(lang,'Học nấu món','Cooking lesson'));
     Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'120',pointerEvents:'auto'});
     lessonRoot=overlay;lessonEntry=row.id;
     // Keep Sổ mounted for post-commit refresh, while its opaque phone shell
     // yields the visible work area and focus to the existing G4 presentation.
     const journalHost=host.closest?.('#phone')??root,wasHidden=journalHost.hidden;
     journalHost.hidden=true;restoreJournal=()=>{journalHost.hidden=wasHidden;};
     const mounted=learning.mountLesson(overlay,result.lessonId,{onClose(){
      if(lessonRoot===overlay){lessonMount=lessonRoot=lessonEntry=null;overlay.remove();}
      restoreJournal?.();restoreJournal=null;
      if(!disposed&&service.current()){render();queueMicrotask(focus);}
     }});
     if(!mounted.ok){overlay.remove();lessonRoot=lessonEntry=null;restoreJournal?.();restoreJournal=null;status.textContent=learningError(mounted.code);}
     else lessonMount=mounted;
    }else queueMicrotask(focus);
   }catch{if(!closed)status.textContent=learningError('unavailable');}
   finally{foodActionPending=false;if(!closed)update();else learning.sample();}
  }
  for(const [id,label,glyph]of [['find',tr(lang,'Tìm món','Find food'),'search'],['taste',tr(lang,'Nếm món','Taste food'),'bowl'],['learn',tr(lang,'Học nấu với người hướng dẫn','Learn with the teacher'),'guide'],['finish',tr(lang,'Thử hoàn tất bài đã gửi','Retry saved submission'),'refresh']]){
   const button=action(controls,label,()=>run(id,button),glyph,id==='learn');button.dataset.foodLearning=id;
   button.style.minHeight='44px';button.style.minWidth='44px';buttons.push(button);
  }
  const directions=action(section,tr(lang,'Chỉ đường tới người bán','Directions to seller'),async()=>{
   const view=learning.describe(food.id),target=view.stamps?.[1]?view.teacher:view.seller;
   if(!target||![target.x,target.z].every(Number.isFinite))return;
   const {setDestination}=await import('../map2/index.js');if(disposed||!service.current())return;
   setDestination({id:'npc.'+target.id,x:target.x,z:target.z,label:text(target.name,lang),kind:'npc'});ctx.openApp?.('maps');
  },'navigate');directions.style.minHeight='44px';
  function update(){
   if(closed||disposed)return;
   const view=learning.describe(food.id),stamps=view.stamps??[],pending=view.lesson?.status==='submitting';
   learned.hidden=!view.learned;
   for(const button of buttons){
    const id=button.dataset.foodLearning;
    button.hidden=id==='finish'?!pending:view.learned||(id==='find'?!!stamps[0]:id==='taste'?!!stamps[1]:false);
    button.style.display=button.hidden?'none':'';
    button.disabled=foodActionPending||!view.ok||(id==='find'?!view.nearSeller:id==='taste'?!stamps[0]||!view.nearSeller:
     id==='learn'?!stamps[1]||!view.nearTeacher||pending:id==='finish'?!pending:false);
   }
   const actor=stamps[1]?view.teacher:view.seller;
   if(actor){
    const hours=actor.hours.map(([from,to])=>from+'–'+to).join(', ');
    guide.textContent=(stamps[1]?tr(lang,'Người hướng dẫn: ','Teacher: '):tr(lang,'Người bán: ','Seller: '))+text(actor.name,lang)+
     tr(lang,' · giờ làm ',' · working hours ')+hours+(actor.atWork?'':tr(lang,' · hiện chưa ở quầy',' · currently away from the stall'));
    directions.textContent=stamps[1]?tr(lang,'Chỉ đường tới người hướng dẫn','Directions to teacher'):tr(lang,'Chỉ đường tới người bán','Directions to seller');
   }else guide.textContent=tr(lang,'Đang chuẩn bị học món…','Preparing food learning…');
   if(!foodActionPending&&view.error&&!status.textContent)status.textContent=learningError(view.error);
  }
  const unsubscribe=learning.subscribe(update);cleanups.push(()=>{closed=true;unsubscribe();});update();
 }
 function renderIndex(){
  index.replaceChildren();const state=service.state,catalog=service.content?.catalog;if(!catalog)return;
  const overall=state?.progress?.overall??{confirmed:0,total:281,pct:0},pending=Object.values(state?.entries??{}).filter(e=>e.state==='seen_unconfirmed').length;
  const card=node(index,'section',null,'so16-progress-card'),ring=node(card,'div',null,'so16-ring');
  ring.setAttribute('role','progressbar');ring.setAttribute('aria-label',tr(lang,'Tiến độ Sổ Hải Phòng','Journal progress'));ring.setAttribute('aria-valuemin','0');ring.setAttribute('aria-valuemax','100');ring.setAttribute('aria-valuenow',String(overall.pct));ring.style.setProperty('--so-progress',overall.pct+'%');
  node(ring,'strong',number(overall.pct,lang)+' %');node(ring,'small',tr(lang,'đã mở','opened'));
  const words=node(card,'div');node(words,'strong',number(overall.confirmed,lang)+' / 281 '+tr(lang,'mục','entries'));
  node(words,'p',tr(lang,'Đang chờ xác nhận ','Awaiting confirmation ')+number(pending,lang));
  node(words,'small',tr(lang,'Đi từng góc phố, ghi từng điều hay.','Explore a corner, keep a memory.'));
  const pages=node(index,'nav',null,'so16-pages');pages.setAttribute('aria-label',tr(lang,'Tám trang Sổ','Eight journal pages'));
  for(const definition of catalog.pages.definitions){
   const b=action(pages,text(definition.title,lang),()=>{page=definition.id;entryId=null;filter=zone='all';render();},glyphs[definition.id]);
   b.classList.add('so16-page-tile');b.dataset.page=definition.id;b.setAttribute('aria-pressed',String(page===definition.id));
   const progress=state?.progress?.pages?.[definition.id]??{confirmed:0,total:definition.total,pct:0};
   node(b,'small',progress.confirmed+' / '+progress.total);
   const bar=node(b,'progress');bar.max=definition.total;bar.value=progress.confirmed;bar.setAttribute('aria-label',text(definition.title,lang));
  }
  const earned=state?.rewards;
  if(earned?.titles?.length||earned?.prints?.length){
   const rewards=node(index,'section',null,'so16-earned');node(rewards,'h3',tr(lang,'Dấu mốc đã giữ','Milestones kept'));
   for(const id of earned.titles){
    const title=service.content.titles?.[id]?.title;
    if(title)node(rewards,'p',text(title,lang));
   }
   if(earned.prints.length)node(rewards,'p',number(earned.prints.length,lang)+tr(lang,' bản in công trình',' architectural prints'));
  }
 }
 function renderGrid(catalog,state){
  const def=catalog.pages.definitions.find(p=>p.id===page);if(!def){node(book,'p',tr(lang,'Chọn một trang để lật Sổ.','Choose a page to open the journal.'),'so16-welcome');return;}
  const header=node(book,'header',null,'so16-page-heading');
  action(header,tr(lang,'Mục lục','Index'),()=>{page=null;entryId=null;render();},'back');
  node(header,'h3',text(def.title,lang));const p=state?.progress?.pages?.[page];node(header,'small',(p?.confirmed??0)+' / '+def.total);
  const path=catalog.pages.layout.layouts.header.files[def.interimPage];
  if(path){const image=node(book,'img',null,'so16-page-strip');image.src=src(path);image.alt='';}
  const filters=node(book,'div',null,'so16-filters');
  filterSelect(filters,tr(lang,'Trạng thái','State'),[['all',tr(lang,'Tất cả','All')],['open',tr(lang,'Đã mở','Opened')],['unseen',tr(lang,'Chưa mở','Unopened')],['pending',tr(lang,'Chờ xác nhận','Pending')],['locked',tr(lang,'Chờ mở vùng','Region locked')]],filter,value=>{filter=value;render();});
  filterSelect(filters,tr(lang,'Khu vực','Area'),[['all',tr(lang,'Mọi khu','All areas')],...Array.from({length:8},(_,i)=>['K'+(i+1),'K'+(i+1)])],zone,value=>{zone=value;render();});
  const rows=catalog.rows.filter(row=>row.page===page&&(zone==='all'||row.zone===zone)&&(filter==='all'||entryPresentation(row,state,catalog,lang).state===filter));
  if(page==='dieu')node(book,'p',tr(lang,'14 mẫu diều · 10 thành tích · 6 mẫu bổ sung không tăng tỷ lệ.','14 kite models · 10 feats · 6 extra models do not increase progress.'),'so16-muted');
  if(page==='stories')node(book,'p',tr(lang,'Danh hiệu cũ vẫn giữ · không tính tỷ lệ Sổ.','Legacy titles are retained · excluded from journal progress.'),'so16-muted');
  if(!rows.length){node(book,'p',tr(lang,'Chưa có mục khớp bộ lọc.','No entries match these filters.'));return;}
  pageClean=createVirtualGrid(book,rows,row=>{
   const presentation=entryPresentation(row,state,catalog,lang,service.content.labels),cleanups=[];
   const tile=document.createElement('button');tile.type='button';tile.className='so16-entry so16-'+presentation.state;tile.dataset.entryId=row.id;
   tile.setAttribute('aria-label',presentation.title+(presentation.hint?' · '+presentation.hint:''));
   if(presentation.showArt)art(tile,row,false,metrics,cleanups);
   else{const silhouette=node(tile,'div',null,'so16-silhouette');silhouette.append(icon(presentation.state==='locked'?'lock':glyphs[row.page],{size:32}));}
   node(tile,'strong',presentation.title);
   if(presentation.hint)node(tile,'small',presentation.hint);
   if(row.page==='am_thuc'){
    const stamps=node(tile,'span',null,'so16-food-stamps');stamps.setAttribute('aria-label',presentation.stamps.map((v,i)=>['Tìm quán','Nếm','Học nấu'][i]+(v?' · đạt':' · chưa')).join(', '));
    for(const completed of presentation.stamps){const dot=node(stamps,'i');dot.dataset.done=String(completed);}
   }
   if(presentation.record)node(tile,'small',presentation.record);
   if(row.countsTowardProgress===false)node(tile,'small',tr(lang,'Bổ sung · không tính %','Extra · excluded from %'),'so16-muted');
   tile.onclick=()=>{entryId=row.id;render();};
   return {element:tile,dispose(){for(const cleanup of cleanups)cleanup();}};
  },{metrics});
 }
 function renderDetail(catalog,state){
  const row=catalog.byId[entryId];if(!row){entryId=null;renderGrid(catalog,state);return;}
  const presentation=entryPresentation(row,state,catalog,lang,service.content.labels),cleanups=[];
  const sheet=node(book,'article',null,'so16-detail so16-'+presentation.state);sheet.dataset.detailId=row.id;
  action(sheet,tr(lang,'Lùi','Back'),()=>{entryId=null;render();},'back');
  if(presentation.showArt)art(sheet,row,true,metrics,cleanups);else node(sheet,'div',null,'so16-silhouette').append(icon(presentation.state==='locked'?'lock':glyphs[row.page],{size:48}));
  node(sheet,'h3',presentation.title);
  const opened=state?.entries?.[row.id]?.confirmedAt;
  node(sheet,'p',row.zone??tr(lang,'Chờ mở vùng','Region pending'),'so16-chip');
  if(opened!==undefined)node(sheet,'p',tr(lang,'Đã mở ','Opened ')+dayLabel(opened,lang),'so16-chip');
  if(presentation.hint)node(sheet,'p',presentation.hint);
  if(row.art.dims&&presentation.showArt)node(sheet,'p',tr(lang,'Thước ','Scale ')+number(row.art.scaleBarM,lang)+' m · '+tr(lang,'Rộng ','Width ')+number(row.art.dims.w,lang)+' m · '+tr(lang,'Cao ','Height ')+number(row.art.dims.h,lang)+' m'+(row.art.dims.src.startsWith('est')?tr(lang,' · ước tính',' · estimated'):''),'so16-scale');
  if(row.page==='am_thuc')for(const [i,name]of (lang==='en'?['Find a stall','Taste','Learn to cook']:['Tìm quán','Nếm','Học nấu']).entries())node(sheet,'p',(presentation.stamps[i]?tr(lang,'Đạt · ','Done · '):tr(lang,'Chưa · ','Pending · '))+name,'so16-stamp-word');
  if(row.page==='am_thuc')learningDetail(sheet,row,cleanups);
  if(presentation.record)node(sheet,'p',presentation.record,'so16-record');
  const prose=node(sheet,'div',null,'so16-prose');
  const gen=++detailGeneration;
  if(presentation.showArt){
   if(row.body||row.brief)node(prose,'p',text(row.body??row.brief,lang));
   else{
    node(prose,'p',tr(lang,'Đang mở trang…','Opening the page…'));
    Promise.resolve(service.content.authored(row)).then(value=>{
     if(disposed||gen!==detailGeneration||!sheet.isConnected)return;
     prose.replaceChildren();if(value?.body)node(prose,'p',text(value.body,lang));
     else node(prose,'p',tr(lang,'Ghi dấu một góc Hải Phòng trong Sổ.','Keep a Hải Phòng memory in your journal.'));
    }).catch(()=>{if(!disposed&&gen===detailGeneration)prose.textContent=tr(lang,'Chưa tải được lời kể. Thử lại nhé.','Story unavailable. Please retry.');});
   }
  }else node(prose,'p',tr(lang,'Khám phá và hoàn thành hoạt động để mở mục này.','Explore and complete its activity to open this entry.'));
  if(row.kind==='mission'){
   node(sheet,'p',tr(lang,'Cách mở: chụp đúng đề trong máy ảnh.','How to open: meet this brief in photo mode.'));
   action(sheet,tr(lang,'Chọn đề chụp','Choose this brief'),()=>{service.selectMission(row.id);if(ctx.openApp)ctx.openApp('photo');else ctx.close?.();},'camera',true);
  }
  const place=resolveSoPlace(catalog,row.id);
  if(place&&!place.waiting)action(sheet,tr(lang,'Chỉ đường','Directions'),async()=>{
   const {setDestination}=await import('../map2/index.js');if(disposed||!service.current())return;
   setDestination({id:row.id,x:place.x,z:place.z,label:presentation.title,kind:place.kind});ctx.openApp?.('maps');
  },'navigate');
  if(row.page==='stories'&&row.legacySource!=='titles'){
   const control=toggle(sheet,tr(lang,'Kể cho khách','Tell visitors'),state?.toldStories?.includes(row.id)??false,async enabled=>{
    control.disabled=true;const result=await service.command({action:'tell',requestId:requestId(),entryId:row.id,enabled});
    if(disposed)return;control.disabled=false;if(!result.ok)control.checked=!enabled;
   },tr(lang,'Hướng dẫn viên dùng được chuyện này','Guides can use this story'));
   control.disabled=presentation.state!=='open';
  }
  const print=state?.rewards?.prints?.find(p=>p.entryId===row.id);
  if(print)node(sheet,'p',tr(lang,'Thưởng: bản in công trình · sẵn sàng cho khung treo.','Reward: architectural print · ready for a wall frame.'),'so16-reward');
  pageClean=()=>{detailGeneration++;for(const cleanup of cleanups)cleanup();};
 }
 function render(){
  if(disposed)return;
  if(lessonRoot&&(!service.current()||entryId!==lessonEntry))releaseLesson();
  base.status();retry.hidden=service.status!=='unavailable'&&service.importResult?.ok!==false;
  if(!service.current()){pageClean();index.replaceChildren();book.replaceChildren();return;}
  const catalog=service.content?.catalog;pageClean();pageClean=()=>{};book.replaceChildren();renderIndex();
  if(!catalog){node(book,'p',tr(lang,'Đang tải Sổ…','Loading Journal…'));return;}
  spread.dataset.page=page??'index';
  if(entryId)renderDetail(catalog,service.state);else renderGrid(catalog,service.state);
 }
 const unsubscribe=service.subscribe(render);render();service.ready.then(()=>{if(!disposed)render();});
 return ()=>{if(disposed)return;disposed=true;releaseLesson();detailGeneration++;unsubscribe();pageClean();base.dispose();root.remove();};
}

const weatherNames={clear:['Trời quang','Clear'],cloudy:['Nhiều mây','Cloudy'],overcast:['Âm u','Overcast'],drizzle:['Mưa phùn','Drizzle'],showers:['Mưa rào','Showers'],thunderstorm:['Dông','Storm'],fog:['Sương','Fog'],cold:['Gió mùa lạnh','Cold'],humid:['Nóng oi','Humid']};
function photoTime(photo,lang){
 const minutes=Math.floor(photo.hour*60);return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')+tr(lang,' giờ phố · ',' city hour · ')+(weatherNames[photo.weather.state]?.[lang==='en'?1:0]??photo.weather.state);
}
export function mountAlbumView(host,ctx,params,service){
 const base=shell(host,service,ctx,tr(ctx.lang,'Album ảnh','Photo Album'));if(!base)return ()=>{};
 const {root,lang}=base;let disposed=false,photos=[],selected=null,tab=params?.tab??'all',hung=null,loading=false,error=null,viewClean=()=>{},generation=0;
 const metrics={fetches:0,active:0,max:0,retained:0,maxRetained:0};service.albumTiles=metrics;
 const capacity=node(root,'strong',null,'so16-capacity'),tabs=node(root,'nav',null,'so16-album-tabs'),body=node(root,'section',null,'so16-album-body');
 tabs.setAttribute('aria-label',tr(lang,'Nhóm ảnh','Photo groups'));
 const port=(ctx.game??ctx).soOptions?.hanging;
 const notice=node(root,'p',service.online?tr(lang,'Ảnh nhỏ lưu trên máy chủ để treo trong game.','Small photos save on the server for in-game display.'):tr(lang,'Ảnh nhỏ lưu trên máy này để xem trong game.','Small photos stay on this device for in-game viewing.'),'so16-storage-note');
 async function refresh(){
  if(disposed||loading||!service.current())return;
  loading=true;error=null;
  const result=await service.api?.albumList?.();if(disposed||!service.current())return;loading=false;
  if(!result?.ok){photos=[];error=result?.error??'unavailable';render();return;}
  photos=result.data.photos;
  if(port?.list)try{const placements=await port.list({signal:service.signal});if(!disposed&&service.current()&&placements?.ok&&Array.isArray(placements.data))hung=placements.data;}catch{}
  render();
 }
 function renderTabs(){
  tabs.replaceChildren();
  for(const [id,label]of [['all',tr(lang,'Tất cả','All')],['missions',tr(lang,'Đề chụp','Missions')],['hung',tr(lang,'Đang treo','Hung')]]){
   const b=action(tabs,label,()=>{selected=null;tab=id;render();});b.setAttribute('aria-pressed',String(tab===id));
  }
 }
 function detail(photo){
  const cleanups=[],sheet=node(body,'article',null,'so16-photo-detail');
  action(sheet,tr(lang,'Lùi','Back'),()=>{selected=null;render();},'back');
  const preview=node(sheet,'figure',null,'so16-photo-frame'),frame=catalog().pages.frames.frames[photo.frameId];
  Object.assign(preview.style,frameStyle(frame));preview.dataset.frameId=photo.frameId;
  const lease=albumImageLease({api:service.api,id:photo.id,size:'image',metrics});preview.append(lease.element);cleanups.push(lease.dispose);
  node(sheet,'p',photoTime(photo,lang),'so16-photo-meta');
  const mission=photo.missionId&&catalog().byId[photo.missionId];
  if(mission)node(sheet,'p',tr(lang,'Đúng đề: ','Brief passed: ')+text(mission.title,lang),'so16-reward');
  if(photo.landmarkId){
   const placeRow=catalog().rows.find(r=>catalog().places[r.id]?.ref===photo.landmarkId&&r.page==='landmarks');
   if(placeRow)node(sheet,'p',text(placeRow.title??service.content.labels?.[placeRow.id],lang));
  }
  let chosen=photo.frameId;
  const choices=frameChoices(service.state,catalog(),lang);
  const picker=filterSelect(sheet,tr(lang,'Kiểu viền · xem trước','Border style · preview'),choices.map(v=>[v.id,v.label]),chosen,id=>{
   chosen=id;Object.assign(preview.style,frameStyle(catalog().pages.frames.frames[id]));preview.dataset.frameId=id;
  });
  picker.dataset.framePicker='';
  node(sheet,'p',tr(lang,'Kiểu viền chọn ở đây sẽ dùng khi treo ảnh.','The selected border is used when hanging this photo.'),'so16-muted');
  const feedback=node(sheet,'p');feedback.setAttribute('role','status');
  for(const [destination,label]of [['home',tr(lang,'Treo ở nhà','Hang at home')],['shop',tr(lang,'Treo ở cửa hàng','Hang in shop')]]){
   const b=action(sheet,label,async()=>{
    if(!port?.hang){feedback.textContent=tr(lang,'Chức năng treo ảnh chưa khả dụng.','Photo hanging is unavailable.');return;}
    b.disabled=true;
    try{
     const result=await port.hang({photoId:photo.id,frameId:chosen,destination,d3Defaults:catalog().pages.frames.d3Defaults,signal:service.signal});
     if(disposed||!service.current())return;
     feedback.textContent=result?.ok?tr(lang,'Đã treo ảnh.','Photo hung.'):tr(lang,'Chưa treo được ảnh.','Could not hang the photo.');
    }catch{if(!disposed)feedback.textContent=tr(lang,'Chưa treo được ảnh.','Could not hang the photo.');}
    finally{if(!disposed)b.disabled=false;}
   },destination==='home'?'home':'shop');
   if(!port?.hang)b.setAttribute('aria-describedby','so16-hanging-unavailable');
  }
  if(!port?.hang){const p=node(sheet,'p',tr(lang,'Treo ảnh chưa khả dụng.','Photo hanging unavailable.'),'so16-muted');p.id='so16-hanging-unavailable';}
  action(sheet,tr(lang,'Xoá ảnh','Delete photo'),()=>{
   const dialog=node(root,'dialog',null,'so16-confirm');dialog.setAttribute('aria-labelledby','so16-delete-title');
   node(dialog,'h3',tr(lang,'Xoá ảnh này khỏi album?','Delete this photo from Album?')).id='so16-delete-title';
   node(dialog,'p',tr(lang,'Không lấy lại được.','This cannot be undone.'));
   action(dialog,tr(lang,'Giữ ảnh','Keep photo'),()=>{dialog.close?.();dialog.remove();},'back');
   const remove=action(dialog,tr(lang,'Xoá ảnh','Delete photo'),async()=>{
    remove.disabled=true;const result=await service.api.albumDelete(photo.id,{requestId:requestId()});
    if(disposed||!service.current())return;
    if(result.ok){selected=null;photos=photos.filter(p=>p.id!==photo.id);dialog.close?.();dialog.remove();render();}
    else{remove.disabled=false;node(dialog,'p',tr(lang,'Chưa xoá được ảnh. Hãy thử lại.','Could not delete. Please retry.'));}
   },'close');remove.classList.add('so16-destructive');dialog.showModal?.();remove.focus();
   cleanups.push(()=>{dialog.close?.();dialog.remove();});
  },'close');
  viewClean=()=>{for(const cleanup of cleanups)cleanup();};
 }
 function catalog(){return service.content.catalog;}
 function render(){
  if(disposed)return;generation++;viewClean();viewClean=()=>{};body.replaceChildren();renderTabs();base.status();
  capacity.textContent=photos.length+' / 100';
  if(!service.current()){photos=[];body.textContent=tr(lang,'Album chưa khả dụng.','Album unavailable.');return;}
  if(!service.content){node(body,'p',tr(lang,'Đang tải Album…','Loading Album…'));return;}
  if(error){node(body,'p',tr(lang,'Album chưa khả dụng · chưa tải được ảnh.','Album unavailable · photos could not load.'));action(body,tr(lang,'Thử lại','Retry'),refresh,'refresh');return;}
  const photo=selected&&photos.find(p=>p.id===selected);
  if(photo){detail(photo);return;}
  if(photos.length>=100)node(body,'p',tr(lang,'Album đã đầy 100 ảnh. Xoá bớt để lưu ảnh mới.','Album is full (100 photos). Delete a photo to save more.'),'so16-full');
  if(tab==='hung'&&(!port?.list||hung===null)){node(body,'p',tr(lang,'Danh sách ảnh đang treo chưa khả dụng.','Hung photo list is unavailable.'));return;}
  const list=photos.filter(p=>tab==='all'||tab==='missions'&&p.missionId||tab==='hung'&&Array.isArray(hung)&&hung.some(h=>h.photoId===p.id));
  if(!list.length){node(body,'div',tr(lang,'Chưa có ảnh ở đây. Cất điện thoại rồi chụp một góc phố nhé.','No photos here yet. Close the phone and photograph the city.'),'so16-empty');return;}
  viewClean=createVirtualGrid(body,list,photo=>{
   const b=document.createElement('button');b.type='button';b.className='so16-album-tile';b.setAttribute('aria-label',photoTime(photo,lang));b.dataset.photoId=photo.id;
   const frame=node(b,'div',null,'so16-photo-frame');Object.assign(frame.style,frameStyle(catalog().pages.frames.frames[photo.frameId]));frame.dataset.frameId=photo.frameId;
   const image=albumImageLease({api:service.api,id:photo.id,size:'tile',metrics});frame.append(image.element);
   if(photo.missionId){const badge=node(b,'span',null,'so16-photo-badge');badge.append(icon('camera',{size:16}));badge.setAttribute('aria-label',tr(lang,'Đề chụp đã đạt','Mission passed'));}
   b.onclick=()=>{selected=photo.id;render();};return {element:b,dispose:image.dispose};
  },{extra:0,metrics});
 }
 let lastSaved=service.metrics?.saved,lastStatus=service.status;
 const unsubscribe=service.subscribe(()=>{if(!disposed){base.status();if(!service.current())render();else if(lastSaved!==service.metrics?.saved||lastStatus!==service.status&&['pass','fail','saved_ungraded'].includes(service.status)){lastSaved=service.metrics?.saved;lastStatus=service.status;refresh();}}});
 render();service.ready.then(()=>{if(!disposed){render();refresh();}});
 return ()=>{if(disposed)return;disposed=true;generation++;unsubscribe();viewClean();base.dispose();root.remove();};
}
