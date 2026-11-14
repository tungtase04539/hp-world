// Real input walking/climbing routes retained from the supplied FUF live.mjs.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function log(row,step,data={}){row.log.push({step,...data});console.log('LTSTADFP '+row.phase+' T'+row.tier+' '+row.profile+' '+step);}
async function walk(client,points,row,label){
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
async function groundRoute(client,target,row){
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
async function routes(A){return A.page.evaluate(async()=>{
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
  let time=0,id=0,pending=0,manual=false;const queue=new Map();
  Object.defineProperty(performance,'now',{value:()=>time,configurable:true});
  const pump=()=>{pending=0;time+=1000/30;const batch=[...queue.values()];queue.clear();for(const fn of batch)fn(time);if(!manual&&queue.size&&!pending)pending=raf(pump);};
  window.requestAnimationFrame=fn=>{queue.set(++id,fn);if(!manual&&!pending)pending=raf(pump);return id;};
  window.cancelAnimationFrame=k=>queue.delete(k);
  window.__fpClock={now,reset(value=1000000000){time=value;},freeze(){manual=true;if(pending)caf(pending);pending=0;},resume(){manual=false;if(queue.size&&!pending)pending=raf(pump);},step(n=1){manual=true;if(pending)caf(pending);pending=0;for(let i=0;i<n;i++)pump();},get time(){return time;}};
}
async function boot(browser,web,game,row,off=false) {
  const phone=row.profile==='phone';
  log(row,'boot-start');
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1920,height:1080},deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block',...(phone?{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'}:{})});
  await context.addInitScript(initClocks);
  const page=await context.newPage();page.setDefaultTimeout(120000);
  const A={context,page,errors:[],http:[]};row.errors=A.errors;row.http=A.http;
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
    window.__fpClock.reset();
    window.__ltstadb={input,hooks,game:null,pre:null};
    const q=window.__ltstadb;
    hooks.on('rendered',()=>{q.afterRenderNear=hp.camera.near;});
    hp.scene.traverse(o=>{if(o.isMesh&&/^lmp_svd_lachtray/.test(o.name)){const before=o.onBeforeRender;o.onBeforeRender=function(r,scene,c,...args){if(c===hp.camera)q.actualRenderNear=c.near;return before.call(this,r,scene,c,...args);};}});
    hooks.on('frame',(_dt,_t,game)=>{q.game=game;const c=hp.camera,p=hp.pState;c.updateMatrixWorld(true);q.pre={pos:p.pos.toArray(),yaw:p.yaw,sit:p.sit,mounted:p.mounted?.type??null,near:c.near,far:c.far,fov:c.fov,aspect:c.aspect,eye:c.position.toArray(),direction:c.getWorldDirection(new hp.THREE.Vector3()).toArray(),world:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),inverse:c.projectionMatrixInverse.toArray(),cam:{...game.cam},localVisible:hp.player.group.visible};});
    for(const id of ['dialogue','toast','banner']){const e=document.getElementById(id);if(e)e.style.display='none';}
    for(const b of document.querySelectorAll('#resident-coach button'))if(/sau|×/i.test(b.textContent))b.click();
    const style=document.createElement('style');style.textContent='.v2-coach,.v2-origin-layer,.pc-coach,.demo-toolbar{display:none!important}';document.head.append(style);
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
  });
  log(row,'ready',row.info);return A;
}
async function sampleView(A,row,label,out) {
  // Hold after a completed production frame. Read the saved pre-render camera,
  // never the near/projection restored by the rendered hook.
  await A.page.evaluate(()=>window.__fpClock.freeze());
  const value=await A.page.evaluate(async()=>{
    const h=window.__hp,T=h.THREE,q=window.__ltstadb,camera=h.camera,pre=q.pre;
    if(!pre)throw Error('missing pre-render frame');
    const fixture=await(await fetch('/tests/fixtures/ltstada/stadium_osm.json')).json(),pitch=fixture.game_xz.find(w=>w.id===242712123).xz;
    const {camSlabs}=await import('/js/lm/svd_lachtray.js'),slab=camSlabs[0];
    const inside=(ring,x,z)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
    // A private QA camera reconstructed from the recorded frame. Production
    // camera, FOV, pose and aim are never written by the sampler.
    const probe=camera.clone();probe.position.fromArray(pre.eye);probe.matrixWorld.fromArray(pre.world);probe.matrixWorldInverse.copy(probe.matrixWorld).invert();probe.projectionMatrix.fromArray(pre.projection);probe.projectionMatrixInverse.fromArray(pre.inverse);probe.near=pre.near;
    const meshes=[];h.scene.traverse(o=>{if(o.isMesh&&/^lmp_svd_lachtray/.test(o.name))meshes.push(o);});
    if(!meshes.length)throw Error('stadium meshes absent');
    const targets=[...meshes,h.player.group];for(const m of targets)m.updateMatrixWorld(true);
    const hidden=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return true;return false;};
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
      grid.push({x,y,s,possible,clear:pass,dir:dir.toArray(),hits:raw.map(hit=>({mesh:hit.object.name,face:hit.faceIndex,distance:hit.distance,point:hit.point.toArray(),self:self(hit.object),hiddenSelf:self(hit.object)&&hidden(hit.object)}))});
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
    const button=document.getElementById('standFirstPerson');let ui=null;
    if(button){const r=button.getBoundingClientRect(),style=getComputedStyle(button);const channels=c=>c.match(/[\d.]+/g).slice(0,3).map(Number),lum=c=>channels(c).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);const l1=lum(style.color),l2=lum(style.backgroundColor);const contrast=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);ui={contrast,label:button.getAttribute('aria-label'),pressed:button.getAttribute('aria-pressed'),hidden:button.hidden,bounds:{x:r.x,y:r.y,width:r.width,height:r.height},color:style.color,background:style.backgroundColor};}
    return{pre,hiddenSelfCrossCheck,actualRenderNear:q.actualRenderNear,afterRenderNear:q.afterRenderNear,nearClearance:{radius,minDistance,nearest,clear:minDistance>radius},bufferHashes,potential,clear,clearRatio:potential?clear/potential:0,pitchFrac:clear/2304,roofFrac:roofHits/2304,aimDeg,hiddenSelfHits,opaqueSelfHits,grid,ui,stadiumMeshes:meshes.map(m=>({name:m.name,position:m.matrixWorld.toArray(),vertices:m.geometry.attributes.position.count,triangles:(m.geometry.index?.count??m.geometry.attributes.position.count)/3})),resources:{...h.renderer.info.memory,programs:h.renderer.info.programs.length}};
  });
  value.label=label;row.views.push(value);
  const dir=path.join(out,row.phase);fs.mkdirSync(dir,{recursive:true});const prefix=`T${row.tier}-${row.profile}-${label}`;
  fs.writeFileSync(path.join(dir,prefix+'.json'),JSON.stringify(value));
  const png=await A.page.screenshot({path:path.join(dir,prefix+'.png')});value.pngSha256=createHash('sha256').update(png).digest('hex');
  log(row,'view',{label,pitchFrac:value.pitchFrac,clearRatio:value.clearRatio,aimDeg:value.aimDeg,eye:value.pre.eye,near:value.pre.near});
  return value;
}
async function sitView(A,row,label,out) {
  await A.page.evaluate(()=>{const q=window.__ltstadb;q.input.releaseKeys();q.input.pressInteract();window.__fpClock.step(30);});
  await A.page.waitForFunction(()=>window.__hp.pState.sit,null,{timeout:10000,polling:50});
  await sleep(700);return sampleView(A,row,label,out);
}
async function stand(A) {
  await A.page.evaluate(()=>{window.__ltstadb.input.releaseKeys();window.__ltstadb.input.pressInteract();window.__fpClock.step(30);});
  await A.page.waitForFunction(()=>!window.__hp.pState.sit,null,{timeout:10000,polling:50});
}
async function perf(A,row,label) {
  const result=await A.page.evaluate(async()=>{
    const h=window.__hp,q=window.__ltstadb,clock=window.__fpClock;
    clock.freeze();
    const frame=[],camera=[],calls=[],triangles=[],resources=[];let cameraStart=0;
    const off1=q.hooks.on('camera',()=>{cameraStart=clock.now();});
    const off2=q.hooks.on('frame',()=>{camera.push(clock.now()-cameraStart);});
    clock.step(120);camera.length=0;
    for(let i=0;i<600;i++){
      const t=clock.now();clock.step();frame.push(clock.now()-t);
      calls.push(h.renderer.info.render.calls);triangles.push(h.renderer.info.render.triangles);
      resources.push({...h.renderer.info.memory,programs:h.renderer.info.programs.length});
      if(i%30===29)await new Promise(r=>setTimeout(r,0));
    }
    off1();off2();
    const percentile=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.ceil(p*a.length)-1];
    return{frame,camera,calls,triangles,resources,p50:percentile(frame,.5),p95:percentile(frame,.95),cameraP95:percentile(camera,.95)};
  });
  result.label=label;row.perf.push(result);log(row,'perf',{label,p95:result.p95,cameraP95:result.cameraP95});
}
export async function collect(browser,web,game,{phase,out,tiers=[1,3]}) {
  const rows=[];
  for(const tier of tiers)for(const profile of ['pc','phone']){
    const row={phase,tier,profile,log:[],views:[],perf:[],ok:false};rows.push(row);let A;
    try{
      A=await boot(browser,web,game,row);const r=await routes(A);row.routes=r;assert.ok(r.near.slot.columnDistance<=3);
      await sampleView(A,row,'street',out);
      for(let repeat=0;repeat<3;repeat++)await perf(A,row,'street-'+repeat);
      await walk(A,await groundRoute(A,[727.33,627.805],row),row,'gate-to-pitch');
      await walk(A,r.W.up,row,'W-climb-top');await sitView(A,row,'W-top-centre',out);
      for(let repeat=0;repeat<3;repeat++)await perf(A,row,'W-centre-'+repeat);
      {
        await A.page.keyboard.press('KeyC');await A.page.evaluate(()=>window.__fpClock.step(30));await sampleView(A,row,'W-centre-TP',out);
        await A.page.keyboard.press('KeyC');await A.page.evaluate(()=>window.__fpClock.step(30));await sampleView(A,row,'W-centre-FP-return',out);
        await A.page.evaluate(()=>{window.__hp.setTime(21/24);window.__fpClock.step(30);});await sampleView(A,row,'W-centre-night',out);
        await A.page.evaluate(()=>{window.__hp.setTime(.4);window.__fpClock.step(30);});
      }
      await stand(A);await walk(A,r.near.fromCentre,row,'W-top-column');await sitView(A,row,'W-top-column',out);
      for(let repeat=0;repeat<3;repeat++)await perf(A,row,'W-column-'+repeat);
      await stand(A);await sampleView(A,row,'W-column-standing',out);
      await walk(A,[...r.near.toCentre,...r.mid.fromCentre],row,'W-mid-standing');await sampleView(A,row,'W-mid-standing',out);
      await walk(A,[...r.mid.down,[727.33,627.805]],row,'W-down-pitch');await sampleView(A,row,'pitch-to-W',out);
      await walk(A,r.E.up,row,'E-climb');await sitView(A,row,'E-top',out);await stand(A);
      if(phase==='head')await exercise(A,row,out);
      row.ok=A.errors.length===0;
    }catch(e){row.error=e.stack;console.log('LTSTADFP_FAIL '+e.message);}
    finally{await A?.context.close();fs.writeFileSync(path.join(out,phase+'.json'),JSON.stringify({rows,ok:rows.every(r=>r.ok)},null,2));}
  }
  return rows;
}

async function exercise(A,row,out){
  // E is still seated. Exercise native input and repeated entry/exit with the
  // same accepted local provider, keeping the earlier A4 route identical.
  await sitView(A,row,'E-resit',out);
  const before=await A.page.evaluate(()=>({...window.__hp.renderer.info.memory,programs:window.__hp.renderer.info.programs.length}));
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
  for(let i=0;i<20;i++){await stand(A);await A.page.evaluate(()=>{window.__ltstadb.input.pressInteract();window.__fpClock.step(30);});}
  const after=await A.page.evaluate(()=>({...window.__hp.renderer.info.memory,programs:window.__hp.renderer.info.programs.length}));
  row.cycles={count:20,before,after,growth:Object.fromEntries(Object.keys(before).map(k=>[k,after[k]-before[k]]))};
  await sampleView(A,row,'E-after-20-cycles',out);log(row,'cycles',row.cycles);
}
