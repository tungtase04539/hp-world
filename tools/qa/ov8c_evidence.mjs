// A release verdict requires successful runtime artifacts, not a driver's exit alone.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {certifyTour} from './ov7a_acceptance.mjs';
const out=path.resolve(process.env.OV8C_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov8c');
const read=file=>JSON.parse(fs.readFileSync(path.join(out,file),'utf8').replace(/^\uFEFF/,''));
const summary={observedAt:new Date().toISOString(),scope:'OV8-C local release verification; actual infrastructure and owner playtest remain opening checks'};
try{
 const gates=read('gates/results.json');
 assert.equal(gates.length,14);assert.equal(new Set(gates.map(r=>r.name)).size,14);
 for(const row of gates)assert.equal(row.exit,0,'automatic gate '+row.name);
 summary.gates=gates.map(row=>{
  const text=fs.readFileSync(path.join(out,'gates',row.name+'.log'),'utf8');
  return {name:row.name,exit:row.exit,...Object.fromEntries([...text.matchAll(/^ℹ (tests|pass|fail|skipped) (\d+)/gm)].map(m=>[m[1],Number(m[2])]))};
 });
 const exits=fs.readFileSync(path.join(out,'browser/exits.txt'),'utf8').trim().split(/\r?\n/).map(line=>line.split(' '));
 assert.equal(exits.length,7);for(const [name,code]of exits)assert.equal(code,'0',name);
 summary.build=read('build-ov8c.json');assert.equal(summary.build.length,2);
 for(const row of summary.build)assert.deepEqual(row.errors,[]);
 const equivalence=read('product-equivalence.json');
 assert.deepEqual(equivalence.mismatches,[]);assert.deepEqual(equivalence.changedProductFilesSincePagesBuild,[]);
 summary.image={id:equivalence.imageId,sourceFiles:Object.keys(equivalence.sourceFiles).length};
 summary.scans=['phocang','haiphong3d'].map(site=>{
  const scan=read('browser/scan-'+site+'.json');assert.deepEqual(scan.missing,[]);assert.deepEqual(scan.failed,[]);
  assert.equal(scan.http.length,scan.files);return {site,files:scan.files,missing:0,failed:0};
 });
 summary.renderer=[...read('browser/browser-solo.json'),...read('browser/browser-online.json')].map(row=>{
  assert.equal(row.status,'PASS');assert.deepEqual(row.pageErrors,[]);assert.deepEqual(row.missing,[]);assert.deepEqual(row.consoleErrors,[]);
  assert.ok(row.apps.length>0);assert.ok(row.rooms.length>0);
  if(row.mobile)assert.equal(row.realTouchEvents,true);
  if(row.label.includes('-solo-'))assert.equal(row.rooms.length,65);else assert.equal(row.connected,true);
  return {label:row.label,apps:row.apps.length,rooms:row.rooms.length,districts:row.districts.length,JS:0,missing:0,tier:row.tier,gpu:row.gpu};
 });
 assert.equal(summary.renderer.length,4);
 summary.audio=['full-pc','lite-pc','lite-mobile'].map(mode=>{
  const row=read('browser/audio/'+mode+'/results.json');assert.equal(row.pass,true);assert.equal(row.recording.validated,true);
  assert.ok(row.recording.bytes>0&&row.peak>0);assert.equal(row.roles.length,4);assert.equal(row.heldRoles.length,2);
  assert.equal(row.indoor.pass,true);assert.deepEqual(row.errors,[]);
  return {mode,pass:row.pass,peak:row.peak,recording:row.recording,roles:row.roles,heldRoles:row.heldRoles,indoor:row.indoor,tier:row.tier,gpu:row.gpu};
 });
 summary.guide=read('browser/guide/results.json');assert.equal(summary.guide.length,18);
 for(const row of summary.guide)assert.deepEqual(row.errors,[]);
 summary.admin=read('browser/admin/result.json');assert.ok(summary.admin.checks>=82);assert.equal(summary.admin.categories,29);
 assert.deepEqual(summary.admin.errors,[]);assert.equal(summary.admin.restart,true);
 const compose=read('browser/compose-result.json');assert.equal(compose.status,'PASS');assert.equal(compose.cleaned,true);
 summary.compose={status:compose.status,cleaned:compose.cleaned,capacity:compose.capacity,runtime:compose.runtime};
 for(const site of ['phocang','haiphong3d'])assert.equal(read('browser/http-'+site+'.json').closed,true);
 const browser=read('journey-pc/browser.json'),progress=read('journey-pc/progress-db.json');
 assert.equal(browser.length,4);assert.equal(browser.filter(row=>row.mobile).length,2);
 assert.equal(browser[0].bareUrl.online,true);assert.ok(browser.some(row=>row.rotatedResponseDropped));
 assert.equal(progress.finalRestartPreserved,true);
 const checks=read('journey-pc/journey-checks.json');for(const row of checks)assert.equal(row.pass,true,row.name);
 summary.journey=certifyTour({tour:read('journey-pc/real-online-pc.json'),progress,compose:read('journey-pc/compose-result.json'),browser,device:'pc'});
 summary.status='GO-ONLINE';
}catch(error){summary.status='NO-GO-ONLINE';summary.failure=error.stack;process.exitCode=1;}
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const files=fs.readdirSync(out,{recursive:true}).filter(file=>fs.statSync(path.join(out,file)).isFile()&&!['index.html','EVIDENCE_INDEX.json'].includes(file)).sort();
const rows=files.map(file=>{const bytes=fs.readFileSync(path.join(out,file));return {file:file.replaceAll('\\','/'),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};});
fs.writeFileSync(path.join(out,'EVIDENCE_INDEX.json'),JSON.stringify({generatedAt:new Date().toISOString(),files:rows},null,2));
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>OV8-C evidence</title><style>body{font:16px system-ui;max-width:1200px;margin:auto;padding:20px}img{width:280px}figure{display:inline-block;width:280px;vertical-align:top}li{margin:4px}</style><h1>OV8-C — '+escape(summary.status)+'</h1><p><a href="../OV8-C_REPORT.md">Report</a> · <a href="summary.json">Summary</a> · <a href="EVIDENCE_INDEX.json">SHA256 index</a></p><p>Exact Pages builds; loopback fixtures. Asset-coverage positions are explicit fixtures. TOUR uses real controls. Touch emulation does not certify physical phones.</p><ul>'+rows.filter(r=>!r.file.endsWith('.png')).map(r=>'<li><a href="'+encodeURI(r.file)+'">'+escape(r.file)+'</a></li>').join('')+'</ul>'+rows.filter(r=>r.file.endsWith('.png')).map(r=>'<figure><a href="'+encodeURI(r.file)+'"><img loading="lazy" src="'+encodeURI(r.file)+'" alt="'+escape(r.file)+'"></a><figcaption>'+escape(r.file)+'</figcaption></figure>').join(''));
console.log(JSON.stringify({status:summary.status,failure:summary.failure,files:rows.length,screenshots:rows.filter(r=>r.file.endsWith('.png')).length}));
