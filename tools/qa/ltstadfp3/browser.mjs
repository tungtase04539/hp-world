// Real input walking/climbing routes retained from the supplied FUF live.mjs.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {deflateSync,gzipSync} from 'node:zlib';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const bootContexts=new WeakMap();
const crc32=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
function rawPng({width,height,base64}){
 const rgba=Buffer.from(base64,'base64'),stride=width*4,scan=Buffer.alloc((stride+1)*height);
 assert.equal(rgba.length,stride*height);
 for(let y=0;y<height;y++)rgba.copy(scan,y*(stride+1)+1,(height-y-1)*stride,(height-y)*stride);
 const chunk=(name,data)=>{const type=Buffer.from(name),b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);type.copy(b,4);data.copy(b,8);b.writeUInt32BE(crc32(Buffer.concat([type,data])),8+data.length);return b;};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
}
function log(row,step,data={}){row.log.push({step,...data});console.log('LTSTADFP '+row.phase+' T'+row.tier+' '+row.profile+' '+step);}
export async function walk(client,points,row,label){
 await client.page.bringToFront();
 const result=await client.page.evaluate(async({points,label})=>{
  const hp=window.__hp,qa=window.__ltstadb,input=qa.input.input;qa.camera=null;
  const clock=window.__fpClock;clock.freeze();let done=false;
  const walking=new Promise((resolve,reject)=>{
   let index=0,bestDistance=Infinity,lastProgress=performance.now(),frames=0;const started=performance.now(),trace=[];
   const timeout=setTimeout(()=>finish(Error('walk timeout '+label+' '+JSON.stringify({index,frames,pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z}}))),240000);
   function finish(error){done=true;clearTimeout(timeout);off();input.forward=0;input.right=0;if(error)reject(error);else resolve({label,frames,ms:performance.now()-started,trace,pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z}});}
   const off=qa.hooks.on('frame',(dt)=>{
    const p=hp.pState.pos;if(index>=points.length){finish();return;}
    const q=points[index],dx=q[0]-p.x,dz=q[1]-p.z,d=Math.hypot(dx,dz);frames++;
    if(d<.12){trace.push({point:index,x:p.x,y:p.y,z:p.z});index++;bestDistance=Infinity;lastProgress=performance.now();input.forward=0;input.right=0;return;}
    if(d<bestDistance-.02){bestDistance=d;lastProgress=performance.now();}
    if(performance.now()-lastProgress>6000){finish(Error('walk blocked '+label+' waypoint='+index+' pos='+JSON.stringify({x:p.x,y:p.y,z:p.z})+' target='+q));return;}
    // Camera yaw was set to zero at the gate. These are real input axes;
    // main.js performs tryMove, deck stepping, gravity and collision itself.
    const magnitude=Math.min(1,d/.18),yaw=qa.game.cam.yaw;input.forward=-(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d*magnitude;input.right=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d*magnitude;input.run=false;
   });
  });
  for(let i=0;!done&&i<30000;i++){clock.step();if(i%30===29)await new Promise(r=>setTimeout(r,0));}
  if(!done)throw Error('bounded route frame limit '+label);
  return walking;
 },{points,label});log(row,'walk',result);
}
export async function groundRoute(client,target,row){
 await client.page.bringToFront();
 const route=await client.page.evaluate(async target=>{
  const hp=window.__hp,start={x:hp.pState.pos.x,z:hp.pState.pos.z},step=.35;
  const x0=Math.min(start.x,target[0])-40,z0=Math.min(start.z,target[1])-40;
  const nx=Math.ceil((Math.abs(start.x-target[0])+80)/step)+1,nz=Math.ceil((Math.abs(start.z-target[1])+80)/step)+1;
  const state=new Uint8Array(nx*nz),parent=new Int32Array(nx*nz).fill(-1),cost=new Float32Array(nx*nz).fill(Infinity),heap=[];
  const ix=Math.round((start.x-x0)/step),iz=Math.round((start.z-z0)/step),first=iz*nx+ix;
  const tx=Math.round((target[0]-x0)/step),tz=Math.round((target[1]-z0)/step),last=tz*nx+tx;
  const push=(index,score)=>{let i=heap.length;heap.push({index,score});while(i){const p=(i-1)>>1;if(heap[p].score<=score)break;heap[i]=heap[p];i=p;}heap[i]={index,score};};
  const pop=()=>{const first=heap[0],tail=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].score<heap[j].score)j++;if(heap[j].score>=tail.score)break;heap[i]=heap[j];i=j;}heap[i]=tail;}return first.index;};
  const heuristic=(x,z)=>Math.abs(x-tx)+Math.abs(z-tz);
  const free=index=>{
   if(state[index])return state[index]===1;
   const x=x0+(index%nx)*step,z=z0+Math.floor(index/nx)*step,y=hp.world.surfaceY(x,z,2);
   if(Math.abs(y-2)>.1){state[index]=2;return false;}
   const p={x,y,z};hp.world.resolveCollisions(p,.56);hp.traffic.pushOut(p,.56);hp.world.decks.pushOutBelow(p,.56);
   state[index]=Math.hypot(p.x-x,p.z-z)<.001?1:2;return state[index]===1;
  };
  cost[first]=0;push(first,heuristic(ix,iz));let visited=0,found=false;
  while(heap.length){const index=pop();if(state[index]===3)continue;state[index]=3;visited++;if(index===last){found=true;break;}
   const x=index%nx,z=Math.floor(index/nx);
   for(const[dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const ax=x+dx,az=z+dz;if(ax<0||az<0||ax>=nx||az>=nz)continue;const next=az*nx+ax;if(state[next]===3||!free(next)||cost[next]<=cost[index]+1)continue;cost[next]=cost[index]+1;parent[next]=index;push(next,cost[next]+heuristic(ax,az));}
   if(visited%2000===0)await new Promise(r=>setTimeout(r,0));
  }
  if(!found)throw Error('actual world ground route disconnected: '+JSON.stringify({start,target,visited}));
  const nodes=[];for(let at=last;at!==first;at=parent[at]){if(at<0)throw Error('route parent');nodes.push([x0+(at%nx)*step,z0+Math.floor(at/nx)*step]);}nodes.reverse();
  const points=[];for(let i=0;i<nodes.length;i++){const a=nodes[i-1],b=nodes[i],c=nodes[i+1];if(!a||!c||Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>1e-8)points.push(b);}points.push(target);
  return {visited,step,points};
 },target);log(row,'actual-ground-route',route);return route.points;
}
export async function routes(A){return A.page.evaluate(async()=>{
 const {terraces,seats}=await import('/js/lm/svd_lachtray.js');
 const point=(t,u,d)=>{const f=t.frame,c=Math.cos(f.th),s=Math.sin(f.th);return [f.ox+u*c+d*s,f.oz-u*s+d*c];};
 const result={};
 for(const name of ['W','E']){
  const t=terraces.find(t=>t.id===name),stair=t.stairs[Math.floor(t.stairs.length/2)],u=(stair.u0+stair.u1)/2;
  const topY=Math.max(...seats.filter(r=>r.stand===name).map(r=>r.y));
  const candidates=[];
  for(const r of seats.filter(r=>r.stand===name)){
   const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],len=Math.hypot(dx,dz);
   for(let i=0;i<=Math.floor((len+1e-8)/r.pitch);i++){const f=i*r.pitch/len,x=r.a[0]+dx*f,z=r.a[1]+dz*f,lx=(x-t.frame.ox)*Math.cos(t.frame.th)-(z-t.frame.oz)*Math.sin(t.frame.th),depth=(x-t.frame.ox)*Math.sin(t.frame.th)+(z-t.frame.oz)*Math.cos(t.frame.th);candidates.push({x,z,y:r.y,yaw:r.yaw,distance:Math.abs(lx-u),u:lx,depth});}
  }
  const slot=candidates.filter(s=>Math.abs(s.y-topY)<.01).sort((a,b)=>a.distance-b.distance)[0],track=point(t,u,t.rows[0].d0-2);
  const path=slot=>[track,point(t,u,slot.depth),[slot.x,slot.z]],down=slot=>[point(t,u,slot.depth),track];
  result[name]={slot,track,up:path(slot),down:down(slot)};
  if(name==='W'){
   const columns=[];for(let at=t.u0+3;at<t.u1-2;at+=16)columns.push(point(t,at,t.rows.at(-1).d1-.35));
   const near=candidates.filter(s=>s.y===topY&&Math.hypot(s.x-slot.x,s.z-slot.z)>8).map(s=>({...s,columnDistance:Math.min(...columns.map(p=>Math.hypot(s.x-p[0],s.z-p[1])))})).sort((a,b)=>a.columnDistance-b.columnDistance)[0];
   const midY=candidates.map(s=>s.y).sort((a,b)=>Math.abs(a-7.8)-Math.abs(b-7.8))[0],mid=candidates.filter(s=>s.y===midY).sort((a,b)=>a.distance-b.distance)[0];
   result.near={slot:near,fromCentre:[[near.x,near.z]],toCentre:[[slot.x,slot.z]]};
   result.mid={slot:mid,fromCentre:[point(t,u,slot.depth),point(t,u,mid.depth),[mid.x,mid.z]],down:down(mid)};
  }
 }
 for(const name of ['NW','SE']){
  const t=terraces.find(t=>t.id===name),stair=t.stairs[Math.floor(t.stairs.length/2)],angle=(stair.a0+stair.a1)/2,topY=Math.max(...seats.filter(r=>r.stand===name).map(r=>r.y)),candidates=[];
  for(const row of seats.filter(r=>r.stand===name&&r.y===topY)){
    const dx=row.b[0]-row.a[0],dz=row.b[1]-row.a[1],length=Math.hypot(dx,dz);
    for(let slot=0;slot<=Math.floor((length+1e-8)/row.pitch);slot++){
      const f=slot*row.pitch/length,x=row.a[0]+dx*f,z=row.a[1]+dz*f,radius=Math.hypot(x-t.frame.ox,z-t.frame.oz),a=Math.atan2(z-t.frame.oz,x-t.frame.ox);
      candidates.push({x,z,y:row.y,slot,radius,distance:Math.abs(Math.atan2(Math.sin(a-angle),Math.cos(a-angle)))*radius});
    }
  }
  const slot=candidates.sort((a,b)=>a.distance-b.distance)[0],at=r=>[t.frame.ox+Math.cos(angle)*r,t.frame.oz+Math.sin(angle)*r],track=at(stair.rows[0].r0-2);
  result[name]={up:[track,at(slot.radius),[slot.x,slot.z]],slot,stair};
 }
 return result;
});}

