// Isolated UI3 replay of existing production Compose journeys. No public writes.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const mode=process.argv[2]||'hq';
const out=path.resolve(process.env.UI3_ONLINE_OUT||`C:/Users/Admin/hp-world-work/phaseD/ui3/q-online-r1/${mode}`).replaceAll('\\','/');
const dist=process.env.UI3_ONLINE_DIST||'C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-u3-q-online-r1';
fs.mkdirSync(out,{recursive:true});
const image='hp-u3-q-online-r1:local',files=[];
const run=file=>new Promise((resolve,reject)=>{
 const p=spawn(process.execPath,[file,...(mode==='hq'?['hq']:[])],{stdio:'inherit',windowsHide:true,env:{...process.env,HPW_FUNCTIONAL_ONLY:'1',OV8B_CLUB_OUT:out,OV8B_DIST:dist,ONLINE_VERIFY_OUT:out,ONLINE_VERIFY_DIST:dist,ONLINE_VERIFY_IMAGE:image,ONLINE_VERIFY_PORT_BASE:'16730',ONLINE_VERIFY_PROJECT:'hp-u3-q-online-r1-online',ONLINE_VERIFY_BROWSER:'1',OV5_FEATURE_MODE:mode,ONLINE_VERIFY_FEATURE_PORT_BASE:'16730',ONLINE_VERIFY_FEATURE_PROJECT:'hp-u3-q-online-r1-features',ONLINE_VERIFY_WALLET_CLIENT:'2'}});
 p.once('error',reject);p.once('exit',code=>resolve(code));
});
try{
 let source;
 if(mode==='hq'){
  source=fs.readFileSync('tools/qa/ov8b_clubs.mjs','utf8')
   .replaceAll('13283','16720').replaceAll('13285','16722').replaceAll('13287','16724')
   .replaceAll('hp-ov8b:local',image);
  const marker=" const file='tools/qa/'+copies.get(name);";
  if(!source.includes(marker))throw Error('HQ adapter structure changed');
  source=source.replace(marker,`
 if(name==='fin_hq_browser.mjs'){
  code=code.replace('width:1280,height:850','width:1280,height:720');
  code=code.replace("const btn=(i,vi,eng,host=root(i))=>host.getByRole('button',{name:tr(i,vi,eng),exact:true});", "const btn=(i,vi,eng,host=root(i))=>vi==='Anh em'?host.getByRole('tab',{name:tr(i,'Thành viên','Members'),exact:true}):host.getByRole('button',{name:tr(i,vi,eng),exact:true});");
  code=code.replace('await root(i).waitFor();await sleep(400);','await root(i).waitFor();await sleep(400);const manage=root(i).locator(".club-management");if(await manage.count()&&!await manage.evaluate(n=>n.open))await tap(i,manage.locator("summary"));');
  code=code.replace("await field(0,'Bảng tin hội'", "await open(0);await tap(0,btn(0,'Anh em','Members'));await field(0,'Bảng tin hội'");
  code=code.replace("for(let n=0;n<2;n++)await command(0,btn(0,'Ghi công việc đã làm'", "await open(0);for(let n=0;n<2;n++)await command(0,btn(0,'Ghi công việc đã làm'");
 }
`+marker);
 }else if(['talents','wallet'].includes(mode)){
  source=fs.readFileSync('tools/qa/ov5_features.mjs','utf8');
  source=source.replace('if(!Number.isInteger(portBase)||!(', 'if(!Number.isInteger(portBase)||!((portBase>=16730&&portBase<=16737)||');
  source=source.replace("if(name==='browser'&&process.env.OV10A2_REAL_WALK",`if(name==='compose')source=source.replace("result.status='PASS';",\`const durable=async()=>{const snapshot={};for(const table of ['wallet_ledger','economy_receipts','economy_items','economy_vehicles','economy_spins','talent_accounts','talent_nodes','talent_receipts','talent_respecs'])snapshot[table]=(await db.query('SELECT to_jsonb(t) row FROM game.'+table+' t ORDER BY to_jsonb(t)::text')).rows;return snapshot;};
  const before=await durable();fs.writeFileSync(path.join(out,'economy-before-restart.json'),JSON.stringify(before,null,2));cmd('restart','game');await healthy();const after=await durable();assert.deepEqual(after,before);fs.writeFileSync(path.join(out,'economy-after-restart.json'),JSON.stringify(after,null,2));result.checks.exactEconomyTalentRestart=true;result.status='PASS';\`);
  if(name==='browser'&&process.env.OV10A2_REAL_WALK`);
  if(mode==='wallet')source=source.replace("if(name==='browser'&&process.env.OV10A2_REAL_WALK",`if(name==='browser')source=source.replace("await (await import('./ov5_wallet.mjs')).verifyWorldWallet", "await (await import('./ov3_talents.mjs')).verifyTalents({pages,fixture:f,db,out});await (await import('./ov5_wallet.mjs')).verifyWorldWallet");
  if(name==='browser'&&process.env.OV10A2_REAL_WALK`);
 }else if(mode==='group'){
  let browser=fs.readFileSync('tools/qa/group_e2e/browser.mjs','utf8');
  const start=browser.indexOf('async function command('),end=browser.indexOf('function record(',start);
  if(start<0||end<0)throw Error('GROUP command adapter structure changed');
  browser=browser.slice(0,start)+`async function command(i,kind,extra){
   const entry=await (await import('./ui3_command.mjs')).ui3Command({page:pages[i].page,mobile:pages[i].row.mobile,kind,extra,accounts:fixture.tokens.map(t=>t.account.id)});
   results[i].commands??=[];results[i].commands.push({kind,...entry});save();return entry.response;
  }\n`+browser.slice(end);
  browser=browser.replace('width:1366,height:768','width:1280,height:720').replace('/browser.html','/ui3.html');
  browser=browser.replace("await page.evaluate(()=>document.querySelector('#state').textContent='logged in');",`await page.waitForFunction(()=>typeof window.setupGroupPhone==='function');await page.evaluate(({auth,base})=>{
   setupGroupPhone({base,token:auth.accessToken,account:auth.account});
   window.groupRead=()=>fetch(base+'/v1/talents/groups',{headers:{authorization:'Bearer '+auth.accessToken}}).then(r=>r.json());
  },{auth,base:fixture.game});`);
  const reloadStart=browser.indexOf('    for(const x of pages){await x.page.reload('),reloadEnd=browser.indexOf('\n  }',reloadStart);
  if(reloadStart<0||reloadEnd<0)throw Error('GROUP reload adapter structure changed');
  browser=browser.slice(0,reloadStart)+`    for(const x of pages){await x.page.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone('talents',{tab:'group'});});const shot=path.join(out,'client-'+x.row.client+'-completed.png');await x.page.screenshot({path:shot});x.row.screenshots.push(shot);}
`+browser.slice(reloadEnd);
  browser=browser.replace("}catch(e){fixture.status='BROWSER_ERROR';", "}catch(e){for(const x of pages){await x.page.screenshot({path:path.join(out,'client-'+x.row.client+'-failure.png')}).catch(()=>{});x.row.finalText=await x.page.locator('body').innerText().catch(()=>'');}fixture.status='BROWSER_ERROR';");
  const bfile=`tools/qa/group_e2e/.ui3-browser-${process.pid}.mjs`;files.push(bfile);fs.writeFileSync(bfile,browser);
  source=fs.readFileSync('tools/qa/group_e2e/compose.mjs','utf8').replaceAll("'../../../", "'../../").replace('tools/qa/group_e2e/browser.mjs',bfile);
  // Compose code is relocated one directory up; its relative imports follow it.
  source=source.replace("from './route.mjs'","from './group_e2e/route.mjs'");
  // The legacy protocol fixture seeded five points of nodes at zero XP, which
  // the real UI correctly rejects. Give those pre-earned nodes their level-5
  // opening XP and continue to assert the exact newly awarded XP delta.
  source=source.replace("const positions=Array.from", "await db.query('UPDATE game.talent_accounts SET xp=1300,level=5');result.fixtureOpeningXp=1300;\n  const positions=Array.from");
  source=source.replace('assert.ok(a.xp>0);','assert.ok(a.xp>1300);').replace('assert.equal(a.xp,rows.reduce','assert.equal(a.xp-1300,rows.reduce');
  process.env.GROUP_E2E_OUT=out;process.env.GROUP_E2E_PORT_BASE='16725';process.env.GROUP_E2E_IMAGE=image;process.env.GROUP_E2E_SKIP_BUILD='1';
 }else if(mode==='online'){
  source=fs.readFileSync('tools/qa/online_verify_compose.mjs','utf8').replace("||port===14400)","||port===14400||port===16730)");
  const browserFile=`tools/qa/.ui3-online-browser-${process.pid}.mjs`;files.push(browserFile);
  let browser=fs.readFileSync('tools/qa/online_verify_browser.mjs','utf8').replace('./online_verify_checks.mjs','./ui3_online_checks.mjs').replace('width:1366,height:768','width:1280,height:720');
  fs.writeFileSync(browserFile,browser);source=source.replace('tools/qa/online_verify_browser.mjs',browserFile);
  source=source.replace(':300000}',':900000}');
  source=source.replace(' // A normal disconnect reserves',` fs.writeFileSync(path.join(scratch,'queue-ui.json'),JSON.stringify({auth:tokens[100],game:s.game,out}));
 const queueBrowser=spawnSync(process.execPath,['tools/qa/ui3_online_queue.mjs',path.join(scratch,'queue-ui.json')],{env:process.env,stdio:'inherit',windowsHide:true,timeout:360000});
 assert.equal(queueBrowser.status,0,'real person 101 must see UI3 queue');
 // A normal disconnect reserves`);
 }else throw Error('Expected hq|online|talents|wallet');
 const file=`tools/qa/.ui3-online-${process.pid}.mjs`;files.push(file);fs.writeFileSync(file,source);
 process.exitCode=await run(file)===0?0:1;
}finally{for(const file of files)fs.rmSync(file,{force:true});}
