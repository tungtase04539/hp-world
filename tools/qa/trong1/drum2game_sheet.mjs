// DRUM2GAME: local review index for the unmodified native screenshots and receipts.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]??'/Users/macstudio/hp-world-work/jobs-out/DRUM_SHARED');
const report=JSON.parse(fs.readFileSync(path.join(root,'drum2game-capture.json'),'utf8'));
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const figure=(file,label)=>file?`<figure><a href="${esc(file)}"><img src="${esc(file)}" loading="lazy"></a><figcaption>${esc(label)}</figcaption></figure>`:'';
let body='';
for(const id of ['pc_school','pc_casual','phone_school']){
  const after=report.runs.find(r=>r.case===id&&r.build==='after'),before=report.runs.find(r=>r.case===id&&r.build==='before');
  body+=`<h2>${esc(id)}</h2><p>${esc(after?.info?.gpu??'')} | Page errors: ${after?.pageErrors.length??'?'} | LOD: ${esc(after?.info?.n1?.lod??'')}</p>`;
  for(const pattern of ['vao_lop','ba_hoi'])for(const surface of ['mat','tang']){
    body+=`<h3>${esc(pattern)} / ${esc(surface)}</h3><div class="pair">`;
    for(const [label,run]of [['Before / a0114b9',before],['After / DRUM2GAME',after]]){
      const s=run?.strips.find(s=>s.pattern===pattern&&s.surface===surface),hit=s?.frames.find(f=>f.offset===0);
      body+=`<section><h4>${label}</h4>${figure(s?.strip,'12 frames, left to right, top to bottom')}${figure(s?.closeup,'Native contact grip')}`;
      if(hit)body+=`<p>Elbow ${hit.elbowFlex.toFixed(2)} deg; skin ${hit.skinAngle.toFixed(2)} deg; wrist ${hit.wristCock.toFixed(2)} deg${Number.isFinite(hit.wristBest)?` (nearest feasible 25-deg target: ${hit.wristBest.toFixed(2)} deg)`:''}. Tip error ${(s.hand.tipError*1000).toFixed(3)} mm; exposed butt ${(s.hand.buttVisible*100).toFixed(2)} cm.</p>`;
      body+='</section>';
    }
    body+='</div>';
  }
  body+='<div class="pair">'+figure(before?.menuShot,'Before: real-time play')+figure(after?.menuShot,'After: real-time play')+'</div>';
}
fs.writeFileSync(path.join(root,'index.html'),`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DRUM2GAME - motion and final grip</title><style>body{margin:24px auto;padding:0 16px;max-width:1440px;background:#f2eee5;color:#292b27;font:16px Georgia,serif}h1,h2,h3{font-family:Georgia,serif}h2{margin-top:60px;border-top:3px solid #8a302b;padding-top:18px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px}figure{margin:12px 0}img{display:block;max-width:100%;max-height:780px}figcaption,p{font-size:14px;line-height:1.5}a{color:#8a302b}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style>
<h1>DRUM2GAME - motion and final grip</h1><p>Packaged game, native Apple Metal, real key input. Real-time play validates scoring; the 12-frame strips use a frozen QA clock to inspect exact poses. Click any image for its full resolution.</p><p><a href="drum2game-capture.json">Complete receipts, frame offsets and scores</a></p>${body}`);
console.log('DRUM2GAME_SHEET '+path.join(root,'index.html'));
