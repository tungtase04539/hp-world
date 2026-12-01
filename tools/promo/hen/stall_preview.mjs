// node mac-kit/mac_gpulock.mjs run -- node tools/promo/hen/stall_preview.mjs
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {serveActivities} from '../../qa/act_overlay_host.mjs';
import {PW_URL} from '../../qa/pw.mjs';
import {FISH_STALLS} from '../../../js/lm/fish_stall_site.js';
import {live,sharedRoot,ffmpeg} from './session.mjs';

if(!process.env.HPWORLD_GPU_LOCK)throw Error('Chợ Sắt capture requires gpulock');
const {chromium}=await import(PW_URL);
const dir=path.resolve('E/fish-stalls'),destination=path.join(sharedRoot,'jobs-out/HENFILM4');
const tmp=fs.mkdtempSync(path.join(sharedRoot,'tmp/HENFILM4-market-'));
process.env.TMPDIR=tmp;
fs.mkdirSync(dir,{recursive:true});
const file=(name,ext)=>path.join(dir,name+'.'+ext);

async function measure(page){
  return page.evaluate(async()=>{
    const h=__hp,r=h.renderer,meshes=window.tableMeshes;
    const layers=meshes.map(m=>m.layers.mask);
    const show=enabled=>meshes.forEach((m,i)=>{m.layers.mask=enabled?layers[i]:0;});
    // Time completed game renders. RAFs which the game's frame cap skips do not count.
    async function gameFrames(n){
      const original=r.render,times=[],calls=[];
      try{
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('No market frames')),60000);
          r.render=function(scene,camera,...rest){
            const result=original.call(this,scene,camera,...rest);
            if(scene===h.scene){
              times.push(performance.now());calls.push(r.info.render.calls);
              if(times.length===n+1){clearTimeout(timer);resolve();}
            }
            return result;
          };
        });
      }finally{r.render=original;}
      const sorted=calls.slice(1).sort((a,b)=>a-b),ms=times.at(-1)-times[0];
      return {frames:n,ms,fps:1000*n/ms,sceneCalls:sorted[Math.floor(n/2)],range:[sorted[0],sorted.at(-1)]};
    }
    const ambient=await gameFrames(96),both=[];
    try{
      if(meshes.length)for(const enabled of [false,true,true,false]){
        show(enabled);both.push({enabled,...await gameFrames(32)});
      }
      // Two renders inside a single JS task hold the traffic, sun and camera fixed.
      show(false);r.render(h.scene,h.camera);const off=r.info.render.calls;
      show(true);r.render(h.scene,h.camera);const on=r.info.render.calls;
      return {...ambient,sameFrame:{off,on},blocks:both};
    }finally{show(true);}
  });
}

