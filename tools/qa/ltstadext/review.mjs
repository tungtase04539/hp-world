// Four review screenshots maximum. Diagnostics do not save additional images.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {serve} from './run.mjs';
import {openGame} from '../launch.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const argv=process.argv.slice(2),option=(key,fallback)=>argv.includes(key)?argv[argv.indexOf(key)+1]:fallback;
const out=path.resolve(option('--out','/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F'));
const mode=option('--mode','before');
const calibration=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/ltstadext/survey.json'))).g2Calibration;
const sources=()=>Object.fromEntries(['lachtray_exterior.js','lachtray_materials.js','svd_lachtray.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,'js/lm',f))).digest('hex')]));
fs.mkdirSync(out,{recursive:true});
const specs=mode==='before'?[{id:'before-V3-PC-day',tier:3,width:1280,height:720,dpr:1,time:'13:00'}]
  :mode==='after'?[{id:'after-V3-PC-day',tier:3,width:1280,height:720,dpr:1,time:'13:00'},
    {id:'after-V3-PC-night',tier:3,width:1280,height:720,dpr:1,time:'21:00'},
    {id:'after-V3-phone-day',tier:1,width:390,height:844,dpr:3,time:'13:00'}]
  :mode==='ties'?[1,3].map(tier=>({id:'visible-ties-T'+tier,tier,width:1600,height:1200,dpr:1,time:'13:00'})):[];
if(!specs.length)throw Error('mode must be before, after or ties');
let host,game;
try {
  host=await serve(root);
  for(const spec of specs){
    const report={...spec,sourceHashes:sources(),views:[],started:new Date().toISOString()};
    const save=()=>fs.writeFileSync(path.join(out,spec.id+'.json'),JSON.stringify(report,null,2)+'\n');
    save();
    try{
      game=await openGame({port:host.port,quality:spec.tier===1?'lite':'full',viewport:{width:spec.width,height:spec.height},
        deviceScaleFactor:spec.dpr,mobile:spec.dpr===3,seed:calibration.seed,blockServiceWorkers:true,chromeArgs:['--use-angle=metal'],
        extra:`&qaTier=${spec.tier}&perfstatic=1&timefreeze=1&time=${spec.time}&weather=clear&traffic=off&aq=0&server=off&assetsrc=local`,
        beforeNavigate:async pg=>pg.route('**/*',r=>r.request().url().startsWith(host.origin)||/^(blob|data):/.test(r.request().url())?r.continue():r.abort())});
      if(!game.hpReadyMs||game.tier!==spec.tier||!/Apple|Metal/i.test(game.gpu)||/software|swiftshader|llvmpipe/i.test(game.gpu))throw Error('native publication/renderer gate');
      report.gpu=game.gpu;report.actualTier=game.tier;
      await game.cleanUI();
      await game.pg.addStyleTag({content:'body > :not(canvas) { visibility:hidden !important; } canvas { visibility:visible !important; }'});
      await game.pg.evaluate(async()=>{const hp=window.__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.pinQuality();hp.player.group.visible=false;});
      const views=mode==='ties'?calibration.views:calibration.views.filter(v=>v.id==='V3');
      for(const pose of views){
        await game.pg.evaluate(({pose,aspect})=>{
          const hp=window.__hp;window.__reviewOff?.();hp.teleport(pose.eye[0],pose.eye[2],0,0,.1);hp.camOcclusion(false);hp.player.group.visible=false;
          const freeze=()=>{hp.camera.position.fromArray(pose.eye);hp.camera.up.set(0,1,0);hp.camera.fov=pose.fov;hp.camera.aspect=aspect;hp.camera.lookAt(...pose.target);hp.camera.rotateZ(pose.roll||0);hp.camera.updateProjectionMatrix();hp.camera.updateMatrixWorld(true);};
          window.__reviewOff=hp.hooks.on('camera',freeze);freeze();
        },{pose,aspect:spec.width/spec.height});
        await game.pg.waitForTimeout(1600);
        const row=await game.pg.evaluate(async({pose,ties})=>{
          const hp=window.__hp,row={id:pose.id,camera:hp.camera.matrixWorld.toArray(),aspect:hp.camera.aspect,publication:hp.world.lmProc.built.svd_lachtray,render:{...hp.renderer.info.render}};
          if(ties){
            const THREE=await import('/lib/three.module.js'),{makeCtx,TARGETS}=await import('/js/lm/index.js'),{groundHeightNoDeck}=await import('/js/terrain.js'),{default:stadium}=await import('/js/lm/svd_lachtray.js');
            const {projectedVisibility,renderedWorldFrame}=await import('/tools/qa/ltstadext/visibility.mjs');
            const subject=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);subject.info=stadium.build(subject.k);
            row.visibility=await projectedVisibility({THREE,renderer:hp.renderer,scene:hp.scene,camera:hp.camera,subject,ties:pose.ties,frame:(w,h)=>renderedWorldFrame(hp,w,h)});
          }
          return row;
        },{pose,ties:mode==='ties'});
        report.views.push(row);
        if(mode!=='ties'){
          const ledgerPath=path.join(out,'native-frames.json'),ledger=fs.existsSync(ledgerPath)?JSON.parse(fs.readFileSync(ledgerPath)):[];
          if(ledger.length>=4||ledger.some(r=>r.id===spec.id))throw Error('four native screenshots maximum; no repeats');
          ledger.push({id:spec.id,width:spec.width,height:spec.height,dpr:spec.dpr,sourceHashes:report.sourceHashes});
          fs.writeFileSync(ledgerPath,JSON.stringify(ledger,null,2)+'\n');
          await game.pg.screenshot({path:path.join(out,spec.id+'.png')});
        }
        save();console.log('LTSTADEXTG2F_REVIEW '+JSON.stringify({capture:spec.id,view:pose.id,visibleTies:row.visibility?.visibleTieCount}));
      }
      report.sourceHashesEnd=sources();
      if(JSON.stringify(report.sourceHashesEnd)!==JSON.stringify(report.sourceHashes))throw Error('source changed during capture');
      report.complete=true;
    }finally{report.errors=[...(game?.errors||[])];report.httpErrors=[...(game?.failedResponses||[])];report.ended=new Date().toISOString();save();await game?.close();game=null;}
  }
}finally{await game?.close();await host?.close();}
