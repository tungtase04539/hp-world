// Run each immutable city revision under mac_gpulock. Both passes use the same lens and seed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {serveActivities} from '../act_overlay_host.mjs';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';

const [tag,ref]=process.argv.slice(2);
if(!['before','after'].includes(tag)||!ref||!process.env.HPWORLD_GPU_LOCK)throw Error('views.mjs before|after REV under gpulock');
const revision=execFileSync('git',['rev-parse',ref+'^{commit}'],{encoding:'utf8'}).trim();
const work=path.join(os.homedir(),'hp-world-work'),frames=path.resolve('E/fleet-views');
const tmp=fs.mkdtempSync(path.join(work,'tmp/HENFILM5-views-'));
process.env.TMPDIR=tmp;
fs.mkdirSync(frames,{recursive:true});
const sunset=17.92;
const pier={key:'pier',eye:[-24,3.8,-1008],target:[270,5.4,-1130],fov:33};
const bank={key:'quay',eye:[310,5.8,-1012],target:[600,6.7,-1167],fov:49};
const aerial={key:'aerial',eye:[175,610,-730],target:[175,0,-1165],span:1650};

async function capture(browser,origin,tier){
  const context=await browser.newContext({viewport:{width:1200,height:700},deviceScaleFactor:1,serviceWorkers:'block'});
  try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await context.addInitScript(()=>{
      localStorage.setItem('hp3d.coach.enabled','off');
      localStorage.setItem('hp3d.appearance.v1','{"gender":"male"}');
      let seed=314159;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    });
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/WebGLProgram: Shader Error|VALIDATE_STATUS false/.test(m.text()))errors.push(m.text());});
    await page.goto(origin+'/index.html?qa=1&qaTier='+tier+'&quality='+(tier===3?'full':'lite')+
      '&assetsrc=pages&server=off&timefreeze=1&weather=clear&labels=0&aq=0&dynres=off',{waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(()=>window.__hp?.teleport&&!document.querySelector('#startBtn.loading'),null,{timeout:180000});
    await page.evaluate(()=>{
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
      document.querySelector('#startBtn').click();
    });
    await page.waitForFunction(()=>document.querySelector('#titleScreen.hidden'),null,{timeout:90000});
    const profile=await page.evaluate(()=>{
      const h=__hp;h.pinQuality(true);h.setPR(1);
      h.hooks.on('frame',()=>{h.player.group.visible=false;if(h.player.blob)h.player.blob.visible=false;});
      return {tier:h.tier,gpu:h.gpu,canvas:[h.renderer.domElement.width,h.renderer.domElement.height]};
    });
    if(profile.tier!==tier||!/Apple.*Metal/.test(profile.gpu)||profile.canvas.join('x')!=='1200x700')throw Error(JSON.stringify(profile));
    let perf,aerialHulls;
    for(const [v,hour] of [[pier,sunset],...(tier===3?[[pier,21]]:[]),...(tier===3&&tag==='after'?[[bank,sunset],[aerial,15.6]]:[])]){
      await page.evaluate(({v,hour})=>{
        const h=__hp,aspect=1200/700;
        const cam=v.span?new h.THREE.OrthographicCamera(-v.span/2,v.span/2,v.span/(2*aspect),-v.span/(2*aspect),.15,6000):
          new h.THREE.PerspectiveCamera(v.fov,aspect,.15,6000);
        h.teleport(v.key==='aerial'?v.target[0]:v.eye[0],v.key==='aerial'?v.target[2]:v.eye[2]);h.setTime(hour/24);
        cam.position.fromArray(v.eye);cam.lookAt(...v.target);cam.updateMatrixWorld(true);
        h._aerialCam=cam;h.dayNight.update(0,h.pState.pos,cam);
      },{v,hour});
      await page.waitForFunction(()=>!__hp.world.lmProc?.pending,null,{timeout:120000});
      await page.waitForTimeout(1100);
      if(!perf){
        perf=await page.evaluate(async()=>{
          const h=__hp,r=h.renderer,cam=h._aerialCam,scene=h.scene;
          const meshes=[];scene.traverse(o=>{if(o.isMesh&&(/^port_sector_/.test(o.name)||o.name==='port_quay_cranes'))meshes.push(o);});
          if(!meshes.length)throw Error('Missing live fleet meshes');
          const after=scene.onAfterRender,times=[],calls=[];
          try{
            await new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>reject(Error('No city frames')),60000);
              scene.onAfterRender=function(...args){
                after.apply(this,args);
                if(args[2]!==cam)return;
                times.push(performance.now());calls.push(r.info.render.calls);
                if(times.length===65){clearTimeout(timer);resolve();}
              };
            });
          }finally{scene.onAfterRender=after;}
          // Both draws see the same simulation frame and use the normal frustum and distance culling.
          const layers=meshes.map(m=>m.layers.mask);
          let off,on;
          try{
            meshes.forEach(m=>m.layers.mask=0);r.render(scene,cam);off=r.info.render.calls;
          }finally{meshes.forEach((m,i)=>m.layers.mask=layers[i]);}
          r.render(scene,cam);on=r.info.render.calls;
          return {frames:64,fps:64000/(times.at(-1)-times[0]),sceneCalls:calls.slice(1).sort((a,b)=>a-b)[32],
            sameFrame:{off,on,fleet:on-off},hours:h.dayNight.hours,night:h.dayNight.night,
            active:meshes.filter(m=>m.visible&&cam.layers.test(m.layers)).map(m=>m.name)};
        });
      }
      if(v.key==='aerial'){
        aerialHulls=await page.evaluate(async()=>{
          const {PORT_FLEET,hullParts,hullRing}=await import('/js/lm/port_fleet_layout.js');
          const h=__hp,p=new h.THREE.Vector3();
          return PORT_FLEET.filter(s=>hullParts(s).every(part=>hullRing(s,part).every(([x,z])=>{
            p.set(x,part.freeboard,z).project(h._aerialCam);
            return Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1;
          }))).map(s=>s.id);
        });
        if(aerialHulls.length!==35)throw Error('Incomplete aerial coverage');
      }
      const image=await page.evaluate(()=>{
        const h=__hp;h.renderer.render(h.scene,h._aerialCam);return h.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
      });
      const file=[tag,tier,v.key,hour===21?'night':hour===sunset?'sunset':'day'].join('-')+'.jpg';
      fs.writeFileSync(path.join(frames,file),Buffer.from(image,'base64'));
    }
    if(errors.length)throw Error(errors.join('\n'));
    const record={revision,...profile,...perf,pier,aerialHulls};
    fs.writeFileSync(path.join(frames,tag+'-'+tier+'.json'),JSON.stringify(record,null,2));
    console.log(tag,tier,perf.sameFrame,perf.fps.toFixed(2));
  }finally{await context.close();}
}

