import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/art-source/d12b/qa';fs.mkdirSync(out,{recursive:true});
const BASELINE='87fa27d0053779b373291a248a9f61939cb0acaf';
const report={errors:[],checks:[],screens:[],coverage:[]};
const g=await openGame({port:9684,quality:'lite',viewport:{width:1440,height:900},extra:'&quest3=1&time=15&timefreeze=1'});
try {
 assert.ok(g.hpReadyMs,JSON.stringify(g.errors));
 const pg=g.pg;await pg.waitForTimeout(2000);
 await pg.evaluate(()=>{document.querySelector('#rotateDismiss')?.click();});
 for(const [width,height] of [[1440,900],[390,844],[320,740],[844,390]]) {
  await pg.setViewportSize({width,height});
  await pg.evaluate(async width=>{if(width<900){(await import('/js/input.js')).showTouchUI();}else document.getElementById('touchControls').classList.add('hidden');},width);
  for(const locale of ['vi','en']) {
   await pg.evaluate(async l=>{const i=await import('/js/i18n.js');i.setLang(l);},locale);
   await pg.waitForTimeout(600);
   for(const large of [false,true]) {
    await pg.evaluate(async ({large,width})=>{const {initGameHUD}=await import('/js/ui/game-hud.js');const h=initGameHUD();
     const p=JSON.parse(localStorage.getItem('hp3d.hud.v1.solo')||'{}');p.large=large;localStorage.setItem('hp3d.hud.v1.solo',JSON.stringify(p));
     const d=document.getElementById('settingsDialog');d.querySelector('.hud-settings')?.remove();h.settings(d);
     const c=d.querySelectorAll('input[type=checkbox]')[1];if(c.checked!==large)c.click();
     for(const id of ['right','top','bottom']){const b=document.querySelector('#hud-'+id+' >button');const closed=width<600;if((b.getAttribute('aria-expanded')==='false')!==closed)b.click();}
    },{large,width});
    await pg.waitForTimeout(260);
    const prefix=`${width}-${locale}-${large?'large':'normal'}`;
    const shot=async name=>{const file=`${prefix}-${name}.jpg`;await pg.screenshot({path:`${out}/${file}`,quality:87});report.screens.push(file);};
    await shot('hud');
    const bad=await pg.locator('#hud button').evaluateAll(bs=>bs.filter(b=>{const r=b.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(b).visibility==='hidden')return false;
      for(let p=b.parentElement;p&&p.id!=='hud';p=p.parentElement){if(/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)){const a=p.getBoundingClientRect();if(r.top<a.top||r.bottom>a.bottom)return false;}}
      return r.width<43.9||r.height<43.9||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5;
    }).map(b=>({id:b.id,label:b.ariaLabel,className:b.className,rect:b.getBoundingClientRect().toJSON()})));
    assert.deepEqual(bad,[],prefix+' HUD touch bounds');
    assert.equal(await pg.locator('#prompt').evaluate(e=>e.classList.contains('hidden')||e.scrollWidth<=e.clientWidth+1),true,prefix+' prompt text overflow');
    await pg.locator('#minimap').click();await shot('map');await pg.locator('#map2Close').click();
    await pg.evaluate(()=>document.getElementById('settingsDialog').showModal());await shot('settings');await pg.keyboard.press('Escape');
    await pg.evaluate(()=>document.getElementById('demoFeedbackButton').click());await shot('feedback');
    await pg.locator('#demoFeedbackDialog button').filter({hasText:locale==='en'?'Data settings / Delete data':'Cài đặt dữ liệu / Xoá dữ liệu'}).click();await shot('data-consent');await pg.keyboard.press('Escape');
    await pg.evaluate(()=>{localStorage.removeItem('hp.demo.survey');document.getElementById('demoFeedbackButton').click();});
    await pg.locator('#demoFeedbackDialog button').filter({hasText:locale==='en'?'End-session survey':'Khảo sát cuối buổi'}).click();await shot('survey');await pg.keyboard.press('Escape');
    await pg.evaluate(async()=>{(await import('/js/demo.js')).requestDemoConsent();});await shot('consent');await pg.keyboard.press('Escape');
    await pg.evaluate(async()=>{(await import('/js/demo.js')).showSettings();});await shot('preferences');await pg.keyboard.press('Escape');
    await pg.evaluate(async()=>{(await import('/js/demo.js')).showAbout();});await shot('about');await pg.keyboard.press('Escape');
    await pg.evaluate(()=>document.querySelector('#btnHelp').click());await shot('help');await pg.evaluate(()=>document.querySelector('#helpClose').click());
    await pg.evaluate(()=>document.getElementById('btnWardrobe').click());await shot('wardrobe');await pg.keyboard.press('Escape');
    await pg.evaluate(async()=>(await import('/js/minigame.js')).openMinigame(()=>{}));await shot('minigame');await pg.locator('#mgGrid button').first().focus();await pg.keyboard.press('Space');assert.equal(await pg.locator('#mgGrid button').first().getAttribute('aria-pressed'),'true');await pg.keyboard.press('Space');await pg.evaluate(()=>document.getElementById('mgClose').click());
    await pg.evaluate(()=>document.getElementById('btnQuest3').click());await shot('quest-menu');
    const book=pg.locator('.dot3q-menu button').filter({hasText:locale==='en'?'Quest book':'Sổ nhiệm vụ'});await book.click();await pg.locator('.dot3q-book').waitFor({state:'visible'});await shot('questbook');
    if(await pg.locator('.dot3q-show-all').getAttribute('aria-pressed')==='false')await pg.locator('.dot3q-show-all').click();
    const passport=pg.locator('.dot3q-book nav button').filter({hasText:locale==='en'?'Passport':'Hộ chiếu'});
    if(await passport.count()){await passport.click();await shot('passport');}
    await pg.keyboard.press('Escape');
    await pg.evaluate(async()=>{const ui=await import('/js/ui.js'),{NPC_DATA}=await import('/js/npcs.js');ui.startDialogue({data:NPC_DATA[0],rig:{group:{position:{y:0}}}});});assert.equal(await pg.locator('#dlgText').evaluate(e=>getComputedStyle(e).fontSize),large?'20px':'16px','legacy dialogue follows 125% text');await shot('dialogue');await pg.evaluate(async()=>(await import('/js/ui.js')).closeTopModal());
    assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,prefix+' horizontal overflow');
   }
  }
 }
 await pg.setViewportSize({width:1440,height:900});
 const before=await pg.getAttribute('#hud-map >button','aria-expanded');await pg.keyboard.press('F4');assert.notEqual(await pg.getAttribute('#hud-map >button','aria-expanded'),before);await pg.keyboard.press('F4');
 await pg.keyboard.press('F6');assert.equal(await pg.locator('#hud').evaluate(e=>e.classList.contains('hud-away')),true);await pg.locator('#hud-restore').click();
 await pg.locator('#topRight .diagnostics-open').click();await pg.locator('#settingsDialog [data-hud-binding=left]').selectOption('F8');await pg.keyboard.press('Escape');
 const leftBefore=await pg.getAttribute('#hud-left >button','aria-expanded');await pg.keyboard.press('F8');assert.notEqual(await pg.getAttribute('#hud-left >button','aria-expanded'),leftBefore);await pg.keyboard.press('F8');
 assert.equal(await pg.getAttribute('#hud-left >button','aria-keyshortcuts'),'F8');
 await pg.evaluate(async()=>{(await import('/js/demo.js')).showSettings();});
 await pg.locator('dialog.demo-dialog[open] [data-hud-pref=large]').click();await pg.keyboard.press('Escape');
 assert.equal(await pg.locator('#settingsDialog [data-hud-pref=large]').isChecked(),false,'settings hosts share live preferences');
 await pg.locator('#topRight .diagnostics-open').click();await pg.locator('#settingsDialog [data-hud-pref=large]').click();
 await pg.evaluate(()=>window.__hudInputGuard=1);await pg.keyboard.press('F5');assert.equal(await pg.evaluate(()=>window.__hudInputGuard),1,'reserved F5 must not reload while editing settings');await pg.keyboard.press('Escape');
 // Exercise the real chat renderer without sending messages or connecting a server.
 const stress=await pg.evaluate(async()=>{
  const {createChat}=await import('/js/ui/chat.js'),ui=await import('/js/ui.js'),i=await import('/js/i18n.js');
  const chat=createChat({ui,t:i.t,tf:i.tf,releaseKeys:()=>{},onSend:()=>{},onReport:()=>{},onBlock:()=>{},nameOf:()=>'',isTouch:()=>true,listPlayers:()=>[]});
  const start=performance.now();for(let n=0;n<200;n++)chat.system('Thông báo thử / Test notice '+n);
  return {ms:performance.now()-start,lines:chat.lines().length};
 });assert.ok(stress.lines<=50);report.stress=stress;
 await pg.waitForTimeout(600);
 await pg.locator('#hud-bottom >button').click();
 await pg.screenshot({path:`${out}/chat.jpg`,quality:88});report.screens.push('chat.jpg');
 await pg.setViewportSize({width:390,height:844});
 await pg.evaluate(()=>{for(const id of ['right','top','bottom']){const b=document.querySelector('#hud-'+id+'>button');if(b.getAttribute('aria-expanded')==='true')b.click();}});
 await pg.waitForTimeout(260);
 const covered=await pg.evaluate(()=>{
  const rects=[...document.querySelectorAll('#hud .hud-toggle,#hud .hud-body,#touchButtons button,#prompt')].filter(e=>e.checkVisibility()&&getComputedStyle(e).visibility==='visible'&&Number(getComputedStyle(e).opacity)>0).map(e=>e.getBoundingClientRect());
  let covered=0,total=0;for(let y=4;y<innerHeight;y+=8)for(let x=4;x<innerWidth;x+=8){total++;if(rects.some(r=>x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom))covered++;}return covered/total;
 });report.coverage.push({mode:'normal',visibleScene:1-covered});assert.ok(covered<=.4,`normal coverage ${covered}`);
 await pg.evaluate(()=>document.activeElement?.blur());const walkingAt=Date.now();await pg.keyboard.down('w');await pg.waitForFunction(()=>document.getElementById('hud').classList.contains('hud-strolling'),null,{timeout:12000});await pg.keyboard.up('w');report.autoFoldMs=Date.now()-walkingAt;await pg.waitForTimeout(260);
 assert.equal(await pg.locator('#hud').evaluate(e=>e.classList.contains('hud-strolling')),true,'automatic stroll after moving without interaction');
 assert.equal(await pg.getAttribute('#hud-left >button','aria-expanded'),'true','manually opened left group survives automatic stroll');
 await pg.screenshot({path:`${out}/390-quiet-pinned.jpg`,quality:88});report.screens.push('390-quiet-pinned.jpg');
 const quiet=await pg.evaluate(()=>{const rects=[...document.querySelectorAll('#hud .hud-toggle,#hud .hud-body,#touchButtons button,#prompt')].filter(e=>e.checkVisibility()&&getComputedStyle(e).visibility==='visible'&&Number(getComputedStyle(e).opacity)>0).map(e=>e.getBoundingClientRect());let n=0,total=0;for(let y=4;y<innerHeight;y+=8)for(let x=4;x<innerWidth;x+=8){total++;if(rects.some(r=>x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom))n++;}return n/total;});
 report.coverage.push({mode:'quiet-left-pinned',visibleScene:1-quiet});
 // Baseline files are served from the unchanged commit, never checked out over working files.
 for(const file of ['index.html','js/main.js','js/ui.js','js/minigame.js','js/ui/chat.js','js/demo.js','js/dot3q.js','js/map2/index.js','js/map2/render.js']){
  const body=execFileSync('git',['show',BASELINE+':'+file],{encoding:'utf8',maxBuffer:20*1024*1024});
  await pg.route(url=>url.pathname==='/'+file,r=>r.fulfill({body,contentType:file.endsWith('.html')?'text/html':'text/javascript'}));
 }
 await pg.reload({waitUntil:'domcontentloaded'});await pg.waitForFunction(()=>window.__hp?.teleport,null,{timeout:240000});
 await pg.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();});
 await pg.waitForFunction(()=>!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:120000});
 await pg.evaluate(()=>{document.querySelector('#startBtn')?.click();window.__hp.pinQuality(true);});await pg.waitForTimeout(4000);
 for(const [width,height] of [[1440,900],[390,844]]){
  await pg.setViewportSize({width,height});
  if(width<900)await pg.evaluate(async()=>(await import('/js/input.js')).showTouchUI());
  for(const locale of ['vi','en']){
   await pg.evaluate(async l=>(await import('/js/i18n.js')).setLang(l),locale);
   for(const [name,open,close] of [
    ['hud',null,null],['map',()=>pg.evaluate(()=>document.querySelector('#minimap').click()),()=>pg.evaluate(()=>document.querySelector('#map2Close').click())],
    ['settings',()=>pg.evaluate(()=>document.querySelector('#settingsDialog').showModal()),()=>pg.keyboard.press('Escape')],
    ['feedback',()=>pg.evaluate(()=>document.querySelector('#demoFeedbackButton').click()),()=>pg.keyboard.press('Escape')],
    ['data-consent',async()=>{await pg.evaluate(()=>document.getElementById('demoFeedbackButton').click());await pg.locator('#demoFeedbackDialog button').filter({hasText:locale==='en'?'Data settings / Delete data':'Cài đặt dữ liệu / Xoá dữ liệu'}).click();},()=>pg.keyboard.press('Escape')],
    ['survey',async()=>{await pg.evaluate(()=>{localStorage.removeItem('hp.demo.survey');document.getElementById('demoFeedbackButton').click();});await pg.locator('#demoFeedbackDialog button').filter({hasText:locale==='en'?'End-session survey':'Khảo sát cuối buổi'}).click();},()=>pg.keyboard.press('Escape')],
    ['consent',()=>pg.evaluate(async()=>{(await import('/js/demo.js')).requestDemoConsent();}),()=>pg.keyboard.press('Escape')],
    ['preferences',()=>pg.evaluate(async()=>{(await import('/js/demo.js')).showSettings();}),()=>pg.keyboard.press('Escape')],
    ['about',()=>pg.evaluate(async()=>{(await import('/js/demo.js')).showAbout();}),()=>pg.keyboard.press('Escape')],
    ['help',()=>pg.evaluate(()=>document.querySelector('#btnHelp').click()),()=>pg.evaluate(()=>document.querySelector('#helpClose').click())],
    ['wardrobe',()=>pg.evaluate(()=>document.querySelector('#btnWardrobe').click()),()=>pg.keyboard.press('Escape')],
    ['minigame',()=>pg.evaluate(async()=>(await import('/js/minigame.js')).openMinigame(()=>{})),()=>pg.evaluate(()=>document.getElementById('mgClose').click())],
    ['quest-menu',()=>pg.evaluate(()=>document.getElementById('btnQuest3').click()),()=>pg.keyboard.press('Escape')],
    ['questbook',async()=>{await pg.evaluate(()=>document.getElementById('btnQuest3').click());await pg.locator('.dot3q-menu button').filter({hasText:locale==='en'?'Quest book':'Sổ nhiệm vụ'}).click();await pg.locator('.dot3q-book').waitFor({state:'visible'});},()=>pg.keyboard.press('Escape')],
    ['passport',async()=>{await pg.evaluate(()=>document.getElementById('btnQuest3').click());await pg.locator('.dot3q-menu button').filter({hasText:locale==='en'?'Quest book':'Sổ nhiệm vụ'}).click();await pg.locator('.dot3q-book').waitFor({state:'visible'});if(await pg.locator('.dot3q-show-all').getAttribute('aria-pressed')==='false')await pg.locator('.dot3q-show-all').click();await pg.locator('.dot3q-book nav button').filter({hasText:locale==='en'?'Passport':'Hộ chiếu'}).click();},()=>pg.keyboard.press('Escape')],
    ['dialogue',()=>pg.evaluate(async()=>{const ui=await import('/js/ui.js'),{NPC_DATA}=await import('/js/npcs.js');ui.startDialogue({data:NPC_DATA[0],rig:{group:{position:{y:0}}}});}),()=>pg.evaluate(async()=>(await import('/js/ui.js')).closeTopModal())],
   ]){if(open)await open();const file=`before-${width}-${locale}-${name}.jpg`;await pg.screenshot({path:`${out}/${file}`,quality:85});report.screens.push(file);if(close)await close();}
  }
 }
 report.checks.push('VI/EN, 125% text, 4 viewports, minimap opens map2, F4 toggle, F6 restore, chat burst, unchanged-commit baseline');
 await pg.close();
 const mobileContext=await g.br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const mobilePage=await mobileContext.newPage();mobilePage.on('pageerror',e=>report.errors.push(e.message));mobilePage.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300));});
 await mobilePage.goto('http://127.0.0.1:9684/index.html?quality=lite&qa=1&quest3=1&time=15&timefreeze=1',{waitUntil:'domcontentloaded'});
 await mobilePage.screenshot({path:`${out}/mobile-loading.jpg`,quality:88});report.screens.push('mobile-loading.jpg');
 await mobilePage.waitForFunction(()=>window.__hp?.teleport,null,{timeout:240000});
 const firstNotice=mobilePage.locator('dialog.demo-dialog[open]');if(await firstNotice.count())await firstNotice.locator('button').last().tap();
 await mobilePage.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn').click();});
 await mobilePage.waitForFunction(()=>!document.getElementById('startBtn').classList.contains('loading'),null,{timeout:120000});
 await mobilePage.evaluate(()=>{document.getElementById('startBtn').click();window.__hp.pinQuality(true);document.getElementById('rotateDismiss')?.click();});
 await mobilePage.locator('#hud').waitFor({state:'visible'});
 assert.equal(await mobilePage.getAttribute('#hud-right >button','aria-expanded'),'false');
 await mobilePage.locator('#hud-right >button').tap();assert.equal(await mobilePage.getAttribute('#hud-right >button','aria-expanded'),'true');await mobilePage.locator('#hud-right >button').tap();
 await mobilePage.locator('#btnJumpT').tap();await mobilePage.waitForFunction(()=>!window.__hp.pState.onGround,null,{timeout:3000});
 await mobilePage.waitForTimeout(300);await mobilePage.screenshot({path:`${out}/mobile-touch-hud.jpg`,quality:90});report.screens.push('mobile-touch-hud.jpg');
 await mobilePage.evaluate(()=>{document.activeElement?.blur();window.__hp.input.forward=1;});
 await mobilePage.waitForFunction(()=>document.getElementById('hud').classList.contains('hud-strolling'),null,{timeout:12000});await mobilePage.evaluate(()=>window.__hp.input.forward=0);await mobilePage.waitForTimeout(260);
 const defaultQuiet=await mobilePage.evaluate(()=>{const rs=[...document.querySelectorAll('#hud .hud-toggle,#hud .hud-body,#touchButtons button,#prompt')].filter(e=>e.checkVisibility()&&getComputedStyle(e).visibility==='visible'&&Number(getComputedStyle(e).opacity)>0).map(e=>e.getBoundingClientRect());let n=0,total=0;for(let y=4;y<innerHeight;y+=8)for(let x=4;x<innerWidth;x+=8){total++;if(rs.some(r=>x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom))n++;}return n/total;});
 report.coverage.push({mode:'quiet-default-touch',visibleScene:1-defaultQuiet});assert.ok(defaultQuiet<=.2,`default quiet coverage ${defaultQuiet}`);
 await mobilePage.screenshot({path:`${out}/390-quiet.jpg`,quality:90});report.screens.push('390-quiet.jpg');
 report.checks.push('fresh touch device: portrait defaults, tap menu open/close, tap jump changes grounded state');await mobileContext.close();
 const prototype=await g.ctx.newPage();prototype.on('pageerror',e=>report.errors.push(e.message));
 for(const [width,height] of [[1440,900],[390,844],[844,390]]){await prototype.setViewportSize({width,height});await prototype.goto('http://127.0.0.1:9684/tools/qa/hud.html',{waitUntil:'networkidle'});await prototype.screenshot({path:`${out}/prototype-${width}.jpg`,quality:90});report.screens.push(`prototype-${width}.jpg`);}
 await prototype.setViewportSize({width:1440,height:1000});await prototype.goto('http://127.0.0.1:9684/tools/qa/uikit.html',{waitUntil:'networkidle'});await prototype.screenshot({path:`${out}/kit-updated.jpg`,fullPage:true,quality:90});await prototype.close();
 const admin=await g.ctx.newPage();await admin.setViewportSize({width:1440,height:900});
 await admin.route('**/admin/static/admin.js',r=>r.fulfill({contentType:'text/javascript',body:''}));
 for(const phase of ['before','after']){
  const body=phase==='before'?execFileSync('git',['show',BASELINE+':server/admin/admin.css'],{encoding:'utf8'}):fs.readFileSync('server/admin/admin.css','utf8');
  await admin.route('**/admin/static/admin.css',r=>r.fulfill({contentType:'text/css',body}));
  await admin.goto('http://127.0.0.1:9684/server/admin/index.html');await admin.evaluate(()=>document.getElementById('login').hidden=false);
  const file=`${phase}-admin-style.jpg`;await admin.screenshot({path:`${out}/${file}`,quality:88});report.screens.push(file);await admin.unroute('**/admin/static/admin.css');
 }await admin.close();report.checks.push('admin login CSS preview only; authentication and server transport not exercised');
 report.errors.push(...g.errors);report.tier=g.tier;report.gpu=g.gpu;
 assert.deepEqual(report.errors,[]);
} finally {await g.close();fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));}
const sharp=createRequire('C:/Users/Admin/hp-world-work/phaseD/art-source/package.json')('sharp');
let y=48;const tiles=[];
for(const name of ['hud','map','settings','feedback','help','wardrobe']){
 let rowHeight=0;
 for(const [file,left] of [[`before-1440-vi-${name}.jpg`,0],[`1440-vi-normal-${name}.jpg`,720]]){
  const input=await sharp(`${out}/${file}`).resize({width:720}).toBuffer(),m=await sharp(input).metadata();tiles.push({input,left,top:y});rowHeight=Math.max(rowHeight,m.height);
 }y+=rowHeight+12;
}
let mobileHeight=0;for(const [file,left] of [['before-390-vi-hud.jpg',0],['390-vi-normal-hud.jpg',360],['390-en-large-hud.jpg',720],['390-quiet.jpg',1080]]){const input=await sharp(`${out}/${file}`).resize({width:360}).toBuffer(),m=await sharp(input).metadata();tiles.push({input,left,top:y});mobileHeight=Math.max(mobileHeight,m.height);}
y+=mobileHeight+12;
const title=Buffer.from('<svg width="1440" height="48"><rect width="1440" height="48" fill="#092a2e"/><text x="24" y="32" fill="#fff3db" font-size="24">D12b · BEFORE (left) / AFTER (right) · Live game · VI / EN / 125%</text></svg>');tiles.push({input:title,left:0,top:0});
await sharp({create:{width:1440,height:y,channels:3,background:'#092a2e'}}).composite(tiles).jpeg({quality:90}).toFile('C:/Users/Admin/hp-world-work/phaseD/ui_apply_contact.jpg');
const kit=await sharp(`${out}/kit-updated.jpg`).resize({width:1440}).toBuffer(),kitSize=await sharp(kit).metadata(),kitTiles=[{input:kit,left:0,top:0}];let hudHeight=0;
for(const [name,width,left] of [['prototype-1440',1080,0],['prototype-390',360,1080]]){const input=await sharp(`${out}/${name}.jpg`).resize({width}).toBuffer(),m=await sharp(input).metadata();kitTiles.push({input,left,top:kitSize.height+12});hudHeight=Math.max(hudHeight,m.height);}
await sharp({create:{width:1440,height:kitSize.height+hudHeight+24,channels:3,background:'#092a2e'}}).composite(kitTiles).jpeg({quality:90}).toFile('C:/Users/Admin/hp-world-work/phaseD/uikit_contact.jpg');
console.log(JSON.stringify(report));
