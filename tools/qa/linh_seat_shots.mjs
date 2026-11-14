#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {openGame, args} from './launch.mjs';

const exec = promisify(execFile);
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.ogg':'audio/ogg'};

// Read pinned GLBs on demand from local Git objects. Neither assets nor the
// candidate checkout need hydration, and BASE gets exactly the same bytes.
export async function servePinnedRoot(root) {
  root = path.resolve(root);
  const assets = fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/export const ASSETS_SHA = '([a-f0-9]+)'/)[1];
  const cache = new Map(), missing = [];
  const server = http.createServer(async(req,res)=>{
    try {
      const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const relative = pathname === '/' ? 'index.html' : pathname.slice(1), file = path.resolve(root,relative);
      if (!file.startsWith(root+path.sep) || relative.split('/').some(s=>s.startsWith('.'))) {res.writeHead(403).end();return;}
      let body;
      if (/^(assets|assets_lite)\//.test(relative) && !fs.existsSync(file)) {
        if (!cache.has(relative)) cache.set(relative,exec('git',['-C',root,'cat-file','blob',`${assets}:${relative}`],{encoding:'buffer',timeout:60000,maxBuffer:128*1024*1024}).then(r=>r.stdout));
        body = await cache.get(relative);
      } else body = await fs.promises.readFile(file);
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(body);
    } catch {
      missing.push(req.url.split('?')[0]);res.writeHead(404).end('Missing local input');
    }
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {port:server.address().port,assets,missing,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}

export async function shots({root,tier,out,baseline=false}) {
  assert.ok([1,3].includes(tier));fs.mkdirSync(out,{recursive:true});
  const server = await servePinnedRoot(root), rows=[], perf=[];
  let g;
  const sourceSha256=Object.fromEntries(['js/benches.js','js/main.js','js/n1_character.js','js/npc4.js','js/ui/bench.js','js/ui/tour_tea.js','js/ui/story30_breakfast.js']
    .map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
  const summary={baseline,rootRevision:(await exec('git',['-C',root,'rev-parse','HEAD'],{timeout:30000})).stdout.trim(),sourceSha256,assets:server.assets,tier,rows,perf,errors:[],missing:server.missing,pass:false};
  try {
    g=await openGame({port:server.port,quality:tier===3?'full':'lite',extra:`&qaTier=${tier}&time=8&timefreeze=1&weather=clear`,
      chromeArgs:[process.platform==='darwin'?'--use-angle=metal':'--use-angle=d3d11'],blockServiceWorkers:true,initialStorage:{'hp3d.coach.enabled':'off'},
      beforeNavigate:async pg=>{
        await pg.route('**/*',route=>{
          const url=new URL(route.request().url());
          return ['127.0.0.1','localhost'].includes(url.hostname)||!['http:','https:'].includes(url.protocol)?route.continue():route.abort();
        });
      }});
    summary.gpu=g.gpu;summary.url=g.pg.url();assert.equal(g.tier,tier,'actual __hp.tier');
    assert.ok(!/swiftshader|llvmpipe|software/i.test(g.gpu)&&(process.platform!=='darwin'||/Apple|Metal/i.test(g.gpu)),'real (non-software) GPU required');
    assert.ok(g.hpReadyMs,'game ready');
    await g.pg.evaluate(async()=>{
      const hp=window.__hp,hooks=await import('/js/gamehooks.js');
      const ctx=await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,c)=>{off();resolve(c);});});
      ctx.resident?.coach?.setEnabled?.(false);ctx.resident?.lesson?.pause?.();
      const bench=await import('/js/ui/bench.js'),shared=await import('/js/shared/benches.js');
      const table=shared.BENCHES.findIndex(b=>b.id==='opera-tea');bench.init(ctx);
      const n=ctx.npcs.find(n=>n.data.id==='linh_sang');if(n){n.data.active=true;n.data.storySceneHidden=false;}
      const oldStaging=(await import('/js/ui/story2_staging.js')).createStory2Staging(ctx),tourStaging=(await import('/js/ui/tour_staging.js')).createTourStaging(ctx);
      let cleanup=null,priorQuest=ctx.tourQuest;
      window.__linhCapture={ctx,bench,table,shared,stage(scene){oldStaging.restore();tourStaging.restore();if(scene==='tea')tourStaging.apply('story.6.3');else oldStaging.apply('story.1.2');},
        async close(){cleanup?.();cleanup=null;ctx.tourTea?.dispose();ctx.tourQuest=priorQuest;oldStaging.restore();tourStaging.restore();bench.standUp(ctx);hp.seatQA&&await hp.seatQA.sit(null);},
        async setup(scene,gender){
          await this.close();hp.player.setGender(gender);await hp.player.ready;
          const p=bench.seatPose(table,0,0);hp.teleport(p.x,p.z);hp.player.ride(false);
          const n=ctx.npcs.find(n=>n.data.id==='linh_sang');if(n){n.data.storySceneHidden=false;n.data.storyAnchor={x:20.1,z:68.57};}
          if(scene==='breakfast'){
            if(hp.seatQA)await hp.seatQA.breakfast();else cleanup=(await import('/js/ui/story30_breakfast.js')).breakfast(ctx);
            document.querySelector('[data-story-meal="sit"]').click();
          }else{
            if(hp.seatQA){await hp.seatQA.sit(0);await hp.seatQA.tea();}
            else{await bench.sitAt(ctx,table,0);ctx.tourQuest='story.6.3';(await import('/js/ui/tour_tea.js')).serveTourTea(ctx);}
          }
        }};
      hp.weather?.force('clear',true);hp.setTime(8/24);
    });
    await g.pg.waitForFunction(()=>typeof window.__linhCapture.ctx.mountStory==='function',{timeout:60000});
    await g.pg.evaluate(()=>window.__linhCapture.ctx.resident?.progress?.act({type:'pause',value:true}));
    await g.cleanUI();
    await g.pg.addStyleTag({content:'.v2-origin-layer,#resident-coach,#resident-lesson,dialog,.dot3q-menu,.hud-objective{visibility:hidden!important}'});
    for(const scene of ['breakfast','tea'])for(const gender of ['male','female']) {
      await g.pg.evaluate(async({scene,gender})=>window.__linhCapture.setup(scene,gender),{scene,gender});
      await g.pg.waitForFunction(()=>window.__hp.pState.sit&&window.__hp.player.n1SelectedReady,{timeout:60000});
      if(!baseline)await g.pg.waitForFunction(()=>window.__hp.npc4?.actors.find(a=>a.id==='linh_sang')?.model&&window.__hp.npc4.actors.find(a=>a.id==='linh_sang').sit,{timeout:60000});
      else await g.pg.waitForFunction(()=>window.__hp.npc4?.actors.find(a=>a.id==='linh_sang')?.model,{timeout:60000});
      await g.pg.evaluate(scene=>{
        window.__linhCapture.stage(scene);
        const hp=window.__hp,a=hp.npc4.actors.find(a=>a.id==='linh_sang'),p=hp.pState.pos;
        for(let i=0;i<600;i++)hp.player.tickN1(1/30);
        a.namedRef.data.storySceneHidden=false;
        for(let i=0;i<200;i++)hp.npc4.update(1/30,20+i/30,p,8,{x:p.x+2,z:p.z+2},true);
        hp._aerialCam=hp.camera;
        hp.camera.position.set(17.6,p.y+1.56,71.57);hp.camera.lookAt(17.6,p.y+1.06,68.57);hp.camera.updateMatrixWorld(true);
      },scene);
      for(const angle of [90,45]) {
        const name=`${scene}-${gender}-${angle}`,row=await g.pg.evaluate(async({scene,gender,angle})=>{
          const hp=window.__hp,{bench,table,shared,ctx}=window.__linhCapture,b=shared.BENCHES[table];
          const gy=bench.benchGround?bench.benchGround(ctx,table):ctx.surfaceY(b.x,b.z),p=bench.seatPose(table,0,gy),s=bench.seatPose(table,3,gy);
          const avoid=bench.teaFeetAvoid?bench.teaFeetAvoid(table,0):(()=>{
            const c=Math.cos(b.yaw),sn=Math.sin(b.yaw),pc=Math.cos(p.yaw),ps=Math.sin(p.yaw),boxes=[];
            for(const x of [-.45,.45])for(const z of [-.28,.28]){const dx=b.x+x*c+z*sn-p.x,dz=b.z-x*sn+z*c-p.z,sx=dx*pc-dz*ps,sz=dx*ps+dz*pc;boxes.push({x0:sx-.04,x1:sx+.04,z0:sz-.04,z1:sz+.04});}return boxes;
          })();
          const makeBoxes=pose=>{
            if(bench.teaFeetAvoid)return bench.teaFeetAvoid(table,3);
            const c=Math.cos(b.yaw),sn=Math.sin(b.yaw),pc=Math.cos(pose.yaw),ps=Math.sin(pose.yaw),boxes=[];
            for(const x of [-.45,.45])for(const z of [-.28,.28]){const dx=b.x+x*c+z*sn-pose.x,dz=b.z-x*sn+z*c-pose.z,sx=dx*pc-dz*ps,sz=dx*ps+dz*pc;boxes.push({x0:sx-.04,x1:sx+.04,z0:sz-.04,z1:sz+.04});}return boxes;
          };
          const {measureSeat}=await import('/tests/fixtures/linhseat/rig.mjs');
          const a=hp.npc4.actors.find(a=>a.id==='linh_sang');
          if(!a.model)throw new Error('Linh model absent '+JSON.stringify({x:a.x,z:a.z,open:a.open,hidden:a.namedRef.data.storySceneHidden,lod:a.lod,stats:hp.npc4.stats()}));
          function measure(group,pose,boxes,yaw,clip){
            const m=measureSeat(group,{...pose,feetAvoid:boxes},gy),desired=Math.atan2(b.x-pose.x,b.z-pose.z);
            return {hips:m.hips.toArray(),lowestFoot:m.lowestFoot,lowestBone:m.lowestBone,seatDist:m.seatDist,minLegBoxDist:m.minLegBoxDist,
              kneeY:m.knees.map(k=>k.y),kneeZ:m.knees.map(k=>m.local(k).z),headY:m.head.y,yawToTable:Math.atan2(Math.sin(yaw-desired),Math.cos(yaw-desired)),clip:typeof clip==='string'?clip:clip?.name};
          }
          const camera=hp._aerialCam,yaw=p.yaw+angle*Math.PI/180;
          camera.position.set(b.x+Math.sin(yaw)*3,gy+1.12,b.z+Math.cos(yaw)*3);camera.lookAt(b.x,gy+.62,b.z);camera.updateMatrixWorld(true);
          const mesh=hp.scene.getObjectByName('benches'),T=hp.THREE;
          const topAt=pose=>new T.Raycaster(new T.Vector3(pose.x,20,pose.z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
          const contact={terrainGround:ctx.surfaceY(b.x,b.z),tableGround:gy,tableTop:topAt(b),playerStoolTop:topAt(p),linhStoolTop:topAt(s),
            playerFootSurface:hp.world.footSurfaceY(p.x,p.z,gy),linhFootSurface:hp.world.footSurfaceY(s.x,s.z,gy),actorGround:a.y};
          return {scene,gender,angle,tier:hp.tier,gpu:hp.gpu,url:location.href,groundY:gy,player:measure(hp.player.group,p,avoid,hp.player.group.rotation.y,hp.player.n1Status().clip),
            linh:measure(a.model,s,makeBoxes(s),a.yaw,a.clip),linhActor:{x:a.x,y:a.y,z:a.z,yaw:a.yaw,sit:!!a.sit,label:a.namedRef.sprite.position.toArray(),labelActorDist:Math.hypot(a.namedRef.sprite.position.x-a.x,a.namedRef.sprite.position.z-a.z)},playerSeat:p,linhSeat:s,contact};
        },{scene,gender,angle});
        await g.pg.waitForTimeout(250);row.file=`${name}.png`;rows.push(row);
        await g.pg.screenshot({path:path.join(out,row.file)});fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(row,null,2)+'\n');
        console.log(JSON.stringify({file:row.file,tier:row.tier,gpu:row.gpu,hips:row.player.hips,foot:row.player.lowestFoot,linhDist:row.linh.seatDist}));
      }
      if(tier===3)perf.push(await g.pg.evaluate(({scene,gender})=>{
        const rig=window.__hp.player;for(let i=0;i<300;i++)rig.tickN1(1/30);
        const t=performance.now();for(let i=0;i<300;i++)rig.tickN1(1/30);
        return {scene,gender,ticks:300,msPerTick:(performance.now()-t)/300,tier:window.__hp.tier,gpu:window.__hp.gpu};
      },{scene,gender}));
      await g.pg.evaluate(async()=>{await window.__hp.seatQA?.breakfast(false);await window.__hp.seatQA?.tea(false);});
    }
    summary.errors=[...g.errors];summary.failedResponses=g.failedResponses;
    const failures=[];
    for(const row of rows)for(const who of ['player','linh']){
      const m=row[who],gy=row.groundY,label=`${row.file}/${who}`;
      const stoolTop=who==='player'?row.contact.playerStoolTop:row.contact.linhStoolTop;
      if(!Number.isFinite(stoolTop)||Math.abs(m.hips[1]-stoolTop-.08)>=.05)failures.push(label+' hips/rendered stool');
      if(Math.abs(stoolTop-gy-.42)>.01||Math.abs(row.contact.tableTop-gy-.60)>.01)failures.push(label+' props/ground');
      if(who==='linh'&&row.linhActor.labelActorDist>.01)failures.push(label+' label anchor');
      if(m.seatDist>.10)failures.push(label+' seat distance');
      if(Math.abs(m.lowestFoot-gy)>.05||m.lowestBone<gy-.02)failures.push(label+' foot/bone');
      if(m.kneeY.some(y=>y+.07>gy+.50+1e-5)||m.kneeZ.some(z=>z<=.15))failures.push(label+' knee');
      if(m.minLegBoxDist<.07)failures.push(label+' leg clearance');
      if(Math.abs(m.yawToTable)>Math.PI/18)failures.push(label+' facing');
      if(m.headY<m.hips[1]+.35)failures.push(label+' head');
      const surface=who==='player'?row.contact.playerFootSurface:row.contact.linhFootSurface;
      if(Math.abs(m.lowestFoot-surface)>.05)failures.push(label+' visible pavement contact');
    }
    summary.thresholdFailures=failures;summary.pass=rows.length===8&&g.errors.length===0&&(!failures.length||baseline);
    if(!baseline){assert.deepEqual(failures,[],'live seat thresholds');assert.deepEqual(g.errors,[],'zero JS errors');}
  }catch(error){summary.failure=error.stack;throw error;}
  finally{
    if(g)await g.close();await server.close();fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
    fs.writeFileSync(path.join(out,'index.md'),rows.map(r=>`- [${r.scene} ${r.gender} ${r.angle}°](${r.file}) — T${r.tier}, ${r.gpu}`).join('\n')+'\n');
  }
  return summary;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const A=args();await shots({root:path.resolve(A.get('root','.')),tier:+A.get('tier','3'),out:path.resolve(A.get('out','linh-seat-shots')),baseline:A.has('baseline')});
}
