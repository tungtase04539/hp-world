// Focused real-Chrome CITYX regressions; uses openGame's GPU reservation.
import fs from 'node:fs';
import path from 'node:path';
import {openGame,args} from './launch.mjs';
const A=args(),out=path.resolve(A.get('out','C:/Users/Admin/hp-world-work/cityx-out/p2b/checks'));
fs.mkdirSync(out,{recursive:true});
const tier=+A.get('tier','2'),mode=A.get('mode','shader');
const g=await openGame({port:+A.get('port','17521'),quality:'auto',seed:314159,extra:`&qaTier=${tier}&cityx=1&assetsrc=pages&weather=clear&time=12&timefreeze=1&server=`,captureNetwork:true,blockServiceWorkers:true,
 beforeNavigate:mode==='compat'?async p=>{
  // Explicit browser capability fixture, confined to this worker response.
  await p.route('**/js/cityx_worker.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:"Object.defineProperty(self,'DecompressionStream',{value:undefined});\n"+await response.text()});});
 }:null});
const result={mode,tier:g.tier,gpu:g.gpu,errors:[],rows:[]};
try{
 if(!g.hpReadyMs)throw Error('No game');
 await g.pg.evaluate(()=>{document.querySelector('[data-coach="resident.later"]')?.click();for(const d of document.querySelectorAll('dialog[open]'))d.close();});
 if(mode==='shader'){
  await g.pg.evaluate(()=>{__hp.aerialOff();__hp.camOcclusion(false);__hp.teleport(-182.1,2075.6,-.463647609,.12,7);});
  await g.pg.waitForTimeout(14000);
  const data=await g.pg.evaluate(()=>{
    const h=__hp,T=h.THREE,meshes=[];h.scene.traverse(o=>{if(o.isMesh&&o.name==='cityx_buildings')meshes.push(o);});
    const s={vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader,uniforms:{}};
    meshes[0].material.onBeforeCompile(s,h.renderer);
    const ray=new T.Raycaster();ray.camera=h.camera;
    const hits=[[380,260],[1040,490],[760,235],[430,340]].map(([x,y])=>{
      ray.setFromCamera(new T.Vector2(x/1280*2-1,1-y/720*2),h.camera);
      const hit=ray.intersectObjects(meshes)[0];if(!hit)return {x,y};
      return {x,y,point:hit.point.toArray(),uv:hit.uv?.toArray(),fac:Array.from(hit.object.geometry.attributes.aFac.array.slice(hit.face.a*4,hit.face.a*4+4))};
    });const gl=h.renderer.getContext(),actual=h.renderer.info.programs.map(p=>gl.getShaderSource(p.fragmentShader)).filter(s=>s?.includes('cityxFade'));
    return {s:{vertexShader:s.vertexShader,fragmentShader:s.fragmentShader},hits,actual};
  });
  fs.writeFileSync(path.join(out,'facade.frag'),data.s.fragmentShader);fs.writeFileSync(path.join(out,'facade.vert'),data.s.vertexShader);result.rows.push(data.hits);
  data.actual.forEach((s,i)=>fs.writeFileSync(path.join(out,`actual-${i}.frag`),s));
  await g.cleanUI();for(const night of [false,true]){await g.pg.evaluate(n=>__hp.setTime(n?.9:.55),night);await g.pg.waitForTimeout(2500);await g.pg.screenshot({path:path.join(out,night?'alley_night.png':'alley_day.png')});}
 }else if(mode==='shadow'){
  await g.pg.evaluate(()=>{__hp.aerialOff();__hp.camOcclusion(false);__hp.teleport(-182.1,2075.6,-.463647609,.12,7);__hp.setTime(.55);});
  await g.pg.waitForTimeout(14000);await g.cleanUI();await g.pg.addStyleTag({content:'body > :not(#scene){visibility:hidden !important}'});
  for(const enabled of [false,true]){
   const casters=await g.pg.evaluate(enabled=>{let n=0;__hp.scene.traverse(o=>{if(o.isMesh&&/^cityx_(buildings|mall)$/.test(o.name)){o.castShadow=enabled;n++;}});__hp.renderer.shadowMap.needsUpdate=true;return n;},enabled);
   if(!casters)throw Error('No CITYX building shadow casters');
   await g.pg.waitForTimeout(1500);await g.pg.screenshot({path:path.join(out,enabled?'building-shadows.png':'building-casters-disabled.png')});result.rows.push({enabled,casters});
  }
 }else if(mode==='compat'){
  await g.pg.evaluate(()=>__hp.teleport(-182,2075,0,.2,8));
  await g.pg.waitForFunction(()=>__hp.cityx?.stats().error,null,{timeout:30000});
  for(const settle of [0,10000]){
   if(settle)await g.pg.waitForTimeout(settle);
   result.rows.push(await g.pg.evaluate(()=>__hp.cityx.stats()));
  }
  if(result.rows.some(r=>!r.disabled||r.ready||!r.error?.includes('DecompressionStream')||r.errors.length!==1))throw Error('Missing capability did not disable CITYX once');
  await g.pg.screenshot({path:path.join(out,'no-decompression-stream.png')});
 }else if(mode==='tier1'){
  // Offline payload clearance check chooses a walkable west-boundary corridor;
  // the geometric cell centre in 4,0 is occupied by a building.
  for(const [cell,pz] of [[[5,2],1205],[[4,0],30]]){
    // A labelled initial fixture starts 24 m before the tile boundary; all
    // subsequent motion into the cell is real keyboard walking.
    const [x,z]=cell,px=x*450-24;
    await g.pg.evaluate(({px,pz})=>{__hp.aerialOff();__hp.camOcclusion(false);__hp.teleport(px,pz,-Math.PI/2,.2,9);},{px,pz});
    await g.pg.waitForTimeout(10000);await g.pg.keyboard.down('w');
    const begin=Date.now(),samples=[];let entered=false;
    try{while(Date.now()-begin<30000){
      const row=await g.pg.evaluate(()=>({p:__hp.pState.pos.toArray(),cityx:__hp.cityx?.stats()}));
      samples.push({p:row.p,keys:row.cityx.keys,elapsed:Date.now()-begin});
      if(Math.floor(row.p[0]/450)===x&&Math.floor(row.p[2]/450)===z&&row.cityx.keys.includes(`${x},${z}`)){result.rows.push({cell,initialFixture:{x:px,z:pz},...row,samples,elapsed:Date.now()-begin});entered=true;break;}
      await g.pg.waitForTimeout(200);
    }}finally{await g.pg.keyboard.up('w');}
    await g.pg.screenshot({path:path.join(out,`tier1-${x}_${z}.png`)});
    if(!entered){result.rows.push({cell,entered:false,samples});throw Error(`Did not walk into ${x},${z}`);}
  }
 }else if(mode==='label'){
  const view={x:-188,z:2800.72};
  await g.pg.evaluate(v=>{__hp.aerialOff();__hp.camOcclusion(false);__hp.teleport(v.x,v.z,-Math.PI/2,.45,80);},view);
  await g.pg.waitForTimeout(14000);
  for(const lang of ['vi','en']){
    await g.pg.evaluate(async lang=>{(await import('./js/i18n.js')).setLang(lang);},lang);
    await g.pg.waitForTimeout(500);await g.pg.screenshot({path:path.join(out,`label-${lang}.png`)});
    result.rows.push(await g.pg.evaluate(()=>{const s=__hp.scene.getObjectByName('cityx_mall_label');return {lang:document.documentElement.lang,visible:s.visible,depthTest:s.material.depthTest,distance:s.position.distanceTo(__hp.camera.position),scale:s.scale.toArray(),canvas:[s.material.map.image.width,s.material.map.image.height]};}));
  }
  result.rows.push(await g.pg.evaluate(()=>{
    const h=__hp,s=h.scene.getObjectByName('cityx_mall_label'),p={x:-188,z:2767};
    h.cityx.update(p,h.camera,0,.016,[{left:0,top:0,right:innerWidth,bottom:innerHeight}]);const hudHidden=!s.visible;
    const far=h.camera.clone();far.position.copy(s.position).add(new h.THREE.Vector3(0,0,480));h.cityx.update(p,far,0,.016,[]);const farHidden=!s.visible;
    h.cityx.update({x:s.position.x,z:s.position.z},h.camera,0,.016,[]);const nearHidden=!s.visible;
    return {hudHidden,farHidden,nearHidden};
  }));
  await g.pg.evaluate(()=>__hp.home.enter());await g.pg.waitForTimeout(1000);
  result.rows.push(await g.pg.evaluate(()=>({homeActive:__hp.home.active,labelVisible:__hp.scene.getObjectByName('cityx_mall_label').visible})));
  await g.pg.screenshot({path:path.join(out,'label-home-hidden.png')});await g.pg.evaluate(()=>__hp.home.leave());
 }else if(mode==='release'){
  const initialFrame=await g.pg.evaluate(()=>__hp.renderer.info.render.frame);
  await g.pg.waitForTimeout(8000);
  const row=await g.pg.evaluate(()=>({cityx:__hp.cityx,cityxError:__hp.cityxError||null,tier:__hp.tier,gpu:__hp.gpu,diag:__hp.diag(),frames:__hp.renderer.info.render.frame}));
  row.initialFrame=initialFrame;row.framesAdvanced=row.frames-initialFrame;
  row.manifest404=g.failedResponses.some(r=>r.path==='/content/cityx/manifest.json'&&r.status===404);
  result.rows.push(row);
  if(row.cityx!==null||row.cityxError!==null||row.diag.length||row.framesAdvanced<=0||!row.manifest404)throw Error('Missing release manifest did not preserve a running core game');
  await g.pg.screenshot({path:path.join(out,'release-cityx404.png')});
 }
 result.errors=g.errors;result.failedResponses=g.failedResponses;
 // Chrome logs an HTTP 404 to console.error even when the application handles
 // it correctly. Only the expected missing manifest may consume that message;
 // page exceptions, shader errors and any unrelated console errors still fail.
 let expected404=mode==='release'?g.failedResponses.filter(r=>r.path==='/content/cityx/manifest.json'&&r.status===404).length:0;
 result.jsErrors=g.errors.filter(e=>{
   if(expected404&&/^console: Failed to load resource: the server responded with a status of 404\b/.test(e)){expected404--;return false;}
   return true;
 });
 result.networkFailures=g.networkFailures.map(r=>({path:new URL(r.url).pathname,error:r.error}));
 console.log(JSON.stringify(result,null,2));if(result.jsErrors.length)process.exitCode=1;
}catch(e){result.failure=e.stack;console.error(e.stack);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));await g.close();}
