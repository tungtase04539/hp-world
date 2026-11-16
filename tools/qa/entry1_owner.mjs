// Actual local game frames, native GPU, HTML captions. No live identity service.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {E,startServer,launchEntry,sample,playAndMove} from './entry1_browser.mjs';
const owner=path.join(E,'owner');
export async function caption(pg,text){await pg.evaluate(text=>{
 let bar=document.getElementById('entry1Caption');if(!bar){bar=document.createElement('div');bar.id='entry1Caption';bar.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:1000;background:var(--glass-solid,#fff8ee);color:var(--ink,#2a1b17);font:500 14px/20px var(--font-ui,system-ui);padding:8px 16px;pointer-events:none';document.body.append(bar);}bar.textContent=text;
},text);}
export async function shot(g,file,text){await caption(g.pg,text);await g.pg.screenshot({path:path.join(owner,file),type:'jpeg',quality:90});}
export async function sequenceCaptions(pg,timeline,stats){
 const rawDir=path.join(owner,'seq_raw');fs.mkdirSync(rawDir,{recursive:true});
 for(const file of fs.readdirSync(rawDir))if(/^\d{5}\.jpg$/.test(file))fs.unlinkSync(path.join(rawDir,file));
 await pg.goto('about:blank');await pg.setViewportSize({width:1280,height:720});
 await pg.setContent('<!doctype html><html lang="vi"><meta charset="utf-8"><style>body{margin:0}img{position:fixed;inset:0;width:1280px;height:720px}p{position:fixed;left:0;right:0;bottom:0;margin:0;padding:8px 16px;background:#fff6e6;color:#2a1b17;font:600 14px/20px system-ui}</style><img alt=""><p></p></html>');
 const progress=stats.events.filter(e=>e.event==='hp3d:boot-progress');
 for(const frame of timeline){
  const file=path.join(owner,'seq',frame.file),bytes=fs.readFileSync(file);fs.writeFileSync(path.join(rawDir,frame.file),bytes);
  const sourceAt=stats.playAt+frame.sourceSeconds*1000,pct=progress.filter(e=>e.at<=sourceAt).at(-1)?.pct||0;
  const state=sourceAt>=stats.startedAt?'Đang dạo phố':sourceAt>=stats.revealingAt?'Đang vào phố':sourceAt>=stats.enteredAt?'Đã bấm Chơi — chờ phố':sourceAt>=stats.submitAt?'Đang xác minh và vào phố':sourceAt>=stats.cardAt?'Đang khai tên':'Vào phố';
  frame.caption={seconds:frame.seconds,state,pct};
  await pg.evaluate(({image,text})=>{document.querySelector('img').src=image;document.querySelector('p').textContent=text;},{image:'data:image/jpeg;base64,'+bytes.toString('base64'),text:frame.seconds.toFixed(2)+' giây · '+state+' · '+pct+'%'});
  await pg.locator('img').evaluate(img=>img.decode());await pg.screenshot({path:file,type:'jpeg',quality:85});
 }
}
export async function comparisons(){
 fs.mkdirSync(owner,{recursive:true});const server=await startServer(),record=[];let g;
 try{
  for(const inApp of [false,true]){
   try{
    g=await launchEntry(server,{quality:'lite',beforeNavigate:inApp?pg=>pg.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' Zalo'})):undefined});
    await g.pg.locator('#entryV2 .entry-google').click();await g.pg.waitForFunction(()=>window.__hpEntry?.state==='google-redirect');
    await shot(g,inApp?'K_in_app.jpg':'K_consent.jpg',inApp?'Trình duyệt trong ứng dụng · Mở bằng trình duyệt ngoài':'Google · Xem và đồng ý trước khi chuyển trang');
    record.push({inApp,...await sample(g),errors:g.errors});
   }finally{await g?.close();g=null;}
  }
  // Recapture the phone form after options and the captcha mount have settled.
  try{
   g=await launchEntry(server,{mobile:true});await g.pg.waitForFunction(()=>window.__hpEntry?.state==='building+form'&&!window.__hpEntry.phase);
   await g.pg.locator('#entryV2Name').fill('Minh Cảng');await g.pg.locator('#entryV2Year').fill('2000');
   await shot(g,'C_dien_thoai.jpg','C · Điện thoại dọc · Xác minh ở trên nút Chơi');record.push({phone:true,...await sample(g),errors:g.errors});
   const page=await g.ctx.newPage();await page.goto(server.origin+'/index.html');
   const records=JSON.parse(fs.readFileSync(path.join(E,'entry_clicks.json'),'utf8')).records;
   const compose=async(file,title,images,labels)=>{
    await page.setViewportSize({width:1440,height:720});
    await page.setContent('<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>body{margin:0;background:#fff6e6;color:#29201b;font:500 16px/1.5 system-ui}h1{font-size:24px;margin:18px 24px}main{display:flex;gap:16px;padding:0 24px}figure{width:688px;margin:0}img{display:block;width:100%;height:560px;object-fit:contain;background:#f4e6d3}figcaption{padding:8px;font-size:17px}</style></head><body><h1></h1><main></main></body></html>');
    await page.evaluate(({title,images,labels})=>{document.querySelector('h1').textContent=title;for(let i=0;i<images.length;i++){const figure=document.createElement('figure'),img=document.createElement('img'),text=document.createElement('figcaption');img.src=images[i];text.textContent=labels[i];figure.append(img,text);document.querySelector('main').append(figure);}},{title,images:images.map(name=>'data:image/jpeg;base64,'+fs.readFileSync(path.join(owner,name)).toString('base64')),labels});
    await page.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));await page.screenshot({path:path.join(owner,file),type:'jpeg',quality:90});
   };
   await compose('K_google.jpg','K · Đăng nhập Google có lời giải thích trước khi chuyển trang',['K_consent.jpg','K_in_app.jpg'],['Trình duyệt thường: nút tiếp tục sau lời giải thích','Trong ứng dụng: hướng dẫn mở trình duyệt ngoài']);
   const pc=records.filter(r=>r.device==='PC');
   await compose('L_cu_moi.jpg','L · Cùng cách nhập: An Cảng, năm sinh 2000, nghỉ gõ 1,8 giây',['L_legacy.jpg','L_new.jpg'],pc.map(r=>(r.flow==='legacy'?'Cũ':'Mới')+': '+r.clicks+' lần bấm · '+(r.totalMs/1000).toFixed(2)+' giây tới điều khiển'));
   await page.close();
   const saved=device=>{const old=records.find(r=>r.device===device&&r.flow==='legacy'),now=records.find(r=>r.device===device&&r.flow==='ENTRY_V2');return `${device==='PC'?'Máy tính':'Điện thoại'}: ${old.clicks} → ${now.clicks} lần bấm; nhanh hơn ${((old.totalMs-now.totalMs)/1000).toFixed(2)} giây trong lượt đo.`;};
   fs.writeFileSync(path.join(owner,'tom_tat.txt'),['Vào phố một chạm — bản xem thử entry2=1, chưa bật mặc định.',saved('PC'),saved('phone'),'A/B: máy tính ngày/đêm; C/C2: điện thoại và vùng bàn phím.','D: chào lại; E: máy chủ nghỉ; F: lỗi tên và gợi ý.','G–J: tuổi, xác minh, đóng đăng ký, đổi khách; K: Google; L: cũ/mới.','Chuỗi JPEG 15 fps: bấm Chơi sớm, khung tự biến mất, giữ W hai giây.','iPhone thật: ba lượt tải lạnh vừa gõ; không mất tab; có tiếng sau Chơi.','Còn vướng bộ kiểm chữ Google: đọc ENTRY1_REPORT.md trước khi duyệt.'].join('\n')+'\n');
  }finally{await g?.close();g=null;}
 }finally{await server.close();fs.writeFileSync(path.join(owner,'comparisons.json'),JSON.stringify(record,null,2));}
 console.log('ENTRY1_OWNER_COMPARISONS '+JSON.stringify({files:['K_google.jpg','L_cu_moi.jpg','C_dien_thoai.jpg']}));
}
async function sequence(server){
 let g,cdp;const raw=[];
 try{
  g=await launchEntry(server,{viewport:{width:1280,height:720},beforeNavigate:async pg=>{
   cdp=await pg.context().newCDPSession(pg);
   cdp.on('Page.screencastFrame',frame=>{raw.push({at:frame.metadata.timestamp*1000,data:frame.data});void cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});});
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:1280,maxHeight:720,everyNthFrame:1});
   await pg.addInitScript(()=>{
    const labels={'building+form':'Đang khai tên',returning:'Chào lại',entering:'Đang vào phố',playing:'Đang dạo phố'};
    const timer=setInterval(()=>{const stats=window.__entry1Stats;if(!stats?.playAt)return;let bar=document.getElementById('entry1Caption');if(!bar){bar=document.createElement('div');bar.id='entry1Caption';bar.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:1000;background:#fff6e6;color:#2a1b17;font:600 14px/20px system-ui;padding:8px 16px;pointer-events:none';document.body.append(bar);}const s=window.__hpEntry;bar.textContent=((performance.now()-stats.playAt)/1000).toFixed(2)+' giây · '+(s?.phase==='waiting-build'&&s.state!=='playing'?'Đã bấm Chơi — chờ phố':labels[s?.state]||'Đang dựng phố')+' · '+(s?.pct||0)+'%';},67);
    window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
   });
  }});
  await g.pg.locator('#entryV2Name').fill('Minh Cảng');await g.pg.locator('#entryV2Year').fill('2000');
  const pctAtPlay=await g.pg.evaluate(()=>window.__hpEntry.pct);await g.pg.locator('#entryV2Play').click();
  const move=await playAndMove(g);await g.pg.waitForTimeout(1000);await cdp.send('Page.stopScreencast');
  const data=await sample(g),start=data.stats.origin+data.stats.playAt,end=data.stats.origin+data.stats.startedAt+3000;
  const frames=raw.filter(f=>f.at>=start-100&&f.at<=end+100);if(!frames.length)throw Error('No screencast frames');
  for(const file of fs.readdirSync(path.join(owner,'seq')))if(/^\d{5}\.jpg$/.test(file))fs.unlinkSync(path.join(owner,'seq',file));
  const timeline=[];let cursor=0;
  for(let i=0;i<=Math.ceil((end-start)/1000*15);i++){
   const at=start+i*1000/15;while(cursor+1<frames.length&&frames[cursor+1].at<=at)cursor++;
   const file=String(i).padStart(5,'0')+'.jpg';fs.writeFileSync(path.join(owner,'seq',file),Buffer.from(frames[cursor].data,'base64'));timeline.push({file,seconds:i/15,sourceSeconds:(frames[cursor].at-start)/1000});
  }
  await sequenceCaptions(g.pg,timeline,data.stats);
  fs.writeFileSync(path.join(owner,'seq_frames.json'),JSON.stringify({fps:15,width:1280,height:720,quality:85,pctAtPlay,sourceFrames:frames.length,captionMode:'HTML composite; wall time from 15 fps timeline, state/progress from native event timestamps; original JPEGs in seq_raw',timeline,tier:data.tier,gpu:data.gpu,move},null,2));
  return {sequence:true,frames:timeline.length,pctAtPlay,...data,move};
 }finally{await cdp?.detach().catch(()=>{});await g?.close();}
}
export async function runOwner(){
 fs.mkdirSync(path.join(owner,'seq'),{recursive:true});const server=await startServer(),record=[];
 const scenarios=[
  {mode:'new',viewport:{width:1440,height:900},file:'A_pc_ngay.jpg',text:'A · Máy tính ban ngày · Khai tên trong lúc phố đang dựng'},
  {mode:'new',theme:'night',viewport:{width:1440,height:900},waiting:true,file:'B_pc_dem.jpg',text:'B · Đã bấm Chơi · Phố dựng xong là vào, không cần bấm thêm'},
  {mode:'new',mobile:true,file:'C_dien_thoai.jpg',text:'C · Điện thoại dọc · Khung nhập ở đáy màn hình'},
  {mode:'returning',file:'D_quay_lai.jpg',text:'D · Chào lại · Tự vào khi phố dựng xong'},
  {mode:'down',file:'E_mot_minh.jpg',text:'E · Phố trực tuyến đang nghỉ · Vẫn dạo một mình được'},
  {mode:'nick_taken',file:'F_loi_ten.jpg',text:'F · Tên đã có người dùng · Giữ dữ liệu và thử tên gợi ý'},
  {mode:'age_blocked',file:'G_loi_tuoi.jpg',text:'G · Từ 16 tuổi · Năm sinh không được lưu'},
  {mode:'new',captchaMs:6000,file:'H_xac_minh.jpg',text:'H · Đang xác minh · Giữ khung cho tới khi có kết quả'},
  {mode:'registration_closed',file:'I_dong_dang_ky.jpg',text:'I · Đăng ký đang đóng · Có thể dạo một mình'},
  {mode:'switch',file:'J_doi_nguoi_choi.jpg',text:'J · Khách chỉ lưu trên máy · Liên kết Google trước khi đổi'},
  {mode:'new',mobile:true,viewport:{width:390,height:500},captchaMs:6000,file:'C2_dien_thoai_ban_phim.jpg',text:'C2 · Vùng bàn phím · Xác minh và Chơi vẫn nhìn thấy'},
 ];
 try{
  for(const scenario of scenarios){let g;try{
   g=await launchEntry(server,scenario);await g.pg.locator('#entryV2').waitFor({timeout:30000});
   if(scenario.mode==='down')await g.pg.waitForFunction(()=>window.__hpEntry?.state==='solo-fallback',null,{timeout:18000});
   else if(scenario.mode==='switch'){await g.pg.getByRole('button',{name:'Không phải bạn? Đổi người chơi',exact:true}).click();await g.pg.waitForFunction(()=>window.__hpEntry?.state==='switch-confirm',null,{timeout:5000});}
   else if(scenario.mode!=='returning'){
    await g.pg.locator('#entryV2Name').fill('Minh Cảng');await g.pg.locator('#entryV2Year').fill('2000');
    if(scenario.waiting||scenario.captchaMs===6000||['nick_taken','age_blocked','registration_closed'].includes(scenario.mode)){
     await g.pg.locator('#entryV2Play').click();
     if(scenario.waiting)await g.pg.waitForFunction(()=>window.__hpEntry?.phase==='waiting-build'&&window.__hpEntry.pct>=60&&window.__hpEntry.pct<100,null,{timeout:30000});
     else if(scenario.captchaMs===6000)await g.pg.waitForFunction(()=>window.__hpEntry?.phase==='verifying',null,{timeout:5000});
     else await g.pg.waitForFunction(()=>document.querySelector('#entryV2Name[aria-invalid=true],#entryV2Year[aria-invalid=true]')||document.querySelector('#entryV2 [role=alert]')?.textContent,null,{timeout:10000});
    }else if(scenario.file.startsWith('A'))await g.pg.waitForFunction(()=>window.__hpEntry?.pct>=25,null,{timeout:30000});
    else await g.pg.waitForFunction(()=>window.__hpEntry?.state==='building+form'&&!window.__hpEntry.phase,null,{timeout:15000});
   }
   await shot(g,scenario.file,scenario.text);record.push({file:scenario.file,...await sample(g),errors:g.errors,aborted:g.log.aborted});
  }catch(e){record.push({file:scenario.file,error:String(e.stack||e),errors:g?.errors});process.exitCode=1;}finally{await g?.close();}}
  try{record.push(await sequence(server));}catch(e){record.push({sequenceError:String(e.stack||e)});process.exitCode=1;}
 }finally{await server.close();fs.writeFileSync(path.join(owner,'capture.json'),JSON.stringify(record,null,2));}
 const measured=fs.existsSync(path.join(E,'entry_clicks.json'))?JSON.parse(fs.readFileSync(path.join(E,'entry_clicks.json'),'utf8')):null;
 fs.writeFileSync(path.join(owner,'tom_tat.txt'),[
  'Vào phố một chạm — bản xem thử sau cờ entry2=1.',
  measured?'Số bấm và thời gian đo thật: xem entry_clicks.json (PC và điện thoại).':'Chưa có số đo đối chiếu bản cũ; không coi mục tiêu số bấm là số đo.',
  'Phố bắt đầu dựng ngay khi bấm Vào phố; điền form đồng thời với tải.',
  'Bấm Chơi sớm: giữ khung chờ, tự vào khi thế giới sẵn sàng.',
  'A/B: máy tính ngày/đêm; C/C2: điện thoại và vùng bàn phím.',
  'D: chào lại; E: dạo một mình khi máy chủ nghỉ; F: lỗi tên và gợi ý.',
  'G–J: tuổi, xác minh, đóng đăng ký, đổi khách; chuỗi JPEG 15 fps có mốc thời gian.',
  'Chủ dự án còn kiểm iPhone thật: ba lượt tải lạnh vừa gõ, không mất tab, có tiếng sau Chơi.',
  'Chưa bật mặc định; đọc ENTRY1_REPORT.md trước khi duyệt.',
 ].join('\n')+'\n');
 console.log('ENTRY1_OWNER '+JSON.stringify({shots:record.filter(r=>r.file&&!r.error).length,frames:record.find(r=>r.sequence)?.frames||0}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 await runOwner();
 if(process.argv.includes('--comparisons'))await comparisons();
}