async function capture(browser,origin,tag,tier){
  const ctx=await browser.newContext({viewport:{width:1080,height:700},deviceScaleFactor:1,serviceWorkers:'block'});
  try{
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    await ctx.addInitScript(()=>{
      localStorage.setItem('hp3d.coach.enabled','off');
      localStorage.setItem('hp3d.appearance.v1','{"gender":"male"}');
      let seed=314159;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
    });
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const quality=tier===3?'full':'lite';
    await page.goto(origin+'/index.html?qa=1&qaTier='+tier+'&quality='+quality+'&assetsrc=pages&server=off&time=8.25&timefreeze=1&weather=clear&labels=0&aq=0&dynres=off',
      {waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(()=>window.__hp?.teleport&&!document.querySelector('#startBtn.loading'),null,{timeout:210000});
    await page.evaluate(()=>{
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();
    });
    await page.waitForFunction(()=>document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:90000});
    const state=await page.evaluate(sites=>{
      const h=__hp,w=h.world;h.pinQuality(true);h.setPR(1);h.teleport(-1115.8,277.9);h.setTime(8.25/24);h._aerialCam=h.camera;
      const eyeY=w.footSurfaceY(-1112.7,281.6,2)+1.70;
      window.sceneView=(eye,look,fov)=>{
        h.camera.position.fromArray(eye);h.camera.up.set(0,1,0);h.camera.lookAt(...look);h.camera.fov=fov;
        h.camera.updateProjectionMatrix();h.camera.updateMatrixWorld(true);
      };
      window.setMarketWide=()=>sceneView([-1112.7,eyeY,281.6],[-1118.65,3.27,276.57],60);setMarketWide();
      h.hooks.on('frame',()=>{h.player.group.visible=false;if(h.player.blob)h.player.blob.visible=false;});
      const meshes=[];h.scene.traverse(o=>{if(o.name.startsWith('chosat_fish_'))meshes.push(o);});
      window.tableMeshes=meshes;
      return {tier:h.tier,gpu:h.gpu,eyeY,meshes:meshes.map(m=>({name:m.name,tris:m.geometry.index.count/3})),
        surface:sites.map(s=>({site:s,feet:w.footSurfaceY(s.x,s.z,2),blocked:!w.isFree(s.x+.05,s.z,.45),
          apron:[[0,0],[-1,-1],[1.25,-1],[1.25,1],[-1,1]].map(([u,v])=>w.roadNet.surfaceAt(s.x+u,s.z+v))})),
        approach:[277.25,277.55,277.85,278.15,278.45].map(z=>w.isFree(-1110,z,.45))};
    },FISH_STALLS);
    if(state.tier!==tier||!/Apple.*Metal/.test(state.gpu))throw Error('Unexpected graphics profile '+JSON.stringify(state));
    if(tag==='after'&&(state.meshes.length!==3||!state.approach.every(Boolean)||
       state.surface.some(s=>!s.blocked||s.apron.some(y=>y!==.25))))throw Error('Market layout failed');
    await page.waitForFunction(()=>!__hp.world.lmProc.pending,null,{timeout:120000});
    await page.waitForTimeout(900);
    const perf=await measure(page);
    const delta=perf.sameFrame.on-perf.sameFrame.off;
    if(tag==='after'&&(delta<=0||delta>(tier===3?6:3)))throw Error('Draw budget '+delta);
    async function photo(name,eye,look,fov=60,hour=8.25){
      await page.evaluate(({eye,look,fov,hour})=>{
        const h=__hp;h.setTime(hour/24);h.dayNight.update(0,h.pState.pos,h.camera);
        if(eye)sceneView(eye,look,fov);else setMarketWide();
      },{eye,look,fov,hour});
      await page.waitForTimeout(450);
      const b64=await page.evaluate(()=>{
        const h=__hp;h.renderer.render(h.scene,h.camera);return h.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
      });
      fs.writeFileSync(file(name,'jpg'),Buffer.from(b64,'base64'));
    }
    await photo(tag+'-wide-t'+tier);
    if(tag==='after'){
      if(tier===3){
        for(const [i,s] of FISH_STALLS.entries())await photo('stall-'+(i+1),[s.x+.40,3.90,s.z+1.96],[s.x+.05,2.94,s.z+.03],44);
        await photo('night',null,null,60,20.4);
      }
      await page.evaluate(async()=>{
        __hp.teleport(-1110,277.25);document.querySelector('[data-coach="resident.later"]')?.click();__hp.coach?.clear();
        (await import('/js/ui.js')).closeDialogue();
      });
      await page.waitForTimeout(260);await page.keyboard.press('e');await page.locator('.gear-panel[data-mode="shop"]').waitFor({timeout:10000});
      state.shopOpened=true;
    }
    if(errors.length)throw Error(errors.join('\n'));
    fs.writeFileSync(file(tag+'-perf-t'+tier,'json'),JSON.stringify({...state,...perf,errors},null,2));
    console.log(tag,tier,perf.fps.toFixed(2),perf.sameFrame);
  }finally{await ctx.close();}
}

function sheet(){
  const labels=[['stall-1','Sạp cá nục'],['stall-2','Sạp cá hồng'],['stall-3','Sạp tôm và cua'],
    ['after-wide-t3','Quang Trung   /   08 giờ 15'],['night','Quang Trung   /   20 giờ 24'],['after-wide-t1','Quang Trung   /   08 giờ 15   /   TIER 1']];
  const codec=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-y','-threads','2','-filter_threads','2',...args]);
  for(const [i,[name,label]] of labels.entries()){
    const filter="scale=720:466:flags=lanczos,pad=720:510:0:0:color=0x182522,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='"+label+"':fontsize=21:fontcolor=0xf2eddf:x=16:y=477";
    codec('-i',file(name,'jpg'),'-vf',filter,'-frames:v','1',path.join(tmp,'p'+i+'.png'));
  }
  const result=path.join(tmp,'stall_preview.jpg');
  codec('-start_number','0','-i',path.join(tmp,'p%d.png'),'-vf','tile=3x2:padding=6:color=0x182522','-frames:v','1','-q:v','2',result);
  fs.mkdirSync(destination,{recursive:true});fs.renameSync(result,path.join(destination,'stall_preview.jpg'));
}
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--force-color-profile=srgb']});
  for(const [tag,revision] of [['before','d8714e2ea'],['after',live]]){
    const host=await serveActivities({port:0,revision}),origin='http://127.0.0.1:'+host.address().port;
    try{for(const tier of [3,1])await capture(browser,origin,tag,tier);}
    finally{await new Promise(resolve=>host.close(resolve));}
  }
  sheet();
}finally{
  try{await browser?.close();}finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
