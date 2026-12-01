// One Chromium boot per invocation. CPU rendering is for identity and counts only.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {gzipSync,gunzipSync} from 'node:zlib';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(arg('root',process.cwd())),out=arg('out','/work/evidence/xb6'),boot=arg('boot','base'),raw=path.join(out,'raw');
fs.mkdirSync(raw,{recursive:true});const tier=boot==='t3'?3:1,on=['t3','t1'].includes(boot),identity=!on;
const report={boot,root,tier,views:[],errors:[],consoleErrors:[],failed:[],shots:[],started:new Date().toISOString()};
const dest=path.join(out,identity?boot+'_identity.json':`smoke_t${tier}.json`);const save=()=>fs.writeFileSync(dest,JSON.stringify(report,null,2));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://local').pathname);
 if(rel==='/xb6-preflight'){res.writeHead(200,{'Content-Type':'text/html'}).end('<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');return;}
 let f=path.resolve(root,'.'+rel);if(!f.startsWith(root+'/')){res.writeHead(403).end();return;}
 if(!fs.existsSync(f)&&/^\/assets(?:_lite)?\//.test(rel))f=path.resolve(arg('assets-root','/work/repo'),'.'+rel);
 if(!fs.existsSync(f)&&rel.startsWith('/assets/')&&rel.endsWith('.glb'))f=path.resolve(arg('assets-root','/work/repo'),'.'+rel.replace('/assets/','/assets_lite/'));
 if(rel==='/favicon.ico'){res.writeHead(204).end();return;}
 try{const st=fs.statSync(f);if(!st.isFile())throw Error();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');let browser;
const timer=setTimeout(()=>{report.fatal='boot timeout';save();process.exit(3);},65*60000);
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 if(on)await preflight(browser);
 const ctx=await browser.newContext({viewport:{width:identity?480:640,height:identity?270:360},deviceScaleFactor:1,serviceWorkers:'block'}),pg=await ctx.newPage();
 await pg.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,opts){return get.call(this,type,/webgl/.test(type)?{...opts,preserveDrawingBuffer:true,antialias:false}:opts);};});
 pg.on('pageerror',e=>{report.errors.push(e.message);save();});pg.on('console',m=>{if(m.type()==='error'){report.consoleErrors.push(m.text().slice(0,1500));save();}});
 pg.on('requestfailed',r=>{const reason=r.failure()?.errorText||'failed';if(!/ERR_ABORTED/.test(reason)&&/\.(m?js|glb)(\?|$)/.test(r.url())){report.failed.push([reason,r.url()]);save();}});
 pg.on('response',r=>{if(r.status()>=400&&/\.(js|glb)(\?|$)/.test(r.url())){report.failed.push([r.status(),r.url()]);save();}});
 const url=`http://127.0.0.1:${server.address().port}/index.html?quality=lite&qa=1&qaTier=${tier}&perfstatic=1&timefreeze=1&time=10&weather=clear&traffic=off&aq=0${on?'&gfx2=veg,water,surfaces':''}`;
 report.url=url;save();await pg.goto(url,{waitUntil:'domcontentloaded',timeout:300000});
 await pg.waitForFunction(()=>window.__hp?.teleport&& !document.getElementById('startBtn')?.classList.contains('loading'),{},{timeout:900000});
 await pg.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const s=document.getElementById('mpSolo');if(s&&!s.disabled&&getComputedStyle(s).display!=='none')s.click();else document.getElementById('startBtn')?.click();});
 await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),{},{timeout:300000});
 await pg.evaluate(()=>{__hp.pinQuality?.(true);for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','resident-coach']){const el=document.getElementById(id);if(el)el.style.display='none';}});
 await pg.evaluate(()=>{
 if(!window.__xb6CameraHook){const renderer=__hp.renderer,render=renderer.render;renderer.render=function(scene,camera){const q=window.__xb6CameraPose;if(q&&scene===__hp.scene&&camera===__hp.camera){const pos=camera.position.clone(),rotation=camera.quaternion.clone();camera.position.y=__hp.pState.pos.y+q.eye;camera.lookAt(q.x,q.targetY??(__hp.pState.pos.y+q.eye),q.z);camera.updateMatrixWorld(true);try{return render.apply(this,arguments);}finally{camera.position.copy(pos);camera.quaternion.copy(rotation);camera.updateMatrixWorld(true);}}return render.apply(this,arguments);};window.__xb6CameraHook=true;}
 const style=document.createElement('style');style.textContent='#resident-coach,.coach-tip,#tutorial3Coach,#compass-label{display:none!important}';document.head.append(style);
 return true;
});
 await pg.waitForTimeout(20000);report.actual=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,webgl2:__hp.renderer.capabilities.isWebGL2}));save();
 async function pose(v){await pg.evaluate(v=>{__hp.teleport(v.x??v.X,v.z??v.Z,v.yaw??(v.h??0)*Math.PI/180,v.pitch??(v.kind==='aerial'?1.48:.03),v.dist??(v.kind==='aerial'?v.half*1.5:v.kind==='pano'? .01:12));if(v.time!==undefined)__hp.setTime(v.time/24);if(v.weather)__hp.weather.force(v.weather,true);if(v.preview!==undefined)__hp.gfx?.veg?.preview(v.preview);window.__xb6CameraPose=v.eye?{eye:v.eye,x:(v.x??v.X)-Math.sin(v.yaw||0)*30,z:(v.z??v.Z)-Math.cos(v.yaw||0)*30,targetY:v.eye>5?2:undefined}:null;},v);if(v.preview!==undefined)await pg.waitForFunction(()=>!__hp.world.trees.gfx2?.state.stats().pending,{},{timeout:120000});await pg.waitForTimeout(3000);await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
 async function capture(){return Buffer.from(await pg.evaluate(()=>{const gl=__hp.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);let b='';for(let i=0;i<a.length;i+=8192)b+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(b); }),'base64');}
 if(identity){const views=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/views_std.json')));for(const v of views){await pose(v);const a=await capture();if(!a.some(n=>n!==0))throw Error('Blank raw frame: '+v.id);await pg.waitForTimeout(1000);await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));const b=await capture();fs.writeFileSync(path.join(raw,`${boot}_${v.id}_a.gz`),gzipSync(a));fs.writeFileSync(path.join(raw,`${boot}_${v.id}_b.gz`),gzipSync(b));report.views.push({id:v.id,bytes:a.length,noise:compare(a,b)});save();}
 if(boot==='identity'){const results=[];for(const v of views){const read=(b,s)=>gunzipSync(fs.readFileSync(path.join(raw,`${b}_${v.id}_${s}.gz`)));const ba=read('base','a'),bb=read('base','b'),fa=read('identity','a');results.push({id:v.id,noise:compare(ba,bb),delta:compare(ba,fa),outsideNoise:compareNoise(ba,bb,fa)});}fs.writeFileSync(path.join(out,'identity.json'),JSON.stringify(results,null,2));report.identityPass=results.every(r=>r.outsideNoise===0);fs.rmSync(raw,{recursive:true});}
 }else{
 const shots=[];for(const preview of (tier===3?['ha','dong','02-19','today']:['dong']))for(const high of [false,true])shots.push({id:`C7_${preview}_${high?'high':'eye'}`,x:-234,z:166,yaw:.5,pitch:high?1.0:.03,dist:high?47:.01,eye:high?40:1.6,preview});
 if(tier===3){shots.push({id:'C7_bang_dong',x:-213,z:149,yaw:0,eye:1.6,dist:.01,preview:'dong'},{id:'C7_bang_bare',x:-213,z:149,yaw:0,eye:1.6,dist:.01,preview:'02-19'});for(const preview of ['ha','dong','02-19'])shots.push({id:'C7_far_'+preview,x:-328,z:203,yaw:Math.PI/2,pitch:.10,dist:300,preview});shots.push({id:'C4_clear',x:-1022,z:304,yaw:1.5,pitch:.05,dist:12,time:18.25,weather:'clear'},{id:'C4_showers',x:-1022,z:304,yaw:1.5,pitch:.05,dist:12,time:18.25,weather:'showers'});}
 const {ROADS_DT}=await import(path.join(root,'js/mapdata.js'));const st=ROADS_DT.find(s=>s.name==='Phố Điện Biên Phủ');if(!st)throw Error('Missing Điện Biên Phủ road');const pt=st.pts[Math.floor(st.pts.length/2)];shots.push({id:'C5_showers',x:pt[0],z:pt[1],yaw:Math.PI/2,pitch:.03,dist:.01,time:20.5,weather:'showers'});
 for(const v of shots){await pose(v);const file=`t${tier}_${v.id}.png`;await pg.screenshot({path:path.join(out,file),timeout:300000});report.shots.push({...v,file,stats:await pg.evaluate(()=>__hp.gfx?.veg?.stats())});save();}
 report.state=await pg.evaluate(()=>({veg:__hp.gfx?.veg?.stats(),water:__hp.gfx?.water?.state(),surfaces:__hp.gfx?.surfaces?.state(),programs:__hp.renderer.info.programs.length}));
 report.budget=await budgets(pg,pose);report.budget.paired=await pairedBudgets(pg);
 const aggregate=path.join(out,'budget.json'),previous=fs.existsSync(aggregate)?JSON.parse(fs.readFileSync(aggregate)):{};previous['T'+tier]=report.budget;fs.writeFileSync(aggregate,JSON.stringify(previous,null,2));fs.writeFileSync(path.join(out,`budget_t${tier}.json`),JSON.stringify(report.budget,null,2));save();
 }
 report.assetFetch=await pg.evaluate(()=>{const last=new Map();for(const e of __hp.assetFetchLog?.()||[])last.set(e.url,e);return [...last.values()].filter(e=>e.error);});
 report.pass=!report.errors.length&&!report.consoleErrors.some(e=>/Shader Error|VALIDATE_STATUS/.test(e))&&!report.failed.length&&!report.assetFetch.length&&report.identityPass!==false;save();if(!report.pass)process.exitCode=1;
}catch(e){report.fatal=e.stack;save();process.exitCode=1;}finally{clearTimeout(timer);await browser?.close();server.close();}
function compare(a,b){const max=[0,0,0,0];let pixels=0;for(let i=0;i<a.length;i+=4){let diff=false;for(let c=0;c<4;c++){const d=Math.abs(a[i+c]-b[i+c]);max[c]=Math.max(max[c],d);diff||=d!==0;}pixels+=+diff;}return {max,pixels};}
function compareNoise(a,b,c){let n=0;for(let i=0;i<a.length;i+=4){let diff=false;for(let k=0;k<4;k++)diff||=Math.abs(a[i+k]-c[i+k])>Math.abs(a[i+k]-b[i+k]);n+=+diff;}return n;}

