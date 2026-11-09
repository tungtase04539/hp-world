// Worker-safe card addresses and fallback pixels. The renderer injects the texture constructor.
import {resolveMaterial} from './dialects.js';
import {chooseFront,shopfrontSlots,slotFamily} from './shopfront.js';
import {hash32} from './variant.js';
import {KIT_RENDER} from './render_consts.js';
import {buildingMassing,componentInputs} from './massing.js';
import {canonicalRoof} from './assemble.js';
// Keep the same worker-safe module-URL boundary used by XB2a's token consumers.
const {createTokens}=await import('../materials/tokens.js');
const caches=new WeakMap(),tokens=new WeakMap();
const stable=o=>JSON.stringify(o);
/** Generated runtime tables use browser/worker built-ins, without a Node or fetch dependency. */
export async function expandCardCatalog(packed){
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 const {fields,values,catalog}=JSON.parse(await new Response(stream).text());
 for(const set of catalog.sets)set.layers=set.layers.map((row,layer)=>{
  const meta={family:set.family};
  fields.forEach((key,i)=>meta[key]=values[row[i]]);
  return {...meta,key:cardKey(meta),layer};
 });
 return catalog;
}
export function wallMaterial(input,edge,catalog){
 const {kitRaw:r,params:p={}}=input,f=r.family,front=edge.role==='front';
 const matRef=f==='collective_old'?(p.subtype==='panel'?'f4.panel':'f4.wall'):f==='highrise_new'?
  (p.corner==='glazed'&&input.rec._artOriginalEdges?.[edge.edge]===-1?p.glassMat||'f5.glass_neutral':p.wallMat||'f5.render'):
  f==='port_warehouse'?p.wallMat||'f6.block':f==='f10_suburban'?(front?p.wallFront:p.wallSide==='same'?p.wallFront:p.wallSide)||'wall':f==='f11_estate'?p.wall||'f11.paint':f==='f12_roadside'&&r.materials?.[p.wall]?p.wall:'wall';
 return resolveMaterial({matRef,texRef:p.wall||null},r,p,catalog);
}
export function cardKey(s){return stable([s.family,s.style,s.wall,s.window,s.bayKind,s.storey,s.closure,s.age]);}
/** Match assembleBuilding's neighbour override and default exactly, in local eave metres. */
export function partyBase(input,edge){const n=input.neighbours?.[edge.edge]??input.rec.partyEaves?.[edge.edge]??0;return edge.role==='party'?Math.max(0,typeof n==='number'?n:n?.eave??0):0;}
/** Semantic bay requirements. Continuous dimensions do not multiply texture identities. */
export function cardSurfaces(input,{catalog}={}){
 if(input._artPart?.structure)return [];
 const composition=buildingMassing(input);
 if(composition?.parts.length)return componentInputs(input,composition).flatMap((child,component)=>
  cardSurfaces(child,{catalog}).map(s=>({...s,component})));

 const {rec,kitRaw:r,params:p={},lay}=input,f=r.family,heights=[lay.storeys.ground,...lay.storeys.upper],out=[];
 const choices=new Map(),sf=slotFamily(f);if(sf){const previous=[];for(const slot of shopfrontSlots(rec,lay)){const c=chooseFront(rec.id,slot.index,sf,previous);previous.push(c);choices.set(slot.index,c);}}
 let textureTokens=tokens.get(catalog);if(!textureTokens){textureTokens=createTokens(catalog);tokens.set(catalog,textureTokens);}
 const style=String(p.style??p.subtype??p.archetype??f),window=String(p.win??p.winKind??p.winCell??p.glazing??p.facade??p.window??'window');
 const parapet=['fr_shop','fr_villa','civic','highrise_new','temple'].includes(f)&&
  (f==='highrise_new'||canonicalRoof(rec._artRoofForm??rec.type?.pins?.roof??lay.roof.form)==='flat')?(lay.storeys.parapet??0):0;
 for(const e of lay.edges){const bottom=partyBase(input,e);if(bottom>=lay.eave+parapet)continue;
  const m=wallMaterial(input,e,catalog),tok=textureTokens.token(m.row.tok),age=m.row.variant??'',tintable=!!m.row.tint;
  const bays=e.bays.length?e.bays:[{w:e.length,kind:'blank'}];let x=0;
  for(let bi=0;bi<bays.length;bi++){const b=bays[bi];let y=0;
   for(let floor=0;floor<heights.length;floor++){const h=heights[floor],lo=Math.max(y,bottom),hi=y+h;y=hi;if(hi<=lo)continue;
    let bayKind=b.kind,win=window,closure='',shop=null;
    if(e.role==='front'&&!b.kind.startsWith('filler')){
     if(f==='tube_old'){bayKind=floor&&/door|loggia/.test(p.upperLayout?.[floor-1]||'')?'door_upper':'window_single';if(bayKind==='door_upper')win=String(p.door??window);}
     else if(f==='tube_90s')bayKind=floor&&/balc/.test(p.upperLayout?.[floor-1]||'')?'balc_door':'window_single';
     else if(f==='tube_new')bayKind='glazing_bay';else if(f==='fr_shop')bayKind=p._artModern?'added_floor':'tall_window';
    }
    if(rec._artNoFacade){bayKind='blank';win='none';}
    if(e.role==='party'||b.kind.startsWith('filler')){bayKind='blank';win='none';}
    if((f.startsWith('tube_')||f==='fr_shop')&&e.role!=='front'){const side=e.role!=='back'&&e.role!=='rear'&&bi===Math.floor(bays.length/2)&&(hash32(rec.id+':side-window:'+e.edge+':'+floor)/4294967296)<KIT_RENDER.sideWindowChance;if(f!=='fr_shop'&&side&&!b.kind.startsWith('filler')){bayKind='side_window';win=String(p.win2??'window_small');}else{bayKind='blank';win='none';}}
    if(f==='civic'){bayKind=bi===Math.floor(bays.length/2)?'centre':bi===0||bi===bays.length-1?'end':p.gallery?'gallery':'bay';}
    if(f==='market'){bayKind=p.style==='shed'?'kiosk':'vent';}
    if(!floor&&lay.shopfront?.edge===e.edge){const slot=lay.shopfront.bays.findIndex(s=>x+b.w/2>=s.offset-s.W/2&&x+b.w/2<=s.offset+s.W/2),choice=choices.get(slot);if(choice){shop={plugin:choice.plugin,pick:choice.pick,slot};bayKind='shop';closure='closed';win=stable([choice.plugin,choice.pick.closure,choice.pick.awning,choice.pick.sign,choice.pick.card,choice.pick.crop,choice.pick.flip]);}}
    const s={family:f,style,wall:m.uid,wallClass:m.row.tok,window:win,bayKind,storey:floor===0?'ground':floor===heights.length-1?'top':'typical',closure,age,edge:e.edge,bay:bi,floor,x0:x,x1:x+b.w,y0:lo,y1:hi,bayWidthM:b.w,storeyHeightM:h,role:e.role,tintable,albedo:tok.albedo_srgb.typ,wet:tok.wet,rough:(tok.roughness[0]+tok.roughness[1])/2,shop,windowRects:win==='none'?[]:[KIT_RENDER.cardWindowRect.slice()]};s.key=cardKey(s);out.push(s);
   }x+=b.w;
  }
  if(parapet>0&&bottom<lay.eave+parapet){
   const y0=Math.max(bottom,lay.eave),s={family:f,style,wall:m.uid,wallClass:m.row.tok,window:'none',bayKind:'blank',storey:'top',closure:'',age,
    edge:e.edge,bay:0,floor:heights.length,x0:0,x1:e.length,y0,y1:lay.eave+parapet,bayWidthM:e.length,storeyHeightM:lay.eave+parapet-y0,
    role:e.role,tintable,albedo:tok.albedo_srgb.typ,wet:tok.wet,rough:(tok.roughness[0]+tok.roughness[1])/2,shop:null,windowRects:[]};
   s.key=cardKey(s);out.push(s);
  }
 }
 return out;
}
export function cardAddress(catalog,key){
 let c=caches.get(catalog);if(!c){const exact=new Map(),nearest=new Map();for(const set of catalog.sets)for(const l of set.layers)exact.set(l.key,{set:set.id,layer:l.layer,meta:l});for(const n of catalog.coverage?.nearest||[])nearest.set(n.key,n.to);c={exact,nearest};caches.set(catalog,c);}
 return c.exact.get(key)??c.exact.get(c.nearest.get(key));
}
export function cardTint(input,s,catalog){
 let t=tokens.get(catalog);if(!t){t=createTokens(catalog);tokens.set(catalog,t);}const row=catalog.materials.find(r=>r.uid===s.wall);if(!row)return [1,1,1];
 const p=input.params||{},value=p.paint??p.palette??p.wallTint,paints=input.paints?.families?.[input.kitRaw.family]??{};
 const hex=typeof value==='string'&&value.startsWith('#')?value:paints[value]??input.kitRaw.colours?.[value];return hex&&row.tint?t.tintFor(hex,row):[1,1,1];
}
/** Fallback layers retain the catalogue's window rhythm; constructor injection keeps workers engine-free. */
export function fallbackPixels(catalog){
 const sets={},addresses=new Map();
 for(const set of catalog.sets)for(const l of set.layers){const key=stable([l.wallClass,l.albedo,l.windowRects,l.tint]),group=sets[key]??(sets[key]={id:'fallback'+Object.keys(sets).length,layers:[],meta:l});group.layers.push(l);addresses.set(l.key,{set:group.id,layer:0,meta:l});}
 const size=KIT_RENDER.cardFallbackSize,result={};
 for(const g of Object.values(sets)){const a=new Uint8Array(size*size*4),b=new Uint8Array(a.length),rgb=g.meta.albedo.map(v=>Math.round(v*255));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4,u=(x+.5)/size,v=1-(y+.5)/size,inside=g.meta.windowRects.some(([a,b,w,h])=>u>=a&&u<a+w&&v>=b&&v<b+h);a.set(inside?[123,124,125,KIT_RENDER.cardEmitAlpha]:[...rgb,g.meta.tint?KIT_RENDER.cardTintAlphaOn:KIT_RENDER.cardAlphaBias],i);b.set([128,128,0,255],i);}
  result[g.id]={albedoA:{data:a,width:size,height:size,depth:1},nrao:{data:b,width:size,height:size,depth:1}};
 }
 return {sets:result,addresses};
}
function allocated(t){const im=t.image??t.source?.data;if(t.mipmaps?.length)return t.mipmaps.reduce((n,m)=>n+m.data.byteLength,0);return im.width*im.height*(im.depth??1)*4;}
/** textures = X0e system plus createDataArrayTexture(data,w,h,depth) supplied by renderer owner.
 * Prepacked arrays use textures.load(row,map): X0e loadArray accepts individual layers only.
 */
