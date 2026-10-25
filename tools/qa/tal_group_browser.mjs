import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/talent/impl/GROUP/evidence';
const results=[];
for(const quality of ['lite','full']) {
  const game=await openGame({port:10450,quality,seed:10450});
  try {
    if(!game.hpReadyMs)throw Error('game not ready');
    await game.pg.waitForTimeout(1200);
    const context=await game.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));
    await game.pg.screenshot({path:`${out}/game-${quality}.png`});
    // Product module preview in the real page, NOT an integrated GROUP mission.
    const checks=await game.pg.evaluate(async()=>{
      const {mountGroupView}=await import('/js/talent/group/view.js');
      const {rankFor,competitionRules}=await import('/js/talent/group/rank.js');
      const box=document.createElement('div');box.style.cssText='position:fixed;inset:5%;overflow:auto;background:#092a2e;color:#fff3db;z-index:99999;padding:12px;--pc-size-text-scale:1.25;';document.body.append(box);
      const panel=mountGroupView(box,{lang:'vi',solo:true});
      const result={buttons:box.querySelectorAll('button').length,disabled:[...box.querySelectorAll('button')].every(b=>b.disabled),rank:rankFor({earnedPoints:3,discipline:'shuttle',modifiers:{'sport.shuttle_window_pct':25}}),clock:competitionRules({discipline:'chess',modifiers:{'sport.clock_pct':20}}).clockSeconds};
      window.__talGroupPreview={panel,box};return result;
    });
    await game.pg.screenshot({path:`${out}/preview-${quality}-vi.png`});
    await game.pg.evaluate(async()=>{const {mountGroupView}=await import('/js/talent/group/view.js');const {panel,box}=window.__talGroupPreview;panel.destroy();window.__talGroupPreview.panel=mountGroupView(box,{lang:'en',solo:true});});
    await game.pg.setViewportSize({width:390,height:844});
    await game.pg.screenshot({path:`${out}/preview-${quality}-en-mobile.png`});
    if(checks.buttons!==4||!checks.disabled||checks.rank!=='expert'||checks.clock!==216)throw Error('preview contract failed');
    results.push({quality,...context,checks,errors:game.errors,scope:'Base gameplay + isolated GROUP preview; no integrated missions or performance acceptance'});
  }finally{await game.close();}
}
fs.writeFileSync(`${out}/browser.json`,JSON.stringify(results,null,2));
fs.writeFileSync(`${out}/quick_review.html`,'<!doctype html><meta charset="utf-8"><title>TAL GROUP preview only</title><h1>Base game and module preview — integration pending</h1>'+results.map(r=>`<h2>${r.quality} · TIER ${r.tier} · ${r.gpu}</h2><p>JS errors: ${r.errors.length}</p>`+['game-'+r.quality,'preview-'+r.quality+'-vi','preview-'+r.quality+'-en-mobile'].map(n=>`<img style="max-width:48%" src="${n}.png" alt="${n}">`).join('')).join(''));
console.log(JSON.stringify(results,null,2));
if(results.some(r=>r.errors.length))process.exitCode=1;