// Fixed simulation/animation/wall clocks and seeded randomness; production RAF/gameplay/render
// callbacks still run in their original order. Asset warming uses dt=0, then
// simulation uses dt=1/30. No pose/camera/FOV is overwritten by this clock.
// CPU timings use the real clock.
function initClocks() {
  const NativeDate=Date,epoch=Date.UTC(2026,10,14,12);
  window.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[epoch]));}static now(){return epoch;}};
  let seed=0x5a17;
  Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const raf=window.requestAnimationFrame.bind(window),caf=window.cancelAnimationFrame.bind(window),now=performance.now.bind(performance);
  // Use the production exhaustive warm barrier, including both N1 layouts,
  // crowd prop variants, uploads and scene-target shader warming.
  window.__xb10NativeClock={parityActive:true,now};
  let time=0,rafTime=0,id=0,pending=0,manual=false,held=false;const queue=new Map();
  Object.defineProperty(performance,'now',{value:()=>time,configurable:true});
  const pump=()=>{pending=0;rafTime+=1000/30;if(!held)time+=1000/30;const batch=[...queue.values()];queue.clear();for(const fn of batch)fn(rafTime);if(!manual&&queue.size&&!pending)pending=raf(pump);};
  window.requestAnimationFrame=fn=>{queue.set(++id,fn);if(!manual&&!pending)pending=raf(pump);return id;};
  window.cancelAnimationFrame=k=>queue.delete(k);
  window.__fpClock={now,wallNow:NativeDate.now.bind(NativeDate),reset(value=1000000000){time=rafTime=value;},hold(){held=true;},release(){held=false;},freeze(){manual=true;if(pending)caf(pending);pending=0;},resume(){manual=false;if(queue.size&&!pending)pending=raf(pump);},step(n=1){manual=true;if(pending)caf(pending);pending=0;for(let i=0;i<n;i++)pump();},get time(){return time;},get held(){return held;}};
}
export async function boot(browser,web,game,row,off=false) {
  let timer;
  try{return await Promise.race([bootClient(browser,web,game,row,off),new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('native boot deadline 180000ms')),180000);
  })]);}catch(error){await bootContexts.get(row)?.close();throw error;}
  finally{clearTimeout(timer);bootContexts.delete(row);}
}
async function bootClient(browser,web,game,row,off=false) {
  const phone=row.profile==='phone';
  log(row,'boot-start');
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1920,height:1080},deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block',...(phone?{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'}:{})});
  bootContexts.set(row,context);
  await context.addInitScript(initClocks);
  const page=await context.newPage();page.setDefaultTimeout(120000);
  const A={context,page,errors:[],http:[],phase:row.phase,profile:row.profile,tier:row.tier,firstContext:row.context||'core',
    historyPath:row.historyPath,control:'boot'};row.errors=A.errors;row.http=A.http;
  page.on('pageerror',e=>A.errors.push({type:'pageerror',message:e.message}));
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR/.test(m.text()))A.errors.push({type:'console',message:m.text().slice(0,400)});});
  page.on('response',r=>{if(r.status()>=400)A.http.push({path:new URL(r.url()).pathname,status:r.status()});});
  await page.route('**/*',route=>{const u=new URL(route.request().url());if(!['127.0.0.1','localhost'].includes(u.hostname)&&!['data:','blob:'].includes(u.protocol))return route.abort();return route.continue();});
  log(row,'navigate');
  await page.goto(`http://127.0.0.1:${web.port}/index.html?qa=1&qaTier=${row.tier}&traffic=off&timefreeze=1&perfstatic=1${off?'&lmproc=off':''}&server=${encodeURIComponent(game.game)}`,{waitUntil:'domcontentloaded',timeout:120000});
  log(row,'wait-world');
  await page.waitForFunction(()=>window.__hp?.world&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
  log(row,'start-ready');
  await page.evaluate(async()=>{await window.__hp.player.ready;window.__fpDt=0;window.__hp.THREE.Timer.prototype.getDelta=()=>window.__fpDt;window.__fpClock.freeze();for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();[...document.querySelectorAll('button')].find(b=>/Vẫn chơi màn hình dọc/.test(b.textContent))?.click();const solo=document.querySelector('#mpSolo');if(solo&&!solo.disabled&&solo.offsetWidth)solo.click();else document.querySelector('#startBtn').click();});
  await page.evaluate(async()=>{const c=window.__fpClock,start=c.now();while(!document.querySelector('#titleScreen')?.classList.contains('hidden')){c.step();await new Promise(r=>setTimeout(r,20));if(c.now()-start>30000)throw Error('bounded title entry');}});
  await page.evaluate(async()=>{
    const hp=window.__hp;hp.pinQuality(true);hp.traffic.setEnabled(false);hp.weather?.force('clear',true);hp.setTime(.4);
    const input=await import('/js/input.js'),hooks=await import('/js/gamehooks.js');
    const {readProductionPixels}=await import('/tools/qa/ltstadfp3/readback.mjs');
    window.__fpClock.reset();
    window.__ltstadb={input,hooks,game:null,pre:null,renders:0};
    const q=window.__ltstadb;
    q.captureCamera=c=>({type:c.type,isOrthographicCamera:!!c.isOrthographicCamera,position:c.position.toArray(),quaternion:c.quaternion.toArray(),rotation:c.rotation.toArray(),scale:c.scale.toArray(),up:c.up.toArray(),matrix:c.matrix.toArray(),world:c.matrixWorld.toArray(),worldInverse:c.matrixWorldInverse.toArray(),projection:c.projectionMatrix.toArray(),inverse:c.projectionMatrixInverse.toArray(),near:c.near,far:c.far,fov:c.fov,aspect:c.aspect,zoom:c.zoom,focus:c.focus,filmGauge:c.filmGauge,filmOffset:c.filmOffset,matrixAutoUpdate:c.matrixAutoUpdate,matrixWorldAutoUpdate:c.matrixWorldAutoUpdate,matrixWorldNeedsUpdate:c.matrixWorldNeedsUpdate});
    q.captureState=()=>{
      const paths=new Map();const visit=(o,p)=>{paths.set(o,p);o.children?.forEach((c,i)=>visit(c,p+'/'+i+':'+c.type+':'+c.name));};visit(hp.scene,'scene');
      const seen=new Set();const encode=o=>{if(o===null||['number','boolean','string'].includes(typeof o))return o;if(typeof o!=='object')return undefined;if(paths.has(o))return{path:paths.get(o)};if(o.isVector3||o.isQuaternion||o.isEuler||o.isMatrix4)return o.toArray();if(seen.has(o))return'[cycle]';seen.add(o);if(Array.isArray(o))return o.map(encode);const value={};for(const [k,v]of Object.entries(o)){const e=encode(v);if(e!==undefined)value[k]=e;}return value;};
      const visibility=[];const local=(o,p)=>{visibility.push([p,o.visible]);o.children.forEach((c,i)=>local(c,p+'/'+i+':'+c.type+':'+c.name));};local(hp.player.group,'local');
      return{pState:encode(hp.pState),input:encode(input.input),cam:encode(q.game?.cam),internal:window.__ltstadfp3ReadInternal(),visibility};
    };
    q.passes=[];const render=hp.renderer.render;
    hp.renderer.render=function(...args){
      const before=this.info.autoReset?{calls:0,triangles:0}:{...this.info.render};
      const [scene,camera]=args,isWorld=scene===hp.scene,pre=isWorld&&scene.onBeforeRender,post=isWorld&&scene.onAfterRender;
      const capturePre=function(...values){pre.apply(this,values);q.preRender={...q.captureCamera(camera),localVisible:hp.player.group.visible};if(camera===hp.camera){const p=hp.pState;q.pre={...q.preRender,pos:p.pos.toArray(),yaw:p.yaw,sit:p.sit,mounted:p.mounted?.type??null,eye:camera.position.toArray(),direction:new hp.THREE.Vector3(0,0,-1).transformDirection(camera.matrixWorld).toArray(),cam:{...q.game.cam},localVisible:hp.player.group.visible};q.actualRenderNear=camera.near;}};
      const capturePost=function(...values){post.apply(this,values);q.post=q.captureCamera(camera);};
      if(isWorld){scene.onBeforeRender=capturePre;scene.onAfterRender=capturePost;}
      let value;try{value=render.apply(this,args);}finally{if(isWorld){if(scene.onBeforeRender===capturePre)scene.onBeforeRender=pre;if(scene.onAfterRender===capturePost)scene.onAfterRender=post;}}
      q.passes.push({scene:isWorld?'world':scene?.type,camera:camera===hp.camera?'chase':camera?.type,calls:this.info.render.calls-before.calls,triangles:this.info.render.triangles-before.triangles});return value;
    };
    hooks.on('rendered',()=>{
      q.afterRenderNear=hp.camera.near;q.renders++;q.lastRenderTotals={calls:q.passes.reduce((n,p)=>n+p.calls,0),triangles:q.passes.reduce((n,p)=>n+p.triangles,0)};
      q.frameRecord={passes:q.passes,resources:{...hp.renderer.info.memory,programs:hp.renderer.info.programs.length}};
      if(q.counting)q.counted.push({...q.frameRecord,index:q.counted.length+1});
      if(q.capturePixels){q.rawPixels={...readProductionPixels(hp.renderer),render:q.renders};q.capturePixels=false;q.boundaryState={...q.captureState(),clock:window.__fpClock.time,dt:window.__fpDt};q.boundaryPre={...q.preRender,localVisible:q.preRender.localVisible};q.boundaryPost=q.post;}
    });
    hooks.on('frame',(_dt,_t,game)=>{q.passes=[];q.game=game;q.chaseBeforeHorizon=q.captureCamera(hp.camera);});
    for(const id of ['dialogue','toast','banner']){const e=document.getElementById(id);if(e)e.style.display='none';}
    for(const b of document.querySelectorAll('#resident-coach button'))if(/sau|×/i.test(b.textContent))b.click();
    const style=document.createElement('style');style.textContent='.v2-coach,.v2-origin-layer,.pc-coach,.demo-toolbar{display:none!important} *{animation:none!important;transition:none!important;caret-color:transparent!important}';document.head.append(style);
    hp.teleport(626.5,739.7,0,.34,13);window.__fpClock.step(30);
  });
  await page.waitForFunction(()=>window.__ltstadb.game && (new URLSearchParams(location.search).get('lmproc')==='off'||window.__hp.world.lmProc?.seats?.svd_lachtray?.length),null,{polling:50});
  row.info=await page.evaluate(()=>{const h=window.__hp,gl=h.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return{tier:h.tier,gpu:h.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,touch:navigator.maxTouchPoints,assets:h.player.n1Status?.()};});
  assert.equal(row.info.tier,row.tier);assert.doesNotMatch(row.info.renderer,/SwiftShader|llvmpipe|software/i);assert.match(row.info.renderer,/Metal/);
  await page.waitForFunction(()=>window.__hp.player.n1Status?.().loaded||window.__hp.player.n1Status?.().fallback,null,{timeout:30000,polling:50});
  await page.evaluate(async()=>{
    const {assetsBusy}=await import('/js/assets.js'),clock=window.__fpClock,h=window.__hp;
    clock.freeze();h.world.lmProc?.releaseIdle?.();const start=clock.now();
    do{clock.step(30);await new Promise(r=>setTimeout(r,20));if(clock.now()-start>60000)throw Error('bounded asset warmup');}while(assetsBusy()||h.world.lmProc?.pending);
    document.querySelector('[data-coach="resident.later"]')?.click();
    clock.reset(2000000000);window.__fpDt=1/30;clock.step(120);
    await document.fonts.ready;
  });
  const close=page.locator('#coach-overlay .lean-coach-close');if(await close.isVisible())await close.click({force:true});
  row.warmup=await settleAssets(A);
  log(row,'ready',row.info);return A;
}
export async function sampleView(A,row,label,out) {
  A.control=label;
  if(!['W-top-centre','W-top-column'].includes(label))return snapshot(A,row,label,out);
  await settleAssets(A);await dismissCoach(A);
  await A.page.evaluate(()=>{const q=window.__ltstadb,c=window.__fpClock,dt=window.__fpDt;window.__fpDt=0;c.hold();q.capturePixels=true;c.step(1);window.__fpDt=dt;c.release();});
  // Hold after a completed production frame. Read the saved pre-render camera,
  // never the near/projection restored by the rendered hook.
  await A.page.evaluate(()=>window.__fpClock.freeze());
  const value=await A.page.evaluate(async()=>{
    const h=window.__hp,T=h.THREE,q=window.__ltstadb,camera=h.camera,pre=q.pre;
    if(!pre)throw Error('missing pre-render frame');
    const matches=[];
    for(const[rowIndex,row]of(h.world.lmProc?.seats?.svd_lachtray||[]).entries()){
      const dx=row.b[0]-row.a[0],dz=row.b[1]-row.a[1],length=Math.hypot(dx,dz),slot=Math.round(((pre.pos[0]-row.a[0])*dx+(pre.pos[2]-row.a[1])*dz)/length/row.pitch),f=slot*row.pitch/length;
      if(slot>=0&&slot<=Math.floor((length+1e-8)/row.pitch)&&Math.hypot(pre.pos[0]-row.a[0]-dx*f,pre.pos[2]-row.a[1]-dz*f,pre.pos[1]-(row.y+.42-.86))<.001)matches.push({rowIndex,slot,stand:row.stand,treadY:row.y,yaw:row.yaw});
    }
    if(pre.sit&&matches.length!==1)throw Error('unique accepted-pose descriptor required: '+matches.length);
    const fixture=await(await fetch('/tests/fixtures/ltstada/stadium_osm.json')).json(),pitch=fixture.game_xz.find(w=>w.id===242712123).xz;
    const {camSlabs}=await import('/js/lm/svd_lachtray.js'),slab=camSlabs[0];
    const inside=(ring,x,z)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
    // A private QA camera reconstructed from the recorded frame. Production
    // camera, FOV, pose and aim are never written by the sampler.
    const privateEntropy=fn=>{const random=Math.random;try{Math.random=()=>.5;return fn();}finally{Math.random=random;}};
    const probe=privateEntropy(()=>camera.clone());probe.position.fromArray(pre.eye);probe.matrixWorld.fromArray(pre.world);probe.matrixWorldInverse.copy(probe.matrixWorld).invert();probe.projectionMatrix.fromArray(pre.projection);probe.projectionMatrixInverse.fromArray(pre.inverse);probe.near=pre.near;
    const meshes=[];h.scene.traverse(o=>{if(o.isMesh&&/^lmp_svd_lachtray/.test(o.name))meshes.push(o);});
    if(!meshes.length)throw Error('stadium meshes absent');
    const targets=[...meshes,h.player.group];for(const m of targets)m.updateMatrixWorld(true);
    const hidden=o=>{for(let p=o;p;p=p.parent){if(p===h.player.group&&!pre.localVisible)return true;if(p.visible===false)return true;}return false;};
    const self=o=>{for(let p=o;p;p=p.parent)if(p===h.player.group)return true;return false;};
    const rc=new T.Raycaster(),ndc=new T.Vector2(),grid=[];rc.far=1000;
    let potential=0,clear=0,roofHits=0,hiddenSelfHits=0,opaqueSelfHits=0;
    const origin=probe.position;
    // Memoize the actual posed SkinnedMesh vertex getter for this frozen
    // sample only. Raycaster still tests the original avatar objects, geometry,
    // indices, material sides and full hit stacks. Float64 preserves the exact
    // getter values; five uncached stacks are compared bit-for-bit first.
    const memo=[],vtx=new T.Vector3();
    h.player.group.traverse(m=>{if(!m.isSkinnedMesh)return;const original=m.getVertexPosition,own=Object.hasOwn(m,'getVertexPosition'),n=m.geometry.attributes.position.count,data=new Float64Array(n*3);for(let i=0;i<n;i++){original.call(m,i,vtx);vtx.toArray(data,i*3);}memo.push({m,original,own,data});});
    const signature=hits=>JSON.stringify(hits.map(hit=>({id:hit.object.uuid,face:hit.faceIndex,d:hit.distance,p:hit.point.toArray()})));
    const crossPoints=[[-.8,-.8],[-.8,.8],[0,0],[.8,-.8],[.8,.8]];
    const uncached=crossPoints.map(([x,y])=>{ndc.set(x,y);rc.setFromCamera(ndc,probe);rc.far=1000;return signature(rc.intersectObjects(targets,true));});
    let hiddenSelfCrossCheck;
    try{
      for(const entry of memo)entry.m.getVertexPosition=(i,out)=>out.fromArray(entry.data,i*3);
      const cached=crossPoints.map(([x,y])=>{ndc.set(x,y);rc.setFromCamera(ndc,probe);rc.far=1000;return signature(rc.intersectObjects(targets,true));});
      hiddenSelfCrossCheck={rays:5,exact:cached.every((value,i)=>value===uncached[i]),uncached,cached};
      if(!hiddenSelfCrossCheck.exact)throw Error('posed vertex memoization changed a raw hit stack');
    for(let y=0;y<36;y++)for(let x=0;x<64;x++){
      ndc.set((x+.5)/64*2-1,1-(y+.5)/36*2);rc.setFromCamera(ndc,probe);rc.far=1000;
      const raw=rc.intersectObjects(targets,true),hits=raw.filter(hit=>{if(self(hit.object)&&hidden(hit.object)){hiddenSelfHits++;return false;}return true;});
      const dir=rc.ray.direction,s=(2-origin.y)/dir.y,possible=s>0&&s<1000&&inside(pitch,origin.x+dir.x*s,origin.z+dir.z*s),first=hits[0];
      const pass=possible&&(!first||first.distance>=s-.001);
      if(possible)potential++;if(pass)clear++;
      if(first&&self(first.object))opaqueSelfHits++;
      if(first&&inside(slab.ring,first.point.x,first.point.z)&&first.point.y>=slab.y0-.05&&first.point.y<=slab.y1+.05)roofHits++;
      grid.push({x,y,s,possible,clear:pass,dir:dir.toArray(),effective:hits.map(hit=>({mesh:hit.object.name,face:hit.faceIndex,distance:hit.distance})),hits:raw.map(hit=>({mesh:hit.object.name,face:hit.faceIndex,distance:hit.distance,point:hit.point.toArray(),self:self(hit.object),hiddenSelf:self(hit.object)&&hidden(hit.object),visibilityAncestry:(()=>{const a=[];for(let p=hit.object;p;p=p.parent)a.push({name:p.name,type:p.type,visible:p===h.player.group?pre.localVisible:p.visible});return a;})()}))});
    }
    }finally{for(const entry of memo){if(entry.own)entry.m.getVertexPosition=entry.original;else delete entry.m.getVertexPosition;}}
    // One enclosing sphere covers every near-plane corner throughout the
    // entire bounded look range, including every sweep between grid samples.
    const radius=pre.near*Math.sqrt(1+Math.tan(pre.fov*Math.PI/360)**2*(1+pre.aspect**2));
    const tri=new T.Triangle(),closest=new T.Vector3();let minDistance=Infinity,nearest=null;
    for(const m of meshes){const g=m.geometry,p=g.attributes.position,index=g.index;
      for(let i=0;i<(index?.count??p.count);i+=3){
        tri.a.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(m.matrixWorld);
        tri.b.fromBufferAttribute(p,index?index.getX(i+1):i+1).applyMatrix4(m.matrixWorld);
        tri.c.fromBufferAttribute(p,index?index.getX(i+2):i+2).applyMatrix4(m.matrixWorld);
        const d=tri.closestPointToPoint(origin,closest).distanceTo(origin);
        if(d<minDistance){minDistance=d;nearest={mesh:m.name,face:i/3,point:closest.toArray()};}
      }
    }
    const bufferHashes=[];
    const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a.buffer,a.byteOffset,a.byteLength))),b=>b.toString(16).padStart(2,'0')).join('');
    for(const m of meshes){const attrs={};for(const [name,a]of Object.entries(m.geometry.attributes))attrs[name]=await hash(a.array);const mat=m.material;bufferHashes.push({mesh:m.name,attributes:attrs,index:m.geometry.index?await hash(m.geometry.index.array):null,material:{type:mat.type,color:mat.color?.toArray(),emissive:mat.emissive?.toArray(),emissiveIntensity:mat.emissiveIntensity,roughness:mat.roughness,metalness:mat.metalness,side:mat.side,opacity:mat.opacity,transparent:mat.transparent,depthWrite:mat.depthWrite,depthTest:mat.depthTest}});}
    const centre=new T.Vector3(727.33,2,627.805).sub(origin).normalize(),aimDeg=centre.angleTo(new T.Vector3().fromArray(pre.direction))*180/Math.PI;
    const {controlUi}=await import('/tools/qa/ltstadfp3/ui.mjs');const ui=controlUi();
    const lookGrid=[];
    for(let yaw=-75;yaw<=75;yaw+=5)for(let pitch=-30;pitch<=30;pitch+=5){
      const centreYaw=Math.atan2(727.33-origin.x,627.805-origin.z),centrePitch=Math.atan2(2-origin.y,Math.hypot(727.33-origin.x,627.805-origin.z));
      const y=centreYaw+yaw*Math.PI/180,p=centrePitch+pitch*Math.PI/180,cp=Math.cos(p),direction=new T.Vector3(Math.sin(y)*cp,Math.sin(p),Math.cos(y)*cp);
      const orientation=privateEntropy(()=>new T.PerspectiveCamera(pre.fov,pre.aspect,pre.near,pre.far));orientation.position.copy(origin);orientation.lookAt(origin.clone().add(direction));orientation.updateMatrixWorld(true);
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>new T.Vector3(x,z,-1).unproject(orientation));
      const maxCornerRadius=Math.max(...corners.map(c=>c.distanceTo(origin)));
      lookGrid.push({yaw,pitch,corners:corners.map(c=>c.toArray()),maxCornerRadius,separation:minDistance-maxCornerRadius,clear:minDistance>maxCornerRadius});
    }
    return{pre,seat:matches[0]||null,hiddenSelfCrossCheck,actualRenderNear:q.actualRenderNear,afterRenderNear:q.afterRenderNear,nearClearance:{radius,minDistance,nearest,clear:minDistance>radius,lookGrid,sweptSeparation:minDistance-radius},bufferHashes,potential,clear,clearRatio:potential?clear/potential:0,pitchFrac:clear/2304,roofFrac:roofHits/2304,aimDeg,hiddenSelfHits,opaqueSelfHits,grid,ui,stadiumMeshes:meshes.map(m=>({name:m.name,position:m.matrixWorld.toArray(),vertices:m.geometry.attributes.position.count,triangles:(m.geometry.index?.count??m.geometry.attributes.position.count)/3})),resources:{...h.renderer.info.memory,programs:h.renderer.info.programs.length}};
  });
  value.sceneState=await A.page.evaluate(()=>{const h=window.__hp,rows=[];h.scene.updateMatrixWorld(true);h.scene.traverse(o=>{if(!o.isMesh)return;let visible=true;for(let p=o;p;p=p.parent)if(!p.visible)visible=false;const m=o.material;rows.push({name:o.name,type:o.type,visible,world:o.matrixWorld.toArray(),vertices:o.geometry?.attributes.position?.count,triangles:(o.geometry?.index?.count??o.geometry?.attributes.position?.count)/3,material:Array.isArray(m)?m.map(x=>x.type):{type:m?.type,opacity:m?.opacity,version:m?.version,map:m?.map?{width:m.map.image?.width,height:m.map.image?.height,version:m.map.version}:null},bones:o.skeleton?Array.from(o.skeleton.boneMatrices):undefined});});return{time:window.__fpClock.time,renders:window.__ltstadb.renders,meshes:rows};});
  value.label=label;row.views.push(value);
  const dir=path.join(out,row.phase);fs.mkdirSync(dir,{recursive:true});const prefix=`T${row.tier}-${row.profile}-${label}`;
  const png=await A.page.screenshot({path:path.join(dir,prefix+'.png')});value.pngSha256=createHash('sha256').update(png).digest('hex');
  fs.writeFileSync(path.join(dir,prefix+'.json'),JSON.stringify(value));
  log(row,'view',{label,pitchFrac:value.pitchFrac,clearRatio:value.clearRatio,aimDeg:value.aimDeg,eye:value.pre.eye,near:value.pre.near});
  return value;
}
export async function snapshot(A,row,label,out){
  A.control=label;
  if(!label.endsWith('-first')){await settleAssets(A);await dismissCoach(A);await sleep(300);}
  const raw=await A.page.evaluate(first=>{
    const q=window.__ltstadb,c=window.__fpClock;
    if(!first){const dt=window.__fpDt;window.__fpDt=0;c.hold();q.capturePixels=true;const before=q.renders;for(let i=0;q.renders===before&&i<4;i++)c.step();window.__fpDt=dt;c.release();}
    const p=q.rawPixels;if(!p||p.render!==q.renders)throw Error('native pixels must come from this production rendered frame');
    let binary='';for(let i=0;i<p.data.length;i+=32768)binary+=String.fromCharCode(...p.data.subarray(i,i+32768));return{width:p.width,height:p.height,base64:btoa(binary),render:p.render,framebuffer:p.framebuffer,nonblack:p.nonblack,previousReadWasDefault:p.previousReadWasDefault};
  },label.endsWith('-first'));
  const value=await A.page.evaluate(async()=>{
    const h=window.__hp,q=window.__ltstadb,scalars=o=>Object.fromEntries(Object.entries(o||{}).filter(([,v])=>v===null||['number','string','boolean'].includes(typeof v)));
    const state={...scalars(h.pState),pos:h.pState.pos.toArray(),mounted:h.pState.mounted?{...scalars(h.pState.mounted),pos:h.pState.mounted.pos?.toArray()}:null,input:scalars(q.input.input)};
    const {controlUi}=await import('/tools/qa/ltstadfp3/ui.mjs');const ui=controlUi();
    return{pre:q.boundaryPre,post:q.boundaryPost,state:q.boundaryState,time:window.__fpClock.time,actualRenderNear:q.actualRenderNear,afterRenderNear:q.afterRenderNear,resources:{...h.renderer.info.memory,programs:h.renderer.info.programs.length},render:q.lastRenderTotals,ui};
  });
  if(label==='W-centre-night')value.pitchBrightness=await pitchBrightness(A);
  value.label=label;value.firstReturn=label.endsWith('-first');value.returnFrames=value.firstReturn?A.returnFrames:null;row.views.push(value);const dir=path.join(out,row.phase);fs.mkdirSync(dir,{recursive:true});const prefix=`T${row.tier}-${row.profile}-${row.context?row.context+'-':''}${label}`;
  const png=await A.page.screenshot({path:path.join(dir,prefix+'.png')});value.pngSha256=createHash('sha256').update(png).digest('hex');
  const rgba=Buffer.from(raw.base64,'base64');fs.writeFileSync(path.join(dir,prefix+'.rgba.gz'),gzipSync(rgba));value.rgbaSha256=createHash('sha256').update(rgba).digest('hex');const scene=rawPng(raw);fs.writeFileSync(path.join(dir,prefix+'-scene.png'),scene);value.scenePngSha256=createHash('sha256').update(scene).digest('hex');value.nativePixels={width:raw.width,height:raw.height,render:raw.render,source:'production-rendered-readPixels',framebuffer:raw.framebuffer,nonblack:raw.nonblack,previousReadWasDefault:raw.previousReadWasDefault,controlFrameIndex:1};
  fs.writeFileSync(path.join(dir,prefix+'.json'),JSON.stringify(value));
  if(['street','W-column-standing','W-mid-standing','pitch-to-W','RB-boom','bench-standing','bench-seated','chess-table','motorbike','aerial','lmproc-off','W-centre-TP-first','W-stand-first'].includes(label)){
    value.counters=await counterWindow(A,value.firstReturn);
    value.counters.inventory=A.settledInventory;
  }
  fs.writeFileSync(path.join(dir,prefix+'.json'),JSON.stringify(value));log(row,'snapshot',{label,near:value.pre.near});return value;
}
async function pitchBrightness(A){
 return A.page.evaluate(async()=>{
  const h=window.__hp,T=h.THREE,q=window.__ltstadb,pre=q.pre,pixels=q.rawPixels;
  if(!pixels||pixels.render!==q.renders)throw Error('night brightness requires current production pixels');
  const fixture=await(await fetch('/tests/fixtures/ltstada/stadium_osm.json')).json(),ring=fixture.game_xz.find(w=>w.id===242712123).xz;
  const inside=(x,z)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
  const probe={isPerspectiveCamera:true,matrixWorld:new T.Matrix4().fromArray(pre.world),projectionMatrixInverse:new T.Matrix4().fromArray(pre.inverse)};
  const meshes=[];h.scene.traverse(m=>{if(m.isMesh&&/^lmp_svd_lachtray/.test(m.name))meshes.push(m);});
  const ray=new T.Raycaster(),ndc=new T.Vector2(),rgb=[],luma=[],linear=[],locations=[];ray.far=1000;
  for(let y=0;y<36;y++)for(let x=0;x<64;x++){
    ndc.set((x+.5)/64*2-1,1-(y+.5)/36*2);ray.setFromCamera(ndc,probe);
    const distance=(2-ray.ray.origin.y)/ray.ray.direction.y,p=ray.ray.at(distance,new T.Vector3());
    if(!(distance>0&&distance<1000&&inside(p.x,p.z)))continue;
    const blocker=ray.intersectObjects(meshes,true)[0];if(blocker&&blocker.distance<distance-.05)continue;
    const px=Math.floor((x+.5)/64*pixels.width),py=Math.floor((1-(y+.5)/36)*pixels.height),at=(py*pixels.width+px)*4;
    const c=Array.from(pixels.data.subarray(at,at+3)),v=c.map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});
    rgb.push(c);luma.push(c[0]*.2126+c[1]*.7152+c[2]*.0722);linear.push(v[0]*.2126+v[1]*.7152+v[2]*.0722);locations.push([px,py]);
  }
  if(!rgb.length)throw Error('night frame has no unoccluded pitch samples');
  const sorted=luma.toSorted((a,b)=>a-b),mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
  return{time:'21:00',method:'64x36 cell-centre rays to OSM pitch at y=2; stadium occluders retained; production gl.readPixels',samples:rgb.length,
    meanRgb:[0,1,2].map(i=>mean(rgb.map(c=>c[i]))),meanLuma255:mean(luma),medianLuma255:sorted[Math.floor(sorted.length/2)],p95Luma255:sorted[Math.ceil(sorted.length*.95)-1],
    meanRelativeLuminance:mean(linear),nearBlackMaxChannel16:rgb.filter(c=>Math.max(...c)<=16).length,locations};
 });
}
async function counterWindow(A,first){
 return A.page.evaluate(async first=>{
  const {inventoryRows}=await import('/tools/qa/ltstadfp3/inventory.mjs');
  const q=window.__ltstadb,c=window.__fpClock,dt=window.__fpDt;window.__fpDt=0;c.hold();
  const initial=q.frameRecord;
  try{c.step(120);q.counted=[];q.counting=true;c.step(120);q.counting=false;const frames=q.counted;
   if(frames.length!==120)throw Error('120 counted renders required '+frames.length);return{warmFrames:120,countedFrames:120,first:first?initial:null,passes:initial.passes,frames,
    provenance:inventoryRows(window.__hp.scene),residency:window.__hp.npc4?.ltstadfp3ReadPending?.()??null};
  }finally{q.counting=false;window.__fpDt=dt;c.release();}
 },first);
}
async function dismissCoach(A){const button=A.page.locator('#coach-overlay .lean-coach-close');if(await button.isVisible())await button.click({force:true});}
// All asynchronous readiness and coach work precedes the actual input. The
// snapshot then consumes that FIRST production boundary without another render.
export async function firstReturn(A,row,label,out,kind='toggle'){
  A.control=label;
  await dismissCoach(A);
  await A.page.evaluate(()=>{const c=window.__fpClock,dt=window.__fpDt;window.__fpDt=0;c.hold();
    try{c.step(120);}
    finally{window.__fpDt=dt;c.release();}});
  await settleAssets(A);
  await A.page.evaluate(()=>{window.__ltstadb.firstStart=window.__ltstadb.renders;});
  if(kind==='stand')await stand(A,1);
  else{await A.page.keyboard.press('KeyC');await A.page.evaluate(()=>{const q=window.__ltstadb;q.capturePixels=true;
    for(let i=0;q.renders===q.firstStart&&i<4;i++)window.__fpClock.step();});}
  A.returnFrames=await A.page.evaluate(()=>window.__ltstadb.renders-window.__ltstadb.firstStart);
  assert.equal(A.returnFrames,1,'FIRST must return on exactly one production render');
  return snapshot(A,row,label,out);
}
export async function lookBeforeReturn(A){
  const {width,height}=A.page.viewportSize(),start={x:width/2,y:height*.4},end={x:start.x+50,y:start.y+20};
  assert.ok(start.x>0&&start.y>0&&end.x<width&&end.y<height,'look drag inside the actual viewport');
  const before=await A.page.evaluate(()=>window.__ltstadb.preRender.quaternion);
  await A.page.mouse.move(start.x,start.y);await A.page.mouse.down();await A.page.mouse.move(end.x,end.y,{steps:5});await A.page.mouse.up();
  const after=await A.page.evaluate(()=>{const c=window.__fpClock,dt=window.__fpDt,held=c.held;window.__fpDt=0;c.hold();
    try{c.step(1);return window.__ltstadb.preRender.quaternion;}
    finally{window.__fpDt=dt;if(!held)c.release();}});
  assert.notDeepEqual(after,before,'look input must change the production FP view before FIRST');
  return{viewport:{width,height},start,end,before,after};
}
export async function sitView(A,row,label,out) {
  await A.page.evaluate(()=>{const q=window.__ltstadb;q.input.releaseKeys();q.input.pressInteract();window.__fpClock.step(30);});
  await A.page.waitForFunction(()=>window.__hp.pState.sit,null,{timeout:10000,polling:50});
  await sleep(700);return sampleView(A,row,label,out);
}
export async function stand(A,frames=30) {
  await A.page.evaluate(frames=>{const q=window.__ltstadb;q.input.releaseKeys();q.input.pressInteract();if(frames===1)q.capturePixels=true;const before=q.renders;window.__fpClock.step(frames);if(frames===1)for(let i=0;q.renders===before&&i<3;i++)window.__fpClock.step();},frames);
  await A.page.waitForFunction(()=>!window.__hp.pState.sit,null,{timeout:10000,polling:50});
}
export async function collect(browser,web,game,{phase,out,tiers=[1,3],profiles=['pc','phone'],measure=false}) {
  const rows=[];
  for(const tier of tiers)for(const profile of profiles){
    const row={phase,tier,profile,historyPath:path.resolve(out,'..','settle-history.jsonl'),log:[],views:[],perf:[],ok:false};rows.push(row);let A;
    try{
      A=await boot(browser,web,game,row);const r=await routes(A);row.routes=r;assert.ok(r.near.slot.columnDistance<=3);
      await sampleView(A,row,'street',out);
      await walk(A,await groundRoute(A,[727.33,627.805],row),row,'gate-to-pitch');
      await walk(A,r.W.up,row,'W-climb-top');await sitView(A,row,'W-top-centre',out);
      {
        await firstReturn(A,row,'W-centre-TP-first',out);
        await A.page.evaluate(()=>window.__fpClock.step(29));await sampleView(A,row,'W-centre-TP',out);
        await A.page.keyboard.press('KeyC');await A.page.evaluate(()=>window.__fpClock.step(30));await sampleView(A,row,'W-centre-FP-return',out);
        await A.page.evaluate(()=>{window.__hp.setTime(21/24);window.__fpClock.step(30);});await sampleView(A,row,'W-centre-night',out);
        await A.page.evaluate(()=>{window.__hp.setTime(.4);window.__fpClock.step(30);});
      }
      await stand(A);await walk(A,r.near.fromCentre,row,'W-top-column');await sitView(A,row,'W-top-column',out);
      await firstReturn(A,row,'W-stand-first',out,'stand');await A.page.evaluate(()=>window.__fpClock.step(29));await sampleView(A,row,'W-column-standing',out);
      await walk(A,[...r.near.toCentre,...r.mid.fromCentre],row,'W-mid-standing');await sampleView(A,row,'W-mid-standing',out);
      await walk(A,[...r.mid.down,[727.33,627.805]],row,'W-down-pitch');await sampleView(A,row,'pitch-to-W',out);
      await walk(A,r.E.up,row,'E-climb');await sitView(A,row,'E-top',out);await stand(A);
      await extraControls(A,row,out);
      const offRow={phase,tier,profile,historyPath:row.historyPath,log:[],views:[],perf:[]};let off;
      try{off=await boot(browser,web,game,offRow,true);await snapshot(off,offRow,'lmproc-off',out);row.views.push(...offRow.views);row.offErrors=offRow.errors;}
      finally{await off?.context.close();}
      row.extraFirst=[];
      for(const context of ['look','relocation']){
        const extra={phase,tier,profile,context,historyPath:row.historyPath,log:[],views:[]};let client;
        try{
          client=await boot(browser,web,game,extra);const route=await routes(client);
          await walk(client,await groundRoute(client,[727.33,627.805],extra),extra,'extra-gate-to-pitch');
          await walk(client,route.W.up,extra,'extra-W-climb');await sitView(client,extra,'extra-W-sit',out);
          let look;
          if(context==='look'){
            look=await lookBeforeReturn(client);
          }else{
            await stand(client);await walk(client,route.near.fromCentre,extra,'extra-relocation');await sitView(client,extra,'extra-W-relocated',out);
          }
          await firstReturn(client,extra,'W-centre-TP-first',out);
          await client.page.keyboard.press('KeyC');await client.page.evaluate(()=>window.__fpClock.step(30));
          await firstReturn(client,extra,'W-stand-first',out,'stand');
          if(client.errors.length)throw Error('extra FIRST native errors');
          row.extraFirst.push({context,look,views:extra.views.filter(v=>v.label.endsWith('-first')),log:extra.log});
        }finally{await client?.context.close();}
      }
      {
        await A.page.evaluate(()=>{window.__hp.teleport(626.5,739.7,0,.34,13);window.__fpClock.step(30);});
        await walk(A,await groundRoute(A,[727.33,627.805],row),row,'exercise-return-pitch');await walk(A,r.E.up,row,'exercise-return-E');
        await exercise(A,row,out);
      }
      row.ok=A.errors.length===0&&!row.offErrors.length;
    }catch(e){row.error=e.stack;console.log('LTSTADFP_FAIL '+e.message);}
    finally{await A?.context.close();fs.writeFileSync(path.join(out,phase+'.json'),JSON.stringify({rows,ok:rows.every(r=>r.ok)},null,2));}
  }
  return rows;
}