export function loadCardCatalog({catalog,textures={},profile='T3',caps={},planSources}={}){
 if(catalog?.schema!=='hp.gfx.kitcards/1'||!catalog.profiles[profile])throw Error('Invalid kit card catalogue/profile');
 const canonical=value=>value&&typeof value==='object'?Array.isArray(value)?value.map(canonical):Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
 const stale=planSources!==undefined&&stable(canonical(planSources))!==stable(canonical(catalog.sources?.kitFiles));
 let fallback=stale||!catalog.published,reason=stale?'stale':fallback?'unpublished':null,loaded={},addresses=null;
 function tokenFallback(){const px=fallbackPixels(catalog);addresses=px.addresses;loaded={};for(const [id,maps]of Object.entries(px.sets)){loaded[id]={};for(const [kind,im]of Object.entries(maps)){const t=textures.createDataArrayTexture?textures.createDataArrayTexture(im.data,im.width,im.height,im.depth):{isDataArrayTexture:true,image:im,format:1023,type:1009,userData:{}};t.colorSpace=kind==='albedoA'?'srgb':'';t.generateMipmaps=false;t.userData??={};t.userData.gfx2=true;t.userData.kitCard=kind;t.userData.cardPacking=2;t.userData.cardLayers=[px.addresses.get(Object.values(catalog.sets).flatMap(s=>s.layers).find(l=>px.addresses.get(l.key)?.set===id)?.key)?.meta??{}];loaded[id][kind]=t;}}return loaded;}
 const arrays=(async()=>{
  if(fallback)return tokenFallback();const pending=[];
  try{for(const set of catalog.sets){if(!set.files?.albedoA||!set.files?.nrao)throw Error('missing card pair '+set.id);loaded[set.id]={};for(const map of ['albedoA','nrao']){const file=set.files[map],row={uid:'KITCARD/'+set.id+'/'+map,kind:'mat',class:'wall.plaster',w:set.full.w,h:set.full.h,lite:set.lite.w,hasAlpha:true,alphaMeaning:'coverage',tiling:false,maps:{[map==='albedoA'?'albedo':map]:{...file,w:set.full.w,h:set.full.h,layers:set.layers.length,levels:set.full.levels}}};const t=await textures.load(row,map==='albedoA'?'albedo':map);pending.push(t);t.userData??={};t.userData.cardLayers=set.layers;t.userData.cardPacking=catalog.packing?.version??1;loaded[set.id][map]=t;}}return loaded;}
  catch(e){for(const t of pending)t.dispose?.();fallback=true;reason=String(e.message);return tokenFallback();}
 })();
 return {catalog,arrays,get fallback(){return fallback;},layerOf(key){return addresses?addresses.get(key):cardAddress(catalog,key);},stats(){const bytes=Object.values(loaded).reduce((n,m)=>n+Object.values(m).reduce((n,t)=>n+allocated(t),0),0);return {bytes,MiB:bytes/1048576,fallback,reason,profile,caps,arrays:Object.keys(loaded).length};}};
}
