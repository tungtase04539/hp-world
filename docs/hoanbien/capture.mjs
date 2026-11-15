// Native full-game evidence. Invoked only under tools/qa/gpulock.mjs run.
// node docs/hoanbien/capture.mjs E [--base] [--phone-only|--audit|--diag]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('../../',import.meta.url)),E=path.resolve(process.argv[2]),base=process.argv.includes('--base'),label=base?'base':'final',audit=process.argv.includes('--audit'),diag=process.argv.includes('--diag');
const cameras=JSON.parse(fs.readFileSync(path.join(ROOT,'cameras.json'))),errors=[],runs=[];
const art=process.argv.includes('--art-only');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),f=path.resolve(ROOT,'.'+(pathname==='/'?'/index.html':pathname));
  if(!f.startsWith(ROOT)||pathname.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  let data=base&&/^\/js\/lm\/hoanbien(?:_site|_materials)?\.js$/.test(pathname)?fs.readFileSync(path.join(E,'base-source',path.basename(f))):fs.readFileSync(f);
  res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream','cache-control':'no-store'}).end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
let game;
try{
 if(diag){
  // Run in this lease's child rather than creating a second nested lease.
  // diag closes its browser and then exits; the OS closes this owned server.
  process.env.PW_PATH=new URL('./no_network_playwright.mjs',import.meta.url).href;
  process.argv=[process.execPath,fileURLToPath(new URL('../../tools/diag.mjs',import.meta.url)),'--port',String(server.address().port)];
  await import('../../tools/diag.mjs');
 }else{
  const {openGame}=await import('../../tools/qa/launch.mjs');
  const setups=[{tier:1,phone:false},{tier:3,phone:false},{tier:1,phone:true}].filter(s=>art?s.tier===3&&!s.phone:audit?!s.phone:!process.argv.includes('--phone-only')||s.phone);
  for(const setup of setups){
   const {tier,phone}=setup,hash=b=>createHash('sha256').update(b).digest('hex');
   const sourceHashes=Object.fromEntries(['hoanbien.js','hoanbien_site.js','hoanbien_materials.js'].map(n=>[n,hash(fs.readFileSync(base?path.join(E,'base-source',n):path.join(ROOT,'js/lm',n)))]));
   const run={tier,phone,label,sourceHashes,cameraSha256:hash(fs.readFileSync(path.join(ROOT,'cameras.json'))),errors:[]};runs.push(run);
   game=await openGame({port:server.address().port,quality:tier===1?'lite':'full',viewport:phone?{width:844,height:390}:art?{width:1280,height:720}:{width:1448,height:1086},deviceScaleFactor:phone?3:1,seed:1411,blockServiceWorkers:true,chromeArgs:['--use-angle=metal'],extra:`&qaTier=${tier}&time=10:00&timefreeze=1&weather=clear&seed=1411`,beforeNavigate:async pg=>{
    await pg.route('**/*',route=>{const u=new URL(route.request().url());return ['http:','https:'].includes(u.protocol)&&u.hostname!=='127.0.0.1'?route.abort():route.continue();});
   }});
   run.identity={tier:game.tier,gpu:game.gpu};
   if(!game.hpReadyMs)throw Error('game not ready '+JSON.stringify(game.errors));
   if(game.tier!==tier||!/Apple|Metal/i.test(game.gpu)||/SwiftShader|llvmpipe|software/i.test(game.gpu))throw Error('native identity failed '+JSON.stringify(run.identity));
   await game.cleanUI();
   await game.pg.addStyleTag({content:'body * { visibility:hidden!important }'});
   await game.pg.evaluate(()=>{const hp=__hp;hp.renderer.domElement.style.setProperty('visibility','visible','important');hp.pinQuality(true);hp.traffic?.setEnabled(false);hp.player.group.visible=false;document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('demoToolbar')?.remove();});
   // built inherits the planned layout. Truthiness also accepts that prototype
   // entry; require a published own entry before measuring or shooting.
   await game.pg.evaluate(()=>__hp.world.lmProc.releaseIdle?.());
   await game.pg.waitForFunction(()=>Object.hasOwn(__hp.world.lmProc.built,'hoanbien')&&Number.isFinite(__hp.world.lmProc.built.hoanbien.tris),null,{timeout:120000});
   run.published=await game.pg.evaluate(()=>{const b=__hp.world.lmProc.built.hoanbien;return {tris:b.tris,meshes:b.meshes,calls:b.calls,cacheHit:b.cacheHit};});
   const expected=base?(tier===1?4979:8635):JSON.parse(fs.readFileSync(path.join(E,`budget-T${tier}.json`))).tris;
   if(run.published.tris!==expected)throw Error('published module differs from source ledger: '+JSON.stringify(run.published));
   run.views=[];
   const poses=phone?[]:audit?[cameras.views[0]]:[...cameras.views];
   if(phone){
    // On the dry sidewalk strip, 1.6m above the module's actual terrace.
    const eye=[1226.1268836627637,3.95,1125.6197492328615],target=[1255.6990592606737,3.65,1144.3410320523258];
    poses.push({id:'phone-day',eye,target,fov:55,time:10/24,phone:true},{id:'phone-2100',eye,target,fov:55,time:21/24,phone:true});
   }
   for(const view of poses){
    const W=view.phone?844:1448,H=view.phone?390:1086,DPR=view.phone?3:1;
    const details=await game.pg.evaluate(async ({view,DPR})=>{
     const hp=__hp,T=hp.THREE;hp.aerialOff();hp.teleport(view.eye[0],view.eye[2],0,0,.1);hp.setTime(view.time??(13+53/60)/24);hp.setPR(DPR);
     const c=new T.PerspectiveCamera(view.fov,innerWidth/innerHeight,.1,16000);c.position.fromArray(view.eye);c.lookAt(...view.target);c.rotateZ(view.roll||0);c.updateMatrixWorld(true);hp._aerialCam=c;hp.player.group.visible=false;
     const own=[];hp.scene.traverse(o=>{if(o.name.startsWith('lmp_hoanbien_'))own.push(o);});
     for(const o of own){o.visible=true;o.frustumCulled=false;}
     const {groundHeightNoDeck}=await import('/js/terrain.js');
     const terrace=hp.world.decks?.yAt(view.eye[0],view.eye[2],2.35);
     const {planHoanbien,containsHoanbien}=await import('/js/lm/hoanbien_site.js'),plan=planHoanbien(),standingOnWalk=plan.cells.some(cell=>containsHoanbien([view.eye[0],view.eye[2]],cell.walk));
     if(view.phone&&(!standingOnWalk||Math.abs(view.eye[1]-terrace-1.6)>1e-6))throw Error('phone must stand on supported walk at eye height 1.6m');
     const vegetation=new Set();hp.scene.traverse(o=>{for(const m of (Array.isArray(o.material)?o.material:[o.material]))if([0x253321,0x2b3a25,0x3c4c32].includes(m?.emissive?.getHex()))vegetation.add(m);});
     const b=hp.world.lmProc.built.hoanbien;
     return {eye:view.eye,target:view.target,fov:c.fov,roll:view.roll||0,time:view.time??(13+53/60)/24,viewport:[innerWidth,innerHeight],devicePixelRatio,pixelRatio:hp.renderer.getPixelRatio(),drawingBuffer:[hp.renderer.domElement.width,hp.renderer.domElement.height],ground:groundHeightNoDeck(view.eye[0],view.eye[2]),terrace,eyeAboveTerrace:view.eye[1]-terrace,standingOnWalk,moduleBuilt:{own:Object.hasOwn(hp.world.lmProc.built,'hoanbien'),tris:b.tris,meshes:b.meshes,calls:b.calls},rawMeshCensusAvailable:own.length>0,meshCensusNote:own.length?'unmerged module meshes':'freezeStatic may have merged module names; empty list is not an absence or shadow proof',meshes:own.map(o=>({name:o.name,tris:o.geometry.index.count/3,alphaToCoverage:o.material.alphaToCoverage,castShadow:o.castShadow})),vegetationMaterials:[...vegetation].map(m=>({type:m.type,emissive:m.emissive.getHex(),emissiveIntensity:m.emissiveIntensity,colorSpace:m.map?.colorSpace,textureSize:[m.map?.image?.width,m.map?.image?.height]})),tier:hp.tier,gpu:hp.gpu};
    },{view,DPR});
    await game.pg.waitForTimeout(1600);
    const file=`${label}${art?'-art':''}-T${tier}-${view.id}.png`;
    if(!audit)await game.pg.screenshot({path:path.join(E,file)});
    run.views.push({id:view.id,...(!audit?{file}:{}),...details});
    console.log((audit?'HOANBIEN_AUDIT ':'HOANBIEN_SHOT ')+label+' T'+tier+' '+view.id);
   }
   run.errors=game.errors;await game.close();game=null;
  }
 }
}catch(e){errors.push(e.stack||String(e));process.exitCode=1;}
finally{await game?.close();await new Promise(r=>server.close(r));if(!diag)fs.writeFileSync(path.join(E,`${label}${art?'-art':audit?'-audit':process.argv.includes('--phone-only')?'-phone':''}-captures.json`),JSON.stringify({label,errors,runs},null,2)+'\n');}
