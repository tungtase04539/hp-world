import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const E=path.resolve(process.argv[2]),owner=path.join(E,'owner');
const {server}=await import('./serve.mjs'),origin=`http://127.0.0.1:${server.address().port}`;
const shot=(name,stage='after')=>`${origin}/evidence/${stage}/${name}.png`,photo=id=>`${origin}/evidence/${id}.jpg`;
execFileSync('sips',['--cropToHeightWidth','450','400','--cropOffset','470','460',path.join(E,'evidence/N081.jpg'),'--out',path.join(owner,'N081_mat_crop.jpg')],{timeout:30000,stdio:'ignore'});
const sheets=[
  ...['N081','N086'].map(id=>({name:'B3_'+id,title:`TRONG1F — trống R1 và S9 · ${id}`,caption:'Cùng camera kiến trúc đã ghim. Hai khung chi tiết tách D8 trong công cụ QA để thấy trống; cảnh đầy đủ được giữ ở evidence/after. Không sửa ánh sáng toàn cục hoặc vị trí đã duyệt. Màu còn ngoài dung sai ở giá và vòng trắng: xem do_mau.json.',images:[['Ảnh tham chiếu',photo(id)],['T3 · sau sửa',shot(id+'_T3')],['T1 · sau sửa',shot(id+'_T1')]]})),
  {name:'B3_mat_trong',title:'TRONG1F — mặt da nâu, sợi radial và nét cuộn 1,5 cm',caption:'Hoa văn tự vẽ từ cung tròn, chung một quadrant quay bốn lần; không gradient hoặc điểm ảnh ảnh gốc. Albedo nâng riêng theo vật liệu. Vòng trắng đã chạm albedo 1, còn tối do đáp ứng ánh sáng gián tiếp của cảnh.',images:[['T3',shot('head_T3')],['T1',shot('head_T1')],['Mặt trống trong N081',`${origin}/owner/N081_mat_crop.jpg`]]},
  {name:'dem',title:'TRONG1F — 20:15 · T3 · cùng camera',caption:'Bảng emission riêng giữ màu gốc, nhân 0,552 trong linear RGB cho hai ô trống. Ban ngày dùng màu mới. Các ô atlas cũ khác giữ nguyên paint op log. Không có ảnh đêm của chủ nhà để chứng nhận ΔE tuyệt đối.',images:[['Trước',shot('night_T3','before')],['Sau',shot('night_T3')]]},
  {name:'dien_thoai',title:'TRONG1F — điện thoại 390 × 844 · T1',caption:'Ba pattern có đường kính Mặt 36,77 / 32,39 / 22,20 px, Cắc bằng nửa; đo DOM giữ khe tối thiểu 4 px. Font Be Vietnam Pro kế thừa game, đủ dấu tiếng Việt; tương phản chữ thấp nhất 6,80:1. Hai nút cảm ứng cao 76 px.',images:[['Ba hồi · sau sửa',shot('phone')]]},
];
const {chromium}=await import(PW_URL);let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu']});
  for(const sheet of sheets){const page=await browser.newPage({viewport:{width:1500,height:1100},deviceScaleFactor:1});
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><link rel="stylesheet" href="${origin}/css/ui3/fonts.css"><style>body{margin:0;padding:24px;box-sizing:border-box;background:#f5efe2;color:#35291f;font:17px/1.5 "Be Vietnam Pro",sans-serif}h1{font-size:26px;margin:0 0 16px}h2{font-size:17px;margin:0 0 8px}main{display:flex;justify-content:center;gap:12px}article{flex:1;max-width:${sheet.images.length===1?430:720}px}img{width:100%;height:850px;object-fit:contain;background:#ded7c8}p{margin:18px 0 0}</style><h1>${sheet.title}</h1><main>${sheet.images.map(([title,src])=>`<article><h2>${title}</h2><img src="${src}"></article>`).join('')}</main><p>${sheet.caption}</p></html>`;
    fs.writeFileSync(path.join(owner,sheet.name+'.html'),html);await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(owner,sheet.name+'.jpg'),quality:85,type:'jpeg',fullPage:true});await page.close();
    console.log('TRONG1F_OWNER '+sheet.name+'.jpg');
  }
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
