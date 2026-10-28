// Finish screenshot exports without re-running Chrome. Retain raw DPR=2 bytes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from '../../server/node_modules/sharp/dist/index.mjs';
const out=path.resolve(process.argv[2]);
const report=JSON.parse(fs.readFileSync(path.join(out,'browser.json'),'utf8'));
assert.equal(report.runs.length,2);
for(const run of report.runs){
 assert.deepEqual(run.errors,[]);assert.deepEqual(run.failedResponses,[]);
 assert.ok(run.checks.some(c=>c.id===6));assert.ok(run.checks.some(c=>c.reload));
 assert.ok(run.checks.some(c=>c.id===14&&c.same&&c.paints===0));
}
if(report.failure){assert.match(report.failure,/^Error: Image to composite must have same dimensions or smaller/);report.artifactGenerationFailure=report.failure;delete report.failure;}
fs.mkdirSync(path.join(out,'raw-device2x'),{recursive:true});
for(const name of fs.readdirSync(out).filter(n=>/^(phone-|reference-).*\.png$/.test(n)&&!n.includes('comparison'))){
 const file=path.join(out,name),bytes=fs.readFileSync(file),meta=await sharp(bytes).metadata();
 if(meta.width===780){fs.writeFileSync(path.join(out,'raw-device2x',name),bytes);fs.writeFileSync(file,await sharp(bytes).resize(390,844).png().toBuffer());}
}
const figures=[];
for(const label of ['pc','phone'])for(const theme of ['day','night'])for(const surface of ['settings','map']){
 const stem=`${label}-${theme}-${surface}`,actual=path.join(out,stem+'.png'),reference=path.join(out,`reference-${surface==='map'?'map-'+theme:'settings'}.png`),meta=await sharp(actual).metadata();
 assert.equal(meta.width,label==='pc'?1280:390);assert.equal(meta.height,label==='pc'?720:844);
 await sharp({create:{width:meta.width+390,height:844,channels:4,background:'transparent'}}).composite([{input:actual,left:0,top:0},{input:reference,left:meta.width,top:0}]).png().toFile(path.join(out,stem+'-comparison.png'));
 figures.push(`<figure><figcaption>${stem}: game bên trái; canvas chốt bên phải${surface==='settings'?' (canvas Settings chỉ có bản đêm; đối chiếu bố cục cho bản ngày)':''}</figcaption><a href="${stem}-comparison.png"><img style="max-width:100%" src="${stem}-comparison.png"></a></figure>`);
}
report.artifacts={status:'PASS',method:'CSS viewport exports at 1280x720 / 390x844; original DPR=2 screenshots retained in raw-device2x; exact design HTML rendered as references; eight side-by-side comparisons.',generator:'tools/qa/preship_fixset_evidence.mjs'};
report.status=report.crossScopeFailures?.length?'NO-GO: '+report.crossScopeFailures.join('; '):'PASS';
fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));
fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><title>FIX-SET R2 — bằng chứng</title><body><h1>FIX-SET R2</h1><p>${report.status}</p><p>Ảnh game thật; tài khoản và giờ game là fixture QA cục bộ. Kiểm cỡ chữ 150%. TIER/GPU và kết quả chi tiết: <a href="browser.json">browser.json</a>.</p>${figures.join('')}</body></html>`);
const entries=[];
for(const name of fs.readdirSync(out).filter(n=>/\.(png|json|html)$/.test(n)&&n!=='sha256.json')){const bytes=fs.readFileSync(path.join(out,name));entries.push({file:name,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});}
fs.writeFileSync(path.join(out,'sha256.json'),JSON.stringify(entries,null,2));
console.log(JSON.stringify({status:report.status,comparisons:figures.length,files:entries.length}));
