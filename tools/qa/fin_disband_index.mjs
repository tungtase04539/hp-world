import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/fin-disband';
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const shots=fs.readdirSync(out).filter(n=>n.endsWith('.png')).sort();
const attempts=fs.readdirSync(out,{withFileTypes:true}).filter(d=>d.isDirectory()&&/^attempt-\d+$/.test(d.name)).map(d=>d.name).sort((a,b)=>Number(a.split('-')[1])-Number(b.split('-')[1]));
const report=path.join(out,'../FIN-DISBAND_REPORT.md');
const status=fs.existsSync(report)?fs.readFileSync(report,'utf8').trim().split(/\r?\n/).at(-1):'Báo cáo chưa hoàn tất';
const imageData=dir=>fs.readdirSync(dir).filter(n=>n.endsWith('.png')).sort().map(name=>{const b=fs.readFileSync(path.join(dir,name));return {name,width:b.readUInt32BE(16),height:b.readUInt32BE(20),sha256:createHash('sha256').update(b).digest('hex')};});
const figures=images=>images.map(({name})=>`<figure><a href="${escape(name)}"><img loading="lazy" src="${escape(name)}" alt="${escape(name)}"></a><figcaption>${escape(name)}</figcaption></figure>`).join('');
const data={generated:new Date().toISOString(),screens:imageData(out),attempts:[]};
for(const name of attempts){const dir=path.join(out,name),images=imageData(dir);data.attempts.push({name,screens:images});fs.writeFileSync(path.join(dir,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><title>${escape(name)} — lượt chưa đạt</title><style>body{font:16px system-ui}img{max-width:100%;max-height:600px}</style><h1>${escape(name)} — lượt chưa đạt</h1><p><a href="../index.html">Về bằng chứng cuối</a> · <a href="browser.json">Chi tiết browser</a></p>${figures(images)}</html>`);}
fs.writeFileSync(path.join(out,'screens.json'),JSON.stringify(data,null,2));
fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hội QA — 27/10/2026</title><style>body{margin:24px;background:#082a2d;color:#fff5df;font:16px system-ui}a{color:#e8c27a}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}figure{margin:0}img{width:100%;height:300px;object-fit:contain;background:#061b1e}figcaption{padding:8px;overflow-wrap:anywhere}</style><h1>Hội — bằng chứng QA</h1><p role=status>${escape(status)}</p><p><a href="../FIN-DISBAND_REPORT.md">Báo cáo nghiệm thu</a> · <a href="browser.json">Browser</a> · <a href="compose-result.json">Compose</a> · <a href="ui-regression.json">UI regression</a> · <a href="screens.json">SHA-256 ảnh</a></p><p>Chỉ những kiểm tra ghi rõ PASS trong báo cáo mới được nghiệm thu. Các lượt lỗi được giữ riêng, không tính đạt: ${attempts.map(n=>`<a href="${n}/index.html">${n}</a>`).join(' · ')}.</p><main>${figures(data.screens)}</main></html>`);
console.log(JSON.stringify({screens:shots.length,index:path.join(out,'index.html')}));
