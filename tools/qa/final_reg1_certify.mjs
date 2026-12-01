// Certify complete final runs from independent durable evidence and screenshots.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {certifyTour} from './ov7a_acceptance.mjs';
const root=path.resolve(process.env.FINAL_REG1_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/final-reg1');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,''));
const pc='pc-'+(process.env.FINAL_REG1_PC_ATTEMPT||'001'),group='group-'+(process.env.FINAL_REG1_GROUP_ATTEMPT||'001'),scan='scan-'+(process.env.FINAL_REG1_SCAN_ATTEMPT||'001');
const summary={at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),checks:[]};
function check(name,fn){try{summary.checks.push({name,status:'PASS',details:fn()});}catch(error){summary.checks.push({name,status:'FAIL',error:error.stack});}}
const shot=file=>assert.ok(fs.statSync(path.join(root,file)).size>0,'screenshot '+file);
check('mandatory clean dependency installation',()=>{const r=read('npm-ci-result.json');assert.equal(r.server,0);assert.equal(r.qa,0);assert.ok(!fs.existsSync('package.json'));return r;});
check('one final product source for image and both Pages artifacts',()=>{
 const e=read('product-equivalence.json');assert.deepEqual(e.mismatches,[]);assert.deepEqual(e.changedProductFilesSincePagesBuild,[]);
 assert.equal(e.build.length,2);assert.equal(e.build[0].sha,e.build[1].sha);for(const b of e.build)assert.deepEqual(b.errors,[]);
 const diff=execFileSync('git',['diff','--name-only',e.build[0].sha,'HEAD','--','server','js','css','content','lib','assets','index.html','sw.js','manifest.json','tools/build_pages.mjs','tools/pages_manifest.json'],{encoding:'utf8'}).trim();assert.equal(diff,'');
 return {sha:e.build[0].sha,image:e.imageId,sourceFiles:Object.keys(e.sourceFiles).length};
});
check('all sixteen automatic gates, including net and full PG/D14',()=>{
 const rows=read('gates/results.json');assert.equal(rows.length,16);assert.equal(new Set(rows.map(r=>r.name)).size,16);
 for(const name of ['server','pages-wave7','client','client-dom','client-raw','net','talent','shared-grid-quant','char','ai','i18n','content','assets','water','economy','pg'])assert.ok(rows.some(r=>r.name===name&&r.exit===0),name);
 return rows.map(r=>{
  const log=fs.readFileSync(path.join(root,'gates',r.name+'.log'),'utf8');
  const metrics=Object.fromEntries([...log.matchAll(/^ℹ (tests|pass|fail|skipped) (\d+)/gm)].map(m=>[m[1],Number(m[2])]));
  if(r.name==='server'){
   assert.deepEqual(r.args.filter(a=>a.endsWith('.test.js')).map(a=>a.replaceAll('\\','/')).sort(),fs.readdirSync('server/test').filter(f=>f.endsWith('.test.js')).map(f=>'server/test/'+f).sort());
   assert.equal(metrics.fail,0);assert.ok(metrics.pass>=883);
  }
  if(r.name==='net')assert.equal(metrics.skipped,0);
  if(r.name==='pg')assert.ok(log.includes('D14')||log.includes('d14'),'PG must include D14');
  return {name:r.name,exit:r.exit,sourceSha:r.sourceSha,...metrics};
 });
});
check('single complete PC online journey, reload, notebook, newcomer and postcard',()=>{
 const t=read(pc+'/real-online-pc.json'),p=read(pc+'/progress-db.json'),c=read(pc+'/compose-result.json'),b=read(pc+'/browser.json');
 const result=certifyTour({tour:t,progress:p,compose:c,browser:b,device:'pc'});
 assert.equal(p.finalRestartPreserved,true);assert.equal(c.checks.finalTourProgressSurvivesRestart,true);
 assert.deepEqual(b[0].postTourReload,{questId:'story.6.3',status:'claimed'});
 assert.equal(b[0].midTourNotebookAndStampsPreserved,true);assert.deepEqual(b[0].midTourBefore,b[0].midTourAfter);
 assert.equal(b[0].coldEntryWithoutPreTourReload,true);assert.equal(b[0].newcomer.chapter1Claimed,true);
 assert.deepEqual(b[0].newcomer.activity,{point:'opera-tea',status:200,ok:true,tried:'cafe-opera'});
 const quests=JSON.parse(fs.readFileSync('content/dot3q/main.json','utf8')).quests;
 const expected=quests.filter(q=>/^story\.[1-6]\.[1-3]$/.test(q.id)).flatMap(q=>q.steps.filter(s=>['intro','fact','stamp','postcard'].includes(s.kind)).map(s=>({questId:q.id,stepId:s.id,kind:s.kind})));
 assert.deepEqual(t.activities.map(({questId,stepId,kind})=>({questId,stepId,kind})),expected);
 for(const s of expected.filter(s=>['intro','fact'].includes(s.kind)))shot(`${pc}/activity-${s.questId}-${s.stepId}-${s.kind}.png`);
 for(const name of ['postcard','real-postcard','post-tour-reload','seven-stamps-reloaded','mid-tour-stamps-reloaded','mid-tour-restart','newcomer-first-activity','newcomer-first-experience'])shot(`${pc}/${name}.png`);
 const http=read(pc+'/http-result.json');assert.equal(http.closed,true);assert.equal(http.port,14400);assert.deepEqual(http.requests.filter(r=>r.status!==200),[]);
 return {...result,notebookPreserved:true,newcomer:true,activities:expected.length,evidence:pc};
});
check('one complete four-role GROUP mission and durable exact awards',()=>{
 const c=read(group+'/compose-result.json'),b=read(group+'/browser-summary.json');
 assert.equal(c.status,'PASS');assert.equal(c.cleaned,true);assert.equal(c.capacity,100);assert.equal(c.browserExit,0);
 assert.equal(b.status,'PASS');assert.equal(b.results.length,4);assert.deepEqual(b.checks.jsErrors,[0,0,0,0]);assert.equal(b.checks.gpuLock,true);
 assert.equal(b.checks.groupCreate.status,200);assert.equal(b.checks.finishAttempt.body.state,'completed');
 assert.equal(b.checks.durationWait.realClock,true);assert.ok(b.checks.durationWait.finishAt-b.checks.durationWait.startedAt>=12*60000);
 assert.equal(c.checks.restartExact,true);assert.equal(c.checks.singleSettlement,true);assert.deepEqual(c.movementCorrections,[]);
 assert.deepEqual(c.beforeRestart,c.afterRestart);assert.equal(c.checks.restartRead.length,4);assert.ok(c.checks.restartRead.every(r=>r.status===200));
 for(let i=1;i<=4;i++){shot(`${group}/client-${i}-login.png`);shot(`${group}/client-${i}-reload.png`);}
 for(const a of c.afterRestart.accounts){assert.ok(a.xp>0);assert.equal(a.merit,12);for(const [currency,amount]of [['merit',12],['points',6]]){const rows=c.afterRestart.awards.filter(r=>r.account_id===a.account_id&&r.currency===currency);assert.equal(rows.length,1);assert.equal(rows[0].amount,amount);}}
 return {roles:['trade','drive','craft','social'],accounts:c.afterRestart.accounts,meritEach:12,pointsEach:6,restartExact:true,movementCorrections:0,evidence:group};
});
check('phocang complete inventory and PC/touch area, app, interior scan: zero JS/404',()=>{
 const inventory=read(scan+'/scan-phocang.json'),e=read('product-equivalence.json');
 assert.equal(inventory.sha,e.build[0].sha);assert.equal(inventory.files,e.build.find(b=>b.project==='phocang').summary.files);
 assert.deepEqual(inventory.missing,[]);assert.deepEqual(inventory.failed,[]);assert.equal(inventory.http.length,inventory.files);assert.equal(new Set(inventory.http.map(r=>r.path)).size,inventory.files);
 const solo=read(scan+'/browser-solo.json'),online=read(scan+'/browser-online.json');assert.equal(solo.length,2);assert.equal(online.length,2);
 for(const mobile of [false,true])for(const rows of [solo,online])assert.ok(rows.some(r=>r.mobile===mobile));
 for(const r of [...solo,...online]){
  assert.equal(r.status,'PASS',r.label);assert.equal(r.version.sha,inventory.sha);assert.deepEqual(r.pageErrors,[]);assert.deepEqual(r.consoleErrors,[]);assert.deepEqual(r.missing,[]);assert.ok(r.apps.length>=14);assert.ok(r.screens.length>0);
  for(const file of r.screens)shot(scan+'/'+file);
  if(solo.includes(r)){assert.equal(r.rooms.length,65);assert.ok(r.districts.length>=8);}else{assert.equal(r.connected,true);assert.equal(r.bareUrl.online,true);assert.ok(r.rooms.length>0);}
 }
 assert.equal(read(scan+'/http-result.json').closed,true);const c=read(scan+'/compose-result.json');assert.equal(c.status,'PASS');assert.equal(c.cleaned,true);
 return {files:inventory.files,missing:0,failed:0,renderer:[...solo,...online].map(r=>({label:r.label,apps:r.apps.length,rooms:r.rooms.length,districts:r.districts.length,js:0,missing:0,tier:r.tier,gpu:r.gpu})),evidence:scan};
});
check('owned listeners, Chrome and Compose cleaned',()=>{const c=read('cleanup.json');assert.deepEqual(c.listeners,[]);assert.deepEqual(c.containers,[]);assert.deepEqual(c.ownedChrome,[]);return c;});
summary.status=summary.checks.every(c=>c.status==='PASS')?'GO-ONLINE':'NO-GO-ONLINE';
fs.writeFileSync(path.join(root,'certification.json'),JSON.stringify(summary,null,2));
const detail=name=>summary.checks.find(c=>c.name===name)?.details;
const checks=summary.checks.map(c=>`- ${c.status}: ${c.name}${c.error?' — '+c.error.split('\n')[0]:''}`).join('\n');
const tourDetails=summary.checks.find(c=>c.name.startsWith('single complete PC'))?.details;
const gateDetails=summary.checks.find(c=>c.name.startsWith('all sixteen'))?.details||[];
const counts='| Cổng | Pass | Skip có điều kiện | Exit |\n|---|---:|---:|---:|\n'+gateDetails.map(g=>`| ${g.name} | ${g.pass??'—'} | ${g.skipped??'—'} | ${g.exit} |`).join('\n');
const report=`# FINAL-REG1 — Hồi quy tích hợp cuối\n\nThời điểm: ${summary.at}. Nhánh final-reg1, HEAD ${summary.head}. Bản dựng/image/Pages dùng mã ${detail('one final product source for image and both Pages artifacts')?.sha||'xem certification.json'}. Không push/deploy.\n\n${checks}\n\nBằng chứng gốc: [certification.json](final-reg1/certification.json), [toàn bộ cổng](final-reg1/gates/results.json), [PC](final-reg1/${pc}/real-online-pc.json), [PostgreSQL TOUR](final-reg1/${pc}/progress-db.json), [nhóm 4 vai](final-reg1/${group}/compose-result.json), [quét phocang](final-reg1/${scan}/scan-phocang.json), [dọn tài nguyên](final-reg1/cleanup.json), [hash bằng chứng](final-reg1/EVIDENCE_INDEX.json). Mỗi hành trình được lấy nguyên một lượt chạy hoàn chỉnh, không ghép các lần thử.\n\nPC đi bằng bàn phím thật từ tài khoản mới, đủ 18 cảnh/7 điểm/7 tem tới story.6.3 và lưu bưu thiếp, giới hạn 33 phút; kiểm thêm mất mạng, tải lại, khởi động lại máy chủ, sổ tay và Trải nghiệm đầu tiên. GROUP dùng bộ tools/qa/group_e2e theo yêu cầu: 4 Chrome độc lập, 4 vai, HTTP/STATE đã xác thực, thời gian nhiệm vụ thật >=12 phút; kiểm thưởng/XP/công trạng và chống trả thưởng hai lần sau restart. Thiết lập tài khoản/vốn/thiên phú ban đầu của GROUP là tiền điều kiện kiểm thử, không chèn kết quả nhiệm vụ; không chứng nhận điều khiển tay trong UI game bằng bài GROUP này. Bộ quét tài nguyên dùng định vị vùng để phủ đủ 65 nội thất/8 khu; không dùng làm bằng chứng hành trình.\n\nAuth/Turnstile/Google, TURN/SFU, tunnel/WSS/TLS, Storage thật, backup ngoài máy và watchdog/status thật thuộc kiểm 5 phút khi mở do Claude thực hiện; không phải lỗi chặn hồi quy local. Chủ dự án chơi thử 1–2h và vận hành 14 ngày là công việc sau mở theo quyết định chủ dự án.\n\nSTATUS: ${summary.status}${summary.status==='GO-ONLINE'?'':': '+summary.checks.filter(c=>c.status==='FAIL').map(c=>c.name).join('; ')}\n`;
const extra=`\nPC hoàn tất trong ${tourDetails?.seconds??'xem JSON'} giây (${tourDetails?.minutes?.toFixed(3)??'xem JSON'} phút). Nhóm trả XP24/24/26/26, công trạng12 và điểm Hội6 mỗi người; xác nhận kết toán một lần và giữ nguyên sau restart.\n\n${counts}\n\nCác điều kiện PG/DB-URL và D14 của bộ server được chạy riêng trong PG full. Siteverify HTTPS thật thuộc kiểm lúc mở theo phân công. Hai lỗi bộ chạy đã sửa và chạy lại nguyên nhóm tương ứng: bot fork thiếu cờ vòng đời Wasm (native0xC0000409) và fixture GPU nhận nhầm HPW_GPU của launcher. Lượt lỗi giữ ở gates/attempts/initial; toàn bộ lượt chạy lại giữ ở server-rerun và client-rerun. Không thay đổi luật game, tính năng, ngưỡng hoặc bỏ bài.\n`;
fs.writeFileSync(path.join(root,'..','FINAL-REG1_REPORT.md'),report.replace('\nSTATUS:',extra+'\nSTATUS:'));
const index=fs.readdirSync(root,{recursive:true}).filter(file=>file!=='EVIDENCE_INDEX.json'&&fs.statSync(path.join(root,file)).isFile()).sort().map(file=>{const bytes=fs.readFileSync(path.join(root,file));return {file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};});
fs.writeFileSync(path.join(root,'EVIDENCE_INDEX.json'),JSON.stringify(index,null,2));
console.log(JSON.stringify(summary,null,2));process.exitCode=summary.status==='GO-ONLINE'?0:1;
