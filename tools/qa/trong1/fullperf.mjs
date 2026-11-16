// Whole-game comparison, with the same fixed veranda camera and frozen traffic.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
import {drumPose} from '../../../js/lm/thptnq_r1_pose.js';

const E=path.resolve(process.argv[2]),pose=drumPose(NQ_PLAN),rows=[];
const save=()=>fs.writeFileSync(path.join(E,'qa/fullperf.json'),JSON.stringify({
  method:'Whole game; same fixed veranda camera, seed, frozen 13:18 daylight and perfstatic traffic. Three alternating idle/playing samples per tier. Existing missing local assets are recorded separately.',
  rows,
},null,2)+'\n');
for(const quality of ['lite','full'])for(const base of [true,false]){
  let game;
  try{
    const port=JSON.parse(fs.readFileSync(path.join(E,'qa/server'+(base?'_base':'')+'.json'))).port;
    game=await openGame({port,quality,seed:0x54524f4e,extra:'&nq2011=1&time=13.18&timefreeze=1&perfstatic=1',
      chromeArgs:['--use-angle=metal'],blockServiceWorkers:true,
      beforeNavigate:pg=>pg.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())});
    assert.ok(game.hpReadyMs);assert.match(game.gpu,/Metal|Apple/);
    await game.pg.evaluate(()=>__hp.nq.ready);
    await game.pg.evaluate(({pose,y0})=>{
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
      for(const id of ['titleScreen','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}
      const hp=__hp,p=pose.standPoint;hp.teleport(p.x,p.z,pose.yaw,.3,3);hp.pState.pos.y=y0+pose.floorY;hp.pState.yaw=pose.yaw;
      const c=hp.camera.clone();c.position.set(pose.frontHead.x-pose.axis[0]*3,y0+pose.floorY+1.75,pose.frontHead.z-pose.axis[1]*3);
      c.lookAt(pose.centre.x,y0+pose.floorY+1.3,pose.centre.z);c.fov=48;c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();hp._aerialCam=c;
      // info.render.calls alone is only the last post-processing pass at T3.
      const renderer=hp.renderer,render=renderer.render;let calls=0;
      renderer.render=function(...args){const before=this.info.render.calls,result=render.apply(this,args);calls+=this.info.autoReset?this.info.render.calls:this.info.render.calls-before;return result;};
      hp.trong1ReadCalls=()=>{const value=calls;calls=0;return value;};
    },{pose,y0:NQ_PLAN.Y0});
    await game.pg.waitForTimeout(1500);
    const samples=[];
    for(let i=0;i<3;i++)for(const playing of base?[false]:[false,true]){
      if(!base){
        await game.pg.evaluate(({playing,pose,y0})=>{const hp=__hp,d=hp.nq.qa.drum;d.stop(null);hp.pState.pos.y=y0+pose.floorY;hp.pState.yaw=pose.yaw;if(playing){if(!d.open()||!d.choose('ba_hoi'))throw Error('round did not start');}}, {playing,pose,y0:NQ_PLAN.Y0});
        if(playing)await game.pg.waitForTimeout(3050);
      }
      const sample=await game.pg.evaluate(async playing=>{
        const deltas=[],calls=[];let previous;
        for(let i=0;i<120;i++)await new Promise(resolve=>requestAnimationFrame(t=>{
          const frameCalls=__hp.trong1ReadCalls();if(previous!==undefined&&i>=20){deltas.push(t-previous);calls.push(frameCalls);}previous=t;resolve();
        }));
        calls.sort((a,b)=>a-b);
        return {playing,tier:__hp.tier,gpu:__hp.gpu,fps:1000/(deltas.reduce((a,b)=>a+b,0)/deltas.length),calls:calls[Math.floor(calls.length/2)],frames:deltas.length};
      },playing);
      samples.push(sample);
      if(!base)await game.pg.evaluate(()=>__hp.nq.qa.drum.stop(null));
    }
    // Include the same existing asset-retry horizon on BASE and candidate.
    await game.pg.waitForTimeout(15000);
    const median=playing=>samples.filter(s=>s.playing===playing).map(s=>s.fps).sort((a,b)=>a-b)[1];
    const row={base,quality,tier:game.tier,gpu:game.gpu,samples,idleMedian:median(false),errors:game.errors,http:game.failedResponses};
    if(!base){row.playingMedian=median(true);row.deltaPercent=(row.playingMedian/row.idleMedian-1)*100;}
    rows.push(row);save();console.log('TRONG1_FULLPERF '+JSON.stringify({base,quality,idle:row.idleMedian,playing:row.playingMedian,deltaPercent:row.deltaPercent}));
  }finally{await game?.close();save();}
}