async function preflight(browser) {
 let attempt=0;
 const context=await browser.newContext({viewport:{width:128,height:96},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404 (Not Found)'))errors.push(m.text());});
 await page.goto(`http://127.0.0.1:${server.address().port}/xb6-preflight?quality=lite&qa=1&qaTier=${tier}&gfx2=veg,water,surfaces`);
 try{await page.evaluate(async()=>{
  const T=await import('three'),tree=await import('/js/trees.js'),scene=new T.Scene();
  for(const [i,sp] of ['xacu','bang','phuong','sau','banglang','cau','catcut','da','non','topi','me','lop','co'].entries())tree.plant(sp,6000+i*24,6000,{exact:1,pit:0,median:1});
  const sys=tree.buildTrees(scene,{R:10000,ROADS_DT:[],groundHeight:()=>2,facade:false});sys.setDate(12,28);
  const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(128,96);renderer.shadowMap.enabled=true;
  const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(6050,100,6030);sun.target.position.set(6050,0,6000);sun.castShadow=true;sun.shadow.mapSize.set(64,64);scene.add(sun,sun.target,new T.HemisphereLight(0xffffff,0x555555,1));
  const camera=new T.PerspectiveCamera(60,4/3,.1,2000);camera.position.set(6080,12,6040);camera.lookAt(6080,8,6000);camera.updateMatrixWorld(true);
  const {mat:water}= (await import('/js/water.js')).makeWaterMaterial(32,32);
  const road=(await import('/js/roadtex.js')).makeRoadMaterial(T,{size:16,worker:false}),ground=(await import('/js/landuse.js')).makeGroundSystem(T,{lite:true}).material();
  for(const [i,mat] of [water,road,ground].entries()){const g=new T.PlaneGeometry(12,12);g.rotateX(-Math.PI/2);g.setAttribute('aSurf',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*4),4));g.setAttribute('aZeb',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));const m=new T.Mesh(g,mat);m.position.set(6055+i*14,2,6030);scene.add(m);}
  const {createGrass}=await import('/js/gfx/veg/grass.js'),{createLitter}=await import('/js/gfx/veg/litter.js');
  const grass=createGrass({profile:'T3',sample:()=>true,groundHeight:()=>2,season:sys.gfx2.season});grass.update(6080,6000);scene.add(grass.mesh);
  const litter=createLitter({profile:'T3',recs:sys.recs,season:sys.gfx2.season,groundHeight:()=>2});litter.update(6080,6000);scene.add(litter.mesh);
  renderer.render(scene,camera);await new Promise(r=>setTimeout(r,100));renderer.render(scene,camera);
  const shaders=renderer.info.programs.map(p=>({name:p.name,runnable:p.diagnostics?.runnable,log:p.diagnostics?.programLog}));
  if(shaders.some(p=>p.runnable===false))throw Error(JSON.stringify(shaders));
  renderer.dispose();
 });}catch(e){errors.push(e.message);}
 await context.close();attempt++;fs.writeFileSync(path.join(out,`preflight_t${tier}.json`),JSON.stringify({attempt,errors},null,2));
 if(errors.length)throw Error('Shader preflight: '+errors.join(' | '));
}

