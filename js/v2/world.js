import {v2Online} from './net_binding.js';
import { isV2Enabled, getV2Enabled } from './registry.js';
import { activeBenches, setBenchesV2 } from '../shared/benches.js';
import { V2_CLOCK_EPOCH_MS } from '../shared/v2/clock.js';
import { startStreetHelpUI } from './street_help_ui.js';

const tableNames = ['transit','transit_geo','world_v2','objects','events','economy','needs','world_copy'];
const noop = () => {};
const unavailable = code => ({ ok: false, code });
let benchLeases = 0, previousBenches = false;
function acquireBenches() {
  if (!benchLeases++) { previousBenches = activeBenches().length > 16; setBenchesV2(true); }
  let released = false;
  return () => { if (released) return; released = true; if (!--benchLeases) setBenchesV2(previousBenches); };
}
export function worldEnabled(gameCtx) {
  const options = gameCtx?.v2;
  if (options && (Object.hasOwn(options,'search') || Object.hasOwn(options,'buildFlag'))) return isV2Enabled({ search: options.search ?? '', buildFlag: options.buildFlag ?? false });
  if (typeof options?.getV2Enabled === 'function') return options.getV2Enabled() === true;
  return getV2Enabled() || isV2Enabled({ search: globalThis.location?.search ?? '' });
}
export function createWorldClock(gameCtx, { utc = () => Date.now(), monotonic = () => performance.now() } = {}) {
  const anchor = utc(), start = monotonic(); let last = Math.floor(anchor);
  return () => {
    const synced = gameCtx.net?.online === true ? gameCtx.net.weatherClock?.()?.now : null;
    const value = Number.isFinite(synced) ? synced : anchor + Math.max(0, monotonic() - start);
    // Solo ignores wall-clock jumps after the initial UTC anchor. Online follows
    // the existing ClockSync; its legacy dayLength is never read.
    if (Number.isFinite(synced)) return Math.floor(value);
    last = Math.max(last, Math.floor(value)); return last;
  };
}
export function normalizeWorldBuy(result) {
  if (!result || typeof result !== 'object') return unavailable('world_unavailable');
  const data = result.data && typeof result.data === 'object' ? result.data : result;
  if (result.ok !== true || data.ok === false) return unavailable(data.code || data.error || result.code || result.error || 'world_unavailable');
  return { ok: true, ...(Number.isFinite(data.balance) ? { balance:data.balance } : {}), ...(typeof data.replay === 'boolean' ? { replay:data.replay } : {}), ...(data.code ? { code:data.code } : {}) };
}
export function createWorldIcons(manifest, doc = globalThis.document) {
  const rows = new Map((manifest?.icons || []).map(row => [row.id,row]));
  const sprite = new URL('../../assets/v2/d2-icons.svg',import.meta.url).href;
  const images = new Map(), abort = new AbortController(); let source = null, disposed = false;
  function resolve(id) { const row = rows.get(id); return row ? { id:row.id, symbol:row.symbol, href:`${sprite}#${row.symbol}` } : null; }
  function element(id) {
    const ref = resolve(id) || resolve('tr-lich-gio'); if (!ref || !doc?.createElementNS) return null;
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [k,v]of Object.entries({viewBox:'0 0 24 24',width:'24',height:'24',fill:'none',stroke:'currentColor','stroke-width':'1.75','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
    const use=doc.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href',ref.href);svg.append(use);return svg;
  }
  function image(id, colour = '#243233') {
    const ref=resolve(id); if(disposed||!ref||!doc?.createElementNS||typeof globalThis.Image!=='function')return null;
    const key=`${ref.symbol}:${colour}`;
    if(!images.has(key)) {
      const img=new Image(24,24);images.set(key,img);
      source ||= fetch(sprite,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('world_sprite_unavailable');return r.text();}).then(s=>new DOMParser().parseFromString(s,'image/svg+xml')).catch(()=>null);
      source.then(svgDoc=>{
        if(disposed)return;const symbol=svgDoc?.getElementById(ref.symbol);if(!symbol)return;
        const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),g=doc.createElementNS('http://www.w3.org/2000/svg','g');
        for(const attr of symbol.attributes)if(!['id','viewBox'].includes(attr.name))g.setAttribute(attr.name,attr.value);
        for(const child of symbol.childNodes)g.append(doc.importNode(child,true));
        svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('viewBox',symbol.getAttribute('viewBox')||'0 0 24 24');svg.setAttribute('width','24');svg.setAttribute('height','24');svg.setAttribute('color',colour);svg.append(g);
        img.src=`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      });
    }
    const img=images.get(key);return img.complete&&img.naturalWidth>0?img:null;
  }
  return Object.freeze({resolve,element,image,sprite,dispose(){disposed=true;abort.abort();for(const img of images.values())img.src='';images.clear();}});
}
export function createWorldContext(gameCtx, { tables, map, icons, soloWorld, nowMs, prompt, uiState } ) {
  const ports=gameCtx.worldV2Ports || {},solo=v2Online(gameCtx)!==true;
  return {
    scene:gameCtx.scene,camera:gameCtx.camera,tier:gameCtx.tier,solo,nowMs,
    player:{pos:()=>gameCtx.pState.pos,yaw:()=>gameCtx.pState.yaw,setPose:(x,z,yaw)=>{
      if(![x,z,yaw].every(Number.isFinite)||typeof gameCtx.place!=='function')return false;
      gameCtx.place(x,z,yaw);return true;
    },setRiding:mode=>{
      // WALK/RUN/AIR/SIT and owned mounts/pillion are the real protocol modes.
      // No accepted bus/ferry passenger mode exists in this dispatch. I1/G15d
      // must resolve that movement blocker before moving a passenger online.
      if(mode!==null)return false;
      gameCtx.releaseKeys?.();return true;
    }},
    prompt,toast:text=>gameCtx.ui?.toast?.(text,3200),map:{registerLayer:map.registerLayer,setDestination:map.setDestination},tables,
    buy:async(kind,body)=>{
      if((v2Online(gameCtx)!==true)!==solo)return unavailable('world_unavailable');
      if(solo)return soloWorld ? soloWorld.buy(kind,body) : unavailable('solo_unavailable');
      if(typeof ports.buy!=='function')return unavailable('world_unavailable');
      try{return normalizeWorldBuy(await ports.buy(kind,body));}catch{return unavailable('world_unavailable');}
    },icons,uiState,
    notify:typeof ports.notify==='function'?notice=>{try{ports.notify(notice);}catch{/* optional notifier unavailable */}}:noop,
    view:ports.view && typeof ports.view==='object'?ports.view:Object.freeze({}),
  };
}

const releaseInstance = instance => typeof instance==='function'?instance():instance?.dispose?.();
export async function attachWorldTransit(ctx, { load=()=>import('./transit.js'), isDisposed=()=>false, report=console.warn } = {}) {
  let module;
  try { module=await load(); }
  catch(error) {
    const message=String(error?.message||error);
    const target=error?.url || /^Cannot find module ['"]([^'"]+)['"]/.exec(message)?.[1] || /^(?:Failed to fetch dynamically imported module|error loading dynamically imported module):\s*(\S+)/i.exec(message)?.[1];
    const missing=(error?.code==='ERR_MODULE_NOT_FOUND' || error instanceof TypeError) && typeof target==='string' && /(?:\/v2\/transit\.js|^\.\/transit\.js)(?:[?#].*)?$/.test(target);
    report(missing?'[G15] transit_missing: objects/events available':'[G15] transit_import_failed',error);
    return { available:false,code:missing?'transit_missing':'transit_import_failed' };
  }
  if(isDisposed())return {available:false,code:'world_disposed'};
  try {
    if(typeof module.startTransit!=='function')throw new TypeError('startTransit export unavailable');
    const instance=await module.startTransit(ctx);
    if(isDisposed()){releaseInstance(instance);return {available:false,code:'world_disposed'};}
    return {available:true,instance};
  }catch(error){report('[G15] transit_init_failed',error);return {available:false,code:'transit_init_failed'};}
}

async function readJSON(url) { const r=await fetch(url);if(!r.ok)throw new Error(`world_table_unavailable:${url.pathname}:${r.status}`);return r.json(); }
async function loadTables() {
  const rows=await Promise.all(tableNames.map(name=>readJSON(new URL(`../../content/v2/${name}.json`,import.meta.url))));
  const tables=Object.fromEntries(tableNames.map((name,i)=>[name,rows[i]]));
  // Overlay without rewriting/mutating the shared event table or its generator.
  tables.events={...tables.events,variants:tables.world_copy.variants?.length?tables.world_copy.variants:tables.events.variants};
  return tables;
}
function ownCSS() {
  if(!globalThis.document?.head)return noop;
  const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('../../css/v2/world.css',import.meta.url).href;document.head.append(link);
  return ()=>link.remove();
}

/** Dependency factory lets tests exercise lifecycle with fake buy/transit/map
 * ports. The production entry below uses verified imports and the real ctx. */
export function createWorldBootstrap(deps={}) {
  const sessions=new WeakMap();
  return async gameCtx=>{
    // This gate precedes every table read, DOM/style access and hook registration.
    if(!worldEnabled(gameCtx))return {enabled:false,dispose:noop};
    const key=gameCtx.scene || gameCtx;
    if(sessions.has(key))return sessions.get(key);
    const startup=(async()=>{
      if(!gameCtx.scene||!gameCtx.camera||!gameCtx.pState?.pos||typeof gameCtx.surfaceY!=='function')throw new TypeError('world_game_context_unavailable');
      const tables=await(deps.loadTables||loadTables)();
      const modules=await(deps.loadModules||(()=>Promise.all([import('./world_objects.js'),import('./street_events.js'),import('./world_meshes.js'),import('./solo/world.js'),import('../gamehooks.js'),import('../map2/index.js'),import('../phone/registry.js')])) )();
      const [objectModule,eventModule,meshModule,soloModule,hooks,map,phone]=modules;
      const manifest=await(deps.loadIcons||(()=>readJSON(new URL('../../assets/v2/d2-icons.json',import.meta.url))))();
      const releases=[];let disposed=false,transit=null,objects=null,events=null,meshes=null;
      const prompts=new Map(),ports=gameCtx.worldV2Ports||{},nowMs=(deps.clock||createWorldClock)(gameCtx);
      const uiState=()=>{
        let state;try{state=typeof ports.uiState==='function'?ports.uiState():null;}catch{/* fail closed */}
        if(!state||typeof state!=='object')state={unavailable:true,minigame:true,dialogue:true,currentJob:null};
        return objects?.isOpen?.()?{...state,dialogue:true}:state;
      };
      const soloWorld=v2Online(gameCtx)!==true&&ports.solo ? soloModule.createSoloWorld({tables,...ports.solo,nowMs,player:{pos:()=>gameCtx.pState.pos,vehicleClass:()=>gameCtx.pState.mounted?.type},fuel:ports.fuel,emit:ports.emit}) : null;
      const prompt={show(id,text,key,onUse){if(!disposed&&typeof onUse==='function')prompts.set(id,{kind:`v2prompt:${id}`,label:text,key,d:0,run:onUse});},hide:id=>prompts.delete(id)};
      const ctx=createWorldContext(gameCtx,{tables,map,icons:createWorldIcons(manifest),soloWorld,nowMs,prompt,uiState});
      const dispose=()=>{
        if(disposed)return;disposed=true;prompts.clear();
        for(const release of [()=>releaseInstance(transit),()=>objects?.dispose(),()=>events?.dispose(),()=>meshes?.dispose(),...releases.reverse()])try{release();}catch(error){console.warn('[G15] dispose_failed',error);}
        sessions.delete(key);
      };
      try {
        releases.push(()=>ctx.icons.dispose());
        releases.push((deps.styles||ownCSS)());
        releases.push(acquireBenches());
        releases.push(hooks.addInteraction(()=>disposed?[]:[...prompts.values()]));
        meshes=meshModule.startWorldMeshes(ctx,gameCtx);
        events=eventModule.startStreetEvents(ctx,{hooks,unregisterLayer:map.unregisterLayer});
        objects=objectModule.startWorldObjects(ctx,gameCtx,{hooks,meshes,events,unregisterLayer:map.unregisterLayer,consumers:Object.fromEntries([['jobs','jobs4'],['so','so']].map(([id,app])=>[id,{available:()=>phone?.visiblePhoneApps?.(ctx.solo).some(p=>p.id===app)===true,open:()=>phone?.openPhone?.(app)}]))});
        const streetHelp=startStreetHelpUI(gameCtx,{...deps.streetHelp,ctx,hooks});
        releases.push(()=>streetHelp.dispose());
        releases.push(hooks.on('frame',()=>{
          // A new online/solo session needs a new context and wallet binding.
          // Never keep a pre-join solo adapter alive after joining online.
          if((v2Online(gameCtx)!==true)!==ctx.solo){dispose();return;}
          meshes.update();
        }));
        const world={enabled:true,ctx,objects,events,meshes,dispose,epochMs:V2_CLOCK_EPOCH_MS,ready:null};
        world.ready=attachWorldTransit(ctx,{load:deps.loadTransit,isDisposed:()=>disposed,report:deps.report||console.warn}).then(result=>{
          // Disposal can also run between attachWorldTransit's resolution and
          // this continuation. Keep ownership until the instance is installed.
          if(result.available){
            if(disposed){releaseInstance(result.instance);return {available:false,code:'world_disposed'};}
            transit=result.instance;
          }
          return result;
        });
        return world;
      } catch(error){dispose();throw error;}
    })();
    sessions.set(key,startup);
    try{return await startup;}catch(error){sessions.delete(key);throw error;}
  };
}
const bootstrap=createWorldBootstrap();
export async function startWorldV2(gameCtx) { return bootstrap(gameCtx); }
