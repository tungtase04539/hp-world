// E15FU matched A/B in the actual game world/composer. A sampled traffic vehicle
// is held at its recorded pose; live traffic is hidden through the existing QA API.
// No light, exposure, bloom or material substitution. This is functional/art QA.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {session,enter,arg} from './browser.mjs';
const tier=+arg('tier','3'),root=path.resolve(arg('root',process.cwd()));
const out=arg('out',`/work/evidence/e15fu/world-t${tier}`);
const basePath=arg('base-kit','/work/evidence/e15fu/models_kit_base.js');
const base=fs.readFileSync(basePath,'utf8');
// Freeze the source before game boot; an edit during a slow software boot must
// not make the reported disk hash differ from the module loaded by the page.
fs.mkdirSync(out,{recursive:true});
const afterPath=path.join(out,'models_kit_after.js');
fs.writeFileSync(afterPath,fs.readFileSync(path.join(root,'js/models_kit.js')));
process.argv.push('--kit',afterPath);
const s=await session(root,out,`/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&time=10&timefreeze=1&weather=clear&server=off`);
try {
  await enter(s,10);
  s.log.gpu=await s.page.evaluate(()=>__hp.gpu);
  if(s.log.tier!==tier)throw Error(`requested T${tier}, got T${s.log.tier}`);
  s.log.baseSHA256=createHash('sha256').update(base).digest('hex');
  s.log.afterSHA256=createHash('sha256').update(fs.readFileSync(afterPath)).digest('hex');
  await s.page.route('**/js/models_kit_e15fu_base.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:base}));
  await s.page.evaluate(()=>__hp.teleport(53,-459,0,.1,6));
  await s.page.waitForFunction(()=>{
    const hp=__hp,p=hp.pState.pos;
    const near=hp.traffic.agents.filter(a=>Number.isFinite(a.y)&&Math.hypot(a.x-p.x,a.z-p.z)<100);
    return near.some(a=>a.type==='car')&&near.some(a=>a.type==='bike');
  },null,{timeout:180000,polling:1000});
  s.log.actors=await s.page.evaluate(async()=>{
    const hp=__hp,T=hp.THREE,after=await import('/js/models_kit.js'),before=await import('/js/models_kit_e15fu_base.js');
    const p=hp.pState.pos,actors=[];
    for(const type of ['car','bike']) {
      const candidates=hp.traffic.agents.filter(a=>a.type===type&&Number.isFinite(a.y)&&Math.hypot(a.x-p.x,a.z-p.z)<100);
      // Choose a sedan/underbone when available; otherwise keep the actual type.
      const preferred=type==='car'?'sedan':'underbone';
      candidates.sort((a,b)=>+(b.kind===preferred)-+(a.kind===preferred)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
      const a=candidates[0];
      const actor={id:a.audioId,type,kind:a.kind,position:[a.x,a.y,a.z],heading:a.h,paint:a.paint.toArray(),opt:a.opt||0,meshes:{}};
      for(const [version,M] of [['before',before],['after',after]]) {
        const g=type==='car'?M.carGeometry(a.kind):M.motorbikeGeometry(a.kind,{rider:'ride'});
        for(const [name,values,size] of [['aOpt',[actor.opt],1],['aShirt',a.shirt.toArray(),3],['aShirt2',a.shirt2.toArray(),3]])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),size));
        const mesh=new T.InstancedMesh(g,M.kitMaterial({std:hp.tier>=2,shirts:true,name:'e15fu-world-'+version}),1);
        mesh.name='e15fu-'+version+'-'+type;mesh.setColorAt(0,a.paint);
        const matrix=new T.Matrix4().makeRotationY(a.h);matrix.setPosition(a.x,a.y,a.z);mesh.setMatrixAt(0,matrix);
        mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;mesh.updateMatrixWorld(true);hp.scene.add(mesh);
        actor.meshes[version]=mesh;
      }
      actors.push(actor);
    }
    hp.traffic.setEnabled(false);hp.npc4?.setEnabled(false);hp.player.group.visible=false;
    window.__e15fu={before,after,actors};
    return actors.map(({meshes,...record})=>record);
  });
  s.log.method='Sampled live traffic pose/model/paint/options; clone from production before/after builders in the real game scene. Live traffic/NPC4/player hidden for matched A/B; same world lights, sky IBL, fog, shadows and game composer. No photometry or performance claim from world images.';
  s.save();
  const cases=[{type:'car',front:true,time:10,versions:['before','after']}];
  if(tier===3)cases.push(...[{type:'car',front:true},{type:'car',front:false},{type:'bike',front:false}].map(c=>({...c,time:21,versions:['after']})));
  for(const c of cases)for(const version of c.versions) {
    s.log.phase=`capture ${c.time} ${c.type} ${c.front?'front':'rear'} ${version}`;s.save();
    const record=await s.page.evaluate(async({type,front,time,version})=>{
      const hp=__hp,T=hp.THREE,F=window.__e15fu,a=F.actors.find(a=>a.type===type);
      hp.setTime(time/24);
      for(const actor of F.actors)for(const mesh of Object.values(actor.meshes))mesh.visible=false;
      const mesh=a.meshes[version];mesh.visible=true;
      const [x,y,z]=a.position,fx=Math.sin(a.heading),fz=Math.cos(a.heading);
      const forward=front?1:-1,back=type==='car'?6:3.6,side=type==='car'?2.25:1.3,eye=type==='car'?1.45:1.2,look=type==='car'?.8:.7;
      const cam=new T.PerspectiveCamera(40,hp.camera.aspect,.1,6000);
      cam.position.set(x+fx*back*forward+fz*side,y+eye,z+fz*back*forward-fx*side);cam.lookAt(x,y+look,z);cam.updateMatrixWorld(true);
      hp._aerialCam=cam;hp.camOcclusion(false);
      // setTime applies the actual world lighting immediately. Mirror that same
      // night value to the duplicate input module before the next rendered frame.
      F.before.KIT_U.uNight.value=F.after.KIT_U.uNight.value=hp.dayNight.night;
      const ch=front?F.after.CH.HEAD_LENS:F.after.CH.TAIL_LENS,g=mesh.geometry,k=g.attributes.aKit,p=g.attributes.position,matrix=new T.Matrix4();mesh.getMatrixAt(0,matrix);
      const points=[];
      for(let i=0;i<k.count;i++)if(k.getX(i)===ch) {
        const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix).project(cam);points.push([(v.x*.5+.5)*640,(-v.y*.5+.5)*360]);
      }
      const box=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
      await new Promise(r=>requestAnimationFrame(r));
      return {type,kind:a.kind,id:a.id,time,version,front,camera:cam.position.toArray(),lookAt:[x,y+look,z],fov:cam.fov,lampBox:box,night:F.after.KIT_U.uNight.value,exposure:hp.renderer.toneMappingExposure,bloom:hp.bloomPass?{enabled:hp.bloomPass.enabled,strength:hp.bloomPass.strength,radius:hp.bloomPass.radius,threshold:hp.bloomPass.threshold}:null};
    },{...c,version});
    const file=`t${tier}_${c.time}_${c.type}_${c.front?'front':'rear'}_${version}.png`;
    await s.page.screenshot({path:path.join(out,file),timeout:300000});
    s.log.shots.push({...record,file});s.save();
  }
  s.log.assetFetch=await s.page.evaluate(()=>__hp.assetFetchLog?.());
  if(s.log.pageerrors.length)process.exitCode=1;
} finally {await s.close();}
