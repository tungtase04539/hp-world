// CPU-only regression for the phone/autoQuality near-view path; not a perf result.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const g=await openGame({port:9799,quality:'lite',software:true,mobile:true,viewport:{width:640,height:360},seed:314159,chromeArgs:['--user-agent=Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'],extra:'&qaTier=1&time=13.2&weather=clear&timefreeze=1&traffic=off'});
let result;
try{
  assert.ok(g.hpReadyMs);
  await g.pg.waitForFunction(()=>window.__hp.horizonCity.ready,{},{timeout:120000});
  await g.pg.evaluate(()=>{const h=window.__hp;h.camOcclusion(false);h.teleport(0,0,1.3,.35,1750);});
  await g.pg.waitForTimeout(1800);
  await g.pg.waitForFunction(()=>window.__hp.horizonCity.stats().pending===0,{},{timeout:120000});
  result=await g.pg.evaluate(()=>{const h=window.__hp,tiles=[];h.scene.traverse(o=>{if(o.isMesh&&/^fab_main_/.test(o.name))tiles.push({name:o.name,visible:o.visible});});return {tier:h.tier,gpu:h.gpu,clearAir:h.dayNight.clearAirFogDensity,density:h.scene.fog.density,cameraY:h.camera.position.y,tiles:tiles.length,hidden:tiles.filter(t=>!t.visible),hlod:h.horizonCity.stats()};});
  assert.equal(result.tier,1);assert.ok(result.clearAir>.001);assert.ok(result.density<.0001);assert.ok(result.tiles>0);assert.equal(result.hidden.length,0);assert.equal(result.hlod.errors.length,0);assert.equal(g.errors.length,0);
}finally{fs.writeFileSync(new URL('../../../horizon-mobile-regression.json',import.meta.url),JSON.stringify({result,errors:g.errors},null,2));await g.close();}
console.log('phone near-view panorama regression passed',result.tiles,'fabric tiles visible');