export async function collectOwner(browser,web,game,{out,phase='head-owner',tiers=[1,3],profiles=['pc','phone']}){
 const rows=[],manifest=[];fs.mkdirSync(path.join(out,'owner'),{recursive:true});
 for(const tier of tiers)for(const profile of profiles){
  const row={phase,tier,profile,log:[],views:[],ok:false};rows.push(row);let A;
  try{
   A=await boot(browser,web,game,row);const r=await routes(A);
   await walk(A,await groundRoute(A,[727.33,627.805],row),row,'owner-gate-to-pitch');await walk(A,r.W.up,row,'owner-W-climb');
   await sitView(A,row,'W-top-centre',out);
   row.reactive=await A.page.evaluate(()=>{
    const body=document.body,button=document.getElementById('standFirstPerson'),hint=button.querySelector('kbd'),classes=body.className,input=body.getAttribute('data-hud-input'),rows=[];
    try{for(const [mode,layout,lastInput]of [['pc','hud-pc','keyboard'],['late-touch','','touch'],['phone','touch hud-phone','touch'],['touch-laptop','touch touch-pc hud-pc','touch'],['tablet-touch','touch hud-tablet','touch'],['tablet-keyboard','touch hud-tablet','keyboard']]){
      body.className=layout;body.dataset.hudInput=lastInput;if(mode==='late-touch')body.classList.add('touch');
      rows.push({mode,hint:getComputedStyle(hint).display,bottom:getComputedStyle(button).bottom,title:button.title,aria:button.getAttribute('aria-label')});
    }}finally{body.className=classes;if(input===null)body.removeAttribute('data-hud-input');else body.setAttribute('data-hud-input',input);}return rows;
   });
   assert.deepEqual(row.reactive.map(r=>r.hint!=='none'),[true,false,false,true,false,true],'live HUD input/layout key hints');
   await A.page.evaluate(()=>{window.__hp.setTime(21/24);window.__fpClock.step(30);});await sampleView(A,row,'W-centre-night',out);
   await A.page.evaluate(()=>{window.__hp.setTime(.4);window.__fpClock.step(30);});
   await stand(A);await walk(A,r.near.fromCentre,row,'owner-W-column');await sitView(A,row,'W-top-column',out);
   row.ok=!A.errors.length&&row.views.every(v=>v.ui?.hit&&!v.ui.overlaps.length&&v.ui.bounds.width>=44&&v.ui.bounds.height>=44&&v.ui.radius==='999px'&&v.pre.near===.08&&!v.pre.localVisible&&v.ui.hintDisplay===(profile==='phone'?'none':'inline-block'));
   const label=tier===1&&profile==='pc'?'W-top-centre':tier===3&&profile==='phone'?'W-centre-night':'W-top-column';
   const name=`T${tier}-${profile}-${label}`,file=path.join(out,phase,name+'.png');fs.copyFileSync(file,path.join(out,'owner',name+'.png'));
   const view=row.views.find(v=>v.label===label);manifest.push({file:name+'.png',source:file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),info:row.info,ui:view.ui,pitchBrightness:view.pitchBrightness??null});
  }catch(error){row.error=error.stack;console.error('LTSTADFP3_OWNER_FAIL '+error.message);}
  finally{await A?.context.close();fs.writeFileSync(path.join(out,'owner','manifest.json'),JSON.stringify({rows:manifest,checks:rows.map(r=>({tier:r.tier,profile:r.profile,ok:r.ok,error:r.error,reactive:r.reactive}))},null,2));}
 }
 return rows;
}

