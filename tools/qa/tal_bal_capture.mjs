import fs from 'node:fs';
import path from 'node:path';
import {openGame} from './launch.mjs';
const out=process.env.TAL_BAL_OUT;
if(!out)throw Error('TAL_BAL_OUT required');
fs.mkdirSync(out,{recursive:true});
const rows=[];
for(const quality of ['lite','full']) {
  let game;
  try {
    game=await openGame({port:10470,quality,extra:'&server=off'});
    const state=await game.pg.evaluate(()=>({tier:window.__hp?.tier,gpu:window.__hp?.gpu,
      talentsRegistered:!!document.querySelector('[data-coach="app.talents"]')}));
    await game.pg.screenshot({path:path.join(out,`tal-bal-baseline-${quality}.png`)});
    let treeNodes=0;
    await game.pg.evaluate(async()=>{
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      const {openPhone}=await import('/js/phone/registry.js');openPhone('talents');
    });
    await game.pg.waitForTimeout(300);
    const branch=game.pg.locator('[data-coach="talent.branch.craft"]');
    if(await branch.count()) {
      await branch.first().click();await game.pg.waitForTimeout(100);
      treeNodes=await game.pg.locator('[data-coach^="talent.node."]').count();
      await game.pg.locator('[data-coach="talent.node.craft.t3"]').scrollIntoViewIfNeeded();
      await game.pg.screenshot({path:path.join(out,`tal-bal-tree-${quality}.png`)});
    }
    rows.push({quality,...state,talentsRegistered:treeNodes>0,treeNodes,gameRoot:process.env.TAL_BAL_GAME_ROOT??null,
      errors:game.errors,hpReady:!!game.hpReadyMs,
      scope:'Actual solo gameplay and tree if registered. No online/group/rank or performance certification.'});
  }finally{if(game)await game.close();}
}
fs.writeFileSync(path.join(out,'tal-bal-browser.json'),JSON.stringify(rows,null,2)+'\n');
fs.writeFileSync(path.join(out,'quick_review.html'),`<!doctype html><meta charset="utf-8"><title>TAL-BAL functional QA</title>
<h1>Functional WIP — full TAL acceptance blocked</h1>${rows.map(r=>`<h2>${r.quality}</h2><pre>${JSON.stringify(r,null,2)}</pre><img width="960" src="tal-bal-baseline-${r.quality}.png">${r.treeNodes?`<img width="960" src="tal-bal-tree-${r.quality}.png">`:''}`).join('')}`);
if(rows.some(r=>!r.hpReady||r.errors.length))process.exitCode=1;