function makeSheet(){
  const cells=[
    ['before-3-pier-sunset','Bến Bính   /   Hoàng hôn   /   Trước'],['after-3-pier-sunset','Bến Bính   /   Hoàng hôn   /   Sau'],
    ['before-3-pier-night','Bến Bính   /   Đêm   /   Trước'],['after-3-pier-night','Bến Bính   /   Đêm   /   Sau'],
    ['after-3-quay-sunset','Kè Hoàng Diệu   /   Sau'],['after-3-aerial-day','Toàn cảnh sông Cấm   /   15 giờ 36   /   Sau'],
    ['before-1-pier-sunset','Bến Bính   /   TIER 1   /   Trước'],['after-1-pier-sunset','Bến Bính   /   TIER 1   /   Sau'],
  ];
  const ffmpeg=path.join(work,'jobs-out/PROMO_SHARED/bin/ffmpeg');
  const encode=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-y','-threads','2','-filter_threads','2',...args]);
  for(const [i,[file,label]] of cells.entries()){
    const vf="scale=960:560:flags=lanczos,pad=960:608:0:0:color=0x182127,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='"+label+"':fontsize=23:fontcolor=0xf8eedb:x=18:y=572";
    encode('-i',path.join(frames,file+'.jpg'),'-vf',vf,'-frames:v','1',path.join(tmp,'cell'+i+'.png'));
  }
  for(const tier of [3,1]){
    const read=tag=>JSON.parse(fs.readFileSync(path.join(frames,tag+'-'+tier+'.json')));
    const base=read('before'),after=read('after'),delta=after.sameFrame.fleet-base.sameFrame.fleet;
    if(base.gpu!==after.gpu||base.sameFrame.fleet<=0||after.sameFrame.fleet<=0||delta>(tier===3?10:5))throw Error('Fleet draw budget '+tier+': '+delta);
  }
  const jpg=path.join(tmp,'fleet2_views.jpg');
  encode('-i',path.join(tmp,'cell%d.png'),'-vf','tile=2x4:padding=6:color=0x182127','-frames:v','1','-q:v','2',jpg);
  fs.copyFileSync(jpg,path.join(work,'jobs-out/HENFILM5/fleet2_views.jpg'));
}
let host,browser;
try{
  host=await serveActivities({port:0,revision});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({headless:true,channel:'chrome',args:[...gpuChromeArgs(),'--ignore-gpu-blocklist','--force-color-profile=srgb']});
  for(const tier of [3,1])await capture(browser,'http://127.0.0.1:'+host.address().port,tier);
  if(tag==='after')makeSheet();
}finally{
  try{await browser?.close();}finally{
    if(host){host.closeAllConnections();await new Promise(r=>host.close(r));}
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