async function budgets(pg,pose){
 const views=[{id:'C7_eye',x:-234,z:166,yaw:.5,pitch:.03,dist:.01},{id:'C7_high',x:-234,z:166,yaw:.5,pitch:1,dist:47},{id:'C7_far',x:-234,z:166,yaw:.5,pitch:.15,dist:300},{id:'C4_clear',x:-1022,z:304,yaw:1.5,dist:12,time:18.25,weather:'clear'},{id:'C4_rain',x:-1022,z:304,yaw:1.5,dist:12,time:18.25,weather:'showers'},{id:'C5_rain',x:220.7,z:-456.5,yaw:Math.PI/2,dist:.01,time:20.5,weather:'showers'}];
 await pg.evaluate(()=>__hp.gfx.veg.preview('today'));
 // Actual 60-second drive followed by the same six views in each mode.
 const start=Date.now();let drive=0;while(Date.now()-start<60000)await pose(views[drive++%views.length]);
 await pg.evaluate(()=>{
  const r=__hp.renderer,render=r.render,direct=r.renderBufferDirect;const frames=[],stack=[];
  r.renderBufferDirect=function(cam,sc,geo,mat,obj,group){const before={calls:r.info.render.calls,triangles:r.info.render.triangles};const v=direct.apply(this,arguments);const frame=stack.at(-1);if(frame){const calls=r.info.render.calls-before.calls,tris=r.info.render.triangles-before.triangles,shadow=mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial;frame[shadow?'shadowCalls':'mainCalls']+=calls;frame[shadow?'shadowTris':'mainTris']+=tris;if(obj?.name==='gfx2_grass'||obj?.name==='gfx2_litter'){frame.understoryCalls+=calls;frame.understoryTris+=tris;}if(obj?.material?.name==='water')frame.waterCalls+=calls;}return v;};
  r.render=function(sc,cam){const f={sceneMain:sc===__hp.scene,override:sc.overrideMaterial?.type||null,mainCalls:0,shadowCalls:0,mainTris:0,shadowTris:0,understoryCalls:0,understoryTris:0,waterCalls:0};stack.push(f);try{return render.apply(this,arguments);}finally{stack.pop();f.programs=r.info.programs.length;f.programIds=r.info.programs.map(p=>p.id);frames.push(f);if(frames.length>200)frames.shift();}};
  window.__xb6Measure={frames,restore(){r.render=render;r.renderBufferDirect=direct;}};
 });
 async function mode(on){return pg.evaluate(on=>{
  const mats=new Set();__hp.scene.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);if(o.customDepthMaterial)mats.add(o.customDepthMaterial);
   if(o.name==='gfx2_grass'||o.name==='gfx2_litter'){o.__xb6Mask??=o.layers.mask;o.layers.mask=on?o.__xb6Mask:0;o.material.dispose();}});
  let n=0;for(const m of mats){if(!m.__xb6Base)continue;m.__xb6On??={compile:m.onBeforeCompile,key:m.customProgramCacheKey(),map:m.map,color:m.color?.clone(),roughness:m.roughness};const state=on?m.__xb6On:m.__xb6Base;m.dispose();m.onBeforeCompile=state.compile;m.customProgramCacheKey=()=>state.key;m.map=state.map;if(state.color)m.color.copy(state.color);if(state.roughness!==undefined)m.roughness=state.roughness;m.needsUpdate=true;n++;}return n;
 },on);}
 const result={method:'same renderer; restore saved flag-off material callbacks/keys and hide the two added roots, then restore enabled materials; autoReset unchanged',views,driveSteps:drive,passes:[]};
 try{for(const enabled of [false,true]){const changedMaterials=await mode(enabled);for(let pass=0;pass<2;pass++){const row={enabled,pass,changedMaterials,views:[]};for(const v of views){await pose(v);row.views.push({id:v.id,...await pg.evaluate(()=>{const f=__xb6Measure.frames.filter(f=>f.sceneMain&&!f.override).at(-1);return {...f,programs:__hp.renderer.info.programs.length,veg:__hp.gfx.veg.stats()};})});}row.programs=await pg.evaluate(()=>__hp.renderer.info.programs.length);result.passes.push(row);}}}
 finally{await pg.evaluate(()=>{__xb6Measure.restore();delete window.__xb6Measure;});}
 return result;
}

