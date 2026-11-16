import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';
const E=path.resolve(process.argv[2]),port=JSON.parse(fs.readFileSync(path.join(E,'qa/server.json'))).port,result={errors:[],screens:[]};let g;
try{
 g=await openGame({port,quality:'full',extra:'&nq2011=1&time=13.18&timefreeze=1&perfstatic=1',chromeArgs:['--use-angle=metal'],blockServiceWorkers:true,beforeNavigate:pg=>pg.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())});
 result.ready=g.hpReadyMs;result.tier=g.tier;result.gpu=g.gpu;assert.ok(g.hpReadyMs);assert.match(g.gpu,/Metal|Apple/);
 await g.pg.waitForFunction(()=>window.__hp?.nq?.qa?.drum,null,{timeout:120000});await g.pg.evaluate(()=>__hp.nq.ready);
 result.pose=await g.pg.evaluate(()=>__hp.nq.qa.drum.pose);
 await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();for(const id of ['titleScreen','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}const hp=__hp,d=hp.nq.qa.drum,p=d.pose;hp.teleport(p.standPoint.x,p.standPoint.z,p.yaw,.3,3);hp.pState.pos.y=2+p.floorY;hp.pState.yaw=p.yaw;hp.player.setProp(4);});
 await g.pg.waitForTimeout(500);
 result.prompt=await g.pg.evaluate(()=>{const hp=__hp,d=hp.nq.qa.drum;return {items:d.provider(hp.pState.pos).map(x=>({kind:x.kind,label:x.label,d:x.d})),pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z},held:hp.player.propId()};});
 result.open=await g.pg.evaluate(()=>__hp.nq.qa.drum.open());assert.equal(result.open,true);result.pickup=await g.pg.evaluate(()=>{const d=__hp.nq.qa.drum;return {state:d.snapshot().state,held:__hp.player.propId(),inHand:d.stick.parent===__hp.player.foreR};});assert.equal(result.pickup.inHand,true);assert.equal(result.pickup.held,0);
 await g.pg.screenshot({path:path.join(E,'evidence/renders/game_menu.jpg'),type:'jpeg',quality:90});result.screens.push('game_menu.jpg');
 await g.pg.evaluate(()=>__hp.nq.qa.drum.choose('vao_lop'));await g.pg.waitForTimeout(3050);await g.pg.keyboard.press('Space');
 result.space=await g.pg.evaluate(()=>__hp.nq.qa.drum.snapshot());assert.equal(result.space.result.judged,1);
 await g.pg.keyboard.press('Escape');result.restore=await g.pg.evaluate(()=>({state:__hp.nq.qa.drum.snapshot().state,held:__hp.player.propId(),inHand:__hp.nq.qa.drum.stick.parent===__hp.player.foreR}));assert.equal(result.restore.held,4);assert.equal(result.restore.state,'idle');assert.equal(result.restore.inHand,false);
 result.upper=await g.pg.evaluate(()=>{const hp=__hp,d=hp.nq.qa.drum;hp.pState.pos.y+=4.05;return {items:d.provider(hp.pState.pos).length,opened:d.open()};});assert.deepEqual(result.upper,{items:0,opened:false});
 for(const id of ['N081','N086']){const q=JSON.parse(fs.readFileSync(path.join(E,'fits.json'))).photos[id];await g.pg.evaluate(q=>{const hp=__hp,c=hp.camera.clone();c.fov=q.fov;c.position.set(...q.cameraWorld);c.up.set(...q.up);c.lookAt(...q.cameraWorld.map((v,i)=>v+q.forward[i]));c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();hp._aerialCam=c;hp.player.group.visible=false;},q);await g.pg.waitForTimeout(250);const file='game_'+id+'.jpg';await g.pg.screenshot({path:path.join(E,'evidence/renders',file),type:'jpeg',quality:90});result.screens.push(file);}
 result.errors=g.errors;result.ok=true;
}catch(error){result.failure=error.message;process.exitCode=1;}finally{result.errors=g?.errors??result.errors;result.http=g?.failedResponses??[];fs.writeFileSync(path.join(E,'qa/fullgame.json'),JSON.stringify(result,null,2)+'\n');await g?.close();}
