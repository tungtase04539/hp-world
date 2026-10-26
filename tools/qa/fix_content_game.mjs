import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/fix-content-evidence';
const g=await openGame({port:10901,quality:'lite',mobile:true,viewport:{width:390,height:844}});
const checks=[];
try {
  const p=g.pg;
  await p.waitForTimeout(1000);
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();const ui=await import('/js/ui.js');for(let i=0;i<6&&ui.isAnyModalOpen();i++)ui.closeTopModal();(await import('/js/i18n.js')).setLang('en');(await import('/js/phone/registry.js')).openPhone('home');});
  await p.getByRole('heading',{name:'My home',exact:true}).waitFor({timeout:10000});
  assert.equal(await p.getByRole('button',{name:'Enter home',exact:true}).count(),1);
  assert.equal(await p.getByText('Nhà của tôi',{exact:true}).count(),0);
  checks.push('home English heading and actions');
  if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
  for(const [width,height] of [[390,844],[360,740],[844,390],[740,360]]) {
    await p.setViewportSize({width,height});
    for(const app of ['home','quan','maps']) {
      await p.evaluate(async app=>(await import('/js/phone/registry.js')).openPhone(app),app);
      await p.waitForTimeout(300);
      if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
      await p.waitForTimeout(50);
      assert.equal(await p.locator('#coach-overlay').isVisible(),false,'street lesson must not cover phone controls');
      if(app==='maps') {
        assert.match(await p.locator('#map2Modes').innerText(),/Walk/);
        assert.doesNotMatch(await p.locator('#map2Modes').innerText(),/Đi bộ|Xe máy|Thuyền/);
        await p.locator('#map2Search').fill('opera');
        const result=p.locator('#map2Results button').first();
        if(await result.count()) {await result.click();assert.equal(await p.locator('#map2Place').getByRole('button',{name:'Directions',exact:true}).count(),1);}
        await p.locator('#map2Search').fill('');
      }
      const overflow=await p.locator('#phone').evaluate(root=>[...root.querySelectorAll('.homeApp,.quan-app')].some(e=>e.scrollWidth>e.clientWidth+1));
      assert.equal(overflow,false,`${app} overflow ${width}x${height}`);
      await p.screenshot({path:`${out}/${app}-${width}x${height}.png`});
      checks.push(`${app} ${width}x${height}`);
    }
  }
  assert.deepEqual(g.errors,[]);
} finally {fs.writeFileSync(out+'/game.json',JSON.stringify({checks,errors:g.errors},null,2));await g.close();}
