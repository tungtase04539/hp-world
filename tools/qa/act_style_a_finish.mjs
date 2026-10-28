import fs from 'node:fs';
import path from 'node:path';
import sharp from '../../server/node_modules/sharp/dist/index.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-a',rows=[];
for(const device of ['pc','phone'])for(const theme of ['day','night'])for(const kind of ['cafe','shuttle','exercise']){
 const stem=`${device}-${theme}-${kind}`,ref=kind==='cafe'?(device==='phone'?'PhoneCafe':'Cafe'):kind==='shuttle'?'Shuttle':'Exercise',width=device==='pc'?1280:390,height=device==='pc'?720:844;
 const actual=await sharp(path.join(out,stem+'.png')).resize(width,height).png().toBuffer(),design=await sharp(path.join(out,ref+'-reference.png')).resize(width,height,{fit:'contain',background:'#F2F6FA'}).png().toBuffer();
 await sharp({create:{width:width*2,height,channels:4,background:'#F2F6FA'}}).composite([{input:actual,left:0,top:0},{input:design,left:width,top:0}]).png().toFile(path.join(out,stem+'-comparison.png'));
 rows.push(`<article><h2>${device} · ${theme} · ${kind}</h2><p>Game thật bên trái · ${ref}.dc.html bên phải${kind!=='cafe'&&device==='phone'?' (bản PC gốc, thu vừa để đối chiếu bố cục thích ứng)':''}. Màu còn lại suy từ token UI3.</p><a href="${stem}-comparison.png"><img src="${stem}-comparison.png" loading="lazy"></a>${device==='phone'?`<p><a href="${stem}-details.png">Nội dung khi cuộn</a></p>`:''}</article>`);
}
fs.writeFileSync(out+'/index.html',`<!doctype html><meta charset="utf-8"><title>ACT-STYLE-A · Đối chiếu game thật</title><style>body{margin:24px;font:16px system-ui;background:#FFF6E6;color:#2A1B17}article{margin:32px 0}img{max-width:100%;height:auto;border-radius:12px}p{max-width:1000px}</style><h1>ACT-STYLE-A · Game thật và thiết kế</h1><p>PC 1280×720 · điện thoại 390×844 · ngày và đêm. Ảnh lấy từ game WebGL, dữ liệu hoạt động từ reducer thật. Mẫu có số liệu minh hoạ; game chỉ hiện dữ liệu sẵn có.</p>${rows.join('')}`);
console.log('Wrote 12 comparisons and index.html');