async function pairedBudgets(pg){
 await pg.evaluate(()=>{
 const original=requestAnimationFrame,cancel=cancelAnimationFrame;let next=100000,queued=new Map();
 window.__xb6FrameGate={original,cancel,queued,step:()=>new Promise(resolve=>original(time=>{const batch=[...queued.values()];queued.clear();for(const fn of batch)fn(time);resolve();})),resume(){window.requestAnimationFrame=original;window.cancelAnimationFrame=cancel;const batch=[...queued.values()];queued.clear();for(const fn of batch)original(fn);}};
 window.requestAnimationFrame=fn=>{const id=next++;queued.set(id,fn);return id;};window.cancelAnimationFrame=id=>{queued.delete(id);cancel(id);};
 return {enabled:true,shadowEnabled:__hp.renderer.shadowMap.enabled,profile:__hp.gfx.veg.stats().profile};
});
 try{return await pg.evaluate(async()=>{
  const hp=__hp,r=hp.renderer;window.__xb6CameraPose=null;const views=[{id:'C7_eye',x:-234,z:166,yaw:.5,pitch:.03,dist:.01},{id:'C7_high',x:-234,z:166,yaw:.5,pitch:1,dist:47},{id:'C7_far',x:-328,z:203,yaw:Math.PI/2,pitch:.1,dist:300},{id:'C4_clear',x:-1022,z:304,yaw:1.5,dist:12,time:18.25,weather:'clear'},{id:'C4_rain',x:-1022,z:304,yaw:1.5,dist:12,time:18.25,weather:'showers'},{id:'C5_rain',x:220.7,z:-456.5,yaw:Math.PI/2,dist:.01,time:20.5,weather:'showers'}];
  hp.gfx.veg.preview('today');while(hp.world.trees.gfx2.state.stats().pending)await new Promise(r=>setTimeout(r,10));
  const materials=new Set(),under=[];hp.scene.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.__xb6Base)materials.add(m);if(o.customDepthMaterial?.__xb6Base)materials.add(o.customDepthMaterial);if(o.name==='gfx2_grass'||o.name==='gfx2_litter')under.push(o);});
  for(const m of materials)m.__xb6On={compile:m.onBeforeCompile,key:m.customProgramCacheKey(),map:m.map,color:m.color?.clone(),roughness:m.roughness};
  function mode(on){for(const o of under){o.layers.mask=on?1:0;o.material.dispose();}for(const m of materials){const s=on?m.__xb6On:m.__xb6Base;m.dispose();m.onBeforeCompile=s.compile;m.customProgramCacheKey=()=>s.key;m.map=s.map;if(s.color)m.color.copy(s.color);if(s.roughness!==undefined)m.roughness=s.roughness;m.needsUpdate=true;}}
  const direct=r.renderBufferDirect,render=r.render;let active=null;
  r.renderBufferDirect=function(camera,scene,geometry,material,object,group){const c=r.info.render.calls,t=r.info.render.triangles;const v=direct.apply(this,arguments);if(active){const dc=r.info.render.calls-c,dt=r.info.render.triangles-t,shadow=material.isMeshDepthMaterial||material.isMeshDistanceMaterial;active[shadow?'shadowCalls':'mainCalls']+=dc;active[shadow?'shadowTris':'mainTris']+=dt;if(object?.material?.name==='water')active.waterCalls+=dc;if(object?.name==='gfx2_grass'||object?.name==='gfx2_litter'){active.understoryCalls+=dc;active.understoryTris+=dt;}}return v;};
  function measure(){const c={mainCalls:0,shadowCalls:0,mainTris:0,shadowTris:0,waterCalls:0,understoryCalls:0,understoryTris:0};active=c;r.shadowMap.needsUpdate=true;render.call(r,hp.scene,hp.camera);active=null;c.programs=r.info.programs.length;return c;}
  const rows=[];try{for(const view of views){hp.teleport(view.x,view.z,view.yaw,view.pitch??.03,view.dist);hp.setTime((view.time??10)/24);hp.weather.force(view.weather||'clear',true);await __xb6FrameGate.step();await __xb6FrameGate.step();mode(false);const off=measure();mode(true);const on=measure();rows.push({id:view.id,off,on,delta:{mainCalls:on.mainCalls-off.mainCalls,shadowCalls:on.shadowCalls-off.shadowCalls,waterCalls:on.waterCalls-off.waterCalls,mainTris:on.mainTris-off.mainTris,programs:on.programs-off.programs}});}}finally{r.renderBufferDirect=direct;mode(true);}
  return {method:'paired direct render at each view with simulation paused; shadow refresh forced; original autoReset retained',tier:hp.tier,rows};
 });}
 finally{await pg.evaluate(()=>{__xb6FrameGate.resume();delete window.__xb6FrameGate;});}
}
