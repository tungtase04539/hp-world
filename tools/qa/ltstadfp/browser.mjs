// Routes retained from the attached LTSTADbFUF live/phone evidence.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function log(row,step,data={}){row.log.push({step,...data});console.log('LTSTADFP '+row.tier+' '+row.profile+' '+step);}
export async function walk(client,points,row,label){
 await client.page.bringToFront();
 const result=await client.page.evaluate(async({points,label})=>{
  const hp=window.__hp,qa=window.__ltstadb,input=qa.input.input;qa.camera=null;
  return new Promise((resolve,reject)=>{
   let index=0,bestDistance=Infinity,lastProgress=performance.now(),frames=0;const started=performance.now(),trace=[];
   const timeout=setTimeout(()=>finish(Error('walk timeout '+label+' '+JSON.stringify({index,frames,pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z}}))),240000);
   function finish(error){clearTimeout(timeout);off();input.forward=0;input.right=0;if(error)reject(error);else resolve({label,frames,ms:performance.now()-started,trace,pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z}});}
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
export async function facePitch(A){
 await A.page.evaluate(()=>{
  const hp=window.__hp,c=window.__ltstadb.game.cam,p=hp.pState.pos,yaw=Math.atan2(p.x-727.33,p.z-627.805);
  const delta=Math.atan2(Math.sin(yaw-c.yaw),Math.cos(yaw-c.yaw)),canvas=hp.renderer.domElement;
  canvas.dispatchEvent(new PointerEvent('pointerdown',{pointerId:71,clientX:900,clientY:500,buttons:1,bubbles:true}));
  window.dispatchEvent(new PointerEvent('pointermove',{pointerId:71,clientX:900-delta/.0052,clientY:500,buttons:1,bubbles:true}));
  window.dispatchEvent(new PointerEvent('pointerup',{pointerId:71,clientX:900-delta/.0052,clientY:500,bubbles:true}));
 });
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
 return result;
});}
export async function openClient({browser,web,game,tier,profile,off=false}){
 const phone=profile==='phone';
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1920,height:1080},hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?3:1,serviceWorkers:'block',...(phone?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'}:{})});
 await context.addInitScript(()=>{let state=0x5a17;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};localStorage.setItem('hp3d.coach.enabled','off');});
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push({type:'pageerror',message:e.message.slice(0,300)}));
 page.on('console',m=>{if(m.type()==='error')errors.push({type:'console',message:m.text().replace(/https?:\/\/[^\s]+/g,'URL').slice(0,300)});});
 await page.route('**/*',async route=>{const u=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();const rel=u.pathname.match(/\/(assets(?:_lite)?\/.*)$/)?.[1];if(rel)return route.fulfill({response:await page.request.get(`http://127.0.0.1:${web.port}/${rel}`)});return route.abort('blockedbyclient');});
 await page.goto(`http://127.0.0.1:${web.port}/index.html?qa=1&qaTier=${tier}&assetsrc=pages&traffic=off&perfstatic=1&timefreeze=1${off?'&lmproc=off':''}&server=${encodeURIComponent(game.game)}`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.world&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
 await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();[...document.querySelectorAll('button')].find(b=>/Vẫn chơi màn hình dọc/.test(b.textContent))?.click();const solo=document.querySelector('#mpSolo');if(solo&&!solo.disabled&&solo.offsetWidth)solo.click();else document.querySelector('#startBtn').click();});
 await page.waitForFunction(()=>document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:120000});
 await page.evaluate(async()=>{
  const hp=window.__hp;hp.teleport(626.5,739.7,0,.34,13);hp.pinQuality(true);hp.traffic.setEnabled(false);hp.weather?.force('clear',true);hp.setTime(.4);
  const input=await import('/js/input.js'),hooks=await import('/js/gamehooks.js');window.__ltstadb={input,hooks,game:null};hooks.on('frame',(_dt,_t,game)=>window.__ltstadb.game=game);
  const T=hp.THREE;T.Timer.prototype.getDelta=function(){return 1/30;};
  const style=document.createElement('style');style.textContent='.v2-coach,.v2-origin-layer,.pc-coach,.demo-toolbar{display:none!important}';document.head.append(style);
  for(const id of ['titleScreen','dialogue','toast','banner']){const e=document.getElementById(id);if(e)e.style.display='none';}
 });
 await page.waitForFunction(()=>window.__ltstadb.game,null,{timeout:30000});
 const info=await page.evaluate(()=>{const h=window.__hp,gl=h.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return{tier:h.tier,gpu:h.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,n1:h.player.n1Status?.()};});
 assert.equal(info.tier,tier);assert.match(info.renderer,/Metal/);assert.doesNotMatch(info.renderer,/SwiftShader|llvmpipe|software/i);
 return{context,page,errors,info};
}
export async function sampleView(A,row,label,out){
 const value=await A.page.evaluate(async()=>{
  const hp=window.__hp,T=hp.THREE,qa=window.__ltstadb;
  const fixture=await(await fetch('/tests/fixtures/ltstada/stadium_osm.json')).json(),pitch=fixture.game_xz.find(w=>w.id===242712123).xz;
  const{camSlabs}=await import('/js/lm/svd_lachtray.js');
  return new Promise(resolve=>{const off=qa.hooks.on('frame',()=>{off();
   const camera=hp.camera,c=qa.game.cam,origin=camera.position,meshes=[];hp.scene.traverse(o=>{if(o.isMesh&&/^lmp_svd_lachtray/.test(o.name))meshes.push(o);});
   if(!meshes.length)throw Error('actual stadium meshes absent');camera.updateMatrixWorld(true);hp.player.group.updateMatrixWorld(true);for(const m of meshes)m.updateMatrixWorld(true);
   const inside=(ring,x,z)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
   const self=o=>{while(o&&o!==hp.player.group)o=o.parent;return!!o;};
   const ancestry=o=>{const a=[];while(o){a.push({name:o.name,id:o.id,visible:o.visible,layers:o.layers.mask});o=o.parent;}return a;};
   const rendered=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return camera.layers.test(o.layers);};
   const rc=new T.Raycaster(),ndc=new T.Vector2(),grid=[];let pitchHits=0,roofHits=0,hiddenSelfHits=0;
   const targets=[...meshes,hp.player.group];
   for(let y=0;y<36;y++)for(let x=0;x<64;x++){
    ndc.set((x+.5)/64*2-1,1-(y+.5)/36*2);rc.setFromCamera(ndc,camera);rc.far=1000;
    const raw=rc.intersectObjects(targets,true),effective=raw.filter(hit=>!self(hit.object)||rendered(hit.object)),first=effective[0],dir=rc.ray.direction,s=(2-origin.y)/dir.y;
    hiddenSelfHits+=raw.length-effective.length;
    const clear=s>0&&s<1000&&inside(pitch,origin.x+dir.x*s,origin.z+dir.z*s)&&(!first||first.distance>=s-.001);
    const roof=!!first&&camSlabs.some(slab=>inside(slab.ring,first.point.x,first.point.z)&&first.point.y>=slab.y0-.05&&first.point.y<=slab.y1+.05);
    if(clear)pitchHits++;if(roof)roofHits++;
    const item=hit=>({distance:hit.distance,point:hit.point.toArray(),object:hit.object.name,id:hit.object.id,faceIndex:hit.faceIndex,self:self(hit.object),ancestry:ancestry(hit.object)});
    grid.push({x,y,s,pitchClear:clear,roof,raw:raw.map(item),effective:effective.map(item)});
   }
   // A ball enclosing every eye-to-near-corner segment and near rectangle
   // gives a conservative swept proof for the entire bounded look range.
   const halfH=camera.near*Math.tan(camera.fov*Math.PI/360),halfW=halfH*camera.aspect;
   const sweptRadius=Math.hypot(camera.near,halfH,halfW),triangle=new T.Triangle(),closest=new T.Vector3();
   let minTriangleDistance=Infinity,triangleCount=0,nearest=null;
   for(const mesh of meshes){const geometry=mesh.geometry,p=geometry.attributes.position,index=geometry.index,n=index?index.count:p.count;
    for(let i=0;i<n;i+=3){for(const[v,k]of [[triangle.a,0],[triangle.b,1],[triangle.c,2]])v.fromBufferAttribute(p,index?index.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld);
     triangle.closestPointToPoint(origin,closest);const d=closest.distanceTo(origin);triangleCount++;if(d<minTriangleDistance){minTriangleDistance=d;nearest={mesh:mesh.name,face:i/3,point:closest.toArray()};}
    }
   }
   const lookGrid=[];for(let yaw=-75;yaw<=75;yaw+=5)for(let pitch=-30;pitch<=30;pitch+=5)lookGrid.push({yaw,pitch,cornerRadius:sweptRadius});
   const clearance={method:'all actual stadium triangles vs sphere enclosing every near rectangle and eye-corner segment, all orientations; inclusive 5-degree endpoint/grid sweep',triangleCount,minTriangleDistance,sweptRadius,margin:minTriangleDistance-sweptRadius,nearest,lookGrid,gridRectangles:lookGrid.length,gridEyeCornerSegments:4*lookGrid.length,entireRangeClear:triangleCount>0&&Number.isFinite(minTriangleDistance)&&minTriangleDistance>sweptRadius+.001};
   const g=hp.player.group,head=g.getObjectByName('Head')||hp.player.head,eye=head?head.getWorldPosition(new T.Vector3()).toArray():null;
   resolve({tier:hp.tier,gpu:hp.gpu,pitchHits,pitchFrac:pitchHits/2304,roofHits,roofFrac:roofHits/2304,hiddenSelfHits,grid,eyeBone:eye,near:camera.near,fov:camera.fov,aspect:camera.aspect,far:camera.far,cam:{yaw:c.yaw,pitch:c.pitch,dist:c.dist,cur:c.cur},camera:camera.position.toArray(),matrixWorld:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),projectionInverse:camera.projectionMatrixInverse.toArray(),clearance,pos:hp.pState.pos.toArray(),yaw:hp.pState.yaw,sit:hp.pState.sit,rig:g.children.map(o=>({name:o.name,id:o.id,visible:o.visible})),viewport:[innerWidth,innerHeight],dpr:devicePixelRatio});
  });});
 });
 value.matrixSha256=createHash('sha256').update(JSON.stringify(value.matrixWorld)).digest('hex');
 value.projectionSha256=createHash('sha256').update(JSON.stringify({near:value.near,p:value.projection,i:value.projectionInverse})).digest('hex');
 value.stateSha256=createHash('sha256').update(JSON.stringify({pos:value.pos,yaw:value.yaw,sit:value.sit,cam:value.cam})).digest('hex');
 value.nativeHiddenSelf=await A.page.evaluate(()=>new Promise(resolve=>{
  const h=window.__hp,q=window.__ltstadb,objects=[];let localDraws=0,stadiumDraws=0;
  h.player.group.traverse(o=>{if(o.isMesh)objects.push([o,o.onBeforeRender,true]);});h.scene.traverse(o=>{if(o.isMesh&&/^lmp_svd_lachtray/.test(o.name))objects.push([o,o.onBeforeRender,false]);});
  for(const[o,before,self]of objects)o.onBeforeRender=function(...args){if(self)localDraws++;else stadiumDraws++;return before.apply(this,args);};
  const off=q.hooks.on('rendered',()=>{off();for(const[o,before]of objects)o.onBeforeRender=before;resolve({localDraws,stadiumDraws,localGroupVisible:h.player.group.visible,method:'native renderer onBeforeRender draw submissions, original callbacks restored'});});
 }));
 const dir=path.join(out,row.phase);fs.mkdirSync(dir,{recursive:true});
 const name=`T${row.tier}-${row.profile}-${label}`,png=path.join(dir,name+'.png');await A.page.screenshot({path:png});
 value.png=png;value.pngSha256=createHash('sha256').update(fs.readFileSync(png)).digest('hex');value.label=label;value.profile=row.profile;
 fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(value,null,2)+'\n');
 const summary={...value};delete summary.grid;row.views.push(summary);console.log('VIEW '+name+' pitch='+value.pitchHits+'/2304 near='+value.near);return value;
}
export async function settle(A,n=90){await A.page.evaluate(n=>new Promise(resolve=>{let i=0;const off=window.__ltstadb.hooks.on('rendered',()=>{if(++i>=n){off();resolve();}});}),n);}
export async function performanceSamples(A){return A.page.evaluate(()=>new Promise(resolve=>{
 const q=window.__ltstadb,h=window.__hp;let n=-120,stamp=0,frameStamp=0;const samples=[];
 const render=h.renderer.render;let calls=0,tris=0;
 h.renderer.render=function(...args){const t=performance.now();const result=render.apply(this,args);calls+=this.info.render.calls;tris+=this.info.render.triangles;return result;};
 const offCamera=q.hooks.on('camera',()=>{stamp=performance.now();});
 const offFrame=q.hooks.on('frame',()=>{frameStamp=performance.now();calls=0;tris=0;});
 const off=q.hooks.on('rendered',()=>{if(n++>=0)samples.push({frameMs:performance.now()-frameStamp,cameraToFrameMs:frameStamp-stamp,calls,tris,geometries:h.renderer.info.memory.geometries,textures:h.renderer.info.memory.textures,programs:h.renderer.info.programs.length});if(n>=600){off();offFrame();offCamera();h.renderer.render=render;resolve(samples);}});
}));}
