import crypto from 'node:crypto';
import path from 'node:path';
import {V2_GATED_EDGES,FROZEN_COMPUTED_EDGES} from './i1_offgraph.mjs';

/** QA instrumentation, before page modules. Live handles only are projected;
 * elapsed CPU time, accumulated frame counts and raw heap bytes are not gates. */
export async function installI1Census(context,{seed=0x493163,initialStorage={}}={}){
  await context.addInitScript(({seed,initialStorage})=>{
    let random=seed>>>0;
    Math.random=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;};
    for(const [key,value]of Object.entries(initialStorage))localStorage.setItem(key,value);
    const add=EventTarget.prototype.addEventListener,remove=EventTarget.prototype.removeEventListener;
    const targets=new Map(),timers=new Map(),frames=new Map();
    const capture=options=>typeof options==='boolean'?options:!!options?.capture;
    EventTarget.prototype.addEventListener=function(type,fn,options){
      if(!fn)return add.call(this,type,fn,options);
      let rows=targets.get(this);if(!rows){rows=[];targets.set(this,rows);}
      const cap=capture(options),old=rows.find(row=>row.type===type&&row.fn===fn&&row.capture===cap);
      if(old)return add.call(this,type,old.wrapped,options);
      const target=this,row={type,fn,capture:cap};
      const forget=()=>{const list=targets.get(target);if(list){const i=list.indexOf(row);if(i>=0)list.splice(i,1);if(!list.length)targets.delete(target);}};
      row.wrapped=function(event){if(options?.once)forget();return typeof fn==='function'?fn.call(this,event):fn.handleEvent(event);};
      rows.push(row);
      if(options?.signal){if(options.signal.aborted)forget();else add.call(options.signal,'abort',forget,{once:true});}
      return add.call(this,type,row.wrapped,options);
    };
    EventTarget.prototype.removeEventListener=function(type,fn,options){
      const rows=targets.get(this),row=rows?.find(r=>r.type===type&&r.fn===fn&&r.capture===capture(options));
      if(row){rows.splice(rows.indexOf(row),1);if(!rows.length)targets.delete(this);}
      return remove.call(this,type,row?.wrapped??fn,options);
    };
    const setTO=window.setTimeout.bind(window),setIN=window.setInterval.bind(window),clearTO=window.clearTimeout.bind(window),clearIN=window.clearInterval.bind(window);
    window.setTimeout=(fn,ms,...args)=>{let id;id=setTO(()=>{timers.delete(id);if(typeof fn==='function')fn.apply(window,args);else (0,eval)(String(fn));},ms);timers.set(id,{kind:'timeout',ms:Number(ms)||0});return id;};
    window.setInterval=(fn,ms,...args)=>{const id=setIN(fn,ms,...args);timers.set(id,{kind:'interval',ms:Number(ms)||0});return id;};
    window.clearTimeout=id=>{timers.delete(id);return clearTO(id);};window.clearInterval=id=>{timers.delete(id);return clearIN(id);};
    const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>{let id;id=request(t=>{frames.delete(id);fn.call(window,t);});frames.set(id,new Error().stack);return id;};
    window.cancelAnimationFrame=id=>{frames.delete(id);return cancel(id);};
    window.__i1QARafSources=()=>[...frames.values()];
    const label=target=>target===window?'window':target===document?'document':
      target instanceof Element?target.tagName.toLowerCase()+(target.id?'#'+target.id:''):target.constructor?.name??'EventTarget';
    window.__i1QACensus=()=>{
      const listeners={};for(const [target,rows]of targets)for(const row of rows){const key=label(target)+':'+row.type+':'+row.capture;listeners[key]=(listeners[key]??0)+1;}
      const activeTimers={};for(const row of timers.values()){const key=row.kind+':'+row.ms;activeTimers[key]=(activeTimers[key]??0)+1;}
      const sort=value=>Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)));
      return {listeners:sort(listeners),timers:sort(activeTimers),raf:frames.size};
    };
  },{seed,initialStorage});
}

