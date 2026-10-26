import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/mech/build-4';
fs.mkdirSync(out,{recursive:true});
const baseline=process.argv.includes('baseline');
const oldLife=baseline?execFileSync('git',['show','802301bd1db378ae5b4a564195baae1d05db7797:js/life.js'],{encoding:'utf8'}):null;
for(const mobile of [false,true]){
 const name=mobile?'phone':'pc',g=await openGame({port:11580,quality:mobile?'lite':'full',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:800},seed:42,beforeNavigate:baseline?async pg=>pg.route('**/js/life.js',route=>route.fulfill({contentType:'application/javascript',body:oldLife})):null});
 const result={mobile,tier:g.tier,gpu:g.gpu,fixture:'QA teleport to café; real UI click/tap, solo'};
 try{
  assert.ok(g.hpReadyMs,g.errors.join('\n'));await g.cleanUI();
  if(mobile&&await g.pg.locator('#rotateDismiss').isVisible())await g.pg.locator('#rotateDismiss').tap();
  await g.pg.evaluate(async()=>{const p=__hp.life.points.find(p=>p.id==='opera-tea');__hp.teleport(p.x,p.z+2,.2,0,6);await __hp.life.command(p,'join');__hp.life.open(p.id);});
  if(baseline){await g.pg.locator('.pc-life').waitFor();await g.pg.screenshot({path:`${out}/${name}-baseline.png`});result.errors=g.errors;assert.deepEqual(g.errors,[]);continue;}
  await g.pg.locator('[data-neighbor]').waitFor();
  await g.pg.screenshot({path:`${out}/${name}-before.png`});
  const hit=async selector=>{const b=g.pg.locator(selector);await b.scrollIntoViewIfNeeded();if(mobile)await b.tap();else await b.click();};
  await hit('[data-neighbor-action="talk"]');
  await g.pg.waitForFunction(()=>document.querySelector('[data-neighbor-action="talk"]')?.disabled);
  await hit('[data-neighbor-gift="tea"]');
  await g.pg.waitForSelector('[data-neighbor-choice="bells"]');await hit('[data-neighbor-choice="bells"]');
  await g.pg.waitForFunction(()=>__hp.life.states.get('opera-tea')?.progress.neighbors['opera-tea'].scene===1);
  assert.equal(await g.pg.evaluate(()=>__hp.life.states.get('opera-tea').balance),97000);
  await g.pg.locator('[data-neighbor]').scrollIntoViewIfNeeded();await g.pg.screenshot({path:`${out}/${name}-after.png`});
  result.progress=await g.pg.evaluate(()=>__hp.life.states.get('opera-tea').progress);
  await g.pg.reload();await g.pg.waitForFunction(()=>!!globalThis.__hp?.life);
  await g.pg.evaluate(async()=>{const p=__hp.life.points.find(p=>p.id==='opera-tea');__hp.teleport(p.x,p.z+2,.2,0,6);await __hp.life.command(p,'poll');__hp.life.open(p.id);});
  await g.pg.waitForSelector('[data-neighbor]');assert.equal(await g.pg.evaluate(()=>__hp.life.states.get('opera-tea').progress.neighbors['opera-tea'].choices[0]),'bells');
  result.errors=g.errors;assert.deepEqual(g.errors,[]);
 }catch(e){result.failure=e.stack;throw e;}finally{fs.writeFileSync(`${out}/${name}${baseline?'-baseline':''}.json`,JSON.stringify(result,null,2));await g.close();}
}
fs.writeFileSync(`${out}/index.html`,'<!doctype html><meta charset="utf-8"><title>MECH 04</title><style>body{background:#092a2e;color:#fff3db;font:16px sans-serif}img{max-width:95%;max-height:850px}section{display:flex;flex-wrap:wrap}</style><h1>MECH 04 · Solo UI before/after</h1><p>QA teleport; PC mouse / emulated phone touch. Progress restored after reload. Baseline uses original HEAD life.js with current world.</p>'+['pc','phone'].map(n=>`<h2>${n}</h2><section><figure><img src="${n}-baseline.png"><figcaption>Original UI</figcaption></figure><figure><img src="${n}-before.png"><figcaption>Before greeting</figcaption></figure><figure><img src="${n}-after.png"><figcaption>Gift and remembered choice</figcaption></figure></section>`).join(''));
