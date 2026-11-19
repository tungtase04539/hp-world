// DRUMFIX1 — trang so sánh trước/sau (chú thích HTML tiếng Việt, không dùng chữ SVG).
import fs from 'node:fs';
import path from 'node:path';
const OUT=path.resolve(process.argv[2]??'out/trong_truong'),cap=JSON.parse(fs.readFileSync(path.join(OUT,'qa/capture.json'),'utf8'));
const PH={vung:'vung lên',cham:'chạm (khung có tiếng)',nay:'nảy lại'},SF={mat:'mặt trống — "tùng"',tang:'tang trống — "cắc"'},VW={phim:'góc phim (sau-trái)',truoc:'phía trước'},TR={full:'PC cao nhất',t1:'qaTier=1'};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let body='';
for(const tier of ['full','t1'])for(const surface of ['mat','tang'])for(const view of ['phim','truoc']){
  body+=`<h2>${esc(SF[surface])} · ${esc(VW[view])} · ${esc(TR[tier])}</h2><table><tr><th></th>${Object.values(PH).map(p=>`<th>${esc(p)}</th>`).join('')}</tr>`;
  for(const build of ['before','after']){
    const run=cap.runs.find(r=>r.build===build&&r.tier===tier&&r.info);
    body+=`<tr><th>${build==='before'?'Trước (0b2e05dbc)':'Sau (DRUMFIX1)'}</th>`;
    for(const phase of Object.keys(PH)){
      const f=`${build}_${tier}_${surface}_${phase}_${view}.jpg`,num=run?.numbers?.find(n=>n.surface===surface&&n.phase===phase);
      const err=num?.strike&&phase==='cham'?`đầu que cách đích ${(Math.hypot(...num.strike.tip.map((v,i)=>v-num.strike.contact[i]))*100).toFixed(1)} cm`:'';
      body+=`<td>${fs.existsSync(path.join(OUT,f))?`<img src="${f}" loading="lazy">`:'(không có ảnh)'}<div class="c">${esc(err)}</div></td>`;
    }
    body+='</tr>';
  }
  body+='</table>';
}
const meta=cap.runs.map(r=>`<li>${esc(r.build)} / ${esc(r.tier)}: __hp.tier=${esc(r.info?.tier)} · __hp.gpu=${esc(r.info?.gpu)} · lỗi trang: ${(r.errors??[]).length}${r.fatal?' · LỖI: '+esc(r.fatal.slice(0,200)):''}</li>`).join('');
fs.writeFileSync(path.join(OUT,'so_sanh.html'),`<!doctype html><meta charset="utf-8"><title>Đánh trống trước/sau</title>
<style>body{font:14px system-ui,sans-serif;margin:16px;background:#f6f1e7;color:#2b241d}table{border-collapse:collapse;margin-bottom:18px}td,th{border:1px solid #cbb;padding:4px;vertical-align:top}img{width:320px;display:block}.c{font-size:12px;color:#6a3b20}</style>
<h1>DRUMFIX1 — đánh trống: trước và sau</h1><p>Ba khung mỗi hàng: vung lên (0,12 s trước nốt), chạm (đúng khung nhập phím = khung phát tiếng), nảy lại (+0,09 s). Bài "vào lớp".</p><ul>${meta}</ul>${body}`);
console.log('sheet',path.join(OUT,'so_sanh.html'));
