// Two explicit CPU browser runs (tier 1 / tier 3), each producing one phone view
// and an unretouched lantern crop. Tier 3 requires full assets for host acceptance.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {browserFixture,bootGame,settleTeleport} from './helpers/j12bH_browser.mjs';
const tier=Number(process.argv[2]||1),dest=process.env.J12BI_OUT||'/work/evidence/j12bI';fs.mkdirSync(dest,{recursive:true});
const f=await browserFixture({width:390,height:844,touch:true,dpr:1});let result={tier};
const save=()=>fs.writeFileSync(dest+'/night-tier'+tier+'.json',JSON.stringify({...result,errors:f.errors},null,2));
try{
  await bootGame(f,{tier,hour:21});
  await f.page.evaluate(()=>{__hp.teleport(-6,91,-1.5,.34,13);__j12.game.cam.lastDrag=-Infinity;});await settleTeleport(f);
  const ok=await f.page.evaluate(async()=>{const hit=__hp.hooks.interactions(__hp.pState.pos,__j12.game).find(h=>h.kind==='kite');const ok=await hit.run();__hp.kite.freeze(true);return ok;});assert.ok(ok);
  await f.page.evaluate(()=>{__j12.step(8.4,0,1);__j12.step(1);});
  await f.page.evaluate(()=>new Promise(resolve=>{let frames=0;const off=__hp.hooks.on('rendered',()=>{if(++frames===3){__j12.paused=true;off();resolve();}});__j12.resume();}));
  result=await f.page.evaluate(()=>{
    const g=__j12.game,h=__hp,k=h.kite,T=h.THREE,mesh=k.group.getObjectByName('kite_sail_tail_lantern'),uniforms=h.renderer.properties.get(mesh.material).uniforms;
    const paperScale=uniforms?.uKitePaperScale?.value||1,point=mesh.localToWorld(new T.Vector3(0,-.23*paperScale,.04*paperScale)).project(h.camera);
    return {tier:h.tier,gpu:h.gpu,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},naturalWind:{...k.session.wind},state:{...k.session.state},active:k.active(),rig:g.player.n1Status(),fov:h.camera.fov,shader:mesh.material.customProgramCacheKey(),night:uniforms?.uKiteNight?.value,coreScale:mesh.material.defines.KITE_CORE_SCALE,lantern:{x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2},assets:h.assetFetchLog()};
  });save();
  assert.ok(result.active&&result.state.mode==='flying');assert.equal(result.night,1);assert.equal(result.coreScale,1.6);
  await f.page.screenshot({path:dest+'/night-phone-tier'+tier+'.png',timeout:180000});
  const clip={x:Math.max(0,Math.min(326,Math.floor(result.lantern.x)-32)),y:Math.max(0,Math.min(780,Math.floor(result.lantern.y)-32)),width:64,height:64};
  await f.page.screenshot({path:dest+'/night-core-tier'+tier+'.png',clip,timeout:180000});result.crop=clip;save();
  console.log(JSON.stringify({tier:result.tier,rig:result.rig,night:result.night,coreScale:result.coreScale,wind:result.naturalWind.ms,lantern:result.lantern,pageErrors:f.errors.page.length,consoleErrors:f.errors.console.length,failed:f.errors.failed.length,http:f.errors.http.length}));
  assert.equal(f.errors.page.length,0);
}finally{save();await f.close();}