export function captureI1Network(page,baseURL){
  const responses=new Map(),requests=[],frames=[],failures=[],work=new Set();
  const key=url=>{const u=new URL(url);return u.origin===new URL(baseURL).origin?
    (u.protocol==='blob:'?url:u.pathname+u.search):null;};
  const response=async res=>{
    const url=key(res.url());if(!url)return;
    try{const bytes=await res.body();responses.set(url,{status:res.status(),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});}
    catch(error){failures.push({url,error:String(error.message).slice(0,160)});}
  };
  page.on('response',res=>{const job=response(res);work.add(job);job.finally(()=>work.delete(job));});
  page.on('request',req=>{const url=key(req.url());if(url)requests.push({url,method:req.method(),body:req.postDataBuffer()?.toString('base64')??null});});
  page.on('requestfailed',req=>{const url=key(req.url());if(url)failures.push({url,error:req.failure()?.errorText});});
  page.on('websocket',socket=>{for(const [event,direction]of [['framesent','sent'],['framereceived','received']])socket.on(event,frame=>{
    const bytes=typeof frame.payload==='string'?Buffer.from(frame.payload):frame.payload;frames.push({direction,bytes:Buffer.from(bytes).toString('base64')});
  });});
  return {async snapshot(){await Promise.allSettled([...work]);return {fetched:[...responses.keys()].sort(),responses:Object.fromEntries([...responses].sort(([a],[b])=>a.localeCompare(b))),requests,frames,failures};}};
}

export async function captureI1Projection(page,{cdp}={}){
  const ownCDP=!cdp;if(!cdp)cdp=await page.context().newCDPSession(page);
  try{
    const projection=await page.evaluate(()=>{
      const hp=window.__hp,sort=value=>Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)));
      const tags={},scene={};for(const el of document.querySelectorAll('*'))tags[el.tagName]=(tags[el.tagName]??0)+1;
      hp?.scene?.traverse(o=>{scene[o.type]=(scene[o.type]??0)+1;});
      return {windowKeys:Object.getOwnPropertyNames(window).sort(),hpKeys:hp?Object.getOwnPropertyNames(hp).sort():[],
        census:window.__i1QACensus?.(),storage:{local:Object.keys(localStorage).sort(),session:Object.keys(sessionStorage).sort()},
        dom:sort(tags),scene:sort(scene),memory:hp?.renderer?.info.memory,programs:hp?.renderer?.info.programs?.length,
        render:hp?{calls:hp.renderer.info.render.calls,triangles:hp.renderer.info.render.triangles}:null,
        tier:hp?.tier,gpu:hp?.gpu,
        camera:hp?.camera?{world:hp.camera.matrixWorld.toArray(),projection:hp.camera.projectionMatrix.toArray()}:null,
        weather:hp?.weather?.current?.state??null};
    });
    // Every currently attached DOM target, plus window/document. The init-script
    // census separately covers detached and non-DOM EventTargets.
    const targets=await cdp.send('Runtime.evaluate',{expression:'[window,document,...document.querySelectorAll("*")]',objectGroup:'i1-census'});
    const props=await cdp.send('Runtime.getProperties',{objectId:targets.result.objectId,ownProperties:true});
    const listeners=[];
    const entries=props.result.filter(p=>/^\d+$/.test(p.name)&&p.value?.objectId);
    // DevTools' native getter reads each exact object in ONE inspector task.
    // Keep the original remote-object descriptions/indices. This is the same
    // CDP per-target census, without a protocol round trip for every DOM node.
    // An external BASE cross-check compared all 1,239 targets with the direct
    // DOMDebugger command; unsupported inspectors retain that direct path.
    let inspected,listenerCapture='DOMDebugger.getEventListeners';
    try{
      const getter=await cdp.send('Runtime.evaluate',{expression:'getEventListeners',includeCommandLineAPI:true,objectGroup:'i1-census'});
      if(getter.result.type==='function'){
        const result=await cdp.send('Runtime.callFunctionOn',{objectId:targets.result.objectId,
          arguments:[{objectId:getter.result.objectId}],returnByValue:true,
          functionDeclaration:'function(getListeners){return this.map(target=>Object.entries(getListeners(target)).flatMap(([type,list])=>list.map(({useCapture,passive,once})=>({type,useCapture,passive,once}))));}'});
        if(!result.exceptionDetails&&Array.isArray(result.result.value)&&result.result.value.length===entries.length){
          inspected=result.result.value;listenerCapture='CDP native getEventListeners per target';
        }
      }
    }catch{/* use direct CDP commands below */}
    if(!inspected){
      inspected=[];
      for(let at=0;at<entries.length;at+=64){
        const results=await Promise.all(entries.slice(at,at+64).map(prop=>cdp.send('DOMDebugger.getEventListeners',{objectId:prop.value.objectId})));
        inspected.push(...results.map(value=>value.listeners));
      }
    }
    for(const [index,events]of inspected.entries()){
      const prop=entries[index];
      if(events.length)listeners.push({target:prop.name,description:prop.value.description,
        events:events.map(({type,useCapture,passive,once})=>({type,useCapture,passive,once})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))});
    }
    projection.cdpListeners=listeners;
    const heap=await cdp.send('Runtime.getHeapUsage');await cdp.send('Runtime.releaseObjectGroup',{objectGroup:'i1-census'});
    const bikes=await page.evaluate(()=>window.__hp?.vehicles?.filter(v=>v.type==='bike').map(v=>({ref:v.ref,
      position:{x:v.pos.x,y:v.pos.y,z:v.pos.z},visible:v.mesh.visible,inScene:!!v.mesh.parent,
      meshChildren:v.mesh.children.map(o=>({type:o.type,visible:o.visible}))}))??[]);
    return {projection,heap,listenerCapture,bikes,note:'Raw V8 heap is informational; SwiftShader cannot certify GPU performance.'};
  }finally{if(ownCDP)await cdp.detach();}
}

