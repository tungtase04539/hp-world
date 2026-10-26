import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out=path.resolve('../qa/hud-v2');fs.mkdirSync(out,{recursive:true});
const files=['css/game-ui.css','js/main.js','js/ui.js','js/ui/game-hud.js','js/coach/index.js','js/talent/ui/index.js','js/ui/story3.js','js/ui/story2_actions.js','js/discover.js','js/dot3q.js','js/phone/apps.js','js/phone/registry.js'];
const baselineRef=process.env.HPW_HUD_BASE||'d3f9fbf8c4c8a70aceb5ab67f86713eeb3d66ec1';
const baseline=Object.fromEntries(files.map(f=>[f,execFileSync('git',['show',`${baselineRef}:${f}`],{encoding:'utf8',maxBuffer:8e6})]));
const results=process.env.HPW_HUD_RESUME?JSON.parse(fs.readFileSync(path.join(out,'results.json'),'utf8')).filter(r=>r.completed):[];let g,server;
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
const viewports=[[1366,768],[1920,1080],[390,844],[360,740],[844,390]];
const stages=process.env.HPW_HUD_SMOKE?['after']:['before','after'];
try{
 for(const mode of process.env.HPW_HUD_SMOKE?['solo']:['solo','online']){
  let initialStorage,extra='',accountId;
  if(mode==='online'){
   server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:10961,admin:10962}});
   const auth=await guest(server,'HudReview');
   accountId=auth.account.id;
   initialStorage={'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})};extra='&server='+encodeURIComponent(server.game);
  }
  for(const stage of stages)for(const mobile of (process.env.HPW_HUD_SMOKE?[false]:[false,true])){
   if(results.some(r=>r.mode===mode&&r.stage===stage&&r.mobile===mobile&&r.completed))continue;
   if(mode==='online'){
    const auth=await guest(server,'HudReview');accountId=auth.account.id;
    initialStorage={'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})};
   }
   const row={mode,stage,mobile,shots:[],errors:[]};results.push(row);save();
   g=await openGame({port:10960,quality:'lite',seed:73,mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},extra,initialStorage,captureNetwork:true,beforeNavigate:async p=>{
    p.on('pageerror',error=>{(row.errorStacks??=[]).push(error.stack);save();});
    if(stage==='before')await p.route('**/*',route=>{const file=new URL(route.request().url()).pathname.slice(1);return baseline[file]!==undefined?route.fulfill({body:baseline[file],contentType:file.endsWith('.css')?'text/css':'text/javascript'}):route.continue();});
   }});
   const p=g.pg;row.tier=g.tier;row.gpu=g.gpu;row.errors=g.errors;
   if(mode==='online')await p.waitForFunction(()=>window.__hp.net?.status().mode==='online',null,{timeout:45000});
   await p.waitForSelector('#story3-panel',{state:'attached',timeout:30000});
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
   const capture=async name=>{await p.waitForTimeout(350);const file=`${stage}-${mode}-${name}.png`;await p.screenshot({path:path.join(out,file)});row.shots.push(file);save();};
   async function positionFixture(kind){if(mode!=='online')return;const pos=await p.evaluate(kind=>{const place=__hp.interior.places.find(p=>p.kind===kind);return {x:place.x,z:place.z};},kind);const session=server.app.get('social').sessionOf(accountId);assert.ok(session);server.app.get('platformTeleport').move(session,{entity:{x:pos.x-1.5,z:pos.z}});await p.waitForFunction(pos=>Math.hypot(__hp.pState.pos.x-pos.x,__hp.pState.pos.z-pos.z)<2,pos);for(let i=0;i<40&&session.v.pending;i++)await p.waitForTimeout(100);assert.equal(session.v.pending,false);row.positionFixture=true;}
   for(const [width,height] of (process.env.HPW_HUD_SMOKE?viewports.slice(0,1):viewports.filter(([w,h])=>mobile?w<600||h<500:w>1000))){
    await p.setViewportSize({width,height});const v=`${width}x${height}`;
    if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
    // Resize the same deterministic scene for each layout. Touch targets are
    // separately checked in a hasTouch context below.
    await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
    await capture(v+'-entry');
    if(stage==='after'){
     const layout=await p.evaluate(()=>{
      const a=document.querySelector('.hud-identity').getBoundingClientRect(),b=document.querySelector('#hud-objective').getBoundingClientRect(),m=document.querySelector('#minimap').getBoundingClientRect();
      return {identityBottom:a.bottom,objectiveTop:b.top,identityRight:a.right,mapLeft:m.left,overflow:document.documentElement.scrollWidth>innerWidth};
     });assert.ok(layout.identityBottom<=layout.objectiveTop,JSON.stringify(layout));assert.ok(layout.identityRight<=layout.mapLeft,JSON.stringify(layout));assert.equal(layout.overflow,false);
     await p.locator('.hud-objective-open').click();
     await p.waitForSelector('#phoneScreen #story3-panel:not([hidden])');
     await capture(v+'-story-phone');
     await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
     assert.equal(await p.locator('#phoneScreen #story3-panel').count(),0,'closing phone preserves story by reparenting');
     if(mode==='online'){
      await p.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone('community');});
      assert.ok(await p.locator('#phoneScreen button').count()>=2);
      await capture(v+'-community-phone');
      await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
      assert.equal(await p.locator('.pc-platform-launch').isVisible(),false);
      assert.equal(await p.locator('#voiceToggle').isVisible(),false);
     }
    }else await capture(v+'-story-phone');
    // Authoritative event contract fixture: verify visual state only; never
    // claim that this synthetic event grants XP or forms a multiplayer group.
    if(mode==='online'&&stage==='after'){
     const stamp=Date.now();
     await server.app.db.query('INSERT INTO game.talent_accounts(account_id,xp,level) VALUES($1,280,2) ON CONFLICT(account_id) DO UPDATE SET xp=280,level=2',[accountId]);
     await server.app.db.query("INSERT INTO game.talent_activity_intervals(account_id,source_id,segments,group_bonus_xp,category,completed_at) VALUES($1,$2,$3,3,'group_bonus',$4)",[accountId,'hud-v2-fixture:'+v,JSON.stringify([{from:stamp-1000,to:stamp,bonusPct:35}]),stamp]);
    }
    await p.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:talent-state',{detail:{snapshot:{level:2,xp:280,nextXp:540,earnedPoints:2,spentPoints:0,groupXpBonusPct:35}}})));
    await capture(v+'-talent-group-fixture');
    if(stage==='after'){assert.equal(await p.locator('.hud-talent-point').textContent(),'◆ 2');await p.locator('.hud-talent-point').click();await p.waitForSelector('#phone:not([hidden])');await capture(v+'-talents-phone');await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});}
    await p.evaluate(async()=>{const ui=await import('/js/ui.js');ui.banner('Thông báo phố Cảng',1000);ui.setPrompt('<b>E</b> · Trò chuyện');ui.toast('⚠️ Hãy cập bến để rời thuyền!',5000);});
    await capture(v+'-safety-priority');
    if(stage==='after'){
     assert.ok(await p.locator('#toast').isVisible());assert.equal(await p.locator('#prompt').isVisible(),false);assert.equal(await p.locator('#banner').isVisible(),false);
    }
    await p.waitForTimeout(5300);
    await p.evaluate(async()=>{const i=await import('/js/i18n.js');i.setLang('en');const kit=await import('/js/ui/port-kit.js');kit.setLargeText(true);});
    await capture(v+'-en-large');
    await p.evaluate(async()=>{(await import('/js/i18n.js')).setLang('vi');(await import('/js/ui/port-kit.js')).setLargeText(false);});
    await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();const h=__hp;h.teleport(17,70,0);});
    await capture(v+'-cafe');
    await p.evaluate(()=>{const p=__hp.experience?.spots?.find(s=>s.kind==='cafe');if(p)document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:p.source}}));});
    await capture(v+'-experience');
    await p.evaluate(async()=>{const h=__hp;await h.home.enter();});
    await p.waitForFunction(()=>__hp.home.active,{timeout:15000});await capture(v+'-home');
    await p.evaluate(()=>__hp.home.leave());
    for(const kind of ['shop','mall']){
     await p.evaluate(kind=>{const h=__hp,p=h.interior.places.find(p=>p.kind===kind);h.teleport(p.x,p.z,0);},kind);
     await positionFixture(kind);
     await p.evaluate(async kind=>{await __hp.interior.enter(__hp.interior.places.find(p=>p.kind===kind));},kind);
     await p.waitForFunction(()=>__hp.interior.active,null,{timeout:15000});await capture(v+'-'+kind);await p.evaluate(()=>__hp.interior.leave());
    }
    // Real vehicle mount, with input through the gameplay adapter.
    await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();__hp.teleport(0,100,0);});
    await p.evaluate(()=>document.getElementById('btnMoto')?.click());
    const mounted=await p.evaluate(()=>!!__hp.pState.mounted);row.vehicleMounted=mounted;
    if(mounted){await p.evaluate(()=>{__hp.input.forward=1;});await p.waitForTimeout(5600);await capture(v+'-driving');await p.evaluate(()=>{__hp.input.forward=0;document.getElementById('btnMoto')?.click();});}else await capture(v+'-driving-unavailable');
    await p.emulateMedia({reducedMotion:'reduce'});await capture(v+'-reduced-motion');await p.emulateMedia({reducedMotion:'no-preference'});
   }
   if(stage==='after')assert.deepEqual(g.errors,[]);row.completed=true;await g.close();g=null;save();
  }
  await server?.app.stop();server=null;
 }
}catch(e){if(g){await g.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});results.at(-1).failure=e.stack;}throw e;}
finally{await g?.close();await server?.app.stop();save();
 const pairs=results.flatMap(r=>r.shots.filter(f=>f.startsWith('after-')).map(f=>({after:f,before:f.replace(/^after-/,'before-')})));
 const storyDir=path.join(out,'story');
 if(fs.existsSync(storyDir))for(const file of fs.readdirSync(storyDir).filter(f=>/^(solo|online)-story\..*\.png$/.test(f)))pairs.push({after:'story/'+file,before:'story/before-'+file});
 fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><meta charset="utf-8"><title>HUD v2 comparison</title><style>body{background:#092a2e;color:#fff3db;font:16px sans-serif}article{margin:24px 0}div{display:flex;gap:12px}img{width:49%;object-fit:contain;object-position:top}</style><h1>HUD v2 · before / after</h1><p>Talent/group images use a synthetic snapshot event; no reward or group acceptance is asserted.</p>${pairs.map(({before,after})=>`<article><h2>${after.slice(6,-4)}</h2><div>${fs.existsSync(path.join(out,before))?`<img loading="lazy" src="${before}" alt="Before">`:'<p>No corresponding legacy surface</p>'}<img loading="lazy" src="${after}" alt="After"></div></article>`).join('')}`);
}
