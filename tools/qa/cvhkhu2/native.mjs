// Private native-Metal evidence. Servers use ephemeral loopback ports and never
// serve owner photographs. No deployment, external fetch or product mutation.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
import {installGroundCapture,captureGround} from '../opsq_ground_probe.mjs';
import {checkGround} from '../opsq_ground_check.mjs';
import {captureStripSeams,checkStripGround} from '../centralstrip/ground_check.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const A=process.argv.slice(2),opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1];};
const E=path.resolve(opt('out')),BASE=path.resolve(opt('base')),stage=opt('stage','capture'),tag=opt('tag','');
const prefix=tag?tag+'-':'';
const nightHours=+opt('night-hours',21);
if(!(nightHours>=0&&nightHours<24))throw Error('night-hours must be in [0,24)');
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json'))),route=JSON.parse(fs.readFileSync(path.join(E,'route.json')));
const sourceFiles=['js/world.js','js/lm/index.js','js/lm/registry.js','js/lm/idle_build.js','js/lm/viettiep.js','js/lm/cvhkhu.js','js/lm/cvhkhu_site.js','content/lm/cvhkhu2_signs.json'];
const sourceHashes=root=>Object.fromEntries(sourceFiles.map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex')]));
const report={stage,tag,started:new Date().toISOString(),cameraHash:createHash('sha256').update(fs.readFileSync(path.join(E,'cameras.json'))).digest('hex'),routeHash:createHash('sha256').update(fs.readFileSync(path.join(E,'route.json'))).digest('hex'),runs:[],errors:[]};
const write=()=>fs.writeFileSync(path.join(E,'native-'+stage+(tag?'-'+tag:'')+'.json'),JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
const compact='<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/ui3/fonts.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>';
async function serve(root){
 const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/_cvhkhu2.html'){res.setHeader('Content-Type','text/html');res.end(compact);return;}
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);res.end();return;}
  fs.stat(file,(err,s)=>{if(err||!s.isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,origin:'http://127.0.0.1:'+server.address().port};
}
async function context(browser,profile={}){
 const ctx=await browser.newContext({viewport:{width:1448,height:1086},deviceScaleFactor:1,serviceWorkers:'block',...profile});
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());return ['data:','blob:'].includes(u.protocol)||u.hostname==='127.0.0.1'||u.hostname==='localhost'?r.continue():r.abort('blockedbyclient');});
 await ctx.addInitScript(()=>{
  let seed=1411;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  localStorage.setItem('hp3d.coach.enabled','off');localStorage.setItem('hp3d.lastPos',JSON.stringify({x:947,z:738,t:Date.now()}));
 });return ctx;
}
async function boot(browser,origin,tier){
 const profile=stage==='night'?(tier===1?{viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}:{viewport:{width:1280,height:720},deviceScaleFactor:1}):{};
 const ctx=await context(browser,profile),pg=await ctx.newPage(),errors=[],responses=[];
 pg.on('pageerror',e=>errors.push('pageerror: '+e.message));pg.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,500));});
 pg.on('response',r=>{if(r.status()>=400)responses.push({status:r.status(),path:new URL(r.url()).pathname});});
 const started=Date.now();
 if(stage==='opsq')await installGroundCapture(pg);
 try{
  await pg.goto(origin+'/index.html?qa=1&quality='+(tier===1?'lite':'full')+'&time=10&timefreeze=1&weather=clear&traffic=off',{waitUntil:'domcontentloaded',timeout:120000});
  await pg.waitForFunction(()=>window.__hp?.teleport,null,{timeout:180000});
  await pg.evaluate(()=>{
   for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();
   __hp.pinQuality(true);__hp.world.lmProc?.releaseIdle?.();__hp.camOcclusion?.(false);__hp.traffic?.setEnabled(false);__hp.player.group.visible=false;
   __hp.resident?.coach?.setEnabled?.(false);__hp.resident?.practice?.('later');
  });
  await pg.waitForFunction(()=>!window.__hp.world.lmProc?.pending,null,{timeout:120000});
  await pg.waitForFunction(()=>['viettiep','cvhkhu'].every(n=>Object.hasOwn(__hp.world.lmProc.built,n)&&Number.isFinite(__hp.world.lmProc.built[n].tris)),null,{timeout:120000});
  await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
  await pg.waitForTimeout(1200);
  await pg.evaluate(()=>{for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar','gpuWarn']){const e=document.getElementById(id);if(e)e.style.display='none';}for(const e of document.querySelectorAll('dialog[open]'))e.close();});
  await pg.addStyleTag({content:'#coach-overlay,#resident-coach,.lean-coach-tip{display:none!important}'});
  const identity=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,DPR:__hp.renderer.getPixelRatio(),devicePixelRatio,viewport:[innerWidth,innerHeight],userAgent:navigator.userAgent,time:__hp.dayNight.t,weather:__hp.weather?.kind}));
  if(identity.tier!==tier||!/Apple|Metal/i.test(identity.gpu)||/SwiftShader|llvmpipe|software/i.test(identity.gpu))throw Error('native tier/GPU mismatch '+JSON.stringify(identity));
  return {ctx,pg,errors,responses,identity,bootMs:Date.now()-started};
 }catch(e){report.errors.push({tier,origin,errors,responses,message:String(e)});write();await ctx.close();throw e;}
}
async function pose(pg,v,night=false){
 await pg.evaluate(({v,night,nightHours})=>{
  const hp=__hp,T=hp.THREE;hp.teleport(v.eye[0],v.eye[2],0,.1,.1);
  const camera=new T.PerspectiveCamera(v.fov,innerWidth/innerHeight,.05,16000);camera.position.fromArray(v.eye);camera.lookAt(...v.target);camera.updateMatrixWorld(true);camera.updateProjectionMatrix();hp._aerialCam=camera;hp.setTime(night?nightHours/24:10/24);hp.player.group.visible=false;
 },{v,night,nightHours});
}
// Supplemental sign check: project the emitted quad and real-font atlas ink
// into the unmodified native screenshot, then sample core glyph/background
// pixels. This measures the phone frame rather than an enlarged atlas crop.
async function signLegibility(pg,png){return pg.evaluate(async encoded=>{
 const hp=__hp,T=hp.THREE;
 const [{makeCtx,TARGETS},{groundHeightNoDeck},{makeDeckIndex},module]=await Promise.all([
  import('/js/lm/index.js'),import('/js/terrain.js'),import('/js/bridges.js'),import('/js/lm/cvhkhu.js')]);
 const world={lmMasses:[],facadeMats:[],roadNet:null,decks:makeDeckIndex([])};
 const c=makeCtx('cvhkhu',TARGETS.cvhkhu,{world,LAND_H:2,groundHeightNoDeck},null),info=module.default.build(c.k);
 const span=info.parts['night-plinth'].find(s=>s.buffer.startsWith('cvh_signs|')),B=c.pend.builders[span.builder],b=B.bufs.get(span.buffer);
 const ids=b.i.slice(span.start,span.start+6),vertices=ids.map(i=>({uv:b.u.slice(i*2,i*2+2),p:new T.Vector3(...b.p.slice(i*3,i*3+3))}));
 const u0=Math.min(...vertices.map(p=>p.uv[0])),u1=Math.max(...vertices.map(p=>p.uv[0])),v0=Math.min(...vertices.map(p=>p.uv[1])),v1=Math.max(...vertices.map(p=>p.uv[1]));
 const at=(u,v)=>vertices.find(p=>Math.abs(p.uv[0]-u)<1e-6&&Math.abs(p.uv[1]-v)<1e-6).p;
 const a=at(u0,v0),du=at(u1,v0).clone().sub(a),dv=at(u0,v1).clone().sub(a);
 const project=(u,v)=>{const p=a.clone().addScaledVector(du,(u-u0)/(u1-u0)).addScaledVector(dv,(v-v0)/(v1-v0)).project(hp._aerialCam);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];};
 const atlas=B.custom.get('cvh_signs').m.map.image,inventory=(await import('/js/lm/viettiep.js')).signAtlas(c.k).inventory,ink=inventory.find(s=>s.key==='night').ink;
 const unclipped=ink.left>=u0*atlas.width&&ink.right<=u1*atlas.width&&ink.top>=(1-v1)*atlas.height&&ink.bottom<=(1-v0)*atlas.height;
 if(!unclipped)throw Error('night glyph bounds exceed sampled atlas row: '+JSON.stringify({ink,u0,u1,v0,v1}));
 const diffuse=atlas.getContext('2d').getImageData(0,0,atlas.width,atlas.height),image=new Image();image.src='data:image/png;base64,'+encoded;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const g=canvas.getContext('2d');g.drawImage(image,0,0);const pixels=g.getImageData(0,0,canvas.width,canvas.height).data;
 const glyph=[],backing=[],samples={glyph:0,backing:0},luminance=c=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 const source=(x,y)=>Array.from(diffuse.data.slice((y*atlas.width+x)*4,(y*atlas.width+x)*4+3));
 const near=(c,target)=>c.every((v,i)=>Math.abs(v-target[i])<=2),classify=(x,y)=>near(source(x,y),[27,42,58])?'glyph':near(source(x,y),[246,229,200])?'backing':null;
 for(let y=Math.ceil(ink.top);y<Math.floor(ink.bottom);y++)for(let x=Math.ceil(ink.left);x<Math.floor(ink.right);x++){
  const kind=classify(x,y);if(!kind||![[-2,0],[2,0],[0,-2],[0,2]].every(([dx,dy])=>classify(x+dx,y+dy)===kind))continue;
  const [px,py]=project((x+.5)/atlas.width,1-(y+.5)/atlas.height),sx=Math.floor(px*devicePixelRatio),sy=Math.floor(py*devicePixelRatio);
  if(sx<0||sy<0||sx>=canvas.width||sy>=canvas.height)continue;
  const offset=(sy*canvas.width+sx)*4,col=Array.from(pixels.slice(offset,offset+3));(kind==='glyph'?glyph:backing).push({col,l:luminance(col)});samples[kind]++;
 }
 const quantile=(values,q)=>values.slice().sort((a,b)=>a-b)[Math.floor((values.length-1)*q)],median=list=>({rgb:[0,1,2].map(i=>quantile(list.map(p=>p.col[i]),.5)),luminance:quantile(list.map(p=>p.l),.5)});
 if(!glyph.length||!backing.length)throw Error('native sign sampling found no glyph/backing core pixels');
 const dark=median(glyph),light=median(backing),polygon=[project(ink.left/atlas.width,1-ink.top/atlas.height),project(ink.right/atlas.width,1-ink.top/atlas.height),project(ink.right/atlas.width,1-ink.bottom/atlas.height),project(ink.left/atlas.width,1-ink.bottom/atlas.height)];
 return {method:'real-font emitted ink projected onto native screenshot; atlas core mask eroded by 2 texels',unclipped,ink,glyphCssHeight:Math.max(...polygon.map(p=>p[1]))-Math.min(...polygon.map(p=>p[1])),glyphMetres:(ink.bottom-ink.top)/atlas.height/(v1-v0)*dv.length(),polygon,devicePixelRatio,rendererDPR:hp.renderer.getPixelRatio(),samples,dark,light,contrast:(light.luminance+.05)/(dark.luminance+.05)};
},png.toString('base64'));}
async function inventory(pg){return pg.evaluate(()=>{
 const hp=__hp,w=hp.world,textures=new Set(),modules={},meshes=[],materials=new Set();let textureBytes=0,calls=0,triangles=0;
 hp.scene.traverse(m=>{
  if(m.isMesh&&m.geometry){materials.add(m.material);const count=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.instanceMatrix.count:1);calls++;triangles+=count;
   const hit=/^lmp_(viettiep|cvhkhu)_/.exec(m.name);if(hit){const row=modules[hit[1]]||(modules[hit[1]]={triangles:0,calls:0});row.triangles+=count;row.calls++;meshes.push({name:m.name,triangles:count,castShadow:m.castShadow,visible:m.visible,farHide:m.userData.farHide,material:m.material.name,color:m.material.color?.toArray(),emissive:m.material.emissive?.toArray()});}}
  for(const mat of Array.isArray(m.material)?m.material:[m.material])if(mat)for(const key of ['map','emissiveMap','normalMap','roughnessMap','alphaMap','aoMap']){const t=mat[key],im=t?.image;if(t&&!textures.has(t)&&im?.width&&im?.height){textures.add(t);textureBytes+=im.width*im.height*4*(t.generateMipmaps?4/3:1);}}
 });
 const trees=w.trees?.recs||[];
 return {modules,meshes,wholeScene:{calls,triangles,textureBytes,textures:textures.size,materials:materials.size,programs:hp.renderer.info.programs?.length},render:{...hp.renderer.info.render},lmProc:{complete:w.lmProc?.complete,pending:w.lmProc?.pending,error:w.lmProc?.error,fallback:w.lmProc?.fallback,cache:w.lmProc?.cache},
  reusedTrunks:trees.filter(r=>r.wash&&r.x>940&&r.x<980&&r.z>1030&&r.z<1125).map(r=>({x:r.x,z:r.z,wash:r.wash,pit:r.pit})),
  oldYouthColliders:w.colliders?.filter(c=>Math.abs(c.x-947)<.1&&Math.abs(c.z-803)<.1&&c.r===30),trees:trees.length};
});}
async function drawCensus(pg){return pg.evaluate(async()=>{
 const hp=__hp,r=hp.renderer,original=r.renderBufferDirect,frames=[],materials=new Set(),programs=new Set();
 let row={calls:0,triangles:0,ownCalls:0,ownTriangles:0,own:{}};
 r.renderBufferDirect=function(...args){
  // Read Three's counters around each synchronous submission: BatchedMesh can
  // expand one invocation into several draws, while Lines are not triangles.
  const before={calls:r.info.render.calls,triangles:r.info.render.triangles};
  const result=original.apply(this,args),m=args[3],o=args[4];
  const calls=r.info.render.calls-before.calls,triangles=r.info.render.triangles-before.triangles;
  if(calls>0){
   row.calls+=calls;row.triangles+=triangles;materials.add(m.uuid);const p=r.properties.get(m).currentProgram;if(p)programs.add(p.id);
   if(/^lmp_(?:viettiep|cvhkhu)_/.test(o.name)){row.ownCalls+=calls;row.ownTriangles+=triangles;row.own[o.name]=(row.own[o.name]||0)+calls;}
  }return result;
 };
 try{for(let i=0;i<14;i++){await new Promise(requestAnimationFrame);if(i>=2)frames.push(row);row={calls:0,triangles:0,ownCalls:0,ownTriangles:0,own:{}};}}
 finally{r.renderBufferDirect=original;}
 return {method:'Three counter deltas around renderBufferDirect across all passes; twelve complete frames',frames,materials:materials.size,programs:programs.size};
});}
async function workerProof(browser,origin,tier,names="viettiep,cvhkhu"){
 const rows=[];const ctx=await context(browser);
 for(const mode of ['cold','cache','fallback']){
  const active=mode==='fallback'?await context(browser):ctx;
  if(mode==='fallback')await active.addInitScript(()=>{globalThis.Worker=undefined;});
  const pg=await active.newPage();await pg.goto(origin+'/_cvhkhu2.html?qa=1&quality='+(tier===1?'lite':'full')+'&lmproc=only:'+names);
  const result=await pg.evaluate(async()=>{
   await document.fonts.load('700 20px "Be Vietnam Pro"');await document.fonts.ready;
   const [T,index,terrain,bridges]=await Promise.all([import('/lib/three.module.js'),import('/js/lm/index.js'),import('/js/terrain.js'),import('/js/bridges.js')]);
   const world={lmMasses:[],facadeMats:[],farHideList:[],decks:bridges.makeDeckIndex([])},scene=new T.Scene(),solids=[],colliders=[],plants=[];
   const state=await index.buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,lmSolids:solids,colliders,lmSolid(ring,key){solids.push({ring,key});},addCollider(x,z,r){colliders.push({x,z,r});},veg:{plant(...args){plants.push(args);}}});state.releaseIdle?.();await state.done;
   scene.traverse(m=>{if(m.isMesh)for(const a of Object.values(m.geometry.attributes))a.onUpload(()=>{});});
   const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)))).map(v=>v.toString(16).padStart(2,'0')).join('');
   // Read the uploaded texture through a raw GPU sampler. drawImage's handling
   // of an oriented ImageBitmap is not a proxy for WebGL texture upload.
   const renderer=new T.WebGLRenderer({antialias:false}),textureHashes=new Map(),latticeRegions=[];renderer.setPixelRatio(1);
   const gpuHash=async tex=>{
    if(textureHashes.has(tex))return textureHashes.get(tex);
    const im=tex.image,target=new T.WebGLRenderTarget(im.width,im.height,{depthBuffer:false,stencilBuffer:false});
    const material=new T.RawShaderMaterial({uniforms:{image:{value:tex}},vertexShader:'precision highp float;attribute vec3 position;attribute vec2 uv;varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:'precision highp float;uniform sampler2D image;varying vec2 vUv;void main(){gl_FragColor=texture2D(image,vUv);}'});
    const plane=new T.Mesh(new T.PlaneGeometry(2,2),material),sampleScene=new T.Scene();sampleScene.add(plane);
    renderer.setRenderTarget(target);renderer.render(sampleScene,new T.Camera());
    const bytes=new Uint8Array(im.width*im.height*4);renderer.readRenderTargetPixels(target,0,0,im.width,im.height,bytes);
    if(im.width===512&&im.height===73||im.width===1024&&im.height===146){
      const seen=new Uint8Array(im.width*im.height),sizes=[];
      for(let at=0;at<seen.length;at++)if(!seen[at]&&bytes[at*4]>128){const todo=[at];seen[at]=1;let size=0;while(todo.length){const a=todo.pop();size++;for(const b of [a%im.width?a-1:-1,a%im.width<im.width-1?a+1:-1,a>=im.width?a-im.width:-1,a+im.width<seen.length?a+im.width:-1])if(b>=0&&!seen[b]&&bytes[b*4]>128){seen[b]=1;todo.push(b);}}sizes.push(size);}
      latticeRegions.push({width:im.width,height:im.height,lightComponents:sizes.length,sizes,pass:sizes.length===1});
    }
    const flipped=new Uint8Array(bytes.length);for(let y=0;y<im.height;y++)flipped.set(bytes.subarray(y*im.width*4,(y+1)*im.width*4),(im.height-1-y)*im.width*4);
    const value={hash:await hash(bytes),flipRowsHash:await hash(flipped)};textureHashes.set(tex,value);target.dispose();plane.geometry.dispose();material.dispose();return value;
   };
   const meshes=[];for(const m of scene.children.filter(m=>m.isMesh)){
    const buffers={};for(const key of ['position','normal','color','uv'])buffers[key]=m.geometry.attributes[key]?.array?await hash(m.geometry.attributes[key].array):null;buffers.index=m.geometry.index?.array?await hash(m.geometry.index.array):null;
    const maps={};for(const key of ['map','emissiveMap']){const t=m.material[key],im=t?.image;if(!im)continue;const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d');
     // ImageBitmap has already applied flipY in the production worker. Canvas
     // upload applies Texture.flipY later; compare the same GPU row order.
     if(!(im instanceof ImageBitmap)&&t.flipY){g.translate(0,cv.height);g.scale(1,-1);}g.drawImage(im,0,0);maps[key]={w:cv.width,h:cv.height,gpuRowsHash:await gpuHash(t)};}
    meshes.push({name:m.name,instances:m.isInstancedMesh?m.count:0,buffers,maps,castShadow:m.castShadow});
   }
   renderer.dispose();return {latticeRegions,complete:state.complete,error:state.error,fallback:state.fallback,cache:state.cache,built:Object.keys(state.built),meshes,solids,colliders,plants,terraces:world.decks.terraces};
  });rows.push({mode,...result});await pg.close();if(mode==='fallback')await active.close();
 }
 await ctx.close();return {tier,runs:rows};
}
async function sample(pg){return pg.evaluate(async({views,route})=>{
 const hp=__hp,T=hp.THREE,r=hp.renderer,original=r.render,rows=[],frames=[],cpu=[],calls=[],triangles=[];
 let last=performance.now(),frameCPU=0,frameCalls=0,frameTriangles=0,current='warm',stop=false;
 r.render=function(...a){const t=performance.now();try{return original.apply(this,a);}finally{frameCPU+=performance.now()-t;frameCalls+=r.info.render.calls;frameTriangles+=r.info.render.triangles;}};
 const camera=new T.PerspectiveCamera(55,1448/1086,.05,16000);hp._aerialCam=camera;
 const start=performance.now(),warm=route.warmSeconds*1000,end=(route.warmSeconds+route.measureSeconds)*1000;
 const tick=now=>{
  if(stop)return;const elapsed=now-start,t=Math.max(0,elapsed-warm),dt=now-last;last=now;
  if(elapsed>=warm){rows.push({t,view:current,frame:dt,cpu:frameCPU,calls:frameCalls,triangles:frameTriangles});frames.push(dt);cpu.push(frameCPU);calls.push(frameCalls);triangles.push(frameTriangles);}
  frameCPU=frameCalls=frameTriangles=0;
  if(t<16000){const v=views[Math.min(7,Math.floor(t/2000))];current=v.id;camera.fov=v.fov;camera.position.fromArray(v.eye);camera.lookAt(...v.target);}
  else{const u=Math.min(.999999,(t-16000)/(route.tourSeconds*1000)),at=u*(route.tour.length-1),i=Math.floor(at),mix=at-i,a=route.tour[i].xz,b=route.tour[i+1].xz;
   const x=a[0]+(b[0]-a[0])*mix,z=a[1]+(b[1]-a[1])*mix;current='route';camera.fov=60;camera.position.set(x,6,z+25);camera.lookAt(x,8,z);}
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);hp._aerialCam=camera;
  // Existing distance LOD follows the player. Keep its viewer on the route
  // while the fixed evidence camera supplies the absolute viewing height.
  hp.pState.pos.set(camera.position.x,2,camera.position.z);hp.pState.vy=0;
  if(elapsed<end)requestAnimationFrame(tick);
 };
 const resolution=[];for(let i=0;i<200;i++){const a=performance.now();let b=a;while(b===a)b=performance.now();resolution.push(b-a);}
 requestAnimationFrame(tick);await new Promise(resolve=>setTimeout(resolve,end+100));stop=true;r.render=original;
 return {rows,frames,cpu,calls,triangles,timerResolution:Math.min(...resolution),identity:{tier:hp.tier,gpu:hp.gpu},warmSeconds:route.warmSeconds,measureSeconds:route.measureSeconds};
},{views:cameras.views,route});}

