import {v2Online,v2Account} from '../net_binding.js';
import {getV2Enabled} from '../registry.js';
import {createI1PhoneKit,I1_PHONE_KIT_APPS} from './kit.js';

export const phoneEnabled=ctx=>{
  const game=ctx?.game??ctx;
  return (game?.v2?.getV2Enabled?.()??game?.v2?.enabled?.()??getV2Enabled())===true;
};
const identity=game=>v2Online(game)?v2Account(game)??null:'solo';
export const phoneUnavailable=error=>error?.available===false||error?.status===404||error?.status===405||error?.status===501||
  /(?:adapter|controller|api|origin)_unavailable$|^integrated_api_unavailable$|^unavailable$|^not_found$/.test(error?.message??'');
export function unwrapPhoneResult(result){
  if(result?.ok===false)throw Object.assign(Error(result.error??result.code??'unavailable'),{status:result.status});
  return result?.data??result;
}

/** Synchronous boundary for apps.js:134–142. The session owns shared adapters;
 * this view owns DOM, subscriptions, timers and any eventual returned disposer. */
export function mountI1Phone(host,ctx={},params={},options={}){
  const enabled=options.enabled??phoneEnabled(ctx);
  if(!enabled)return Object.assign(()=>{},{ready:Promise.resolve()});
  const game=ctx.game??ctx,doc=host.ownerDocument??globalThis.document,lang=ctx.lang==='en'?'en':'vi';
  const previous=doc.activeElement;
  let owner=identity(game),online=v2Online(game),controller=new AbortController();
  let clientSignal=game.i1Client?.signal,reinitQueued=false;
  let stopped=false,generation=0,readyClient,phone,owned=[],busy=false,initializing=false;
  const root=doc.createElement('section');root.className='i1-phone';root.dataset.app=options.app??'';root.lang=lang;
  const header=doc.createElement('header');header.className='i1-phone-header';
  const title=doc.createElement('h2');title.textContent=options.title??'';header.append(title);
  const status=doc.createElement('div');status.className='i1-phone-status';status.setAttribute('aria-live','polite');
  const content=doc.createElement('div');content.className='i1-phone-content';root.append(header,status,content);host.append(root);
  const stopEvents=e=>e.stopPropagation();
  for(const type of ['keydown','keyup','pointerdown','pointerup','click','wheel'])root.addEventListener(type,stopEvents);
  function release(){for(const fn of owned.splice(0).reverse())try{fn();}catch{}}
  function dispose(){
    if(stopped)return;const restoreFocus=root.contains(doc.activeElement);stopped=true;generation++;controller.abort();release();root.remove();phone?.dispose();
    params.signal?.removeEventListener('abort',dispose);
    clientSignal?.removeEventListener('abort',onClientAbort);
    if(previous?.isConnected&&restoreFocus)previous.focus?.({preventScroll:true});
  }
  function current(){
    if(stopped)return false;
    if((options.enabled===undefined&&!phoneEnabled(ctx))||params.current?.()===false){dispose();return false;}
    if(identity(game)!==owner||v2Online(game)!==online){if(readyClient?.binding)reinitialize();else dispose();return false;}
    if(readyClient?.current?.()===false){if(readyClient?.signal?.reason?.code!=='v2_rebind')dispose();return false;}
    return true;
  }
  function own(fn){if(typeof fn!=='function')return fn;if(!current())fn();else owned.push(fn);return fn;}
  function card(name,props={},parent=content){const el=phone.render(name,props);el.dataset.component=name;parent?.append(el);return el;}
  function node(parent,tag,value,cls){const el=doc.createElement(tag);if(value!==undefined)el.textContent=String(value);if(cls)el.className=cls;parent?.append(el);return el;}
  function listen(el,type,fn){
    if(!current())return ()=>{};
    const token=generation,guarded=event=>{if(token===generation&&current())return fn(event);};let active=true;
    function remove(){
      if(!active)return;active=false;
      const index=owned.indexOf(remove);if(index!==-1)owned.splice(index,1);
      el.removeEventListener(type,guarded);
    }
    el.addEventListener(type,guarded);owned.push(remove);return remove;
  }
  function button(parent,label,fn,{disabled=false,key=label}={}){
    const b=node(parent,'button',label,'u3-button u3-button-secondary i1-phone-button');b.type='button';b.disabled=disabled;b.dataset.i1Key=key;
    b.onclick=()=>{if(!b.disabled&&current())return run(()=>fn(b));};return b;
  }
  function paint(parent,fn,{preserveDetails=true}={}){
    if(!current())return;const focus=parent.contains(doc.activeElement)?doc.activeElement:null,key=focus?.dataset?.i1Key,action=focus?.dataset?.action,top=root.scrollTop,hostTop=host.scrollTop;
    const candidates=()=>[...parent.querySelectorAll('[data-i1-key],[data-action]')].filter(el=>key?el.dataset.i1Key===key:el.dataset.action===action),index=candidates().indexOf(focus);
    const details=preserveDetails?[...parent.querySelectorAll('details')].map(el=>el.open):[];
    parent.replaceChildren();fn();
    for(const [i,el]of [...parent.querySelectorAll('details')].entries())if(details[i]!==undefined)el.open=details[i];
    if(key||action){const matches=candidates();(matches[index]??matches[0])?.focus?.({preventScroll:true});}
    root.scrollTop=top;host.scrollTop=hostTop;
  }
  function error(error,retry=initialize){
    if(phoneUnavailable(error)){unavailable();return;}
    if(!current())return;status.replaceChildren();const chip=card('ErrorChip',{message:options.error??(lang==='en'?'Could not load. Please retry.':'Chưa tải được. Bạn thử lại nhé.')},status);
    chip.dataset.error=error?.message??'unavailable';const b=chip.querySelector('[data-action="retry"]');if(b)b.onclick=()=>{if(current())void Promise.resolve(retry()).catch(e=>errorView(e));};
  }
  const errorView=e=>error(e);
  function unavailable(){
    if(!current())return;status.replaceChildren();content.replaceChildren();
    const text=(vi,en)=>lang==='en'?en:vi;
    card('EmptyState',{title:text('Tính năng chưa mở','Feature unavailable'),
      body:text('Tính năng này chưa mở trong phiên chơi này.','This feature is not available in this session.'),action:false},status);
    root.dataset.available='false';
  }
  function message(text){if(!current())return;status.replaceChildren();if(text){const p=node(status,'p',text);p.setAttribute('role','status');}}
  async function run(fn){
    if(!current()||busy)return;busy=true;root.setAttribute('aria-busy','true');
    try{return await fn();}catch(e){if(current())error(e,()=>run(fn));}
    finally{busy=false;if(current())root.setAttribute('aria-busy','false');}
  }
  const view={game,ctx,params,doc,lang,root,header,status,content,get signal(){return controller.signal;},current,own,card,node,button,listen,paint,error,message,unavailable,run,
    adapter:name=>!v2Online(game)?game.v2?.solo?.(name)??null:null,
    get readyClient(){return readyClient;},get tables(){return params.tables??ctx.tables??readyClient?.content?.tables??game.jobs4?.tables??{};},
    get kit(){return phone;},get busy(){return busy;},get integrated(){return typeof game.v2?.whenV2Ready==='function';},
  };
  // Skeleton uses the same kit, but no content fetch or controller is started.
  phone=createI1PhoneKit({enabled:true,doc,lang,tier:game.tier??ctx.tier??2,tables:params.tables??ctx.tables??{}});
  card('SkeletonRows',{rows:3,elapsedMs:3000},content);
  function requestReinitialize(){if(reinitQueued||stopped)return;reinitQueued=true;queueMicrotask(()=>{reinitQueued=false;reinitialize();});}
  function onClientAbort(){if(clientSignal?.reason?.code==='v2_rebind')requestReinitialize();else dispose();}
  function reinitialize(){
    if(stopped)return;generation++;release();readyClient=undefined;controller.abort();controller=new AbortController();
    clientSignal?.removeEventListener('abort',onClientAbort);clientSignal=undefined;
    root.remove();content.replaceChildren();status.replaceChildren();
    owner=identity(game);online=v2Online(game);initializing=false;busy=false;
    void initialize();
  }
  async function initialize(){
    if(initializing||!current())return;initializing=true;
    const token=++generation;release();
    try{
      // Older direct callers have no integrated readiness seam. Real game
      // contexts always await the published I1c method, including explicit APIs.
      readyClient=await (game.v2?.whenV2Ready?.(game)??Promise.resolve({enabled:true}));
      if(!current()||token!==generation)return;
      if(readyClient?.enabled===false){dispose();return;}
      if(readyClient?.signal){const signal=readyClient.signal;
        const aborted=()=>{if(signal.reason?.code==='v2_rebind')requestReinitialize();else dispose();};
        if(signal.aborted){aborted();return;}if(signal!==clientSignal){signal.addEventListener('abort',aborted,{once:true});own(()=>signal.removeEventListener('abort',aborted));}}
      const next=createI1PhoneKit({enabled:true,doc,lang,tier:game.tier??ctx.tier??2,tables:view.tables});phone.dispose();phone=next;
      const glyph=I1_PHONE_KIT_APPS.find(row=>row.id===options.app)?.glyph;
      header.querySelector('svg')?.remove();if(glyph)header.prepend(phone.glyph(glyph,{size:28}));
      message('');content.replaceChildren();delete root.dataset.available;
      if(!root.isConnected)host.append(root);
      // Each consumer captures its generation, client and cancellation signal.
      // A late handler from an old view can never act on the next account.
      const activeClient=readyClient,activeSignal=controller.signal,scoped=Object.create(view);
      Object.defineProperties(scoped,{current:{value:()=>token===generation&&current()},readyClient:{get:()=>activeClient},signal:{get:()=>activeSignal}});
      scoped.own=fn=>{if(token!==generation){if(typeof fn==='function')fn();return fn;}return own(fn);};
      scoped.listen=(...args)=>token===generation?listen(...args):()=>{};
      for(const name of ['paint','error','message','unavailable','run','button'])scoped[name]=(...args)=>token===generation?view[name](...args):undefined;
      const cleanup=await options.initialize(scoped);
      if(typeof cleanup==='function'){if(!current()||token!==generation)cleanup();else owned.push(cleanup);}
    }catch(e){if(current()&&token===generation)error(e);}finally{if(token===generation)initializing=false;}
  }
  params.signal?.addEventListener('abort',dispose,{once:true});
  clientSignal?.addEventListener('abort',onClientAbort,{once:true});
  if(params.signal?.aborted||clientSignal?.aborted)dispose();
  dispose.ready=stopped?Promise.resolve():initialize();return dispose;
}

// Normalize only the published I1c HTTP port result, without owning auth/session.
export function phoneRequest(view,path,body){
  const ports=view.readyClient?.ports;
  if(!ports?.request)throw Error('integrated_api_unavailable');
  return ports.request({method:body===undefined?'GET':'POST',path,...(body===undefined?{}:{body}),signal:view.signal}).then(unwrapPhoneResult);
}