async function extraControls(A,row,out){
  const aerial=await A.page.evaluate(()=>{const h=window.__hp;h.aerial(727.33,627.805);window.__fpClock.step(120);return{orthographic:h._aerialCam?.isOrthographicCamera===true};});
  const aerialView=await snapshot(A,row,'aerial',out);
  aerial.exited=await A.page.evaluate(()=>{window.__hp.aerialOff();window.__fpClock.step(1);return window.__hp._aerialCam===null;});aerialView.aerial=aerial;fs.writeFileSync(path.join(out,row.phase,`T${row.tier}-${row.profile}-aerial.json`),JSON.stringify(aerialView));
  await A.page.evaluate(async()=>{const h=window.__hp,{BENCHES}=await import('/js/shared/benches.js');const b=BENCHES[10];h.teleport(b.x,b.z,0,.34,13);window.__fpClock.step(120);});
  await snapshot(A,row,'bench-standing',out);
  await A.page.evaluate(()=>{const q=window.__ltstadb,offer=q.hooks.interactions(window.__hp.pState.pos,q.game).find(x=>x.kind==='bench');if(!offer)throw Error('real bench offer');offer.run(q.game);window.__fpClock.step(30);});
  await snapshot(A,row,'bench-seated',out);
  await A.page.evaluate(async()=>{const b=await import('/js/ui/bench.js');b.standUp(window.__ltstadb.game);window.__fpClock.step(30);const h=window.__hp;h.teleport(973.7,1163.97,0,.34,13);window.__fpClock.step(120);});
  await snapshot(A,row,'chess-table',out);
  await A.page.evaluate(()=>{const h=window.__hp,v=h.vehicles.find(v=>v.type==='motorbike');if(!v)throw Error('native motorbike absent');h.teleport(v.pos.x,v.pos.z,0,.34,13);h.mount(v);window.__fpClock.step(120);});
  await snapshot(A,row,'motorbike',out);
  await A.page.evaluate(()=>{const h=window.__hp;h.teleport(626.5,739.7,0,.34,13);window.__fpClock.step(120);});
  const rb=await A.page.evaluate(()=>{const h=window.__hp,fp=h.footprints,g=h.world.rbGrid;if(!g)return null;for(let z=700;z<=800;z+=4)for(let x=550;x<=750;x+=4){if(g.at(x,z)>=0)continue;for(let yaw=-Math.PI;yaw<Math.PI;yaw+=Math.PI/8){const cp=Math.cos(.34),sx=Math.sin(yaw)*cp,sz=Math.cos(yaw)*cp,d=fp.boom(x,4.2,z,sx,Math.sin(.34),sz,13);const rb=g.at(x+sx*(d+1),z+sz*(d+1));if(d>1&&d<10&&rb>=0)return{x,z,yaw,d,rb};}}return null;});
  if(rb){await A.page.evaluate(rb=>{window.__hp.teleport(rb.x,rb.z,rb.yaw,.34,13);window.__fpClock.step(120);},rb);row.rbBoom=rb;await snapshot(A,row,'RB-boom',out);}
  else{row.rbBoom={error:'no short RB boom at gate'};}
}