const servers=[],release=await acquireGpu('CVHKHU2 '+stage,+opt('lease-timeout',900000));let browser;
try{
 report.sourceHashes=sourceHashes(ROOT);report.baseSourceHashes=sourceHashes(BASE);report.leaseAcquiredAt=new Date().toISOString();
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 for(const [name,root]of [['BASE',BASE],['final',ROOT]]){const s=await serve(root);servers.push({name,...s});}
 report.servers=servers.map(s=>({name:s.name,origin:s.origin}));write();
 for(const tier of opt('tier')?[+opt('tier')]:[1,3]){
  if(stage==='worker'){
   report.runs.push({root:'BASE',...await workerProof(browser,servers[0].origin,tier)});write();
   report.runs.push({root:'final',...await workerProof(browser,servers[1].origin,tier)});write();continue;
  }
  if(stage==='opsq'){
   const b=await boot(browser,servers[1].origin,tier);
   try{
    await b.pg.waitForTimeout(6000);
    const capture=await captureGround(b.pg),files=['js/world.js','js/foot_surface.js','js/lm/quanhoa.js'];
    capture.sourceHash=createHash('sha256').update(files.map(f=>fs.readFileSync(path.join(ROOT,f))).join('\n')).digest('hex');
    capture.sourceFiles=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(ROOT,f))).digest('hex')]));
    capture.sourceSha=opt('sha','working-tree');capture.capturedAt=new Date().toISOString();capture.errors=b.errors;
    const baseline=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/fixtures/opsq/base_t3.json'))),raw=checkGround(capture,{base:baseline});
    capture.stripSeams=await captureStripSeams(b.pg,raw.fails.filter(f=>f.rule==='C3'));
    const check=checkStripGround(capture,{base:baseline});
    fs.writeFileSync(path.join(E,'opsq-T'+tier+'.json'),JSON.stringify(capture)+'\n');fs.writeFileSync(path.join(E,'opsq-T'+tier+'.check.json'),JSON.stringify(check,null,2)+'\n');
    report.runs.push({tier,identity:b.identity,ok:check.ok,stats:check.stats,errors:b.errors});write();
    if(!check.ok)process.exitCode=1;
   }finally{await b.ctx.close();}
  }
  if(stage==='owner'){
   const b=await boot(browser,servers[1].origin,tier),poses=[{...cameras.views[0],id:'palace-day'},{id:'youth-day',eye:[914,5,843],target:[901,17,762],fov:55},{id:'youth-night',eye:[914,5,843],target:[901,17,762],fov:55,night:true},{id:'round-hall',eye:[991,5,847],target:[947,8,803],fov:58}];
   fs.mkdirSync(path.join(E,'owner'),{recursive:true});
   try{for(const v of poses){await pose(b.pg,v,v.night);await b.pg.waitForTimeout(2000);const file='owner/'+v.id+'-T'+tier+'.png';await b.pg.screenshot({path:path.join(E,file)});report.runs.push({tier,id:v.id,pose:v,file,inventory:await inventory(b.pg),identity:b.identity,errors:b.errors});write();}}finally{await b.ctx.close();}
  }
  if(stage==='detail')for(const s of servers){
   const b=await boot(browser,s.origin,tier),v=JSON.parse(fs.readFileSync(path.resolve(opt('detail-view'))));
   try{
    await pose(b.pg,v);await b.pg.waitForTimeout(2000);
    const file=`${prefix}${s.name}-detail-T${tier}.png`;await b.pg.screenshot({path:path.join(E,file)});
    report.runs.push({root:s.name,tier,file,pose:v,supplemental:true,photoCalibration:false,identity:b.identity,inventory:await inventory(b.pg),errors:b.errors,responses:b.responses});write();
   }finally{await b.ctx.close();}
  }
  if(stage==='counts')for(const s of servers){
   const b=await boot(browser,s.origin,tier),views=[];
   try{for(const v of cameras.views){await pose(b.pg,v);await b.pg.waitForTimeout(1800);views.push({id:v.id,census:await drawCensus(b.pg)});}report.runs.push({root:s.name,tier,identity:b.identity,views,inventory:await inventory(b.pg),errors:b.errors,responses:b.responses});write();}
   finally{await b.ctx.close();}
  }
  if(stage==='night')for(const s of servers){
   const b=await boot(browser,s.origin,tier);
   try{
    const v=opt('night-view')?JSON.parse(fs.readFileSync(path.resolve(opt('night-view')))):{id:'youth-night-'+nightHours+'h',eye:[914,5,843],target:[901,15,762],fov:55};
    await pose(b.pg,v,true);await b.pg.waitForTimeout(2200);
    const overlay=await b.pg.evaluate(()=>{const e=document.getElementById('rotateHint'),r=e?.getBoundingClientRect(),style=e&&getComputedStyle(e);return {exists:!!e,hidden:!!e&&(e.classList.contains('hidden')||style.display==='none'||style.visibility==='hidden'||r.width===0||r.height===0),className:e?.className,display:style?.display,rect:r?.toJSON(),landscape:innerWidth>innerHeight};});
    if(!overlay.hidden||!overlay.landscape)throw Error('night capture must show landscape game with hidden rotateHint: '+JSON.stringify(overlay));
    if(tier===1&&(b.identity.devicePixelRatio!==3||b.identity.viewport.join('x')!=='844x390'||!/Mobile/.test(b.identity.userAgent)))throw Error('phone capture profile mismatch');
    const actualClock=await b.pg.evaluate(()=>__hp.dayNight.t*24);
    if(Math.abs(actualClock-nightHours)>.001)throw Error('night capture clock mismatch: '+actualClock);
    const file=`${prefix}${s.name}-night-${tier===1?'phone-T1':'PC-T3'}.png`,png=await b.pg.screenshot({path:path.join(E,file)});
    const legibility=opt('legibility')?await signLegibility(b.pg,png):undefined;
    report.runs.push({root:s.name,tier,file,pose:v,hours:actualClock,overlay,identity:b.identity,legibility,inventory:await inventory(b.pg),errors:b.errors,responses:b.responses});write();
   }finally{await b.ctx.close();}
  }
  if(stage==='capture')for(const s of servers.filter(s=>!opt('roots')||opt('roots').split(',').includes(s.name))){
   const b=await boot(browser,s.origin,tier),shots=[];
   try{for(const v of cameras.views){await pose(b.pg,v);await b.pg.waitForTimeout(1800);const file=`${prefix}${s.name}-T${tier}-${v.id}.png`;await b.pg.screenshot({path:path.join(E,file)});shots.push({id:v.id,file,inventory:await inventory(b.pg)});}
    await pose(b.pg,cameras.views[6],true);await b.pg.waitForTimeout(1800);const night=`${prefix}${s.name}-T${tier}-CVH_V7-night.png`;await b.pg.screenshot({path:path.join(E,night)});shots.push({id:'CVH_V7-night',file:night});
    report.runs.push({root:s.name,tier,identity:b.identity,bootMs:b.bootMs,shots,inventory:await inventory(b.pg),errors:b.errors,responses:b.responses});write();
   }finally{await b.ctx.close();}
  }
  if(stage==='perf'){
   const pages=[];
   try{
    for(const s of servers){const b={root:s.name,...await boot(browser,s.origin,tier)};b.cdp=await b.ctx.newCDPSession(b.pg);await b.cdp.send('Page.setWebLifecycleState',{state:'frozen'});pages.push(b);}
    const order=[...Array(3).fill('BASE'),...Array.from({length:6},()=>['BASE','final']).flat()];
    for(let i=0;i<order.length;i++){const b=pages.find(p=>p.root===order[i]);await b.cdp.send('Page.setWebLifecycleState',{state:'active'});await b.pg.bringToFront();const raw=await sample(b.pg);await b.cdp.send('Page.setWebLifecycleState',{state:'frozen'});
     const file=`${prefix}perf-T${tier}-${String(i).padStart(2,'0')}-${b.root}.json`;fs.writeFileSync(path.join(E,file),JSON.stringify(raw)+'\n');report.runs.push({root:b.root,tier,index:i,noise:i<3,file,identity:b.identity,errors:[...b.errors],responses:[...b.responses]});write();}
   }finally{for(const p of pages)await p.ctx.close();}
  }
 }
}catch(error){report.errors.push(String(error.stack||error));process.exitCode=1;}
finally{await browser?.close();for(const s of servers)await new Promise(r=>s.server.close(r));release();report.closed=true;report.finished=new Date().toISOString();report.sourceStable=JSON.stringify(report.sourceHashes)===JSON.stringify(sourceHashes(ROOT));if(!report.sourceStable){report.errors.push('Product sources changed during native evidence run');process.exitCode=1;}write();}
