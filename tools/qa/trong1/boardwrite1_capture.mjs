// BOARDWRITE1 — khung hình viết bảng trong lớp học (trước/sau, PC cao nhất + qaTier=1). Chạy dưới khoá GPU:
//   node tools/qa/gpulock.mjs run -- node tools/qa/trong1/boardwrite1_capture.mjs <outDir>
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {openGame} from '../launch.mjs';
const OUT=path.resolve(process.argv[2]??'out/cu_chi');fs.mkdirSync(path.join(OUT,'qa'),{recursive:true});
process.argv[2]=OUT;const {server}=await import('./serve.mjs');const port=server.address().port;
const ASSETS=/ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync('js/assets.js','utf8'))[1];
const BASE=Object.fromEntries(['js/nq/interior/controller.js','js/nq/glue/install.js'].map(f=>['/'+f,execFileSync('git',['show','0b2e05dbc:'+f],{encoding:'utf8',maxBuffer:1<<24})]));
const result={runs:[]};
try{
for(const build of ['before','after'])for(const tier of ['full','t1']){
  const errors=[];let g;
  try{
    g=await openGame({port,quality:tier==='full'?'full':'lite',viewport:{width:960,height:720},extra:'&server=off&nq2011=1&time=10.5&timefreeze=1'+(tier==='t1'?'&qaTier=1':''),blockServiceWorkers:true,
      beforeNavigate:pg=>{pg.on('pageerror',e=>errors.push(e.message));return pg.route('**/*',route=>{const u=new URL(route.request().url());
        if(u.hostname==='127.0.0.1'&&/^\/assets(_lite)?\/.*\.glb$/.test(u.pathname)&&!fs.existsSync(path.join(process.cwd(),u.pathname))){try{return route.fulfill({status:200,contentType:'model/gltf-binary',body:execFileSync('git',['show',ASSETS+':'+u.pathname.slice(1)],{maxBuffer:1<<28})});}catch{return route.fulfill({status:404,body:''});}}
        if(build==='before'&&BASE[u.pathname])return route.fulfill({status:200,contentType:'text/javascript',body:BASE[u.pathname]});return route.continue();});}});
    const pg=g.pg;
    await pg.waitForFunction(()=>window.__hp?.nq?.qa,null,{timeout:180000});await pg.evaluate(()=>__hp.nq.ready);
    await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();for(const id of ['titleScreen','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}});
    const entered=await pg.evaluate(async()=>{const qa=__hp.nq.qa;if(!await qa.enter('nq_lop_hoc'))return 'enter';if(!qa.walkTo('write_board'))return 'walk';return 'ok';});
    await pg.waitForTimeout(2500);
    const info=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,acted:null}));info.entered=entered;
    info.acted=await pg.evaluate(()=>__hp.nq.qa.act('write_board'));
    await pg.addStyleTag({content:'[role=dialog],dialog,[class^=nqBoard]{opacity:0!important;pointer-events:none!important}dialog::backdrop{background:transparent!important;backdrop-filter:none!important}'});
    // QA-only close-up: the interior camera is an 8 m overview; render the room scene through a near camera instead.
    await pg.evaluate(async()=>{const T=await import('three'),R=__hp.renderer,orig=R.render.bind(R);window.__closeCam=new T.PerspectiveCamera(45,innerWidth/innerHeight,.05,60);
      R.render=(scene,cam)=>orig(scene,scene!==__hp.scene&&window.__closeView?window.__closeCam:cam);});
    const run={build,tier,info,shots:[],numbers:[]};result.runs.push(run);
    let last=0;
    for(const [phase,at] of [['vao',100],['viet_dong1',700],['viet_dong1b',1300],['xuong_dong2',2300],['dong3',4100]]){
      await pg.waitForTimeout(at-last);last=at;
      run.numbers.push({phase,state:await pg.evaluate(()=>__hp.nq.state().room?.gesture??null)});
      for(const view of ['sau','ben']){
        await pg.evaluate(view=>{const c=window.__closeCam;window.__closeView=view;if(view==='sau')c.position.set(4.25,1.95,2.15);else c.position.set(2.05,1.65,1.25);c.lookAt(3.3,1.4,.3);c.updateMatrixWorld();},view);
        await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const name=`${build}_${tier}_viet_${phase}_${view}.jpg`;await pg.screenshot({path:path.join(OUT,name),type:'jpeg',quality:88});run.shots.push(name);
      }
    }
    await pg.keyboard.press('Escape');await pg.waitForTimeout(120);
    const name=`${build}_${tier}_viet_tha_sau.jpg`;await pg.evaluate(()=>{window.__closeView='sau';});await pg.screenshot({path:path.join(OUT,name),type:'jpeg',quality:88});run.shots.push(name);
    run.errors=errors;
  }catch(e){result.runs.push({build,tier,fatal:String(e.stack||e),errors});}
  finally{await g?.close?.();}
}
}finally{fs.writeFileSync(path.join(OUT,'qa','boardwrite1.json'),JSON.stringify(result,null,1));server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log('BOARDWRITE1_CAPTURE '+JSON.stringify(result.runs.map(r=>({build:r.build,tier:r.tier,info:r.info,errors:r.errors,fatal:r.fatal?.slice(0,300)}))));
