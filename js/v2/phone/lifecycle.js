import {getV2Enabled} from '../registry.js';
import {createI1PhoneKit,I1_PHONE_KIT_APPS} from './kit.js';

export const phoneEnabled=ctx=>{
  const game=ctx?.game??ctx;
  return (game?.v2?.getV2Enabled?.()??game?.v2?.enabled?.()??getV2Enabled())===true;
};
const identity=game=>game.net?.online?game.net.economyAccountId?.()??null:'solo';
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
  const owner=identity(game),online=!!game.net?.online,previous=doc.activeElement,controller=new AbortController();
  const clientSignal=game.i1Client?.signal;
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
    params.signal?.removeEventListener('abort',dispose);clientSignal?.removeEventListener('abort',dispose);
    if(previous?.isConnected&&restoreFocus)previous.focus?.({preventScroll:true});
  }
  function current(){
    if(stopped)return false;
    if(identity(game)!==owner||!!game.net?.online!==online||(options.enabled===undefined&&!phoneEnabled(ctx))||readyClient?.current?.()===false||params.current?.()===false){dispose();return false;}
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
    if(!current())return;status.replaceChildren();const chip=card('ErrorChip',{message:options.error??(lang==='en'?'Could not load. Please retry.':'Chưa tải được. Bạn thử lại nhé.')},status);
    chip.dataset.error=error?.message??'unavailable';const b=chip.querySelector('[data-action="retry"]');if(b)b.onclick=()=>{if(current())void Promise.resolve(retry()).catch(e=>errorView(e));};
  }
  const errorView=e=>error(e);
  function message(text){if(!current())return;status.replaceChildren();if(text){const p=node(status,'p',text);p.setAttribute('role','status');}}
  async function run(fn){
    if(!current()||busy)return;busy=true;root.setAttribute('aria-busy','true');
    try{return await fn();}catch(e){if(current())error(e,()=>run(fn));}
    finally{busy=false;if(current())root.setAttribute('aria-busy','false');}
  }
  const view={game,ctx,params,doc,lang,root,header,status,content,signal:controller.signal,current,own,card,node,button,listen,paint,error,message,run,
    adapter:name=>!game.net?.online?game.v2?.solo?.(name)??null:null,
    get readyClient(){return readyClient;},get tables(){return params.tables??ctx.tables??readyClient?.content?.tables??game.jobs4?.tables??{};},
    get kit(){return phone;},get busy(){return busy;},get integrated(){return typeof game.v2?.whenV2Ready==='function';},
  };
  // Skeleton uses the same kit, but no content fetch or controller is started.
  phone=createI1PhoneKit({enabled:true,doc,lang,tier:game.tier??ctx.tier??2,tables:params.tables??ctx.tables??{}});
  card('SkeletonRows',{rows:3,elapsedMs:3000},content);
  async function initialize(){
    if(initializing||!current())return;initializing=true;
    const token=++generation;release();
    try{
      // Older direct callers have no integrated readiness seam. Real game
      // contexts always await the published I1c method, including explicit APIs.
      readyClient=await (game.v2?.whenV2Ready?.(game)??Promise.resolve({enabled:true}));
      if(!current()||token!==generation)return;
      if(readyClient?.enabled===false){dispose();return;}
      if(readyClient?.signal){const signal=readyClient.signal;if(signal.aborted){dispose();return;}signal.addEventListener('abort',dispose,{once:true});own(()=>signal.removeEventListener('abort',dispose));}
      const next=createI1PhoneKit({enabled:true,doc,lang,tier:game.tier??ctx.tier??2,tables:view.tables});phone.dispose();phone=next;
      const glyph=I1_PHONE_KIT_APPS.find(row=>row.id===options.app)?.glyph;
      header.querySelector('svg')?.remove();if(glyph)header.prepend(phone.glyph(glyph,{size:28}));
      message('');content.replaceChildren();
      const cleanup=await options.initialize(view);
      if(typeof cleanup==='function'){if(!current()||token!==generation)cleanup();else owned.push(cleanup);}
    }catch(e){if(current()&&token===generation)error(e);}finally{initializing=false;}
  }
  params.signal?.addEventListener('abort',dispose,{once:true});clientSignal?.addEventListener('abort',dispose,{once:true});
  if(params.signal?.aborted||clientSignal?.aborted)dispose();
  dispose.ready=stopped?Promise.resolve():initialize();return dispose;
}

// Normalize only the published I1c HTTP port result, without owning auth/session.
export function phoneRequest(view,path,body){
  const ports=view.readyClient?.ports;
  if(!ports?.request)throw Error('integrated_api_unavailable');
  return ports.request({method:body===undefined?'GET':'POST',path,...(body===undefined?{}:{body}),signal:view.signal}).then(unwrapPhoneResult);
}
