// Real local game + real HTTP/WS economy/talents/clubs. No live services.
// node tools/qa/gpulock.mjs run -- node tools/qa/ui3_apps3.mjs <Pages> <evidence>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {setFlagsFromString} from 'node:v8';
import {openGame} from './launch.mjs';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
const {guest}=await import('../../server/test/core_util.mjs');
const [artifact,out]=process.argv.slice(2);
if(!artifact||!out)throw Error('Pass Pages artifact and evidence directory');
assert.ok(fs.existsSync(path.join(artifact,'index.html')),'Build Pages before launching Chrome');
fs.mkdirSync(out,{recursive:true});
const design='C:/Users/Admin/hp-world-work/design/v3';
const report={method:'Local real game, PGlite real HTTP/WS. Returning adult accounts, earned opening funds and chapter/XP fixture only. No command results/positions/reward fixture.',runs:[],checks:[]};
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.gz':'application/octet-stream'};
const port=Number(process.env.UI3_APPS3_PORT||15160);
assert.ok(Number.isInteger(port)&&port>=1024&&port<=65533,'UI3_APPS3_PORT must leave room for HTTP/game/admin');
const overlay=process.argv.includes('--artifact-only')?[]:['css/club.css','css/economy.css','css/talent.css','css/ui3/apps3.css','js/ui3/apps3.js','js/phone/wallet.js','js/talent/ui/index.js','js/talent/group/view.js','js/club_app.js'];
report.sourceOverlay=overlay.length>0;
const host=http.createServer((req,res)=>{
 let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
 if(name.startsWith('reference/')){
  let html=fs.readFileSync(path.join(design,'canvas',path.basename(name)),'utf8');
  html=html.replace(/<script src="\.\/support.js"><\/script>/,'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/assets/brand/favicon-32.png">').replace(/<link[^>]*fonts.googleapis.com[^>]*>/,'<link rel="stylesheet" href="/css/ui3/fonts.css">');
  html=html.replaceAll('/_blob/171743c52d0161ca24e857f9787992e9','/design-img/wallA.jpg').replaceAll('/_blob/9c804c54595eb9dea64b834a3f4fbc8e','/design-img/wallB.jpg');
  res.writeHead(200,{'Content-Type':mime['.html']});res.end(html);return;
 }
 const root=path.resolve(name.startsWith('design-img/')?path.join(design,'img'):overlay.includes(name)?'.':artifact);
 if(name.startsWith('design-img/'))name=path.basename(name);
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}
 catch{res.writeHead(404).end();}
});
let backend;
try{
 await new Promise(resolve=>host.listen(port,'127.0.0.1',resolve));
 backend=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',REGISTER_PER_IP_DAY:'1000'},{ports:{game:port+1,admin:port+2}});
 for(const [label,viewport,mobile] of [['pc',{width:1280,height:720},false],['phone',{width:390,height:844},true]]){
  const auth=await guest(backend,'BanPho'+(mobile?'Hai':'Mot'));
  const id=auth.account.id;
  const db=backend.app.db;
  await db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[id]);
  const {createQuest3Store}=await import('../../server/src/game/quest3_store.js');
  await createQuest3Store(db).walletEntry(id,{key:'ui3-opening-'+id,source:'job_wage',amount:1500000});
  await backend.app.get('talents').state(id);
  await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
  for(let chapter=1;chapter<=6;chapter++)await db.query('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,0) ON CONFLICT DO NOTHING',[id,`story.${chapter}.3.claimed`,`testOnly:ui3:chapter${chapter}`]);
  const storage={'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}}),'hp3d.coach.enabled':'false'};
  const g=await openGame({port,quality:'lite',viewport,mobile,software:process.env.PAPPS3_SOFTWARE==='1',extra:'&assetsrc=pages&time=12&timefreeze=1&server='+encodeURIComponent(backend.game),initialStorage:storage,blockServiceWorkers:true,captureNetwork:true});
  try{
   assert.ok(g.hpReadyMs&&g.startReadyMs,'game starts');
   await g.pg.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});
   const press=locator=>mobile?locator.tap():locator.click();
   // The consent dialog can appear after readiness and cover rotateHint. Handle
   // it before other interactions; never explicitly click the handler target.
   await g.pg.addLocatorHandler(g.pg.getByRole('button',{name:'Không đồng ý / Tắt',exact:true}),async()=>{
    const deny=g.pg.getByRole('button',{name:'Không đồng ý / Tắt',exact:true});
    if(await deny.isVisible())await deny.click({force:true});
    const close=g.pg.locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true});
    if(await close.isVisible())await close.click();
   });
   for(const text of ['Vẫn chơi màn hình dọc','Nhắc lại sau']){const b=g.pg.getByRole('button',{name:text,exact:true});if(await b.isVisible())await press(b);}
   const phone=async app=>{await g.pg.evaluate(async app=>(await import('/js/phone/registry.js')).openPhone(app),app);await g.pg.waitForTimeout(500);};
   await phone('club');
   await g.pg.getByRole('textbox',{name:'Tên hội',exact:true}).fill('Cang Xanh '+(mobile?'Hai':'Mot'));
   await g.pg.getByRole('textbox',{name:'Giới thiệu ngắn',exact:true}).fill('Cung dao pho va giup nhau moi ngay.');
   const [created]=await Promise.all([g.pg.waitForResponse(r=>r.url().endsWith('/v1/clubs/command')&&r.request().postDataJSON()?.kind==='create'),press(g.pg.getByRole('button',{name:'Lập hội',exact:true}))]);
   assert.equal(created.status(),200);await g.pg.locator('.club-identity').waitFor();
   report.checks.push(label+': club created through real UI/HTTP');
   await phone('wallet');
   await g.pg.locator('.pc-wallet-amount').waitFor();
   const buy=g.pg.locator('[data-coach^="wallet.action.buy."]').first();
   const [receipt]=await Promise.all([g.pg.waitForResponse(r=>r.url().endsWith('/v1/economy')&&r.request().method()==='POST'),press(buy)]);
   assert.equal(receipt.status(),200);
   await g.pg.waitForTimeout(350);
   report.checks.push(label+': real wallet purchase receipt');
   for(const page of ['owned','garage','wheel','log','furniture','shop']){
    await press(g.pg.locator(`[data-coach="wallet.${page}"]`));
    await g.pg.waitForFunction(page=>document.querySelector('.pc-wallet-content')?.dataset.page===page,page);
    assert.equal(await g.pg.locator(`button[data-page="${page}"][aria-pressed=true]`).count(),1);
   }
   report.checks.push(label+': all wallet pages and selected state');
   await phone('talents');
   await g.pg.locator('[data-coach="talent.branch.craft"]').waitFor();
   await press(g.pg.locator('[data-coach="talent.branch.craft"]'));
   await press(g.pg.getByRole('button',{name:'Chọn nhánh đầu',exact:true}));
   await g.pg.waitForTimeout(400);
   await press(g.pg.locator('[data-coach="talent.node.craft.t1"]'));
   await press(g.pg.locator('[data-coach="talent.confirm"]'));
   await g.pg.waitForTimeout(400);
   const current=await backend.app.get('talents').state(id);assert.ok(current.nodes.includes('craft.t1'));
   assert.equal(await g.pg.locator('.talent-branches button').count(),8);
   await press(g.pg.getByRole('tab',{name:'Nhiệm vụ nhóm',exact:true}));
   await g.pg.locator('[data-talent-group="missions"]').waitFor();
   assert.equal(await g.pg.locator('[data-talent-group] [style]').count(),0);
   report.checks.push(label+': real learn and group view, 8 branches');
   await press(g.pg.getByRole('button',{name:'Đổi thiên phú',exact:true}));
   await press(g.pg.getByRole('button',{name:'Xem trước phân bổ mới',exact:true}));
   await press(g.pg.locator('[data-coach="talent.branch.trade"]'));
   await press(g.pg.locator('[data-coach="talent.node.trade.t1"]'));
   await press(g.pg.locator('[data-coach="talent.confirm"]'));
   await g.pg.locator('.talent-app input[type=checkbox]').check();
   const balanceBefore=await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]);
   const [respec]=await Promise.all([g.pg.waitForResponse(r=>r.url().endsWith('/v1/talents/command')&&r.request().postDataJSON()?.kind==='respec_apply'),press(g.pg.getByRole('button',{name:'Xác nhận phân bổ mới',exact:true}))]);
   assert.equal(respec.status(),200);
   assert.deepEqual((await backend.app.get('talents').state(id)).nodes,['trade.t1']);
   assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance,balanceBefore.balance-30000);
   assert.equal(Number((await db.one("SELECT count(*) n FROM wallet_ledger WHERE account_id=$1 AND source='talent_respec'",[id])).n),1);
   report.checks.push(label+': respec applies once, exact 30,000 fee');
   for(const [theme,hour] of [['day',12],['night',22]]){
    await g.pg.evaluate(({theme,hour})=>{__hp.setTime(hour/24);hp3dTheme.setMode(theme);},{theme,hour});
    for(const [app,root,reference] of [['wallet','.pc-wallet','Phone-Wallet-Day'],['talents','.talent-app','Phone-Talents-Day'],['club','.club-app','Phone-Club-Night']]){
     await phone(app);await g.pg.locator(root+' h3').first().waitFor();
     if(app==='club')assert.equal(await g.pg.getByRole('tab').count(),4);
     await g.pg.evaluate(root=>{document.querySelector(root).scrollTop=0;},root);
     await g.pg.evaluate(()=>document.fonts.ready);await g.pg.waitForTimeout(700);
     const stem=`${label}-${theme}-${app}`;
     await g.pg.screenshot({path:path.join(out,stem+'-game.png')});
     const geometry=await g.pg.locator(root).evaluate(root=>({width:root.clientWidth,scrollWidth:root.scrollWidth,shortTargets:[...root.querySelectorAll('button,summary,select,input:not([type=checkbox])')].filter(n=>n.getClientRects().length&&n.getBoundingClientRect().height<43.5).map(n=>({text:n.textContent,height:n.getBoundingClientRect().height})),theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass}));
     const run={label,theme,app,tier:g.tier,gpu:g.gpu,geometry};report.runs.push(run);save();
     assert.ok(geometry.scrollWidth<=geometry.width+1,'app has no horizontal overflow');
     assert.deepEqual(geometry.shortTargets,[],'all visible controls meet 44px');
     const ref=await g.ctx.newPage();await ref.setViewportSize({width:390,height:844});
     await ref.goto(`http://127.0.0.1:${port}/reference/${reference}.dc.html`);await ref.evaluate(()=>document.fonts.ready);
     await ref.screenshot({path:path.join(out,stem+'-reference.png')});
     const game=fs.readFileSync(path.join(out,stem+'-game.png')).toString('base64'),referenceImage=fs.readFileSync(path.join(out,stem+'-reference.png')).toString('base64');
     await ref.setViewportSize({width:viewport.width+390,height:880});
     await ref.setContent(`<body style="margin:0;display:flex"><figure style="margin:0"><figcaption>Game ${stem}</figcaption><img width="${viewport.width}" src="data:image/png;base64,${game}"></figure><figure style="margin:0"><figcaption>Design ${reference} (approved reference theme)</figcaption><img width="390" src="data:image/png;base64,${referenceImage}"></figure>`);
     await ref.screenshot({path:path.join(out,stem+'-comparison.png'),fullPage:true});await ref.close();
    }
   }
   await phone('club');
   for(const name of ['Thành viên','Giải đấu','Trụ sở','Tổng quan'])await press(g.pg.getByRole('tab',{name,exact:true}));
   await press(g.pg.locator('.club-more summary'));
   for(const name of ['Đồ hội','Đi chơi cùng','Mùa giải','Chuyện hội']){
    if(!await g.pg.locator('.club-more').evaluate(e=>e.open))await press(g.pg.locator('.club-more summary'));
    await press(g.pg.locator('.club-more').getByRole('button',{name,exact:true}));
   }
   report.checks.push(label+': every club section remains reachable');
   assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);
  }catch(error){await g.pg.screenshot({path:path.join(out,label+'-failure.png')}).catch(()=>{});report.error=error.stack;report.runtimeErrors=g.errors;save();throw error;}
  finally{await g.close();}
 }
 report.status='PASS';save();
}finally{await backend?.app.stop();await new Promise(resolve=>host.close(resolve));}
