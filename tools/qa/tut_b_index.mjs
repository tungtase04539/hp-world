import fs from 'node:fs';
import {STEPS} from '../../js/coach/catalog.js';
const out=new URL('../../phaseD/tut/review_b/',import.meta.url);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const images=fs.readdirSync(out).filter(f=>f.endsWith('.png'));
const json=fs.readdirSync(out).filter(f=>f.endsWith('.json'));
const soloResults=fs.existsSync(new URL('feature-browser.json',out))?JSON.parse(fs.readFileSync(new URL('feature-browser.json',out),'utf8')):[];
const coverage=STEPS.map(step=>({id:step.id,connected:step.connected,designMinutes:step.minutes,
  verifiedContinuous:false,regressions:soloResults.filter(r=>r.step===step.id&&r.pass===true).map(r=>r.device),
  screenshots:images.filter(f=>f.includes('-'+step.id+'.png'))}));
fs.writeFileSync(new URL('coverage.json',out),JSON.stringify({fullCourseAccepted:false,steps:coverage},null,2));
fs.writeFileSync(new URL('index.html',out),`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TUT-B · Xem nhanh</title><style>body{font:17px system-ui;margin:24px;background:#102e35;color:#fff}a{color:#ffdb85}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}figure{margin:0}img{width:100%;height:360px;object-fit:contain;background:#071e24}figcaption{padding:8px}p{max-width:900px}</style><h1>TUT-B · Bằng chứng từng chặng</h1><p>${STEPS.length} bước, ${STEPS.reduce((n,s)=>n+s.minutes,0)} phút thiết kế; ${STEPS.filter(s=>s.connected).length} adapter. Chưa chứng nhận hành trình liên tục 45–65 phút. Ảnh chặng dùng replay; cửa hàng/TTTM và Quán có đặt vị trí QA trước thao tác thật. Ảnh tĩnh không thể hiện cả chu kỳ nhấp nháy.</p><p>Chưa nối: ${escape(STEPS.filter(s=>!s.connected).map(s=>s.id).join(', '))}.</p><p>${json.map(f=>`<a href="${escape(f)}">${escape(f)}</a>`).join(' · ')}</p><main>${images.map(f=>`<figure><img loading="lazy" src="${escape(f)}" alt="${escape(f)}"><figcaption>${escape(f)}</figcaption></figure>`).join('')}</main></html>`);
console.log(`${images.length} screenshots indexed`);
