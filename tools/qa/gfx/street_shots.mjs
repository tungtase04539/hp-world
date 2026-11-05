// XB5 functional evidence only. SwiftShader timings are not device performance.
// node tools/qa/gfx/street_shots.mjs --root /work/base --name base_t3 --tier 3
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {gzipSync} from 'node:zlib';
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf('--'+k); return i < 0 ? d : args[i+1]; };
const root = path.resolve(arg('root', '.')), name = arg('name', 'street'), tier = +arg('tier', '3');
const out = path.resolve(arg('out', '/work/evidence/xb5'), name); fs.mkdirSync(out, {recursive:true});
const evidence = path.dirname(out), started = Date.now();
const summary = {name,root,tier,flag:arg('flag',''),profile:arg('profile','T'+tier),views:[],errors:[],pageErrors:[],consoleErrors:[],requests:[],programLoop:[],started:new Date().toISOString(),note:'CPU Chromium; no frame-rate or colour conclusions. MSAA disabled in served device module; full GLB requests use supplied lite assets in every tree.'};
const save = () => fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,1)+'\n');
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.css':'text/css','.woff2':'font/woff2','.wasm':'application/wasm'};
const server = http.createServer((req,res) => {
 // http://local is only a URL-parse base; this server never connects to it.
 const rel = decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '') || 'index.html';
 if (rel.split('/').includes('..')) {res.writeHead(403).end();return;}
 let f = path.join(root,rel);
 if (rel.startsWith('assets/') || rel.startsWith('assets_lite/')) {
  const lite=path.join('/work/repo',rel.replace(/^assets\//,'assets_lite/'));
  if (fs.existsSync(lite)) f=lite;
  else if(!fs.existsSync(f)) f=path.join('/work/repo',rel);
  if(!fs.existsSync(f)&&rel.includes('/n2s/')){const full=path.join('/work/repo/assets_lite',rel.endsWith('female.glb')?'N1_Nu.glb':'N1_Nam.glb');if(fs.existsSync(full))f=full;}
 }
 if(rel==='__xb5/wire_alias.mjs') f=path.resolve('tools/qa/gfx/wire_alias.mjs');
 if(!fs.existsSync(f) || !fs.statSync(f).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
 if(rel==='js/device.js'){res.end(fs.readFileSync(f,'utf8').replace('msaa: TIER >= 2 ? 4 : 0','msaa: 0'));return;}
 fs.createReadStream(f).pipe(res);
});
let browser;
const watchdog=setTimeout(()=>{summary.fatal='boot timeout';save();process.exit(3);},45*60e3);
try {
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const { chromium }=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
 await context.addInitScript(()=>{
  // Matched deterministic random stream for base/base and base/off noise measurements.
  let seed=0x584235;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=cb=>raf(function step(t){if(window.__xb5Pause)raf(step);else cb(t);});
 });
 const page=await context.newPage(); page.setDefaultTimeout(300000);
 page.on('response',r=>{if(r.status()>=400)summary.requests.push([r.url(),r.status()]);});
 page.on('pageerror',e=>{summary.errors.push(e.message);summary.pageErrors.push(e.message);save();});
 page.on('console',m=>{if(m.type()==='error'){summary.errors.push(m.text().slice(0,600));summary.consoleErrors.push(m.text().slice(0,600));save();}});
 page.on('requestfailed',r=>{if(!String(r.failure()?.errorText).includes('ERR_ABORTED'))summary.requests.push([r.url(),r.failure()?.errorText]);});
 const url=`http://127.0.0.1:${server.address().port}/index.html?qa=1&qaTier=${tier}&qaProfile=${summary.profile}&quality=lite&perfstatic=1&timefreeze=1&time=12:00&weather=clear&traffic=off&aq=0&labels=0${summary.flag?'&'+summary.flag:''}`;
 summary.url=url;save();
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});summary.phase='loading-world';save();
 await page.waitForFunction(()=>window.__hp?.teleport && !document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000,polling:1000});
 summary.phase='entering';save();
 await page.evaluate(()=>{
  document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
  const s=document.getElementById('mpSolo');(s&&!s.disabled&&!s.classList.contains('hidden')?s:document.getElementById('startBtn'))?.click();
 });
 await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
 await page.evaluate(()=>{__hp.pinQuality(true);__hp.setTime(.5);for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn']){const e=document.getElementById(id);if(e)e.style.display='none';}});
 await page.addStyleTag({content:'body > :not(#scene) { visibility:hidden!important; } #scene { visibility:visible!important; }'});
 await page.waitForTimeout(20000);
 summary.bootMs=Date.now()-started;summary.phase='capturing';save();
 const camerasFile=path.join(evidence,'cameras.json');
 let views;
 if(fs.existsSync(camerasFile)) views=JSON.parse(fs.readFileSync(camerasFile));
 else {
  views=await page.evaluate(()=>{
   const v=[{id:'c3_walk',x:-1062,z:238,dx:-14.4,dz:-68.4,eye:1.6,back:0,up:0},{id:'c3_bike',x:-1062,z:238,dx:-14.4,dz:-68.4,eye:1.6,back:10,up:0}];
   // Stand on the road beside a Cầu Đất pole, looking up along the street.
   // The previous C2 eye was inside the facade; save this pose once for every tree/tier.
   const poles=[...__hpProps.lists.poleI,...__hpProps.lists.poleLampI].sort((a,b)=>Math.hypot(a.x-8.16,a.z-191.09)-Math.hypot(b.x-8.16,b.z-191.09));
   const p=poles[0],S=p.S,side=Math.max(3.5,(S.sw||2)+1.5);
   const x=p.x-S.nx*side-S.ux*14,z=p.z-S.nz*side-S.uz*14;
   const c2={x,z,dx:p.x-x,dz:p.z-z,eye:1.6,up:16*Math.PI/180,pole:[p.x,p.z],anchor:'Cầu Đất pole; road-side offset'};
   v.unshift({id:'c2_walk',...c2,back:0},{id:'c2_bike',...c2,back:6});
   function hash(x,z,s){let h=Math.imul((Math.round(x*8)|0)^0x9e3779b1,0x85ebca6b)^Math.imul(((Math.round(z*8)|0)+Math.imul(s,0x27d4eb2f))|0,0xc2b2ae35);h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;h=Math.imul(h,0x297a2d39);h^=h>>>15;return(h>>>0)/4294967296;}
   const spans=(__hpProps.spans||[]).filter(([a,b])=>Math.max(a.tangle,b.tangle)===2&&Math.max(Math.hypot(a.x,a.z),Math.hypot(b.x,b.z))<900).map(([a,b])=>({a,b,n:12+Math.floor(hash(a.x,a.z,33)*19)})).sort((a,b)=>b.n-a.n||a.a.x-b.a.x||a.a.z-b.a.z);
   for(const [i,{a,b,n}]of spans.slice(0,3).entries())v.push({id:'tangle_'+(i+1),x:a.x-a.S.nx*3.5,z:a.z-a.S.nz*3.5,dx:b.x-a.x,dz:b.z-a.z,eye:1.6,back:4,up:20*Math.PI/180,legacyStrands:n+3,poleA:[a.x,a.z],poleB:[b.x,b.z]});
   return v;
  });fs.writeFileSync(camerasFile,JSON.stringify(views,null,1)+'\n');
 }
 async function setView(view,settle=true){
  if(settle)await page.evaluate(v=>{window.__xb5Pause=false;__hp.teleport(v.x,v.z,Math.atan2(-v.dx,-v.dz),.02,Math.max(.1,v.back));},view);
  if(settle)await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await page.evaluate(v=>{
   window.__xb5Pause=true;const h=__hp,c=h.camera,l=Math.hypot(v.dx,v.dz),dx=v.dx/l,dz=v.dz/l;
   c.position.set(v.x-dx*v.back,h.gh(v.x,v.z)+v.eye,v.z-dz*v.back);
   c.lookAt(c.position.x+dx*20,c.position.y+Math.tan(v.up)*20,c.position.z+dz*20);c.updateMatrixWorld(true);
   h.world.props?.update(c);h.dayNight.update(0,h.pState.pos,c);h.renderer.shadowMap.needsUpdate=true;
  },view);
 }
 async function capture(view,file){
  const info=await page.evaluate(()=>{
   const h=__hp,r=h.renderer;r.setRenderTarget(null);r.info.reset();r.render(h.scene,h.camera);
   const result={calls:r.info.render.calls,triangles:r.info.render.triangles,programs:r.info.programs.length,tier:h.tier,gpu:h.gpu,camera:{position:h.camera.position.toArray(),quaternion:h.camera.quaternion.toArray(),fov:h.camera.fov},street:h.gfx?.street?.frameStats?.()||null};
   if(h.post?.composer)h.post.composer.render(0);
   return {...result,png:r.domElement.toDataURL('image/png').split(',')[1]};
  });
  const {png,...result}=info;fs.writeFileSync(path.join(out,file),Buffer.from(png,'base64'));return result;
 }
 if(arg('views',''))views=views.filter(v=>arg('views','').split(',').includes(v.id));
 summary.cameras=views;save();
 for(const view of views){
  await setView(view);const row={id:view.id,file:view.id+'.png',...await capture(view,view.id+'.png')};summary.views.push(row);save();
  if(name.startsWith('base')&&view.id==='c2_walk'){summary.repeat=await capture(view,'c2_walk_repeat.png');save();}
  if(args.includes('--alias')&&(view.id==='c2_walk'||view.id.startsWith('tangle_'))){
   row.alias=await page.evaluate(async()=>{const m=await import('/__xb5/wire_alias.mjs');return m.measureWireAlias(__hp,{frames:32,seconds:10});});save();
  }
 }
 for(const view of views){await setView(view,false);await page.evaluate(()=>__hp.renderer.render(__hp.scene,__hp.camera));}
 const before=await page.evaluate(()=>__hp.renderer.info.programs.length);
 const loopStart=Date.now();
 for(let lap=0;lap<2;lap++)for(const view of views){await setView(view,false);summary.programLoop.push(await page.evaluate(()=>{__hp.renderer.render(__hp.scene,__hp.camera);return __hp.renderer.info.programs.length;}));}
 if(Date.now()-loopStart<20000)await page.waitForTimeout(20000-(Date.now()-loopStart));
 summary.programsBeforeLoop=before;summary.programsConstant=summary.programLoop.every(n=>n===before);
 summary.inert=await page.evaluate(()=>({streetApi:!!__hp.gfx?.street,streetMeshes:(()=>{let n=0;__hp.scene.traverse(o=>{if(o.name.startsWith('gfx_street_'))n++;});return n;})(),legacyCables:__hpProps.stats.cables}));
 summary.plan=await page.evaluate(()=>__hp.gfx?.street?.stats?.()||null);
 const rawPlan=await page.evaluate(()=>__hp.gfx?.street?.plan||null);
 if(rawPlan)fs.writeFileSync(path.join(out,'plan.json.gz'),gzipSync(JSON.stringify(rawPlan)));
 summary.updateBench=await page.evaluate(()=>{const gs=__hp.world.props?.gfxStreet;if(!gs)return null;const c=__hp.camera,save=c.position.clone(),run=moving=>{const times=[];for(let i=0;i<101;i++){if(moving)c.position.x+=2.1;const t=performance.now();gs.update(c);times.push(performance.now()-t);}times.sort((a,b)=>a-b);return {median:times[50],p95:times[95],n:101};};const stationary=run(false),moving=run(true);c.position.copy(save);gs.update(c);return {stationary,moving,note:'CPU update only; moving sweep is a regression guard, not device perf'};});
 summary.assets=await page.evaluate(()=>{const m=new Map();for(const e of __hp.assetFetchLog?.()||[])m.set(e.url,e);return [...m.values()].filter(e=>e.error);});
 summary.pass=summary.errors.length===0&&summary.assets.length===0&&!summary.requests.some(([url])=>/\.(?:m?js|glb)(?:[?#]|$)/.test(url))&&summary.inert.streetApi===summary.flag.includes('gfx2=street');
 if(!summary.pass)process.exitCode=1;
 summary.wallSeconds=(Date.now()-started)/1000;summary.done=true;summary.phase='done';save();
} catch(e){summary.fatal=String(e.stack||e);save();process.exitCode=1;}
finally{clearTimeout(watchdog);await browser?.close();server.close();}
