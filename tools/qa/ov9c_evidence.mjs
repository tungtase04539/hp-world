// Part C verdict: inspect complete final artifacts, never infer GO from exit alone.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out=path.resolve(process.env.OV9C_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov9c');
const read=file=>JSON.parse(fs.readFileSync(path.join(out,file),'utf8').replace(/^\uFEFF/,''));
const summary={at:new Date().toISOString(),scope:'C only: automatic gates, two-site assets, audio, admin journal, VI/EN guide/legal. Actual infrastructure is checked at opening.'};
try{
 const gates=read('gates/results.json');assert.equal(gates.length,16);assert.equal(new Set(gates.map(r=>r.name)).size,16);
 summary.gates=gates.map(row=>{
  assert.equal(row.exit,0,'automatic gate '+row.name);
  const log=fs.readFileSync(path.join(out,'gates',row.name+'.log'),'utf8');
  return {name:row.name,exit:row.exit,sourceSha:row.sourceSha,...Object.fromEntries([...log.matchAll(/^ℹ (tests|pass|fail|skipped) (\d+)/gm)].map(m=>[m[1],Number(m[2])]))};
 });
 summary.build=read('build/build-ov9c.json');assert.equal(summary.build.length,2);
 for(const row of summary.build)assert.deepEqual(row.errors,[]);
 const sha=summary.build[0].sha;assert.equal(summary.build[1].sha,sha);
 const equivalence=read('product-equivalence.json');assert.deepEqual(equivalence.mismatches,[]);assert.deepEqual(equivalence.changedProductFilesSincePagesBuild,[]);
 for(const row of gates)if(row.sourceSha!==sha){
  // A UI-only correction does not change the running full server suite. Prove
  // every image input, all server tests and its QA loader are byte-equivalent.
  assert.equal(row.name,'server','gate must run on the final code: '+row.name);
  const changed=execFileSync('git',['diff','--name-only',row.sourceSha,sha,'--',...Object.keys(equivalence.sourceFiles),'server','tools/qa/ov9c_ports.mjs','tools/qa/ov9c_gates.mjs'],{encoding:'utf8',windowsHide:true}).trim();
  assert.equal(changed,'','all full-server inputs must match the final code');
  summary.gateEquivalence={server:{testedSha:row.sourceSha,buildSha:sha,filesCompared:Object.keys(equivalence.sourceFiles).length,changedInputs:[]}};
 }
 summary.image={id:equivalence.imageId,sourceFiles:Object.keys(equivalence.sourceFiles).length};
 const required=['scan-phocang','scan-haiphong3d','assets-solo','assets-compose','audio','guide','guide-haiphong3d','admin'];
 const exits=fs.readFileSync(path.join(out,'browser/exits.txt'),'utf8').trim().split(/\r?\n/).map(line=>line.split(' '));
 for(const name of required){
  const rows=exits.filter(row=>row[0]===name);assert.equal(rows.length,1,name+' must have one complete accepted run');
  if(rows[0][1]!=='0'){
   assert.equal(name,'scan-haiphong3d','unexpected failed browser job: '+name);
   const retry=read('browser/scan-haiphong3d-retry.json');assert.equal(retry.originalExit,127);assert.equal(retry.exit,0);assert.equal(retry.sha,sha);assert.equal(retry.complete,true);
   const bytes=fs.readFileSync(path.join(out,'browser/scan-haiphong3d.json'));assert.equal(createHash('sha256').update(bytes).digest('hex'),retry.resultSha256);
   summary.driverRetries=[retry];
  }
 }
 summary.scans=['phocang','haiphong3d'].map(site=>{
  const scan=read('browser/scan-'+site+'.json');assert.equal(scan.sha,sha);assert.deepEqual(scan.missing,[]);assert.deepEqual(scan.failed,[]);assert.equal(scan.http.length,scan.files);assert.equal(new Set(scan.http.map(r=>r.path)).size,scan.files);assert.equal(scan.files,summary.build.find(r=>r.project===site).summary.files);
  assert.equal(read('browser/http-'+site+'.json').closed,true);
  return {site,files:scan.files,refs:scan.checked.length,missing:0,failed:0};
 });
 const solo=read('browser/browser-solo.json'),online=read('browser/browser-online.json');assert.equal(solo.length,4);assert.equal(online.length,2);
 for(const site of ['phocang','haiphong3d'])for(const mobile of [false,true])assert.ok(solo.some(r=>r.label.startsWith(site+'-')&&r.mobile===mobile));
 summary.renderer=[...solo,...online].map(row=>{
  assert.equal(row.status,'PASS',row.label);assert.equal(row.version.sha,sha);assert.deepEqual(row.pageErrors,[]);assert.deepEqual(row.consoleErrors,[]);assert.deepEqual(row.missing,[]);
  assert.ok(row.apps.length>=14);assert.ok(row.rooms.length>0);if(row.mobile)assert.equal(row.realTouchEvents,true);
  if(row.label.includes('-solo-')){assert.equal(row.rooms.length,65);assert.ok(row.districts.length>=8);}else{assert.equal(row.connected,true);assert.equal(row.bareUrl.online,true);}
  return {label:row.label,apps:row.apps.length,rooms:row.rooms.length,districts:row.districts.length,JS:0,missing:0,tier:row.tier,gpu:row.gpu};
 });
 assert.equal(read('browser/audio/version.json').sha,sha);
 summary.audio=['full-pc','lite-pc','lite-mobile'].map(mode=>{
  const row=read('browser/audio/'+mode+'/results.json');assert.equal(row.pass,true);assert.equal(row.recording.validated,true);assert.ok(row.recording.bytes>0&&row.peak>0);assert.equal(row.roles.length,4);assert.equal(row.heldRoles.length,2);assert.equal(row.indoor.pass,true);assert.deepEqual(row.errors,[]);
  return {mode,peak:row.peak,recording:row.recording,roles:row.roles,heldRoles:row.heldRoles,indoor:row.indoor,tier:row.tier,gpu:row.gpu};
 });
 summary.guide={};for(const site of ['phocang','haiphong3d']){const rows=read('browser/'+(site==='phocang'?'guide':'guide-haiphong3d')+'/results.json');assert.equal(rows.length,18);for(const row of rows){assert.deepEqual(row.errors,[]);if(row.bad)assert.deepEqual(row.bad,[]);}summary.guide[site]={cases:rows.length,languages:[...new Set(rows.map(r=>r.lang))]};}
 summary.admin=read('browser/admin/result.json');assert.ok(summary.admin.checks>=82);assert.equal(summary.admin.categories,29);assert.deepEqual(summary.admin.errors,[]);assert.equal(summary.admin.restart,true);
 const compose=read('browser/compose-result.json');assert.equal(compose.status,'PASS');assert.equal(compose.cleaned,true);assert.equal(compose.capacity,100);summary.compose={capacity:compose.capacity,status:compose.status,cleaned:compose.cleaned,runtime:compose.runtime};
 summary.status='GO-ONLINE';
}catch(error){summary.status='NO-GO-ONLINE';summary.failure=error.stack;process.exitCode=1;}
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
const files=fs.readdirSync(out,{recursive:true}).filter(file=>fs.statSync(path.join(out,file)).isFile()&&!['index.html','EVIDENCE_INDEX.json'].includes(file)).sort();
const rows=files.map(file=>{const bytes=fs.readFileSync(path.join(out,file));return {file:file.replaceAll('\\','/'),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};});
fs.writeFileSync(path.join(out,'EVIDENCE_INDEX.json'),JSON.stringify({at:new Date().toISOString(),files:rows},null,2));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>OV9-C evidence</title><style>body{font:16px system-ui;max-width:1200px;margin:auto;padding:20px}img{width:280px}figure{display:inline-block;width:280px;vertical-align:top}</style><h1>OV9-C '+escape(summary.status)+'</h1><p>Scope C only. Exact Pages artifacts; local disposable fixtures. Asset coverage does not certify travel or physical phones.</p><p><a href="../OV9-C_REPORT.md">Report</a> · <a href="summary.json">Summary</a> · <a href="EVIDENCE_INDEX.json">SHA256 index</a></p><ul>'+rows.filter(r=>!r.file.endsWith('.png')).map(r=>'<li><a href="'+encodeURI(r.file)+'">'+escape(r.file)+'</a></li>').join('')+'</ul>'+rows.filter(r=>r.file.endsWith('.png')).map(r=>'<figure><a href="'+encodeURI(r.file)+'"><img loading="lazy" src="'+encodeURI(r.file)+'" alt="'+escape(r.file)+'"></a><figcaption>'+escape(r.file)+'</figcaption></figure>').join(''));
console.log(JSON.stringify({status:summary.status,failure:summary.failure,files:rows.length,screenshots:rows.filter(r=>r.file.endsWith('.png')).length}));
