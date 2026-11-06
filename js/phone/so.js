import {startSo} from '../v2/so_boot.js';
import {mountJournal} from '../v2/so_view.js';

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
  const area=id=>labels.get(id)??(lang==='en'?'Area ':'Khu ')+id.slice(1);
  // The grid reserves 36px under the art: 20px title + 16px caption.
  // Remove the old extra 5px rather than changing its virtual row height.
  for(const caption of host.querySelectorAll('.so16-entry small')){
   caption.style.marginTop='0px';caption.style.paddingTop='0px';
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
export function mount(host,ctx,params={}){
 const service=startSo(ctx),dispose=mountJournal(host,ctx,params,service);
 removePhoneSoHeading(host);
 const stopLabels=nameAreas(host,service,ctx.lang==='en'?'en':'vi');
 return ()=>{stopLabels();dispose();};
}
export default mount;