async function listenerCensus(A){
 const session=await A.context.newCDPSession(A.page),result={};
 try{for(const name of ['window','document']){const object=await session.send('Runtime.evaluate',{expression:name});const {listeners}=await session.send('DOMDebugger.getEventListeners',{objectId:object.result.objectId});result[name]=listeners.map(l=>[l.type,l.useCapture,l.passive,l.once].join(':')).sort();}
  result.dom=await A.page.evaluate(()=>document.getElementsByTagName('*').length);result.hooks=await A.page.evaluate(()=>window.__ltstadfp3ReadHooks());return result;
 }finally{await session.detach();}
}
async function anatomy(A,row,gender,out){
 const result=await A.page.evaluate(()=>{
  const h=window.__hp,T=h.THREE,rig=h.player,root=rig.group.children.find(c=>c.name.startsWith('N1_'));
  if(!root)throw Error('native N1 anatomy requires loaded skin');
  root.updateMatrixWorld(true);const head=root.getObjectByName('Head'),end=root.getObjectByName('head_end');
  const origin=head.getWorldPosition(new T.Vector3()),up=end.getWorldPosition(new T.Vector3()).sub(origin),level=.68*up.length();up.normalize();
  const forward=new T.Vector3(0,0,1).applyQuaternion(rig.group.getWorldQuaternion(new T.Quaternion())),faces=[];
  root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;const g=mesh.geometry,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;mesh.skeleton.update();
   for(let i=0;i<g.attributes.position.count;i++){let weight=0;for(let j=0;j<4;j++)if(/^(Head|head_end|headfront)$/.test(mesh.skeleton.bones[si.array[i*4+j]]?.name||''))weight+=sw.array[i*4+j];if(weight<.8)continue;
    const v=mesh.localToWorld(mesh.applyBoneTransform(i,new T.Vector3().fromBufferAttribute(g.attributes.position,i))).sub(origin);if(Math.abs(v.dot(up)-level)<.02)faces.push(v.dot(forward));
   }});
  if(faces.length<3)throw Error('independent anatomical eye-band vertices absent');faces.sort((a,b)=>a-b);
  const eye=origin.addScaledVector(up,level).addScaledVector(forward,faces[Math.floor(faces.length*.9)]),camera=new T.Vector3().fromArray(window.__ltstadb.pre.eye);
  return{error:eye.distanceTo(camera),anatomicalEye:eye.toArray(),renderedEye:camera.toArray(),faceBandVertices:faces.length,status:rig.n1Status()};
 });
 row.anatomy??=[];row.anatomy.push({gender,...result});fs.writeFileSync(path.join(out,`anatomy-T${row.tier}-${row.profile}.json`),JSON.stringify(row.anatomy));assert.ok(result.error<=.10,'native anatomical eye error '+result.error);
}
async function exercise(A,row,out){
  // E is still seated. Exercise native input and repeated entry/exit with the
  // same accepted local provider, keeping the earlier A4 route identical.
  await sitView(A,row,'E-resit',out);
  await anatomy(A,row,'male',out);
  const geometryCensus=()=>{const h=window.__hp,rows=[];h.scene.traverse(o=>{if(o.geometry)rows.push({name:o.name,uuid:o.geometry.uuid,vertices:o.geometry.attributes.position?.count,visible:o.visible});});return rows;};
  const coldBefore=await A.page.evaluate(()=>({...window.__hp.renderer.info.memory,programs:window.__hp.renderer.info.programs.length,horizon:window.__hp.horizonCity.stats()}));
  const button=A.page.locator('#standFirstPerson');
  if(row.profile==='phone')await button.tap();else await button.click();
  await A.page.evaluate(()=>window.__fpClock.step(30));await sampleView(A,row,'E-button-TP',out);
  if(row.profile==='phone')await button.tap();else await button.click();
  await A.page.evaluate(()=>window.__fpClock.step(30));
  await A.page.evaluate(async()=>{const {setLang}=await import('/js/i18n.js');setLang('en');window.__fpClock.step(2);});
  await sampleView(A,row,'E-button-en',out);
  await A.page.evaluate(async()=>{const {setLang}=await import('/js/i18n.js');setLang('vi');window.__fpClock.step(2);});
  const canvas=A.page.locator('canvas').first(),bounds=await canvas.boundingBox();
  for(const [label,dx,dy]of [['look-left-up',-10000,-10000],['look-right-down',20000,20000]]){
    await A.page.evaluate(({dx,dy})=>{const h=window.__hp,c=h.renderer.domElement;c.dispatchEvent(new PointerEvent('pointerdown',{pointerId:81,pointerType:'touch',clientX:200,clientY:300,button:0,bubbles:true}));window.dispatchEvent(new PointerEvent('pointermove',{pointerId:81,pointerType:'touch',clientX:200+dx,clientY:300+dy,bubbles:true}));window.dispatchEvent(new PointerEvent('pointerup',{pointerId:81,pointerType:'touch',bubbles:true}));window.__fpClock.step(2);},{dx,dy});
    await sampleView(A,row,label,out);
  }
  row.modes=[];
  await A.page.evaluate(()=>{window.__hp.aerial(727.33,627.805);window.__fpClock.step(1);});
  row.modes.push({mode:'aerial-enter',...(await snapshot(A,row,'aerial-suspended',out))});
  await A.page.evaluate(()=>{window.__hp.aerialOff();window.__fpClock.step(1);});
  row.modes.push({mode:'aerial-exit',...(await snapshot(A,row,'aerial-resumed',out))});
  await A.page.evaluate(()=>{window.__cine.free();window.__fpClock.step(1);});
  row.modes.push({mode:'cine-enter',...(await snapshot(A,row,'cine-suspended',out))});
  await A.page.evaluate(()=>{window.__cine.stop();window.__fpClock.step(1);});
  row.modes.push({mode:'cine-exit',...(await snapshot(A,row,'cine-resumed',out))});
  await A.page.evaluate(async()=>{await window.__ltstadb.game.openPhoto();window.__fpClock.step(2);});
  await A.page.waitForFunction(()=>!!window.__ltstadb.game.photoMode,null,{timeout:10000});
  row.modes.push({mode:'photo-enter',...(await snapshot(A,row,'photo-suspended',out))});
  await A.page.keyboard.press('Escape');await A.page.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();window.__fpClock.step(2);});
  await A.page.waitForFunction(()=>!window.__ltstadb.game.photoMode,null,{timeout:10000});
  row.modes.push({mode:'photo-exit',...(await snapshot(A,row,'photo-resumed',out))});
  await A.page.evaluate(async()=>{const h=window.__hp;h.player.setGender('female');await h.player.ready;window.__fpClock.step(3);});
  await anatomy(A,row,'female',out);
  await A.page.evaluate(async()=>{const h=window.__hp;h.player.setGender('male');await h.player.ready;window.__fpClock.step(3);});
  await stand(A);
  await settleAssets(A);
  const beforeGeometry=await A.page.evaluate(geometryCensus);
  const before=await A.page.evaluate(()=>({...window.__hp.renderer.info.memory,programs:window.__hp.renderer.info.programs.length}));
  const listenersBefore=await listenerCensus(A);
  const lifecycle=await A.page.evaluate(()=>{
    const c=window.__fpSeatLifecycle;if(!c)return{ran:false};
    c.dispose();const h=window.__hp,q=window.__ltstadb,poseBytes=[];
    for(let i=0;i<20;i++){
      const stop=c.init(c.ctx),offer=q.hooks.interactions(h.pState.pos,c.ctx).find(x=>x.kind==='stand-seat');
      if(!offer)throw Error('native cycle stand offer '+i);offer.run(c.ctx);window.__fpClock.step(30);
      if(!h.pState.sit||q.pre.localVisible||q.pre.near!==.08)throw Error('native cycle did not activate FP '+i);
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC',bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC',bubbles:true}));window.__fpClock.step(1);if(q.pre.near!==.3)throw Error('cycle TP toggle '+i);
      const stand=q.hooks.interactions(h.pState.pos,c.ctx).find(x=>x.kind==='stand-seat-up');if(!stand)throw Error('cycle stand offer '+i);stand.run(c.ctx);stop();window.__fpClock.step(30);if(!h.player.group.visible||h.camera.near!==.3)throw Error('native cycle restore '+i);
      if(document.getElementById('standFirstPerson'))throw Error('cycle button leaked '+i);poseBytes.push(q.pre);
    }
    c.dispose=c.init(c.ctx);return{ran:true,count:20,poseBytes};
  });
  await settleAssets(A);
  const after=await A.page.evaluate(()=>({...window.__hp.renderer.info.memory,programs:window.__hp.renderer.info.programs.length}));
  const afterGeometry=await A.page.evaluate(geometryCensus),old=new Set(beforeGeometry.map(o=>o.uuid));
  const listenersAfter=await listenerCensus(A);assert.deepEqual(listenersAfter,listenersBefore,'native standing listeners/DOM/hook plateau');
  row.cycles={listenersBefore,listenersAfter,count:lifecycle.count||0,lifecycle,coldBefore,before,after,growth:Object.fromEntries(Object.keys(before).map(k=>[k,after[k]-before[k]])),newGeometry:afterGeometry.filter(o=>!old.has(o.uuid))};
  assert.ok(Object.values(row.cycles.growth).every(n=>n===0),'native cycle resources must restore EXACTLY +0');
  await sampleView(A,row,'E-after-20-cycles',out);log(row,'cycles',row.cycles);
}

