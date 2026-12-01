// WORLD1: serial, real-GPU evidence. All fixtures and route overrides are QA-only.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {openGame,args} from './launch.mjs';

const A=args(),mode=A.get('mode','shots'),variant=A.get('variant','before');
const out=path.resolve(A.get('out','C:/Users/Admin/hp-world-work/jobs-out/WORLD1/evidence'));
const port=+A.get('port','18240'),base='b5304f073b57f2447d62de66df15b4961f562e76';
if(!Number.isInteger(port)||port<18240||port>18259)throw Error('WORLD1 requires ports 18240..18259');
const tiers=A.get('tiers','1,3').split(',').map(Number),times=A.get('times','10,21').split(',').map(Number);
const groups=A.get('groups','mall,rain,ridge,yard').split(',');
const dir=path.join(out,variant);fs.mkdirSync(dir,{recursive:true});
const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
const save=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
const poses={
  mall:{eye:[-212.4,4.2,2767.5],target:[-160,9,2767.5],fov:62},
  south:{eye:[112,4.2,2333],target:[112,4.5,2410],fov:62},
  alley:{eye:[-185.23,4.2,2081.86],target:[-161,4.5,2034],fov:62},
  opera:{eye:[-5,4.2,83],target:[0,13,9],fov:62},
  dbp:{eye:[53.2048,3.7,-460.9895],target:[46.8565,4.4,-399.3154],fov:62},
  anbien:{eye:[-127,4.1,142],target:[-127,5,102],fov:62},
  ridge:{eye:[235,4.5,1236],target:[273,5.8,1242],fov:58,terrain:true},
  yard:{eye:[-610.85,1.7,1110.32],target:[-619.6,6.5,1120],fov:86,terrain:true},
};
function log(event,g,data={}){console.log(JSON.stringify({event,tier:g.tier,gpu:g.gpu,url:g.pg.url(),camera:g.pose??null,...data}));}
function errors(g){return {errors:g.errors,failedResponses:g.failedResponses,networkFailures:g.networkFailures.map(r=>({path:new URL(r.url).pathname,error:r.error}))};}
async function open(t,time,{cityx=false,rain=false,phone=false,override=false,hlod=true}={}){
  const startup=[];
  const g=await openGame({port,quality:phone?(t===1?'lite':'full'):'auto',seed:314159,blockServiceWorkers:true,captureNetwork:true,
    viewport:phone?{width:390,height:844}:{width:1280,height:720},deviceScaleFactor:phone?3:1,mobile:phone,
    initialStorage:{'hp3d.coach.enabled':'false'},
    extra:`&qaTier=${t}&server=off&assetsrc=local&time=${time}&timefreeze=1&weather=${rain?'thunderstorm':'clear'}${cityx?'&cityx=1':''}${hlod?'':'&hlod=0'}`,
    beforeNavigate:async pg=>{
      pg.setDefaultTimeout(45000);
      pg.on('console',m=>{if(m.type()==='error'||/boot|device|error/i.test(m.text()))startup.push({type:m.type(),text:m.text().slice(0,400)});});
      pg.on('requestfailed',r=>startup.push({type:'requestfailed',url:r.url(),error:r.failure()?.errorText}));
      const diagnostic=setTimeout(async()=>{
        const state=await pg.evaluate(()=>({url:location.href,ready:!!window.__hp,title:document.title,body:document.body.innerText.slice(-1600)})).catch(e=>({error:e.message}));
        fs.writeFileSync(path.join(out,`startup-t${t}-${time}-${mode}.json`),JSON.stringify({state,startup},null,2));
      },90000);diagnostic.unref();pg.on('close',()=>clearTimeout(diagnostic));
      if(override||A.has('base-runtime'))for(const name of A.has('base-runtime')?['weatherfx','cityx_materials','lm/kit','lm/dinhhk']:['weatherfx'])await pg.route(`**/js/${name}.js`,route=>route.fulfill({status:200,contentType:'text/javascript',body:execFileSync('git',['show',`${base}:js/${name}.js`])}));
      // CPU arrays normally retire after upload. Retain them only for owner rays.
      if(mode==='slab'||mode==='pale'||phone)await pg.route('**/js/citygen.js',async route=>{
        const response=await route.fetch(),source=await response.text();
        await route.fulfill({response,body:source.replace('const freeArr = function () { this.array = null; };','const freeArr = function () {};')});
      });
    }});
  try{
    if(!g.hpReadyMs||g.tier!==t||!/RTX 4060/.test(g.gpu))throw Error(`GPU/boot mismatch: ${JSON.stringify({tier:g.tier,gpu:g.gpu,...errors(g),startup})}`);
    if(cityx)await g.pg.waitForFunction(()=>__hp.cityx||__hp.cityxError,null,{timeout:60000});
    await g.cleanUI();
    await g.pg.evaluate(async()=>{
      (await import('/js/ui3/activity-overlay.js')).closeActivity();
      (await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
      document.querySelector('[data-coach="resident.later"]')?.click();
    });
    await g.pg.addStyleTag({content:'body>*:not(#scene){visibility:hidden!important}'});
    await install(g);g.pose=await g.pg.evaluate(()=>({eye:__hp.camera.position.toArray(),fov:__hp.camera.fov}));log('boot',g,{time,phone,rain,cityx});return g;
  }catch(e){await g.close();throw e;}
}
async function install(g){await g.pg.evaluate(()=>{
  const h=__hp,T=h.THREE;
  window.__w1Aim=s=>{
    const eye=[...s.eye],target=[...s.target];
    if(s.terrain){eye[1]+=h.gh(eye[0],eye[2]);target[1]+=h.gh(target[0],target[2]);}
    const c=new T.PerspectiveCamera(s.fov||62,h.camera.aspect,.1,6000);c.position.fromArray(eye);c.lookAt(...target);c.updateMatrixWorld(true);
    const dx=target[0]-eye[0],dz=target[2]-eye[2],l=Math.hypot(dx,dz)||1;
    const back=s.back??(s.terrain?8:0);
    h.teleport(eye[0]-back*dx/l,eye[2]-back*dz/l,0,.05,.1);h.camOcclusion(false);
    h.camera.copy(c);h.camera.updateMatrixWorld(true);h._aerialCam=c;h.player.group.visible=false;
    if(s.terrain){const w=h.scene.getObjectByName('water');if(w)w.visible=false;}
    return {eye,target,fov:c.fov,aspect:c.aspect,terrain:!!s.terrain,playerBack:back};
  };
  window.__w1Meta=()=>({tier:h.tier,gpu:h.gpu,url:location.href,camera:{eye:h._aerialCam.position.toArray(),direction:h._aerialCam.getWorldDirection(new T.Vector3()).toArray(),fov:h._aerialCam.fov}});
  window.__w1Drawn=(o,material)=>{
    let visible=true;for(let p=o;p;p=p.parent)visible&&=p.visible;
    return visible&&material?.visible!==false&&o.layers.test(h._aerialCam.layers);
  };
  window.__w1Matrix=(o,i,m)=>{
    const a=o.instanceMatrix;
    if(a?.isInterleavedBufferAttribute)m.fromArray(a.data.array,i*a.data.stride+a.offset);
    else o.getMatrixAt(i,m);
    return m;
  };
  window.__w1Owner=o=>{
    const names=[];for(let p=o;p;p=p.parent)if(p.name)names.push(p.name);const n=names.join('/');
    return /traffic|vehicle|veh_/.test(n)?'js/traffic*.js / js/models_kit.js':/horizon/.test(n)?'js/horizon_worker.js / js/horizon_city.js':/cityx/.test(n)?'CITYX content / js/cityx_materials.js':/chuahang|chua/.test(n)?'js/lm/chuahang.js':/dinhhk/.test(n)?'js/lm/dinhhk.js':/ground|terrain/.test(n)?'js/world.js / js/terrain.js':/landuse/.test(n)?'js/landuse.js':n;
  };
  window.__w1Ray=(pixels)=>{
    h.scene.updateMatrixWorld(true);const c=h._aerialCam,rc=new T.Raycaster(),objects=[],unavailable=[];
    const proxies=[];
    h.scene.traverse(o=>{if(o.isMesh){if(o.geometry?.attributes.position?.array){
      if(o.isInstancedMesh&&o.instanceMatrix.isInterleavedBufferAttribute){
        // Traffic deliberately disables raycast and uses stride-28 matrices.
        // Standard getMatrixAt reads the wrong offsets for this attribute.
        for(let i=0;i<o.count;i++){const proxy=new T.Mesh(o.geometry,o.material);proxy.matrixAutoUpdate=false;proxy.matrixWorld.copy(__w1Matrix(o,i,new T.Matrix4()).premultiply(o.matrixWorld));proxy.userData={w1Source:o,instanceId:i};proxies.push(proxy);}
      }else objects.push(o);
    }else unavailable.push(o.name);}});
    return {unavailable, rays:pixels.map(([x,y])=>{
      rc.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),c);
      const hits=rc.intersectObjects(objects.concat(proxies),false).slice(0,48).map(hit=>{
        const o=hit.object.userData.w1Source||hit.object,instanceId=hit.object.userData.w1Source?hit.object.userData.instanceId:hit.instanceId,mat=Array.isArray(o.material)?o.material[hit.face?.materialIndex||0]:o.material;
        let matrix=o.matrixWorld.clone();if(instanceId!==undefined)matrix.multiply(__w1Matrix(o,instanceId,new T.Matrix4()));
        return {name:o.name,uuid:o.uuid,parent:o.parent?.name,owner:__w1Owner(o),material:mat?.name||mat?.type,alphaTest:mat?.alphaTest,transparent:mat?.transparent,instanceId:instanceId??null,faceIndex:hit.faceIndex,position:new T.Vector3().setFromMatrixPosition(matrix).toArray(),point:hit.point.toArray(),radius:Math.hypot(hit.point.x,hit.point.z),distance:hit.distance,visible:o.visible,materialVisible:mat?.visible,drawn:__w1Drawn(o,mat)};
      });
      for(const hit of hits)hit.shaderRejected=hit.name==='sky_dome'?'sky shader writes far depth':hit.name==='horizon_ground'&&hit.radius<1598&&!h.horizonCity?.stats().coreProxy?'terrain fade is zero inside radius 1598 outside core overview':null;
      return {pixel:[x,y],hits,firstDrawn:hits.find(r=>r.drawn&&!r.shaderRejected)||null,backgroundRule:'Object visibility is recorded separately from known sky/terrain shader rejection'};
    })};
  };
  window.__w1Near=(radius=3)=>{
    h.scene.updateMatrixWorld(true);const rows=[],eye=h._aerialCam.position,m=new T.Matrix4(),box=new T.Box3();
    h.scene.traverse(o=>{
      if(!o.isMesh||!o.geometry?.attributes.position?.array)return;
      const geo=o.geometry;if(!geo.boundingBox)geo.computeBoundingBox();if(!geo.boundingBox)return;
      const count=o.isInstancedMesh?o.count:1;
      // Broad-phase bounds avoid expanding distant instance batches on every frame.
      if(o.isInstancedMesh&&!o.instanceMatrix.isInterleavedBufferAttribute){if(!o.boundingSphere)o.computeBoundingSphere();if(o.boundingSphere&&o.boundingSphere.clone().applyMatrix4(o.matrixWorld).distanceToPoint(eye)>radius)return;}
      for(let i=0;i<count;i++){
        if(o.isInstancedMesh){__w1Matrix(o,i,m);m.premultiply(o.matrixWorld);}else m.copy(o.matrixWorld);
        box.copy(geo.boundingBox).applyMatrix4(m);const distance=box.distanceToPoint(eye);if(distance>radius)continue;
        const mat=Array.isArray(o.material)?o.material[0]:o.material;
        rows.push({name:o.name,parent:o.parent?.name,owner:__w1Owner(o),instanceId:o.isInstancedMesh?i:null,material:mat?.name||mat?.type,visible:o.visible,materialVisible:mat?.visible,drawn:__w1Drawn(o,mat),distance,position:new T.Vector3().setFromMatrixPosition(m).toArray(),min:box.min.toArray(),max:box.max.toArray()});
      }
    });
    return {meshes:rows,player:{visible:h.player.group.visible,position:h.player.group.position.toArray()},vehicles:h.vehicles.map(v=>({type:v.type,position:v.mesh.position.toArray(),distance:v.mesh.position.distanceTo(eye),visible:v.mesh.visible})).filter(v=>v.distance<radius+8)};
  };
});}
async function aim(g,p,wait=6000){g.pose=await g.pg.evaluate(s=>__w1Aim(s),p);await g.pg.waitForTimeout(wait);}
async function snapshot(g){return g.pg.evaluate(()=>new Promise(resolve=>{
  const h=__hp,previous=h.scene.onAfterRender,rows=[];
  h.scene.onAfterRender=function(...a){previous.apply(this,a);rows.push({...h.renderer.info.render});if(rows.length===3){h.scene.onAfterRender=previous;const med=k=>rows.map(r=>r[k]).sort((a,b)=>a-b)[1],rain=h.scene.getObjectByName('weather_rain'),u=rain?.material.uniforms;resolve({...__w1Meta(),render:{calls:med('calls'),triangles:med('triangles'),points:med('points')},renderSource:'median of 3 main-scene onAfterRender, before compositor',cityx:h.cityx?.stats()??null,hlod:h.horizonCity?.stats(),weather:h.weather.rendered,rainParticles:rain?{count:rain.geometry.attributes.position.count,splashCount:Array.from(rain.geometry.attributes.aSplash.array).filter(x=>x>.5).length,center:u.uCenter.value.toArray(),floorBase:u.uFloorBase.value,light:u.uLightColor?.value.toArray(),roofSize:[u.uRoof.value.image.width,u.uRoof.value.image.height]}:null,rows});}};
}));}
async function shot(g,name,extra={}){
  const file=`${name}-t${g.tier}-${g.time===21?'night':'day'}.png`;
  await g.pg.screenshot({path:path.join(dir,file),timeout:45000});const row={file,pose:g.pose,...extra,...await snapshot(g)};log('frame',g,{file,render:row.render});return row;
}
async function ridgePoses(g){return g.pg.evaluate(async()=>{
  const h=__hp,{LM_POLY}=await import('/js/landmark_polys.js'),P=LM_POLY.dinhhk;
  const ox=(P[0][0]+P[1][0]+P[2][0]+P[11][0])/4,oz=(P[0][1]+P[1][1]+P[2][1]+P[11][1])/4;
  let ux=(P[1][0]-P[0][0]+P[2][0]-P[11][0])/2,uz=(P[1][1]-P[0][1]+P[2][1]-P[11][1])/2;
  const len=Math.hypot(ux,uz);ux/=len;uz/=len;
  const {groundHeightNoDeck}=await import('/js/terrain.js');
  const low=Math.min(...P.map(p=>groundHeightNoDeck(...p))),base=low>.8?Math.min(low,2.6):2,yr=base+9.9,L=(25.2+4.8)*.56;
  const R0=[ox-ux*L/2,yr,oz-uz*L/2],R1=[ox+ux*L/2,yr,oz+uz*L/2],mid=[ox,yr+1.4,oz];
  const gable=[ox+ux*15,yr,oz+uz*15],ridgeTop=yr+.82;
  return {R0,R1,gable,ridgeTop,base,along:{eye:[gable[0]+ux*22,ridgeTop+2,gable[2]+uz*22],target:mid,fov:58,back:8},oblique:{eye:[ox+(ux-uz)*25/Math.SQRT2,ridgeTop+2,oz+(uz+ux)*25/Math.SQRT2],target:mid,fov:58,back:8}};
});}
async function rainFrames(g,name){
  const frames={shown:[],hidden:[]},w=1280,h=720;
  const phase=A.has('rain-phase')?+A.get('rain-phase'):null;
  const hiddenControl=A.has('rain-hidden-control');
  if(hiddenControl&&phase!==null)throw Error('The hidden-rain control must keep the scene moving');
  if(phase!==null)await g.pg.evaluate(phase=>{
    const r=__hp.scene.getObjectByName('weather_rain');r.userData.w1Before=r.onBeforeRender;
    r.onBeforeRender=function(...a){r.userData.w1Before.apply(this,a);r.material.uniforms.uTime.value=phase;};
    // Supplemental isolation: hold the scene while toggling rain so traffic and
    // wind cannot masquerade as rain in the shown/hidden difference.
    const request=window.requestAnimationFrame,cancel=window.cancelAnimationFrame,pending=new Map();let id=0;
    window.__w1PauseRAF={request,cancel,pending};
    window.requestAnimationFrame=cb=>{pending.set(--id,cb);return id;};
    window.cancelAnimationFrame=id=>id<0?pending.delete(id):cancel.call(window,id);
  },phase);
  if(phase!==null)await g.pg.waitForTimeout(100);
  try{
  for(let i=0;i<10;i++)for(const show of [true,false]){
    await g.pg.evaluate(({show,paused})=>{
      const h=__hp;h.scene.getObjectByName('weather_rain').material.visible=show;
      if(paused){if(h.post.composer)h.post.composer.render(0);else h.renderer.render(h.scene,h._aerialCam);}
    },{show:show&&!hiddenControl,paused:phase!==null});
    await g.pg.waitForTimeout(90);
    frames[show?'shown':'hidden'].push(await sharp(await g.pg.screenshot({timeout:45000})).removeAlpha().raw().toBuffer());
  }
  }finally{await g.pg.evaluate(()=>{
    const r=__hp.scene.getObjectByName('weather_rain');r.material.visible=true;
    if(r.userData.w1Before){r.onBeforeRender=r.userData.w1Before;delete r.userData.w1Before;}
    const pause=window.__w1PauseRAF;if(pause){window.requestAnimationFrame=pause.request;window.cancelAnimationFrame=pause.cancel;for(const cb of pause.pending.values())requestAnimationFrame(cb);delete window.__w1PauseRAF;}
  });}
  const med={},lum={};
  for(const [key,arrays]of Object.entries(frames)){
    const rgb=Buffer.alloc(w*h*3),l=new Float32Array(w*h);
    for(let p=0;p<w*h;p++){
      const values=arrays.map(a=>(.2126*a[p*3]+.7152*a[p*3+1]+.0722*a[p*3+2])/255);l[p]=median(values);
      for(let c=0;c<3;c++)rgb[p*3+c]=median(arrays.map(a=>a[p*3+c]));
    }
    med[key]=rgb;lum[key]=l;
    await sharp(rgb,{raw:{width:w,height:h,channels:3}}).png().toFile(path.join(dir,`${name}-${key}.png`));
  }
  const rain=[],delta=[],window=[],mask=Buffer.alloc(w*h),rainMask=Buffer.alloc(w*h);
  // Project the actual level horizon and exclude the known lamp heads.
  const lampBoxes=await g.pg.evaluate(()=>{const h=__hp,T=h.THREE,c=h._aerialCam;return(h.world.weatherLampHeads||[]).flatMap(v=>{const p=new T.Vector3(v.x,v.y,v.z).project(c);if(p.z<0||p.z>1)return[];const q=new T.Vector3(v.x+1,v.y+1,v.z).project(c),b={x:(p.x+1)*640,y:(1-p.y)*360,r:Math.max(8,Math.hypot(q.x-p.x,q.y-p.y)*640)};return b.x+b.r>=0&&b.x-b.r<1280&&b.y+b.r>=0&&b.y-b.r<720?[b]:[];});});
  const horizonY=await g.pg.evaluate(()=>{const h=__hp,c=h._aerialCam,v=c.getWorldDirection(new h.THREE.Vector3());v.y=0;v.normalize().multiplyScalar(100000).add(c.position).project(c);return (1-v.y)*360;});
  for(let p=0;p<w*h;p++){
    const x=p%w,y=Math.floor(p/w),d=lum.shown[p]-lum.hidden[p];
    if(d>8/255){rain.push(lum.shown[p]);delta.push(Math.abs(d));rainMask[p]=255;}
    if(y>=horizonY&&lum.hidden[p]>=.55&&!lampBoxes.some(b=>Math.hypot(x-b.x,y-b.y)<b.r)){window.push(lum.hidden[p]);mask[p]=255;}
  }
  await sharp(mask,{raw:{width:w,height:h,channels:1}}).png().toFile(path.join(dir,`${name}-windows.png`));
  await sharp(rainMask,{raw:{width:w,height:h,channels:1}}).png().toFile(path.join(dir,`${name}-rain-mask.png`));
  const batchBudget=await g.pg.evaluate(()=>{
    const h=__hp,r=h.scene.getObjectByName('weather_rain'),visible=r.material.visible,previous=h.scene.onAfterRender,counts={shown:[],hidden:[]};let key;
    // Synchronous paired renders share all traffic transforms and shader clocks.
    // Capture the main scene before the compositor resets renderer.info.
    h.scene.onAfterRender=function(...a){previous.apply(this,a);counts[key].push({...h.renderer.info.render});};
    try{for(key of ['shown','hidden'])for(let i=0;i<3;i++){
      r.material.visible=key==='shown';
      if(h.post.composer)h.post.composer.render(0);else h.renderer.render(h.scene,h._aerialCam);
    }}finally{r.material.visible=visible;h.scene.onAfterRender=previous;}
    const sample=rows=>Object.fromEntries(['calls','triangles','points'].map(k=>[k,rows.map(r=>r[k]).sort((a,b)=>a-b)[1]]));
    const shown=sample(counts.shown),hidden=sample(counts.hidden),delta=Object.fromEntries(Object.keys(shown).map(k=>[k,shown[k]-hidden[k]]));
    return {...__w1Meta(),method:'3 synchronous shown / hidden main-scene renders with identical scene state',shown,hidden,delta,particleCount:r.geometry.attributes.position.count,pass:delta.calls===1&&delta.triangles===0&&delta.points===r.geometry.attributes.position.count};
  });
  if(!batchBudget.pass)throw Error('Rain batch budget mismatch: '+JSON.stringify(batchBudget));
  return {method:hiddenControl?'negative control: rain hidden in both interleaved groups of 10 moving frames; delta > 8/255':'per-pixel Rec.709 median of 10 interleaved shown / hidden frames; delta > 8/255',negativeControl:hiddenControl,phase,pausedScene:phase!==null,batchBudget,rainPixels:rain.length,coverage:rain.length/(w*h),rainMedian:rain.length?median(rain):null,contrast:delta.length?delta.reduce((a,b)=>a+b,0)/delta.length:null,windowPixels:window.length,windowMedian:window.length?median(window):null,horizonY,lampBoxes};
}
async function captures(){
  const report=fs.existsSync(path.join(out,`shots-${variant}.json`))?JSON.parse(fs.readFileSync(path.join(out,`shots-${variant}.json`))):{base,variant,frames:[],runs:[]};
  for(const group of groups)for(const t of tiers)for(const time of group==='yard'?[21]:times){
    if(A.has('resume')&&report.runs.some(r=>r.group===group&&r.tier===t&&new URL(r.url).searchParams.get('time')===String(time)&&!r.errors?.length&&!r.failedResponses?.length))continue;
    const g=await open(t,time,{cityx:group==='mall',rain:group==='rain',phone:group==='yard',override:A.has('base-weather')});g.time=time;
    const run={group,tier:g.tier,gpu:g.gpu,url:g.pg.url(),camera:null};
    try{
      if(group==='mall'){await aim(g,poses.mall,14000);report.frames.push(await shot(g,'mall'));}
      if(group==='ridge'){
        const ridge=await ridgePoses(g);run.ridge=ridge;
        for(const [name,p]of [['front',poses.ridge],['along',ridge.along],['oblique',ridge.oblique]]){
          await aim(g,{...p,hideWater:true});await g.pg.evaluate(()=>{const w=__hp.scene.getObjectByName('water');if(w)w.visible=false;});
          report.frames.push(await shot(g,`ridge-${name}`,{ridge}));
        }
      }
      if(group==='yard'){
        await aim(g,poses.yard);const rays=await g.pg.evaluate(()=>__w1Ray([[195,800],[39,800],[117,800],[273,800],[351,800]]));
        const row=await shot(g,'yard',{rays});
        const {data,info}=await sharp(path.join(dir,row.file)).removeAlpha().raw().toBuffer({resolveWithObject:true});
        let sum=0,n=0;for(let y=Math.floor(info.height*.85);y<info.height;y++)for(let x=0;x<info.width;x++){const p=(y*info.width+x)*3;sum+=.2126*data[p]+.7152*data[p+1]+.0722*data[p+2];n++;}
        row.bottom15Luma=sum/n/255;report.frames.push(row);
      }
      if(group==='rain')for(const name of A.get('rain-views','opera,dbp,anbien').split(',')){
        await aim(g,poses[name]);const row=await shot(g,`rain-${name}`);row.rain=await rainFrames(g,`rain-${name}-t${t}-${time===21?'night':'day'}`);report.frames.push(row);save(`shots-${variant}.json`,report);
      }
      save(`shots-${variant}.json`,report);
    }finally{run.camera=g.pose;Object.assign(run,errors(g));report.runs.push(run);save(`shots-${variant}.json`,report);await g.close();}
    if(run.errors.length||run.failedResponses.length)throw Error(`Browser errors: ${JSON.stringify(run)}`);
  }
}
async function slab(){
  const report={base,attempts:[],retakes:[]};
  for(const [t,order]of [[3,false],[1,false],[3,true]]){
    const g=await open(t,order?10:21,{cityx:true});g.time=21;
    const row={tier:g.tier,gpu:g.gpu,url:g.pg.url(),camera:poses.south,a19BootOrder:order};
    try{
      if(order){
        for(const p of [poses.south,poses.alley,poses.mall,{eye:[400,122,1450],target:[200,15,1990],fov:68},{eye:[1490,122,590],target:[2050,15,740],fov:68}])await aim(g,p,13200);
        await g.pg.evaluate(()=>__hp.setTime(21/24));
      }
      await aim(g,poses.south,13200);
      await g.pg.evaluate(()=>{
        const h=__hp,previous=h.scene.onAfterRender,rows=[],begin=performance.now();window.__w1Slab={rows,captures:[],done:false};
        h.scene.onAfterRender=function(...a){previous.apply(this,a);const now=performance.now();
          const rays=__w1Ray([[780,520],[900,260]]),near=__w1Near(3);
          rows.push({at:now-begin,...__w1Meta(),rays,near});
          const hit=rays.rays[1].firstDrawn;
          const signature=hit?`${hit.name}:${hit.instanceId}`:'';
          if(hit?.distance<8&&signature!==__w1Slab.lastCapture&&__w1Slab.captures.length<4&&!__w1Slab.pending){
            __w1Slab.lastCapture=signature;
            __w1Slab.pending=true;setTimeout(()=>{__w1Slab.captures.push({at:now-begin,hit,png:h.renderer.domElement.toDataURL('image/png')});__w1Slab.pending=false;},0);
          }
          if(now-begin>=60000){h.scene.onAfterRender=previous;__w1Slab.done=true;}
        };
      });
      row.frames=[];
      for(let i=0;i<12;i++){await g.pg.waitForTimeout(5000);row.frames.push(await shot(g,`slab-t${t}-order${Number(order)}-${i}`));}
      await g.pg.waitForFunction(()=>__w1Slab.done,null,{timeout:15000});
      row.trace=await g.pg.evaluate(()=>__w1Slab.rows);
      row.events=await g.pg.evaluate(()=>__w1Slab.captures);
      for(let i=0;i<row.events.length;i++){
        const e=row.events[i];e.file=`slab-event-t${t}-order${Number(order)}-${i}.png`;
        fs.writeFileSync(path.join(dir,e.file),Buffer.from(e.png.split(',')[1],'base64'));delete e.png;
      }
    }finally{Object.assign(row,errors(g));report.attempts.push(row);save('slab.json',report);await g.close();}
  }
  for(const t of tiers)for(const time of times){
    const g=await open(t,time,{cityx:true});g.time=time;
    try{
      await aim(g,poses.south,13200);let clear=false;
      for(let i=0;i<40;i++){clear=await g.pg.evaluate(()=>{const n=__w1Near(8);return n.vehicles.every(v=>v.distance>=8)&&!n.meshes.some(m=>m.drawn&&/^traffic_(car|bike)/.test(m.name)&&m.distance<8);});if(clear)break;await g.pg.waitForTimeout(250);}
      if(!clear)await aim(g,{...poses.south,eye:[118,4.2,2333],target:[118,4.5,2410]});
      report.retakes.push(await shot(g,'south-clean',{near:await g.pg.evaluate(()=>__w1Near(8)),...errors(g)}));
      save('slab.json',report);
    }finally{await g.close();}
  }
}
async function pale(){
  const report={base,runs:[]};
  for(const hlod of [true,false]){
    const g=await open(2,13.2,{cityx:true,hlod});g.time=13.2;const row={hlod,tier:g.tier,gpu:g.gpu,url:g.pg.url(),frames:[]};
    try{
      for(const [d,x,z]of [[675,1590.33,-225],[650,1609.10,-200],[625,1627.86,-175],[600,1646.62,-150]]){
        const y=await g.pg.evaluate(({x,z})=>Math.max(__hp.gh(x,z),__hp.cityx?.topAt(x,z)||0)+1.6,{x,z});
        const fov=await g.pg.evaluate(()=>__hp.camera.fov);
        await aim(g,{eye:[x,y,z],target:[x+686,y,z+914],fov},12000);
        const rays=await g.pg.evaluate(()=>__w1Ray([[100,360],[200,355],[400,350]]));
        row.frames.push(await shot(g,`pale-${hlod?'hlod':'off'}-${d}`,{d,rays}));save('pale.json',report);
      }
    }finally{Object.assign(row,errors(g));report.runs.push(row);save('pale.json',report);await g.close();}
  }
}
async function perf(){
  const report={base,method:'Fresh browsers, alternating AB/BA, completed main-scene frame intervals, fixed Opera camera/night/thunderstorm; only weatherfx.js overridden',runs:[]};
  for(const t of tiers)for(let pair=0;pair<+A.get('pairs','3');pair++)for(const v of pair%2?['after','before']:['before','after']){
    const g=await open(t,21,{rain:true,override:v==='before'}),row={pair,variant:v,tier:g.tier,gpu:g.gpu,url:g.pg.url()};
    try{
      await aim(g,poses.opera,10000);row.camera=g.pose;
      row.measure=await g.pg.evaluate(seconds=>new Promise(resolve=>{
        const h=__hp,previous=h.scene.onAfterRender,start=performance.now(),intervals=[],calls=[],triangles=[];let last=null;
        h.scene.onAfterRender=function(...a){previous.apply(this,a);const now=performance.now();if(last!==null)intervals.push(now-last);last=now;calls.push(h.renderer.info.render.calls);triangles.push(h.renderer.info.render.triangles);if(now-start>=seconds*1000){h.scene.onAfterRender=previous;resolve({intervals,calls,triangles});}};
      }),+A.get('seconds','25'));
      const values=[...row.measure.intervals].sort((a,b)=>a-b);row.fps=1000/(values.reduce((a,b)=>a+b,0)/values.length);row.p95=values[Math.floor(values.length*.95)];
      row.callsMedian=median(row.measure.calls);row.trianglesMedian=median(row.measure.triangles);log('perf',g,{pair,variant:v,fps:row.fps,p95:row.p95});
    }finally{Object.assign(row,errors(g));report.runs.push(row);save('rain-perf.json',report);await g.close();}
    if(row.errors.length||row.failedResponses.length)throw Error('Browser errors in perf');
  }
}
if(mode==='shots')await captures();
else if(mode==='slab')await slab();
else if(mode==='pale')await pale();
else if(mode==='perf')await perf();
else throw Error(`Unknown WORLD1 mode ${mode}`);
