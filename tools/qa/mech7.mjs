import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/mech/build-7';
const phase=process.argv[2]??'after',results=[];
fs.mkdirSync(out,{recursive:true});
let game;
try {
 for(const mobile of [false,true]) {
  game=await openGame({port:11640,quality:mobile?'lite':'full',mobile,software:process.env.HPW_MECH7_SOFTWARE==='1',viewport:mobile?{width:390,height:844}:{width:1366,height:900},seed:7,beforeNavigate:phase==='before'?async page=>{await page.route('**/js/ui/photo4.js',r=>r.fulfill({contentType:'text/javascript',body:execFileSync('git',['show','f26607594dd42d828d37c89b6b93fa3a7d8ff921:js/ui/photo4.js'],{encoding:'utf8'})}));}:null});
  const p=game.pg;
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();const {openPhone}=await import('/js/phone/registry.js');openPhone('photo');});
  const open=p.locator('[data-coach="photo.open"]');
  if(mobile)await open.tap();else await open.click();
  await p.waitForSelector('.d4-photo:not([hidden])');
  await p.screenshot({path:`${out}/${phase}-${mobile?'phone':'pc'}.png`});
  results.push({mobile,tier:game.tier,gpu:game.gpu,errors:game.errors});
  assert.deepEqual(game.errors,[]);
  await game.close();game=null;
 }
} finally {await game?.close();fs.writeFileSync(`${out}/browser-${phase}.json`,JSON.stringify(results,null,2));}