export async function settleAssets(A){
 const observed=await A.page.evaluate(async()=>{
  const h=window.__hp,c=window.__fpClock,history=[],dt=window.__fpDt,wasHeld=c.held;
  let previous;
  try{
   const {assetsBusy}=await import('/js/assets.js');
   const {inventoryRows,inventoryKey,inventoryDiff,waitForInventory}=await import('/tools/qa/ltstadfp3/inventory.mjs');
   window.__fpDt=0;c.hold();
   const result=await waitForInventory({now:c.now,requiredSamples:10,minIntervalMs:500,quietMs:4500,timeoutMs:60000,
    advance:async()=>{h.horizonCity?.update(h.camera,h.dayNight.night,.5);c.step(3);await new Promise(r=>setTimeout(r,500));},
    sample:()=>{
      const assets=h.player.n1Status?.(),horizon=h.horizonCity?.stats(),npc=h.npc4?.ltstadfp3ReadPending?.();
      const lmOff=new URLSearchParams(location.search).get('lmproc')==='off',lm=h.world.lmProc;
      if(!assets||typeof assets.loading!=='boolean'||!horizon||!Number.isFinite(horizon.pending)||
        !npc||!Array.isArray(npc.templates)||!Array.isArray(npc.residents)||!Array.isArray(npc.pending)||
        !Array.isArray(npc.deferred)||typeof npc.fetching!=='boolean'||(!lmOff&&!lm)||(lm&&!Number.isFinite(lm.pending)))
        throw Error('missing/invalid required N1/NPC/horizon/landmark inventory observer');
      const resources={...h.renderer.info.memory,programs:h.renderer.info.programs.length};
      if(!['geometries','textures','programs'].every(k=>Number.isFinite(resources[k])))throw Error('invalid resource observer');
      return{resources,provenance:inventoryRows(h.scene),assets,horizon,npc,
        pending:{assets:assetsBusy(),landmarks:lm?.pending??null},landmarks:lm?{pending:lm.pending}:null,lmOff};
    },
    busy:s=>!!(s.pending.assets||s.pending.landmarks||s.assets.loading||s.horizon.pending||s.npc.fetching||s.npc.pending.length),
    onSample:async s=>{
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.key));
      const changes=previous?Object.keys(s.inventory).filter(k=>inventoryKey(previous[k])!==inventoryKey(s.inventory[k])):Object.keys(s.inventory);
      history.push({at:s.at,epochMs:c.wallNow(),intervalMs:s.intervalMs,samples:s.samples,streak:s.consecutive,resets:s.resets,elapsedMs:s.elapsedMs,stableMs:s.stableMs,
        busy:s.busy,pending:s.inventory.pending,hash:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join(''),changedFields:changes,
        identityChanges:changes.length?{provenance:inventoryDiff(previous?.provenance,s.inventory.provenance),
          templates:inventoryDiff(previous?.npc?.templates,s.inventory.npc.templates),residents:inventoryDiff(previous?.npc?.residents,s.inventory.npc.residents),
          full:Object.fromEntries(changes.map(k=>[k,{before:previous?.[k]??null,after:s.inventory[k]}]))}:null});
      previous=s.inventory;
    }});
   return{ok:true,result,history};
  }catch(error){return{ok:false,error:String(error.stack||error),history};}
  finally{window.__fpDt=dt;if(!wasHeld)c.release();}
 });
 if(A.historyPath){fs.mkdirSync(path.dirname(A.historyPath),{recursive:true});
   for(const sample of observed.history)fs.appendFileSync(A.historyPath,JSON.stringify({phase:A.phase,profile:A.profile,tier:A.tier,context:A.firstContext,control:A.control,...sample})+'\n');
   fs.appendFileSync(A.historyPath,JSON.stringify({phase:A.phase,profile:A.profile,tier:A.tier,context:A.firstContext,control:A.control,finished:new Date().toISOString(),
     ok:observed.ok,error:observed.error,result:observed.result?{...observed.result,inventory:undefined}:undefined})+'\n');}
 if(!observed.ok)throw Error(observed.error);
 A.settledInventory=observed.result.inventory;
 return observed.result;
}
export async function collectSmoke(browser,web,game,{out}){
 const rows=[];
 for(const tier of [0,2]){
  const row={phase:'smoke',tier,profile:'pc',log:[],views:[],perf:[],ok:false};rows.push(row);let A;
  try{
   A=await boot(browser,web,game,row);const r=await routes(A);
   await walk(A,await groundRoute(A,[727.33,627.805],row),row,'smoke-gate-to-pitch');await walk(A,r.W.up,row,'smoke-W-climb');await sitView(A,row,'smoke-W-top',out);await stand(A);
   for(const name of ['NW','SE']){
    await A.page.evaluate(()=>{window.__hp.teleport(626.5,739.7,0,.34,13);window.__fpClock.step(30);});
    const target=r[name].up[0];await walk(A,await groundRoute(A,target,row),row,name+'-ground');await walk(A,r[name].up,row,name+'-climb');
    await sitView(A,row,name+'-seated',out);await stand(A);
   }
   row.ok=!A.errors.length&&row.views.every(v=>v.pre.near===.08&&!v.pre.localVisible);
  }catch(e){row.error=e.stack;console.error('LTSTADFP_SMOKE_FAIL '+e.message);}
  finally{await A?.context.close();fs.writeFileSync(path.join(out,'smoke.json'),JSON.stringify({rows,ok:rows.every(r=>r.ok)},null,2));}
 }
 return rows;
}
