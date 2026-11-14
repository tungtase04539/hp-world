// Real input route adapted from the supplied FUF live and owner-phone evidence.
let browser,web,game;let log=()=>{};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function configure(value){({browser,web,game,log}=value);}
async function solo(row,off=false){
 const context=await browser.newContext({viewport:row.profile==='phone'?{width:390,height:844}:{width:1920,height:1080},hasTouch:row.profile==='phone',isMobile:row.profile==='phone',userAgent:row.profile==='phone'?'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36':undefined,deviceScaleFactor:row.profile==='phone'?3:1,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().replace(/https?:\/\/[^\s]+/g,'URL').slice(0,250));});
 await page.addInitScript(()=>{let s=0x5a17;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};});
 await page.goto(`http://127.0.0.1:${web.port}/index.html?qa=1&qaTier=${row.tier}&traffic=off&timefreeze=1&perfstatic=1${off?'&lmproc=off':''}&server=${encodeURIComponent(game.game)}`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.world&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
 await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();[...document.querySelectorAll('button')].find(b=>/Vẫn chơi màn hình dọc/.test(b.textContent))?.click();const solo=document.querySelector('#mpSolo');if(solo&&!solo.disabled&&solo.offsetWidth)solo.click();else document.querySelector('#startBtn').click();});
 await page.waitForFunction(()=>document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:120000});
 await page.evaluate(async()=>{
  const hp=window.__hp;hp.THREE.Timer.prototype.getDelta=function(){return window.__ltstadroofFreeze?0:1/30;};hp.teleport(626.5,739.7,0,.34,13);hp.pinQuality(true);hp.traffic.setEnabled(false);hp.weather?.force('clear',true);hp.setTime(.4);
  const input=await import('/js/input.js'),hooks=await import('/js/gamehooks.js');window.__ltstadb={input,hooks,game:null};hooks.on('frame',(_dt,_t,game)=>window.__ltstadb.game=game);
  const style=document.createElement('style');style.textContent='.v2-coach,.v2-origin-layer,.pc-coach,.demo-toolbar{display:none!important}';document.head.append(style);
  for(const id of ['titleScreen','dialogue','toast','banner']){const e=document.getElementById(id);if(e)e.style.display='none';}
 });
 await page.waitForFunction(()=>window.__ltstadb.game);if(!off)await page.waitForFunction(()=>window.__hp.world.lmProc?.seats?.svd_lachtray?.length);return {context,page,errors};
}
async function walk(client,points,row,label){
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
async function facePitch(A){
 await A.page.evaluate(()=>{
  const hp=window.__hp,c=window.__ltstadb.game.cam,p=hp.pState.pos,yaw=Math.atan2(p.x-727.33,p.z-627.805);
  const delta=Math.atan2(Math.sin(yaw-c.yaw),Math.cos(yaw-c.yaw)),canvas=hp.renderer.domElement;
  canvas.dispatchEvent(new PointerEvent('pointerdown',{pointerId:71,clientX:900,clientY:500,buttons:1,bubbles:true}));
  window.dispatchEvent(new PointerEvent('pointermove',{pointerId:71,clientX:900-delta/.0052,clientY:500,buttons:1,bubbles:true}));
  window.dispatchEvent(new PointerEvent('pointerup',{pointerId:71,clientX:900-delta/.0052,clientY:500,bubbles:true}));
 });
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

export {solo,walk,groundRoute,facePitch,routes};

// An independent 64x36 native depth/ID pass uses the unchanged camera matrices.
// Other buffers remain solid blockers, matching the FUF ray contract; only the
// production roof shader supplies a discard. This pass never supplies a photo.
export async function nativeIds(A,census){
 return A.page.evaluate(({census})=>{
  const h=window.__hp,T=h.THREE,r=h.renderer,scene=new T.Scene(),owned=[],masks=new Map(census.map(v=>[v.name,v.mask]));
  function add(source){
   const original=source.geometry,g=new T.BufferGeometry();
   for(const [key,a]of Object.entries(original.attributes))g.setAttribute(key,new T.BufferAttribute(a.array,a.itemSize,a.normalized));
   if(original.index)g.setIndex(new T.BufferAttribute(original.index.array,1));
   const mask=new Float32Array(original.attributes.position.count),faces=masks.get(source.name);
   if(faces)for(let face=0;face<faces.length;face++)if(faces[face])for(let j=0;j<3;j++)mask[original.index?original.index.getX(face*3+j):face*3+j]=1;
   g.setAttribute('qaRoofShell',new T.BufferAttribute(mask,1));
   const mat=new T.MeshBasicMaterial({side:(Array.isArray(source.material)?source.material[0]:source.material).side,depthTest:true,depthWrite:true,toneMapped:false,fog:false,blending:T.NoBlending});
   mat.customProgramCacheKey=()=> 'LTSTADROOF-ID-'+Number(!!original.getAttribute('standRoofShell'));
   mat.onBeforeCompile=(shader,renderer)=>{
    if(original.getAttribute('standRoofShell'))source.material.onBeforeCompile.call(mat,shader,renderer);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float qaRoofShell;varying float vQaRoofShell;').replace('#include <project_vertex>','#include <project_vertex>\nvQaRoofShell=qaRoofShell;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vQaRoofShell;').replace('#include <opaque_fragment>','gl_FragColor=vec4(0.0,0.0,(vQaRoofShell>.99?1.0:2.0)/255.0,1.0);');
   };
   source.updateMatrixWorld(true);const m=source.clone(false);m.geometry=g;m.material=mat;m.matrix.copy(source.matrixWorld);m.matrixAutoUpdate=false;m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;scene.add(m);owned.push([g,mat]);
  }
  h.scene.traverse(m=>{if(m.isMesh&&masks.has(m.name))add(m);});h.player.group.traverse(m=>{if(m.isMesh)add(m);});
  const target=new T.WebGLRenderTarget(64,36,{depthBuffer:true,stencilBuffer:false,magFilter:T.NearestFilter,minFilter:T.NearestFilter,type:T.UnsignedByteType,format:T.RGBAFormat}),pixels=new Uint8Array(64*36*4);
  const old={target:r.getRenderTarget(),clear:r.getClearColor(new T.Color()),alpha:r.getClearAlpha(),auto:r.autoClear,shadows:r.shadowMap.enabled,needs:r.shadowMap.needsUpdate};
  try{r.shadowMap.enabled=false;r.autoClear=true;r.setRenderTarget(target);r.setClearColor(0,0);r.render(scene,h.camera);r.readRenderTargetPixels(target,0,0,64,36,pixels);}
  finally{r.setRenderTarget(old.target);r.setClearColor(old.clear,old.alpha);r.autoClear=old.auto;r.shadowMap.enabled=old.shadows;r.shadowMap.needsUpdate=old.needs;target.dispose();for(const[g,m]of owned){g.dispose();m.dispose();}}
  const ids=[];for(let y=0;y<36;y++)for(let x=0;x<64;x++)ids.push(pixels[((35-y)*64+x)*4+2]);return {ids,renderer:h.gpu,grid:[64,36],sample:'native pixel centres, original projection and world matrices'};
 },{census});
}

// Scoped preload for the existing diagnostic tool: retain its lease and checks,
// while recording the actual native Metal launch arguments for this child only.
if(process.env.LTSTADROOF_DIAG_PRELOAD==='1'){
 const fs=await import('node:fs'),{chromium}=await import(process.env.PW_PATH),launch=chromium.launch.bind(chromium);
 chromium.launch=async options=>{
  options={...options,args:[...(options.args||[]).filter(arg=>!arg.startsWith('--use-angle=')&&!arg.includes('swiftshader')),'--use-angle=metal']};
  fs.appendFileSync(process.env.LTSTADROOF_OUT+'/diag-launch.jsonl',JSON.stringify({pid:process.pid,cwd:process.cwd(),at:new Date().toISOString(),executable:options.executablePath,args:options.args})+'\n');
  return launch(options);
 };
}
