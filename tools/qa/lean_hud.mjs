import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {leanServer} from './lean_hud_server.mjs';

const out = path.resolve(process.env.LEAN_OUT || 'C:/Users/Admin/hp-world-work/lean-hud-out');
fs.mkdirSync(out, {recursive:true});
const port = Number(process.env.LEAN_PORT || 17840);
assert.ok(Number.isInteger(port) && ((port >= 17840 && port <= 17877) || (port >= 17920 && port <= 17959)));
const smoke = process.argv.includes('--smoke');
const server = await leanServer(process.cwd(), port);
const report = {head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),runs:[]};
const save = () => fs.writeFileSync(path.join(out, smoke?'smoke.json':'browser.json'),JSON.stringify(report,null,2));
let game;

async function hudAudit(p) {
  return p.evaluate(() => {
    const selectors = '#hud button, #hud canvas, #touchControls button, #phoneLauncher';
    const visible = n => n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && !n.closest('[hidden],.hidden,[inert]') && n.getBoundingClientRect().width > 0;
    const unique = [...new Set(document.querySelectorAll(selectors))];
    const elements = unique.filter(visible).filter(n => n.id !== 'minimap' || !document.querySelector('#hud-map > button')?.checkVisibility()).map(n => {
      const r=n.getBoundingClientRect(),s=getComputedStyle(n);let opacity=1;
      for(let e=n;e;e=e.parentElement)opacity*=Number(getComputedStyle(e).opacity);
      return {id:n.id || n.className,label:n.getAttribute('aria-label'),x:r.x,y:r.y,w:r.width,h:r.height,opacity,position:s.position};
    });
    const overlaps=[];
    for(let i=0;i<elements.length;i++)for(let j=i+1;j<elements.length;j++){
      const a=elements[i],b=elements[j];
      if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1 && Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1)overlaps.push([a.id,b.id]);
    }
    const hints=[...document.querySelectorAll('#coach-overlay .coach-tip,#resident-coach')].filter(visible).map(n=>({id:n.id||n.className,...n.getBoundingClientRect().toJSON()}));
    return {elements,count:elements.length,overlaps,hints,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],idle:document.getElementById('hud').classList.contains('lean-idle'),mounted:!!__hp.pState.mounted,map:document.getElementById('hud-map').getBoundingClientRect().toJSON(),coach:document.getElementById('coach-overlay')?.outerHTML.slice(0,400)};
  });
}
async function contrastAudit(p) {
  return p.evaluate(() => {
    const rgba=s=>(s.match(/[\d.]+/g)||[]).map(Number);
    const over=(a,b)=>a.slice(0,3).map((v,i)=>v*(a[3]??1)+b[i]*(1-(a[3]??1)));
    const lum=a=>a.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
    return [...document.querySelectorAll('#clock,.u3-pc-money span,.lean-guide-copy,.lean-guide-distance,.coach-copy,#resident-coach p,#touchSpeed strong,#touchSpeed small')]
      .filter(n=>n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&n.textContent.trim()).map(n=>{
        const chain=[];for(let e=n;e;e=e.parentElement)chain.unshift(e);
        let bg=[0,0,0];for(const e of chain)bg=over(rgba(getComputedStyle(e).backgroundColor),bg);
        const fg=over(rgba(getComputedStyle(n).color),bg),a=lum(fg),b=lum(bg);
        return {text:n.textContent.trim().slice(0,100),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
      });
  });
}
async function closeEntry(p) {
  await p.addLocatorHandler(p.getByRole('button',{name:'Không đồng ý / Tắt',exact:true}),async()=>{
    const deny=p.getByRole('button',{name:'Không đồng ý / Tắt',exact:true});
    if(await deny.isVisible())await deny.click({force:true});
    const close=p.locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true});if(await close.isVisible())await close.click();
  });
  await p.evaluate(() => {for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});
  await p.waitForSelector('#hud:not(.hidden)');
  await p.waitForTimeout(1500);
}
try {
  for(const viewport of (smoke||process.argv.includes('--390-only')?[{width:390,height:844}]:[{width:390,height:844},{width:430,height:932},{width:844,height:390},{width:1024,height:768}])) {
    game=await openGame({port,mobile:true,quality:'lite',viewport,deviceScaleFactor:3,seed:314159,extra:'&qaTier=1&time=12&timefreeze=1',blockServiceWorkers:true,beforeNavigate:async p=>{
      const cdp=await p.context().newCDPSession(p);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:viewport.width,height:viewport.height,deviceScaleFactor:3,mobile:true});
    }});
    const p=game.pg,row={viewport,tier:game.tier,gpu:game.gpu,shots:[],states:[]};report.runs.push(row);save();assert.ok(game.hpReadyMs,game.errors.join('\n'));
    await closeEntry(p);
    const shot=async label=>{const name=`${viewport.width}x${viewport.height}-${label}.png`;await p.screenshot({path:path.join(out,name)});row.shots.push(name);const state=await hudAudit(p);state.contrast=await contrastAudit(p);row.states.push({label,...state});save();console.log(viewport.width,label,'count='+state.count,'overlaps='+state.overlaps.length);assert.ok(state.contrast.every(s=>s.ratio>=4.5),JSON.stringify(state.contrast.filter(s=>s.ratio<4.5)));assert.deepEqual(state.overlaps,[]);for(const h of state.hints){assert.ok(h.x>=0&&h.right<=viewport.width&&h.y>=60&&h.height<=44,h.id+' one-line hint bounds');}return state;};
    await shot('tutorial-day');
    if(!smoke){await p.evaluate(()=>{__hp.setTime(22/24);hp3dTheme.setMode('auto');});await p.waitForTimeout(1200);await shot('tutorial-night');}
    await p.evaluate(()=>{document.querySelector('[data-coach="resident.later"]')?.click();});
    for(const theme of (smoke?['day']:['day','night'])) {
      await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},theme);
      await p.waitForTimeout(1200);await shot(theme+'-awake');
      await p.waitForTimeout(4400);const idle=await shot(theme+'-idle');
      assert.ok(idle.count<=7,JSON.stringify(idle));assert.deepEqual(idle.overlaps,[]);assert.equal(idle.dpr,3);
      for(const e of idle.elements){assert.ok(e.w>=44&&e.h>=44,e.id);assert.ok(e.y>=60,e.id+' top');assert.ok(e.y+e.h<=viewport.height-20,e.id+' bottom');}
      assert.equal(await p.locator('#btnRunT').count(),0);
      const badge=p.locator('#phoneLauncher .phoneBadge');if(await badge.count())assert.equal(await badge.evaluate(n=>getComputedStyle(n).fontSize),'0px','idle unread count becomes a dot instead of faded text');
      if(smoke)break;
      await p.evaluate(async()=>{const m=await import('/js/map2/index.js'),{LM}=await import('/js/mapdata.js');m.setDestination({x:LM.market[0],z:LM.market[1],label:'Chợ Sắt'});});
      await p.waitForTimeout(500);await shot(theme+'-quest-route');await p.waitForTimeout(4400);await shot(theme+'-quest-route-idle');
      await p.evaluate(async()=>(await import('/js/map2/index.js')).clearDestination());
      await p.locator('#btnRideT').tap();await p.waitForTimeout(350);
      if(!await p.evaluate(()=>!!__hp.pState.mounted)){await shot(theme+'-called-vehicle');await p.locator('#btnRideT').tap();}
      await p.waitForFunction(()=>!!__hp.pState.mounted);await p.waitForTimeout(4400);
      const riding=await shot(theme+'-riding-idle');assert.ok(riding.count<=6);assert.deepEqual(riding.overlaps,[]);
      const cdp=await game.ctx.newCDPSession(p),first={id:1,x:viewport.width<600?100:152,y:viewport.height-130};
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...first,y:first.y-50}]});
      await p.waitForTimeout(600);await shot(theme+'-riding-stick');
      const speed=await p.evaluate(()=>({shown:Number(document.querySelector('#touchSpeed strong').textContent),actual:Math.round(Math.abs(__hp.pState.mounted.vel)*3.6)}));assert.ok(Math.abs(speed.shown-speed.actual)<=4,JSON.stringify(speed));
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
      await p.locator('#btnRideT').tap();await p.waitForFunction(()=>!__hp.pState.mounted);await p.waitForTimeout(600);
      await shot(theme+'-near-vehicle');
      await p.locator('#hud-map > button').tap();assert.equal(await p.locator('#hud-map').evaluate(n=>n.classList.contains('lean-collapsed')),true);
      await p.locator('#hud-map > button').tap();
      await p.locator('#phoneLauncher').tap();await p.waitForSelector('#phone:not([hidden]).phoneAtHome');
      await p.locator('#phoneDock [data-app="settings"]').click();
      const toggle=p.locator('[data-lean-hud="noFade"]');await toggle.check();await p.locator('#phoneClose').tap();await p.waitForTimeout(4400);
      const accessible=await shot(theme+'-no-fade');assert.ok(accessible.elements.every(e=>e.opacity===1));
      await p.locator('#phoneLauncher').tap();await p.locator('#phoneDock [data-app="settings"]').tap();await toggle.uncheck();await p.locator('#phoneClose').tap();
    }
    if(!smoke && viewport.width===390){
      await p.locator('#hud-map > button').tap();
      await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.__hp?.teleport,{timeout:120000});
      await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();document.getElementById('rotateDismiss')?.click();});
      await p.waitForSelector('#hud:not(.hidden)');await p.waitForTimeout(700);
      assert.equal(await p.locator('#hud-map').evaluate(n=>n.classList.contains('lean-collapsed')),true);
      await shot('reload-map-persistence');
    }
    row.errors=game.errors;row.failedResponses=game.failedResponses;save();assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);
    await game.close();game=null;
  }
  report.status='passed';
} catch(e) {report.failure=e.stack;if(game)await game.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
finally{save();await game?.close();await new Promise(r=>server.close(r));}
