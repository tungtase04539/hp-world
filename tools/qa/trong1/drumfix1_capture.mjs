// DRUMFIX1 — khung hình vung/chạm/nảy của cú đánh trống ('mat','tang'), góc phim (sau-trái người đánh) và trước mặt,
// bản trước (drum.js gốc 0b2e05dbc qua route) và sau, TIER cao nhất + qaTier=1. Chạy dưới khoá GPU:
//   node tools/qa/gpulock.mjs run -- node tools/qa/trong1/drumfix1_capture.mjs <outDir>
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {openGame} from '../launch.mjs';
const OUT=path.resolve(process.argv[2]??'out/trong_truong');fs.mkdirSync(path.join(OUT,'qa'),{recursive:true});
process.argv[2]=OUT;const {server}=await import('./serve.mjs');const port=server.address().port;
const baseDrum=execFileSync('git',['show','0b2e05dbc:js/nq/world/drum.js'],{encoding:'utf8',maxBuffer:1<<24});
const result={runs:[]};
const ASSETS=/ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync('js/assets.js','utf8'))[1]; // GLBs come from the pinned assets-storage commit in the local git store
const builds=(process.env.DRUMFIX1_BUILDS??'before,after').split(',');
try{
for(const build of builds)for(const tier of ['full','t1']){
  const errors=[];let g;
  try{
    g=await openGame({port,quality:tier==='full'?'full':'lite',viewport:{width:960,height:720},extra:'&server=off&nq2011=1&time=10.5&timefreeze=1'+(tier==='t1'?'&qaTier=1':''),blockServiceWorkers:true,
      beforeNavigate:pg=>{pg.on('pageerror',e=>errors.push(e.message));return pg.route('**/*',route=>{const u=new URL(route.request().url());        if(u.hostname==='127.0.0.1'&&/^\/assets(_lite)?\/.*\.glb$/.test(u.pathname)&&!fs.existsSync(path.join(process.cwd(),u.pathname))){try{return route.fulfill({status:200,contentType:'model/gltf-binary',body:execFileSync('git',['show',ASSETS+':'+u.pathname.slice(1)],{maxBuffer:1<<28})});}catch{return route.fulfill({status:404,body:''});}}
        if(build==='before'&&u.pathname==='/js/nq/world/drum.js')return route.fulfill({status:200,contentType:'text/javascript',body:baseDrum});return route.continue();});}});
    const pg=g.pg;
    await pg.waitForFunction(()=>window.__hp?.nq?.qa?.drum,null,{timeout:180000});await pg.evaluate(()=>__hp.nq.ready);
    await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();for(const id of ['titleScreen','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}
      const hp=__hp,p=hp.nq.qa.drum.pose;hp.teleport(p.standPoint.x,p.standPoint.z,p.yaw,.3,3);hp.pState.pos.y=2+p.floorY;hp.pState.yaw=p.yaw;
      const real=performance.now.bind(performance),C=window.__drumClock={base:real(),realBase:real(),scale:1,set(t){this.base=t;this.realBase=real();this.scale=.01;},free(){this.base=performance.now();this.realBase=real();this.scale=1;}};performance.now=()=>C.base+(real()-C.realBase)*C.scale;/* QA slow motion x0.01, never a zero frame time */});
    await pg.waitForTimeout(1500);await pg.waitForFunction(()=>!window.__hp.world?.lmProc?.pending,null,{timeout:180000}).catch(()=>{});
    await pg.evaluate(()=>Promise.race([__hp.player.ready,new Promise(r=>setTimeout(r,60000))]));await pg.waitForTimeout(1500);
    const info=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,n1:__hp.player.n1Status?.(),open:__hp.nq.qa.drum.open()}));
    await pg.waitForTimeout(400);
    await pg.evaluate(()=>{document.querySelector('.nqDrum')?.style.setProperty('display','none');});
    const run={build,tier,info,shots:[],numbers:[]};result.runs.push(run);
    for(const surface of ['mat','tang']){
      // fresh session per surface so the chosen note is unjudged
      await pg.evaluate(async s=>{const {DRUM_PATTERNS}=await import('/js/nq/world/drum_patterns.js');const d=__hp.nq.qa.drum;if(d.snapshot().state!=='menu'){d.stop();d.open();}d.choose('vao_lop');const n=performance.now();__drumClock.set(n);
        const t=d.snapshot().t;window.__drumOrigin=n-t*1000;window.__drumNote=DRUM_PATTERNS.vao_lop.notes.find(n=>n.surface===s).t;},surface);
      await pg.evaluate(()=>{document.querySelector('.nqDrum')?.style.setProperty('display','none');});
      const spot=await pg.evaluate(()=>({x:__hp.pState.pos.x,y:__hp.pState.pos.y,z:__hp.pState.pos.z,yaw:__hp.pState.yaw,head:__hp.nq.qa.drum.pose.frontHead,axis:__hp.nq.qa.drum.pose.axis}));
      for(const [phase,offset] of [['vung',-120],['cham',0],['nay',90]]){
        const num=await pg.evaluate(([phase,offset,surface])=>{const d=__hp.nq.qa.drum;__drumClock.set(__drumOrigin+__drumNote*1000+offset);
          if(phase==='cham')d.strike(surface);d.tick();const s=d.snapshot();return {phase,surface,strike:s.strike??null,stick:d.stick.getWorldPosition(new (d.stick.position.constructor)()).toArray(),q:d.stick.quaternion.toArray()};},[phase,offset,surface]);
        // stick tip in world: base build -> -Y*0.60 from the stick origin
        num.tipWorld=await pg.evaluate(()=>{const d=__hp.nq.qa.drum,v=new (d.stick.position.constructor)(0,-.6,0);d.stick.updateMatrixWorld(true);return d.stick.localToWorld(v).toArray();});
        run.numbers.push(num);
        for(const view of ['phim','truoc']){
          await pg.evaluate(([view,spot])=>{const hp=__hp,c=hp.camera,y=spot.y,f=[Math.sin(spot.yaw),Math.cos(spot.yaw)],l=[f[1],-f[0]];
            const h=[-spot.axis[0],-spot.axis[1]];hp._aerialCam=c;
            const u=[h[1],-h[0]],side=Math.sign((spot.x-spot.head.x)*u[0]+(spot.z-spot.head.z)*u[1])||1;
            // phim: from the yard on the drummer's side, behind his shoulder (film angle); truoc: opposite side, sees his front
            const k=view==='phim'?1:-1,d=view==='phim'?2.6:2.4,o=view==='phim'?1.25:.9;c.position.set(spot.head.x+h[0]*d+u[0]*side*o*k,y+1.75,spot.head.z+h[1]*d+u[1]*side*o*k);
            c.fov=50;c.updateProjectionMatrix();c.lookAt((spot.x+spot.head.x)/2,y+1.25,(spot.z+spot.head.z)/2);c.updateMatrixWorld();},[view,spot]);
          await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          const name=`${build}_${tier}_${surface}_${phase}_${view}.jpg`;await pg.screenshot({path:path.join(OUT,name),type:'jpeg',quality:88});run.shots.push(name);
        }
      }
      await pg.evaluate(()=>{__drumClock.free();});
    }
    run.errors=errors;
  }catch(e){result.runs.push({build,tier,fatal:String(e.stack||e),errors});}
  finally{await g?.close?.();}
}
}finally{fs.writeFileSync(path.join(OUT,'qa','capture.json'),JSON.stringify(result,null,1));server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log('DRUMFIX1_CAPTURE '+JSON.stringify(result.runs.map(r=>({build:r.build,tier:r.tier,info:r.info,errors:r.errors,fatal:r.fatal?.slice(0,300)}))));
