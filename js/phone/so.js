import {startSo} from '../v2/so_boot.js';
import {mountJournal,mountAlbumView,entryPresentation} from '../v2/so_view.js';
import {mountI1Phone} from '../v2/phone/lifecycle.js';

// Phone chrome already owns the app title; standalone mounts keep their heading.
export function removePhoneSoHeading(host){
 if(host.closest?.('#phone'))host.querySelector('.so16-heading')?.remove();
}

// Keep catalog zone IDs intact for filtering and evidence. This phone adapter
// names each area after a landmark in the supplied catalog, including EN labels.
function nameAreas(host,service,lang){
 const apply=()=>{
  const catalog=service.content?.catalog;if(!catalog)return;
  const labels=new Map();
  for(const row of catalog.rows){
   if(row.page!=='landmarks'||!row.zone||row.waiting||labels.has(row.zone))continue;
   const title=row.title??service.content.labels?.[row.id];
   const name=typeof title==='string'?title:title?.[lang]??title?.vi;
   if(name)labels.set(row.zone,name);
  }
  // Neutral zone name: never repeat a landmark title (it may still be locked).
  const area=id=>{const name=labels.get(id);return name?(lang==='en'?'Near ':'Khu ')+name:(lang==='en'?'Area ':'Khu ')+id.slice(1);};
  // The grid reserves 36px under the art (virtual row height stays): title
  // 2px + 17px line, caption 17px line; two-line titles get 2+2*17px.
  for(const title of host.querySelectorAll('.so16-entry strong')){
   title.style.lineHeight='17px';title.style.marginTop='2px';title.style.minHeight='34px';
  }
  for(const title of host.querySelectorAll('.so16-entry:has(>small) strong,.so16-entry.so16-pending strong')){
   title.style.minHeight='17px';
  }
  for(const caption of host.querySelectorAll('.so16-entry small')){
   caption.style.marginTop='0px';caption.style.paddingTop='0px';caption.style.lineHeight='17px';
  }
  for(const node of host.querySelectorAll('.so16-filters option,.so16-chip,.so16-entry small')){
   const raw=node.textContent,match=/^(?:Ở khu |In area )?(K[1-8])$/.exec(raw);
   if(match)node.textContent=area(match[1]);
  }
  for(const node of host.querySelectorAll('.so16-entry[aria-label]')){
   const raw=node.getAttribute('aria-label'),match=/ · (?:Ở khu |In area )(K[1-8])$/.exec(raw);
   if(match)node.setAttribute('aria-label',raw.slice(0,match.index)+' · '+area(match[1]));
  }
 };
 apply();
 const observer=typeof MutationObserver==='function'?new MutationObserver(apply):null;
 observer?.observe(host,{childList:true,subtree:true});
 return ()=>observer?.disconnect();
}

/** Replace the actual G16 tile body, retaining its existing button, navigation,
 * catalog state, virtualization and image/frame leases. No old card is nested. */
export function mountI1Collection(host,ctx={},params={},album=false){
 const lang=ctx.lang==='en'?'en':'vi',app=album?'album':'so';
 return mountI1Phone(host,ctx,params,{app,title:album?(lang==='en'?'Photo album':'Album ảnh'):(lang==='en'?'Hải Phòng journal':'Sổ Hải Phòng'),async initialize(view){
  const service=view.readyClient?.so??params.service??(!view.integrated?startSo(ctx):null);
  if(!service)throw Error('so_service_unavailable');await service.ready;if(!view.current())return;
  const parent=view.content;
  const dispose=(album?mountAlbumView:mountJournal)(parent,ctx,params,service);view.own(dispose);
  removePhoneSoHeading(parent);view.own(nameAreas(parent,service,lang));
  function upgrade(){
   if(!view.current())return;
   for(const tile of parent.querySelectorAll(album?'.so16-album-tile':'.so16-entry')){
    if(tile.dataset.i1Kit)continue;
    const row=!album&&service.content?.catalog.byId[tile.dataset.entryId];
    const presentation=row?entryPresentation(row,service.state,service.content.catalog,lang,service.content.labels):null;
    const art=tile.querySelector(album?'.so16-photo-frame':'.so16-art');
    const mission=album?tile.querySelector('.so16-photo-badge'):null;
    const props=album?{state:'open',name:tile.getAttribute('aria-label'),glyphElement:art}:{
      state:presentation?.state==='locked'?'region-locked':presentation?.state??'unseen',name:presentation?.title,
      zoneHint:presentation?.hint,record:presentation?.record,glyphElement:art,
      stamps:row?.page==='am_thuc'?presentation.stamps.map((done,i)=>({done,label:(lang==='en'?['Find a stall','Taste','Learn to cook']:['Tìm quán','Nếm','Học nấu'])[i]})):[],
    };
    // Keep the frame/image element itself so the original lease disposer and
    // browser decode callbacks still refer to the same approved asset.
    art?.remove();const card=view.kit.render('CollectionTile',props);tile.replaceChildren(card);if(mission)tile.append(mission);tile.dataset.i1Kit='true';
    if(row?.countsTowardProgress===false)view.node(card.querySelector('.v2k-body'),'p',lang==='en'?'Extra · excluded from %':'Bổ sung · không tính %','v2k-detail');
   }
   for(const empty of parent.querySelectorAll('.so16-empty')){
    if(empty.dataset.i1Kit)continue;const title=empty.textContent;empty.replaceChildren(view.kit.render('EmptyState',{title,body:'',action:false}));empty.dataset.i1Kit='true';
   }
   for(const note of parent.querySelectorAll('.so16-storage-note')){
    if(service.status==='unavailable'&&!note.dataset.i1Error){note.replaceChildren(view.kit.render('ErrorChip',{message:note.textContent}));note.dataset.i1Error='true';const retry=note.querySelector('[data-action="retry"]');if(retry)retry.onclick=()=>view.run(()=>service.refresh());}
   }
  }
  const Observer=view.doc.defaultView?.MutationObserver??globalThis.MutationObserver;
  if(Observer){const observer=new Observer(upgrade);observer.observe(parent,{childList:true,subtree:true});view.own(()=>observer.disconnect());}
  view.own(service.subscribe?.(()=>queueMicrotask(upgrade)));upgrade();
 }});
}
export function mount(host,ctx={},params={}){return mountI1Collection(host,ctx,params,false);}
export default mount;
