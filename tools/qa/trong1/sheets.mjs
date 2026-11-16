import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
const E=path.resolve(process.argv[2]),port=JSON.parse(fs.readFileSync(path.join(E,'qa/server.json'))).port,url=`http://127.0.0.1:${port}`,owner=path.join(E,'owner'),fit=JSON.parse(fs.readFileSync(path.join(E,'fits.json'))),s9=JSON.parse(fs.readFileSync(path.join(E,'s9_check.json')));
const photo=id=>url+'/evidence/'+id+'.jpg',render=name=>url+'/evidence/renders/'+name+'.jpg';
execFileSync('sips',['--cropToHeightWidth','450','400','--cropOffset','470','460',path.join(E,'evidence/N081.jpg'),'--out',path.join(owner,'N081_mat_crop.jpg')],{timeout:60000,stdio:'ignore'});
const sheets=[];
for(const id of ['N081','N086']){
 sheets.push({name:'B2_'+id,title:'B2 — khối trống trường · '+id,caption:`Camera kiến trúc: RMS ${fit.photos[id].rms.toFixed(2)} px. Ảnh khối tách riêng R1/S9 để xem hình; trụ D8 nguyên trạng được giữ trong ảnh cảnh đầy đủ.`,panels:[['Ảnh chủ nhà',photo(id)],['Khối mới · T3 · mặt chưa vẽ',render(id+'_B2')]]});
 sheets.push({name:'B3_'+id,title:'B3 — trống và gian cầu thang · '+id,caption:`Cùng camera và khung hình. RMS kiến trúc ${fit.photos[id].rms.toFixed(2)} px; tâm mặt trống ${fit.photos[id].validation[0].error.toFixed(1)} px; biên mặt ${fit.photos[id].silhouette.rms.toFixed(1)} px. Biên chiếu lên ảnh thật có trong overlay_${id}.jpg. T3/T1 tách trụ và tường D8 trong công cụ đối chiếu; mã game giữ nguyên D8. Xem ảnh cảnh đầy đủ kèm theo.`,panels:[['Ảnh chủ nhà',photo(id)],['Chi tiết mới · T3',render(id+'_detail_T3')],['Chi tiết mới · T1',render(id+'_detail_T1')]]});
 sheets.push({name:'canh_day_du_'+id,title:'Cảnh nguyên trạng — '+id,caption:'Không ẩn hình học. Trụ D8 hiện có che góc camera ảnh thật; vị trí trống vẫn tuân theo công thức S9. Cần chủ nhà duyệt phần D8 trong job tiếp theo.',panels:[['Ảnh chủ nhà',photo(id)],['Game đầy đủ · T3',render(id+'_T3')],['Game đầy đủ · T1',render(id+'_T1')]]});
}
sheets.push({name:'B3_mat_trong',title:'B3 — mặt trống · hoa văn tự vẽ từ cung tròn',caption:'Bốn phần quay chung một ô atlas. Hai vòng 0,77R / 0,93R; không chữ, không chép họa tiết ảnh. Bỏ vết sơn lệch ở hướng 7–8 giờ để giữ đối xứng.',panels:[['T3',render('head_T3')],['T1',render('head_T1')],['Ảnh N081 · phần mặt',url+'/owner/N081_mat_crop.jpg']]});
sheets.push({name:'cau_thang_S9',title:'S9 — hoàn thiện, giữ độ dốc đến khi sửa chiều cao tầng',caption:`Ảnh: bậc cao 0,20 ±0,025 m, mặt bậc 0,28 ±0,025 m; tầng 5,0 ±0,4 m. BASE và mới: 12 bậc/nhánh, cao ${s9.layout.riser.toFixed(3)} m, sâu ${s9.layout.tread.toFixed(3)} m, chiếu nghỉ 1,40 m. Hoãn đổi dốc theo R7, sau NQDANHNHAN1.`,panels:[['Ảnh N081',photo('N081')],['BASE · cảnh đầy đủ',render('N081_BASE')],['Mới · tách D8 để xem S9',render('N081_detail_T3')]]});
sheets.push({name:'pc_choi',title:'Đánh trống — máy tính · T3',caption:'Menu, làn nhịp và kết quả dùng cùng bộ điều khiển thực tế. J/Space = Mặt; F/K = Tang. Tiếng phát ngay theo lần bấm, chấm theo cửa sổ 50/110 ms.',panels:[['Chọn hồi',render('pc_menu')],['Đang chơi',render('pc_lane')],['Kết quả',render('pc_result')]]});
sheets.push({name:'dien_thoai',title:'Đánh trống — điện thoại · T1 · 390 × 844',caption:'Hai nút đa chạm Tang/Mặt cao 76 px; cảm ứng chỉ đổi giao diện. Chất lượng vẫn theo TIER.',panels:[['Đang chơi',render('phone_T1')]]});
sheets.push({name:'dem',title:'Trống trường lúc 20:15 · T3',caption:'Ngoài thời gian chào cờ. Ánh sáng và atlas đêm theo hệ thống ngày/đêm hiện có; vòng trắng có ánh phát sáng nhẹ do ô atlas trang giữa.',panels:[['Nhìn từ hiên',render('night_T3')]]});
const release=await acquireGpu('TRONG1 owner HTML comparison sheets'),{chromium}=await import(PW_URL);let browser;
try{browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu']});let page=await browser.newPage({viewport:{width:1500,height:1100},deviceScaleFactor:1});await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 for(const sheet of sheets){const panelWidth=sheet.panels.length===1?500:Math.floor(1452/sheet.panels.length),height=sheet.name==='dien_thoai'?1000:Math.round(panelWidth*1.33)+180;
  const html='<!doctype html><html lang="vi"><meta charset="utf-8"><style>body{margin:0;padding:24px;background:#f6f0e3;color:#352d23;font:18px/1.4 sans-serif}h1{font-size:28px;margin:0 0 12px}p{margin:12px 0;max-width:1420px}.panels{display:flex;gap:8px;justify-content:center}.panel{width:'+panelWidth+'px}h2{font-size:18px;margin:0 0 6px}img{width:100%;height:'+Math.round(height-180)+'px;object-fit:contain;background:#e4dece}.head{object-fit:cover;object-position:62% 40%;clip-path:inset(0)}</style><h1>'+sheet.title+'</h1><div class="panels">'+sheet.panels.map(([label,src,crop])=>'<div class="panel"><h2>'+label+'</h2><img src="'+src+'"'+(crop?' class="head"':'')+'></div>').join('')+'</div><p>'+sheet.caption+'</p></html>';
  fs.writeFileSync(path.join(owner,sheet.name+'.html'),html);await page.setViewportSize({width:1500,height:Math.max(800,height)});await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(200);await page.screenshot({path:path.join(owner,sheet.name+'.jpg'),type:'jpeg',quality:85,fullPage:true});console.log('OWNER '+sheet.name);await page.close();page=await browser.newPage({viewport:{width:1500,height:1100},deviceScaleFactor:1});await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 }
 for(const [id,q]of Object.entries(fit.photos)){
  await page.setViewportSize({width:q.width,height:q.height});await page.setContent('<html><body style="margin:0"><canvas></canvas></body></html>');
  await page.evaluate(async({src,q})=>{const c=document.querySelector('canvas');c.width=q.width;c.height=q.height;const g=c.getContext('2d'),im=new Image();im.src=src;await im.decode();g.drawImage(im,0,0);g.strokeStyle='#00ffff';g.lineWidth=3;g.beginPath();q.silhouette.outline.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.stroke();}, {src:photo(id),q});
  await page.screenshot({path:path.join(owner,'overlay_'+id+'.jpg'),type:'jpeg',quality:85});
 }
 await page.close();
}finally{await browser?.close();release();}
