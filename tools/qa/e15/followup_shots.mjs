// E15FUFU: controlled base/candidate pairs. Hardware runs belong under the
// host GPU lock. --hardware refuses a software renderer; the box is preflight only.
// --base-module must be the exact supplied models_kit.js, exported BEFORE editing.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {session,enter,arg,sleep} from './browser.mjs';
const root=path.resolve(arg('root',process.cwd())),out=path.resolve(arg('out','/work/evidence/e15fufu/pairs'));
const base=path.resolve(arg('base-module','/work/evidence/e15fufu/base-models_kit.js'));
const hardware=process.argv.includes('--hardware'),scene=arg('scene','world');
if(!['world','studio'].includes(scene))throw Error('--scene world|studio');
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const source={base:{path:base,sha256:hash(base)},candidate:{path:path.join(root,'js/models_kit.js'),sha256:hash(path.join(root,'js/models_kit.js'))}};
if(source.base.sha256===source.candidate.sha256)throw Error('Baseline and candidate must differ.');
const profiles=hardware?[{name:'pc',width:1280,height:720,dpr:1},{name:'phone',width:390,height:844,dpr:3}]:[{name:'box',width:640,height:360,dpr:1}];
const cases=[...[4,6].flatMap(distance=>[10,21].map(hour=>({type:'sedan',facing:1,distance,hour}))),...[10,21].flatMap(hour=>[{type:'sedan',facing:-1,distance:6,hour},{type:'scooter',facing:-1,distance:4,hour}])];
fs.mkdirSync(out,{recursive:true});
const inventory={source,scene,hardwareRequested:hardware,profiles,shots:[],sessions:[],note:'No performance measurements. Distances are along the vehicle axis from the nominal body end plane; camera/FOV/actual buffer size are recorded. Studio is isolated fixed lighting; world uses game sky, environment and postprocessing.'};
const save=()=>fs.writeFileSync(path.join(out,'inventory.json'),JSON.stringify(inventory,null,2)+'\n');save();
for(const profile of profiles){
 const dir=path.join(out,profile.name),url=scene==='studio'?'/tools/qa/e15/bench.html':'/index.html?quality=auto&qa=1&qaTier=3&aq=0&labels=0&time=10&timefreeze=1&weather=clear&server=off&perfstatic=1';
 const s=await session(root,dir,url,{hardware,viewport:{width:profile.width,height:profile.height},deviceScaleFactor:profile.dpr,files:{'/js/e15fufu-base.js':base}});
 inventory.sessions.push(path.relative(out,path.join(dir,'summary.json')));save();
 try{
  s.log.source=source;s.log.scene=scene;
  if(scene==='studio')await s.page.waitForFunction(()=>window.benchReady,null,{timeout:120000});
  else {
   await enter(s,10);
   await s.page.evaluate(()=>{__hp.teleport(53,-459,0,.1,6);});await sleep(5000);
   // Stop scheduling frames after one pending frame; both variants then see the
   // same world and camera. onBeforeRender/async world work may still introduce
   // background noise: world pairs are visual references, not pixel-identity gates.
   await s.page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await sleep(5000);
   await s.page.evaluate(async()=>{
    const hp=__hp,T=hp.THREE;
    window.__e15kits={base:await import('/js/e15fufu-base.js'),candidate:await import('/js/models_kit.js')};
    hp.scene.traverse(o=>{if(/^traffic_/.test(o.name))o.visible=false;});
    window.__e15position=[53,hp.gh(53,-459),-459];
    window.__e15subject=null;
    window.__e15render=({variant,type,facing,distance,hour,profile})=>{
     const M=__e15kits[variant],bike=M.BIKE_TYPES.includes(type),g=bike?M.motorbikeGeometry(type,{det:2}):M.carGeometry(type);
     if(__e15subject){hp.scene.remove(__e15subject);__e15subject.geometry.dispose();}
     g.setAttribute('aOpt',new T.InstancedBufferAttribute(new Float32Array([0]),1));
     const mesh=new T.InstancedMesh(g,M.kitMaterial({std:true,name:'e15fufu-world'}),1);
     const [x,y,z]=__e15position;mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(x,y,z));mesh.setColorAt(0,new T.Color(0x4d7284));mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;
     hp.scene.add(mesh);mesh.updateMatrixWorld(true);window.__e15subject=mesh;
     const end=bike?(facing>0?g.boundingBox.max.z:-g.boundingBox.min.z):g.userData.len/2;
     const camera=new T.PerspectiveCamera(50,profile.width/profile.height,.1,6000);
     camera.position.set(x,y+.9,z+facing*(end+distance));camera.lookAt(x,y+.9,z);camera.updateMatrixWorld(true);hp._aerialCam=camera;
     hp.setPR(profile.dpr);hp.setTime(hour/24);hp.dayNight.update(0,hp.pState.pos,camera);
     const night=hp.dayNight.night;hp.traffic.setNight(night);for(const kit of Object.values(__e15kits))kit.KIT_U.uNight.value=night;
     if(hp.bloomPass){hp.bloomPass.enabled=night>.04;hp.bloomPass.strength=night*.6;hp.bloomPass.threshold=1.06/hp.renderer.toneMappingExposure;}
     hp.world.updateDynMatrices();hp.scene.updateMatrixWorld(true);hp.renderer.shadowMap.needsUpdate=true;
     if(hp.post.composer){hp.post.scenePass.camera=camera;hp.post.composer.render();}else hp.renderer.render(hp.scene,camera);
     const gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
     return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),tier:hp.tier,night,exposure:hp.renderer.toneMappingExposure,position:__e15position,camera:camera.position.toArray(),fov:camera.fov,drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],tri:M.triCount(g)};
    };
   });
  }
  for(const item of cases)for(const variant of ['base','candidate']){
   let row;
   if(scene==='studio'){
    row=await s.page.evaluate(async({variant,item,profile})=>{await useKit(variant==='base'?'/js/e15fufu-base.js':'/js/models_kit.js');return renderCase({...item,tier:3,night:+(item.hour===21),parked:false,...profile});},{variant,item,profile});
   }else row=await s.page.evaluate(o=>__e15render(o),{variant,...item,profile});
   if(hardware&&/swiftshader|llvmpipe|softpipe|software|lavapipe|basic render/i.test(row.gpu))throw Error('Hardware capture refused: '+row.gpu);
   if(row.tier!==3)throw Error('Expected T3, got '+row.tier);
   if(row.drawingBuffer[0]!==profile.width*profile.dpr||row.drawingBuffer[1]!==profile.height*profile.dpr)throw Error('Drawing buffer does not match requested profile.');
   const filename=`${item.type}_${item.facing>0?'front':'rear'}_${item.hour}h_${item.distance}m_${variant}.png`,file=path.join(dir,filename);
   if(scene==='studio'){fs.writeFileSync(file,Buffer.from(row.png.split(',')[1],'base64'));delete row.png;}
   else await s.page.screenshot({path:file,timeout:300000});
   const record={...item,variant,profile:profile.name,file:path.relative(out,file),sha256:hash(file),...row};
   inventory.shots.push(record);s.log.shots.push(record);s.log.gpu=row.gpu;s.log.tier=row.tier;s.save();save();
  }
  if(s.log.pageerrors.length||s.log.consoleErrors.length||s.log.failed.length)throw Error('Capture has page/console/request errors; inspect summary.json.');
 }catch(error){s.log.fatal=error.message;inventory.fatal=error.message;save();throw error;}
 finally{await s.close();}
}
console.log(JSON.stringify({out,scene,hardwareRequested:hardware,shots:inventory.shots.length}));