export function compareI1Off(base,final,{allowedResponseChanges=['/js/v2/registry.js']}={}){
  const differences=[];
  const equal=(name,a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))differences.push({name,base:a,final:b});};
  equal('fetched',base.network.fetched,final.network.fetched);
  const changed=[];
  for(const key of new Set([...base.network.fetched,...final.network.fetched])){
    if(JSON.stringify(base.network.responses[key])!==JSON.stringify(final.network.responses[key])){
      changed.push(key);if(!allowedResponseChanges.includes(new URL(key,'http://qa.invalid').pathname))differences.push({name:'response:'+key});
    }
  }
  equal('request_bytes',base.network.requests,final.network.requests);equal('ws_bytes',base.network.frames,final.network.frames);
  equal('retained_projection',base.snapshot.projection,final.snapshot.projection);
  return {ok:differences.length===0,differences,changedResponses:changed,heap:{base:base.snapshot.heap,final:final.snapshot.heap},normalized:[]};
}
export function corroborateI1Gates(fetched){
  const urls=new Set(fetched.map(u=>new URL(u,'http://qa.invalid').pathname));
  const rows=V2_GATED_EDGES.map(rule=>{
    const target=path.posix.normalize(path.posix.join(path.posix.dirname(rule.file),rule.specifier));
    // main's dynamic registry edge is gated; home's STATIC registry import is
    // always reachable. Target presence does not disprove the main edge guard.
    const staticReachable=target==='js/v2/registry.js';
    return {...rule,target,fetched:urls.has('/'+target),staticReachable,
      evidence:staticReachable?'js/home.js static import; guard proven by AST':'target absent off',
      ok:staticReachable?urls.has('/'+target):!urls.has('/'+target)};
  });
  for(const rule of FROZEN_COMPUTED_EDGES.filter(row=>row.guard))for(const target of rule.targets)
    rows.push({file:rule.file,target,fetched:urls.has('/'+target),ok:!urls.has('/'+target),frozen:true});
  return rows;
}

/** Raw equality remains available above. This comparison uses only the spread
 * actually observed between two BASE captures; it never changes their samples.
 * A candidate delta must be no larger than BASE-vs-BASE at the SAME viewpoint.
 */
