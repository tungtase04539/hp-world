// INTEG2: real E/J keys and real gift/salute buttons on each immutable package.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';
// INTEG2 final acceptance: --out/--after-root/--phases/--tiers select one immutable package without touching earlier evidence.
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const out=path.resolve(arg('--out','/Users/macstudio/hp-world-work/jobs-out/INTEG2_SHARED')),roots={before:path.resolve('E/dist-base'),after:path.resolve(arg('--after-root','E/dist'))};let root=roots.before;fs.mkdirSync(out,{recursive:true});
const time=process.argv.includes('--night')?'night':'day';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';const f=path.resolve(root,rel);if(!f.startsWith(root+'/')||rel.split('/').some(v=>v.startsWith('.'))){res.writeHead(403).end();return;}if(rel==='favicon.ico'){res.writeHead(204).end();return;}res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).on('error',()=>res.writeHead(404).end()).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const runs=process.argv.includes('--resume')?JSON.parse(fs.readFileSync(path.join(out,'actions.json'))):[];let g;
try{for(const tier of arg('--tiers','1,3').split(',').map(Number))for(const phase of arg('--phases','before,after').split(','))for(const ceremony of ['flowers','flag']){
 if(runs.some(r=>r.phase===phase&&r.tier===tier&&r.ceremony===ceremony&&(r.time??'day')===time&&r.ok))continue;
 for(let i=runs.length-1;i>=0;i--)if(runs[i].phase===phase&&runs[i].tier===tier&&runs[i].ceremony===ceremony&&(runs[i].time??'day')===time)runs.splice(i,1);
 root=roots[phase];const run={phase,tier,ceremony,time,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'))),shots:[],ok:false};runs.push(run);const save=()=>fs.writeFileSync(path.join(out,'actions.json'),JSON.stringify(runs,null,2)+'\n');save();
 try{
  g=await openGame({port:server.address().port,quality:tier===1?'lite':'full',viewport:tier===1?{width:390,height:844}:{width:1280,height:800},mobile:tier===1,deviceScaleFactor:1,seed:73041,chromeArgs:['--use-angle=metal'],blockServiceWorkers:true,
   extra:`&server=off&assetsrc=pages&qaTier=${tier}&nq2011=1&nq2011sync=0&nq2011date=2026-11-20T07:46&nq2011ceremony=${ceremony}&time=${time==='day'?10.5:22}&timefreeze=1&memtour=0`,
   initialStorage:{'hp3d.nq.flowers.v1':JSON.stringify({v:1,claimDay:'2026-11-20',held:1,given:{}}),'hp3d.nq.role.v1':JSON.stringify({role:'student',name:'Minh An',khoa:'2026–2029',at:Date.now()})},
   beforeNavigate:pg=>pg.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())});
  assert.ok(g.hpReadyMs);assert.equal(g.tier,tier);assert.match(g.gpu,/Apple|Metal/);assert.doesNotMatch(g.gpu,/software|SwiftShader|llvmpipe/i);run.gpu=g.gpu;const pg=g.pg;
  await pg.waitForFunction(()=>window.__hp?.nq?.qa,null,{timeout:120000});await pg.evaluate(()=>__hp.nq.ready);await pg.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();await __hp.player.ready;});
  const shot=async id=>{const file=`${phase}-T${tier}-${time}-action-${id}.jpg`;await pg.screenshot({path:path.join(out,file),type:'jpeg',quality:85});run.shots.push({id,item:5,time,file});save();};
  if(ceremony==='flowers'){
   await pg.evaluate(()=>{const d=__hp.nq.qa.drum;__hp.teleport(d.pose.standPoint.x,d.pose.standPoint.z,d.pose.yaw,.3,3);__hp.pState.pos.y=d.y0+d.pose.floorY;__hp.pState.yaw=d.pose.yaw;__hp.pState.vy=0;});await pg.waitForTimeout(600);await pg.keyboard.press('e');
   await pg.locator('.nqDrumMenu button').first().click({timeout:8000});await shot('drum-ready');await pg.waitForTimeout(3000);await pg.keyboard.press('j');await pg.waitForTimeout(70);await shot('drum-strike');run.drum=await pg.evaluate(()=>__hp.nq.qa.drum.snapshot());assert.ok(run.drum.lastHit?.sounded,'real drum key sounds');await pg.keyboard.press('Escape');
   await pg.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js'),{yardLayout}=await import('/js/nq/yard/decor.js'),s=yardLayout(SITE).stalls[0],yaw=s.yaw*Math.PI/180;__hp.teleport(s.x+Math.sin(yaw)*3.05,s.z+Math.cos(yaw)*3.05,yaw+Math.PI,.3,3);});
   await pg.waitForFunction(()=>__hp.scene.getObjectByName('nq_teacher_aodai:nq_t03'),null,{timeout:60000});await pg.waitForTimeout(2500);await pg.keyboard.press('e');
   const highlighted=pg.locator('[data-nq-teacher-id="nq_t03"] button[data-highlight-gift]'),fallback=pg.locator('[data-nq-teacher-id="nq_t03"] button').filter({hasText:'Tặng hoa'}).first();
   await pg.waitForSelector('[data-nq-teacher-id="nq_t03"]',{timeout:8000});await (await highlighted.count()?highlighted.first():fallback).click({timeout:8000});await pg.waitForTimeout(200);run.flowers=await pg.evaluate(()=>!!__hp.nq.qa.gestures().flowers);assert.ok(run.flowers);await shot('flowers-give');await pg.waitForTimeout(700);await shot('flowers-receive');await pg.waitForTimeout(2000);await shot('flowers-bow');
  }else{
   await pg.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.25,9);});await pg.waitForTimeout(1000);await shot('flag-ready');await pg.locator('[data-nq-yardact="salute"]').click({timeout:8000});await pg.waitForTimeout(500);run.flag=await pg.evaluate(()=>({saluting:__hp.nq.state().yardActs.saluting,netPose:__hp.pState.nqSalute}));assert.equal(run.flag.saluting,true);assert.equal(run.flag.netPose,true);await shot('flag-salute');
  }
  run.ok=true;
 }catch(e){run.error=e.stack;process.exitCode=1;}
 finally{run.errors=g?.errors||[];if(run.errors.length){run.ok=false;process.exitCode=1;}await g?.close();g=null;save();console.log('INTEG2_ACTIONS '+JSON.stringify({phase,tier,ceremony,time,ok:run.ok,errors:run.errors,error:run.error}));}
}}finally{await g?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));}
process.exit(process.exitCode||0);
