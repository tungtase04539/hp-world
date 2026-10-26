import fs from 'node:fs';
import path from 'node:path';
const out=process.env.HPW_NPC4_OUT || 'C:/Users/Admin/hp-world-work/phaseD/npc4prod/review';
const tour=path.join(out,'tour');
const images=[...fs.readdirSync(out).filter(name=>/^[a-z0-9_-]+\.png$/.test(name)).sort(),
  ...(fs.existsSync(tour)?fs.readdirSync(tour).filter(name=>/^[a-z0-9_-]+\.png$/.test(name)).sort().map(name=>'tour/'+name):[])];
const pairFile='perf_comparison.json';
const pairs=JSON.parse(fs.existsSync(path.join(out,pairFile))?fs.readFileSync(path.join(out,pairFile),'utf8'):'[]');
const rows=pairs.map(p=>`<tr><td>${p.tier}</td><td>${p.spot}</td><td>${p.tod}</td><td>${p.oldFPS}</td><td>${p.newFPS}</td><td>${p.changePct}%</td></tr>`).join('');
const cards=images.map(name=>`<figure><a href="${name}"><img src="${name}" loading="lazy" alt="${name.replaceAll('_',' ')}"></a><figcaption>${name}</figcaption></figure>`).join('');
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NPC4-PROD · Xem nhanh</title><style>body{margin:0;background:#13212a;color:#e8edf0;font:16px system-ui}header,main{max-width:1440px;margin:auto;padding:20px}h1{margin:0}p{line-height:1.5}a{color:#9ad8eb}table{border-collapse:collapse;width:100%;margin:20px 0}th,td{border:1px solid #52707d;padding:8px;text-align:left}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px}figure{margin:0;background:#203642;border-radius:8px;overflow:hidden}img{display:block;width:100%;height:auto}figcaption{padding:10px;font-size:14px}</style><header><h1>NPC4-PROD · Xem nhanh</h1><p>Ảnh bản dựng Pages tạm, không phát hành. <a href="../NPC4_PROD_REPORT.md">Báo cáo</a> · <a href="smoke.json">Số liệu hình</a> · <a href="perf.json">Hiệu năng 10 phút</a> · <a href="perf_comparison.json">FPS cũ/mới cùng cảnh, khởi động độc lập</a></p></header><main><h2>FPS trước / sau (khởi động độc lập, cùng cảnh)</h2><table><thead><tr><th>TIER</th><th>Điểm</th><th>Giờ</th><th>Cũ</th><th>Mới</th><th>Thay đổi</th></tr></thead><tbody>${rows||'<tr><td colspan="6">Chưa có phép đo</td></tr>'}</tbody></table><h2>Ảnh kiểm</h2><div class="grid">${cards}</div></main></html>`;
fs.writeFileSync(path.join(out,'index.html'),html);
console.log(`${out}/index.html: ${images.length} ảnh, ${pairs.length} phép so`);