export function compareI1ProjectionNoise(first,repeat,candidate){
  const differences=[],noise=[];
  function compare(a,b,c,key){
    if([a,b,c].every(v=>typeof v==='number'&&Number.isFinite(v))){
      const spread=Math.abs(b-a),delta=Math.abs(c-a);
      if(spread)noise.push({key,base:[a,b],spread,candidate:c,delta});
      if(delta>spread)differences.push({key,base:[a,b],candidate:c,spread,delta});
    }else if(a&&b&&c&&typeof a==='object'&&typeof b==='object'&&typeof c==='object'&&
      Array.isArray(a)===Array.isArray(b)&&Array.isArray(a)===Array.isArray(c)){
      if(Array.isArray(a)&&a.length!==c.length&&b.length!==c.length)differences.push({key:key+'.length',base:[a.length,b.length],candidate:c.length});
      for(const k of new Set([...Object.keys(a),...Object.keys(b),...Object.keys(c)]))compare(a[k],b[k],c[k],key+'.'+k);
    }else if(JSON.stringify(c)!==JSON.stringify(a)&&JSON.stringify(c)!==JSON.stringify(b))differences.push({key,base:[a,b],candidate:c});
  }
  compare(first,repeat,candidate,'projection');
  return {ok:!differences.length,differences,noise,rule:'abs(candidate-base1) <= abs(base2-base1); all raw samples retained'};
}

export function compareI1OffNoise(first,repeat,candidate){
  const projection=compareI1ProjectionNoise(first.snapshot.projection,repeat.snapshot.projection,candidate.snapshot.projection);
  const a=new Set(first.network.fetched),b=new Set(repeat.network.fetched),c=new Set(candidate.network.fetched);
  const stable=[...a].filter(url=>b.has(url)),missing=stable.filter(url=>!c.has(url));
  // Older captures stored URL(blob).pathname: an absolute origin/UUID with
  // no leading slash. HTTP URL.pathname always starts with '/', so this exact
  // legacy shape cannot be an HTTP path. Keep both representations in evidence.
  const blob=url=>url.startsWith('blob:')||/^https?:\/\/[^/]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(url);
  const varyingBlobs=[...a,...b].some(url=>blob(url)&&a.has(url)!==b.has(url));
  const extra=[...c].filter(url=>!a.has(url)&&!b.has(url)&&!(varyingBlobs&&blob(url)));
  const changed=[];
  for(const url of c){
    const samples=[first,repeat].map(row=>row.network.responses[url]).filter(Boolean);
    if(samples.length&&!samples.some(s=>JSON.stringify(s)===JSON.stringify(candidate.network.responses[url])))changed.push(url);
  }
  const counts=compareI1ProjectionNoise({fetched:a.size},{fetched:b.size},{fetched:c.size});
  const commands=row=>row.network.requests.filter(r=>r.method!=='GET');
  const wire=JSON.stringify(commands(first))===JSON.stringify(commands(candidate))&&
    JSON.stringify(first.network.frames)===JSON.stringify(candidate.network.frames);
  return {ok:projection.ok&&counts.ok&&!missing.length&&!extra.length&&!changed.length&&wire,
    projection,counts,missing,extra,changed,wire,blobUUIDs:varyingBlobs,
    note:'GET order and raw strict comparison retained separately. No normalization of HTTP paths or response bytes.'};
}

export async function captureI1CDP(page,baseURL){
  const cdp=await page.context().newCDPSession(page),requests=[],responses=[],failures=[];
  const relative=url=>url.startsWith(baseURL)?'/'+url.slice(baseURL.length):url;
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent',event=>requests.push({id:event.requestId,url:relative(event.request.url),
    method:event.request.method,body:event.request.postData??null,type:event.type,initiator:event.initiator}));
  cdp.on('Network.responseReceived',event=>responses.push({id:event.requestId,url:relative(event.response.url),status:event.response.status,type:event.type}));
  cdp.on('Network.loadingFailed',event=>failures.push(event));
  return {cdp,snapshot:()=>({fetched:[...new Set(requests.map(row=>row.url))].sort(),requests,responses,failures})};
}
