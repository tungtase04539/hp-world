// Private B3 review sheets; the game renderer supplies every model pixel.
import fs from 'node:fs';
import path from 'node:path';
import {ownerFrames as frozenFrames} from './campus4af_sheets.mjs';
import {NQ_PLAN} from '../../js/lm/thptnq_plan.js';
export async function ownerFrames(page,E,tier){
  await frozenFrames(page,E,tier);
  const rows=JSON.parse(fs.readFileSync(path.join(E,'cameras_b3.json'))).rows;
  fs.mkdirSync(path.join(E,'frames/fitted'),{recursive:true});
  await page.setViewportSize({width:1600,height:1200});
  for(const row of rows){
    await page.evaluate(async row=>{
      const hp=__hp,T=await import('/lib/three.module.js'),d=row.dir*Math.PI/180,p=row.pitch*Math.PI/180,h=2+row.eyeHeight;
      const c=new T.PerspectiveCamera(2*Math.atan(Math.tan(row.hFOV*Math.PI/360)/(4/3))*180/Math.PI,4/3,.08,16000),[x,z]=row.camera;
      hp.teleport(x,z,0,.1,.1);c.position.set(x,h,z);c.lookAt(x+Math.sin(d)*Math.cos(p),h+Math.sin(p),z-Math.cos(d)*Math.cos(p));c.rotateZ(row.roll*Math.PI/180);c.updateMatrixWorld(true);hp._aerialCam=c;hp.player.group.visible=false;hp.setTime(13.5/24);
    },row);
    await page.waitForTimeout(180);
    await page.screenshot({path:path.join(E,'frames/fitted',`${row.id}_T${tier}.jpg`),type:'jpeg',quality:94});
    if(tier===3&&row.id==='PEDIMENT_N041'){
      // Keep the fitted projection, but render fresh pixels for the close-up.
      await page.setViewportSize({width:3200,height:2400});
      await page.waitForTimeout(180);
      await page.screenshot({path:path.join(E,'frames/fitted/PEDIMENT_N041_T3_detail.jpg'),type:'jpeg',quality:94});
      await page.setViewportSize({width:1600,height:1200});
    }
  }
  if(tier===3){
    // Project the measured outer fascia for a reproducible >=500 px close-up.
    const row=rows.find(q=>q.id==='PEDIMENT_N041');
    const {project}=await import('./campus4b_survey.mjs');
    const q=NQ_PLAN.elements,n=(()=>{const d=q.G1.point.map((v,i)=>v-q.C1.point[i]),l=Math.hypot(...d);return d.map(v=>v/l);})(),t=[n[1],-n[0]],c=q.C1.point.map((v,i)=>v+n[i]*(q.D6.projection-q.C1.frontOffset+q.C2.vergeForward));
    const points=[[-q.C2.span/2,q.C2.base],[0,q.C2.top],[q.C2.span/2,q.C2.base]].map(([u,h])=>project([c[0]+t[0]*u,2+h,c[1]+t[1]*u],row,1600,1200));
    const width=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]));
    fs.writeFileSync(path.join(E,'pediment-projection.json'),JSON.stringify({points,width,detailViewport:[3200,2400],detailWidth:width*2,...await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})),method:'Same fitted pose/FOV; native renderer at twice the resolution before cropping. No enlargement of the original 1600 px frame.'},null,2)+'\n');
    await nq079Report(page,E);
  }
}
async function nq079Report(page,E){
  const row=JSON.parse(fs.readFileSync(path.join(E,'cameras.json'))).rows.find(q=>q.id==='N079');
  const report=await page.evaluate(async row=>{
    const T=await import('/lib/three.module.js'),{NQ_PLAN}=await import('/js/lm/thptnq_plan.js'),q=NQ_PLAN.elements,hp=__hp,p=row.pitch*Math.PI/180,d=row.dir*Math.PI/180,c=new T.PerspectiveCamera(2*Math.atan(Math.tan(row.hFOV*Math.PI/360)/(4/3))*180/Math.PI,4/3,.08,16000),[x,z]=row.camera;
    c.position.set(x,3.6,z);c.lookAt(x+Math.sin(d)*Math.cos(p),3.6+Math.sin(p),z-Math.cos(d)*Math.cos(p));c.rotateZ(row.roll*Math.PI/180);c.updateMatrixWorld(true);
    const px=P=>{const v=new T.Vector3(...P).project(c);return [(v.x+1)*800,(1-v.y)*600];},dist=P=>Math.hypot(P[0]-x,P[1]-z),west=q.D4.poly.slice(2,4).map(P=>({point:P,pixel:px([P[0],2,P[1]]),distance:dist(P)})).sort((a,b)=>b.distance-a.distance);
    const inside=(p,P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
    const objects=[];hp.scene.updateMatrixWorld(true);hp.scene.traverse(o=>{if(/^lmp_thptnq/.test(o.name)&&o.isMesh)objects.push(o);});
    const target=q.D8.yard_face[1],visibility=[.08,q.D8.eave].map(h=>{const v=new T.Vector3(target[0],2+h,target[1]),len=v.distanceTo(c.position),ray=new T.Raycaster(c.position,v.clone().sub(c.position).normalize(),.01,len-.15),hits=ray.intersectObjects(objects,false).filter(a=>inside([a.point.x,a.point.z],q.D4.poly)||inside([a.point.x,a.point.z],q.D4.loggia)).map(a=>({name:a.object.name,point:a.point.toArray(),distance:a.distance}));return {height:h,pixel:px(v.toArray()),D4hits:hits};});
    return {tier:hp.tier,gpu:hp.gpu,camera:row,D4rendered:true,westWallEnds:west,farEndPhoto:[145,[650,720]],farEndPixelOffset:{x:west[0].pixel[0]-145,yFromRange:west[0].pixel[1]-Math.max(650,Math.min(720,west[0].pixel[1]))},D8eastFront:visibility,note:'Report only: frozen N079 camera with D4 present. Supplemental third panel separately discloses its capture-only D4 removal.'};
  },row);
  fs.writeFileSync(path.join(E,'N079-framing-report.json'),JSON.stringify(report,null,2)+'\n');
}
export async function composeSheets(browser,E){
  const out=path.join(E,'owner');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1200}});await page.setContent('<canvas id="sheet"></canvas>');
  const data=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
  const sheet=async(name,{title,caption,images,labels,height=760,boxes,note})=>{
    const url=await page.evaluate(async o=>{
      const c=document.querySelector('#sheet');c.width=1600;c.height=o.height;const g=c.getContext('2d');g.fillStyle='#f5f1e7';g.fillRect(0,0,c.width,c.height);g.fillStyle='#153d36';g.font='bold 25px sans-serif';g.fillText(o.title,22,35);
      const load=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;});const ims=await Promise.all(o.images.map(load));
      const boxes=o.boxes||ims.map((_,i)=>[i*1600/ims.length,60,1600/ims.length-10,480]);
      for(let i=0;i<ims.length;i++){const b=boxes[i],im=ims[i];if(b.length===8)g.drawImage(im,...b);else{const h=Math.min(b[3],b[2]*im.height/im.width);g.drawImage(im,b[0],b[1],b[2],h);}g.font='20px sans-serif';g.fillStyle='#153d36';g.fillText(o.labels[i]||'',b.length===8?b[4]+8:b[0]+8,b.length===8?b[5]+b[7]+27:b[1]+Math.min(b[3],b[2]*im.height/im.width)+27);}
      g.fillStyle='#f5f1e7';g.fillRect(0,o.height-145,1600,145);g.fillStyle='#153d36';g.font='22px sans-serif';const wrap=(text,y)=>{let line='';for(const word of text.split(' ')){if(g.measureText(line+word).width>1550){g.fillText(line,24,y);line='';y+=29;}line+=word+' ';}g.fillText(line,24,y);};wrap(o.caption,o.height-105);g.font='18px sans-serif';wrap(o.note||'13:30 • Ảnh game tại T3 / T1 • Chờ chủ dự án duyệt B3',o.height-35);return c.toDataURL('image/jpeg',.94);
    },{title,caption,images:images.map(data),labels,height,boxes,note});
    fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
  };
  const captions={N032:'Cổng: trụ 0,80 m, vòm giữa cao 3,50 m; giữ lối giữa mở và hai lối bộ 1,65 m.',N037:'Trán đồng hồ thấp, rộng hơn; mặt cửa, diềm và hành lang có các mặt quay khác nhau.',N039:'D4 song song tường rào; hành lang D8 có cột dày và vòm phân đoạn thấp.',N041:'Đồng hồ ở cao 10,50 m; cửa vòm tầng trên lùi 0,225 m và có bậu nhô.',N042:'Nhịp hiên có cột hộp, lan can trong mặt cột, diềm và mặt dưới mái.',N075:'D3 vẫn là một khối hai tầng; cửa rộng và gờ hồi theo ảnh.',N079:'Khung gốc giữ D4. Khung bổ sung ẩn riêng D4 để đối chiếu hồi D8, như bộ B2.',N136:'Khung gốc giữ nguyên; khung bổ sung lùi và nâng máy, như bộ B2.'};
  for(const [id,caption]of Object.entries(captions)){
    const third={N079:'D8_D4_bo_sung',N136:'D9_bo_sung'}[id],images=[path.join(E,'photos',id+'.jpg'),path.join(E,'frames/owner',id+'_T3.jpg'),path.join(E,'frames/owner',id+'_T1.jpg')],labels=['Ảnh chủ dự án','4B — T3, camera B2','4B — T1, camera B2'];
    if(third){images.push(path.join(E,'frames/context',third+'.jpg'));labels.push(id==='N079'?'T3 bổ sung: ẩn riêng D4':'T3 bổ sung: lùi, nâng máy');}
    await sheet('B3_'+id,{title:id+' — Đối chiếu B3',caption,images,labels,height:third?1120:760,boxes:third?[[0,60,790,550],[800,60,790,550],[0,660,520,320],[540,660,520,320]]:undefined});
  }
  for(const row of JSON.parse(fs.readFileSync(path.join(E,'framing.json'))))await sheet('B3_'+row.id,{title:'Toàn trường — '+row.id,caption:'D2 đã nằm sau rào, có mái ngói đỏ; D4 xoay theo rào; giữ nguyên camera trên cao của B2.',images:[path.join(E,'frames/context',row.id+'.jpg')],labels:['4B — T3'],height:1160,boxes:[[0,55,1600,1000]]});
  for(const row of JSON.parse(fs.readFileSync(path.join(E,'cameras_b3.json'))).rows){
    const id=row.id,photo=row.photo||id,caption={N027:'Góc rào: D2 lùi 2,50 m từ tim W1; giữ cây trong bồn nâng phía trong.',N139:'Mặt Nguyễn Đức Cảnh là tường kín; bản công xôn 1,60 m, cửa kính lùi và gờ phào.',N141:'Mái ngói D2 nằm thấp sau diềm chắn; từ phố chỉ khuất hoặc vừa hé.',N028:'Mặt đông D2 song song W1; giữ cao 9,42 m. Khoảng lùi chưa đủ độ chắc để gọi là đo chính xác.',N187:'D4 song song W2; không dịch bắc vì ảnh chưa xác định rõ chân góc.',N031:'Trụ cổng dày hơn, vòm thấp hơn; thanh cánh cửa đọc rõ khi nhìn xa.',N073:'Cột hiên 1,15 × 0,60 m; vòm thấp có tỷ lệ độ vồng / khoảng thông thủy 0,15.',PEDIMENT_N041:'Trán rộng 8,55 m, dốc 31,31°, đỉnh 13,00 m; đồng hồ ở cao 10,50 m.'}[id],rms=`Khớp ${row.ties.length} điểm: RMS ${row.rmsPixels.toFixed(1)} px (${(row.rmsWidth*100).toFixed(2)}% bề rộng ảnh). ${row.targetMet?'Đạt mục tiêu 2%.':'CHƯA đạt mục tiêu 2% — góc ảnh còn bất định.'}`;
    await sheet('B3_'+id+(id==='N031'||id==='N073'?'_can_canh':''),{title:photo+' — Góc cận cảnh đã khớp',caption,images:[path.join(E,'photos',photo+'.jpg'),path.join(E,'frames/fitted',id+'_T3.jpg'),path.join(E,'frames/fitted',id+'_T1.jpg')],labels:['Ảnh chủ dự án','4B — T3','4B — T1'],height:800,note:rms});
  }
  const projection=JSON.parse(fs.readFileSync(path.join(E,'pediment-projection.json'))),P=projection.points,centreX=(Math.min(...P.map(p=>p[0]))+Math.max(...P.map(p=>p[0])))/2,minX=Math.max(0,Math.min(800,centreX-400)),minY=Math.max(0,Math.min(...P.map(p=>p[1]))-35),crop=[minX,minY,800,480];
  await sheet('B3_PEDIMENT_phong_to',{title:'Cận cảnh trán đồng hồ — T3',caption:'Cắt từ khung game 3200 × 2400 của camera N041 đã khớp; thấy diềm tối, trần hắt, mặt tam giác lùi và con sơn chữ X.',images:[path.join(E,'frames/fitted/PEDIMENT_N041_T3_detail.jpg')],labels:['T3 — trán rộng '+Math.round(projection.width*1600/crop[2])+' px trong ảnh này'],height:1160,boxes:[[...crop.map(v=>v*2),0,55,1600,1600*crop[3]/crop[2]]],note:'Giữ nguyên vị trí, góc và FOV đã khớp; trán có '+Math.round(projection.detailWidth)+' px nguồn từ renderer. Chỉ cắt ảnh. 13:30.'});
  await sheet('B3_event',{title:'Kiểm tra sân khấu khi bật trang trí sự kiện',caption:'Mái che có mặt trước cách tường nền 1,00 m, đáy cao 3,95 m; phông sự kiện ở 1,10–1,20 m phía trước tường, cao tới 3,80 m.',images:[path.join(E,'frames/fitted/PEDIMENT_N041_T3.jpg')],labels:['T3 — sự kiện bật'],height:1370,boxes:[[0,55,1600,1200]]});
  // The before pixels come only from the owner's existing 4AF package.
  const B='/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/owner',after=path.join(E,'frames/owner'),pairs=[['C2 — trán đồng hồ','N037',[640,420,520,240]],['D2 — góc trên cao','tren_cao_2',[650,550,440,240]],['D4 và lối cạnh','tren_cao_1',[60,520,560,330]],['Một nhịp hiên','N039',[680,350,500,450]],['Cửa tầng trên','N041',[430,280,240,270]],['Tường rào bên cổng','N032',[0,520,240,540]]];
  const beforeImages=pairs.map(p=>path.join(B,'B2_'+p[1]+'.jpg')),afterImages=pairs.map(p=>p[1].startsWith('N')?path.join(after,p[1]+'_T3.jpg'):path.join(E,'frames/context',p[1]+'.jpg'));
  const url=await page.evaluate(async({before,after,pairs})=>{
    const c=document.querySelector('#sheet');c.width=1600;c.height=2280;const g=c.getContext('2d');g.fillStyle='#f5f1e7';g.fillRect(0,0,1600,2280);g.fillStyle='#153d36';g.font='bold 26px sans-serif';g.fillText('Trước 4AF / Sau 4B — cùng camera, cùng vùng ảnh, giữ tỷ lệ',20,36);const load=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s;});
    for(let i=0;i<pairs.length;i++){const y=65+i*365,[a,b]=await Promise.all([load(before[i]),load(after[i])]),r=pairs[i][2],s=Math.min(780/r[2],310/r[3]),w=r[2]*s,h=r[3]*s,dx=(780-w)/2,dy=(310-h)/2;
      const raw=pairs[i][1].startsWith('N')?[660+r[0]*650/1600,60+r[1]*650/1600,r[2]*650/1600,r[3]*650/1600]:r;
      g.drawImage(a,...raw,dx,y+dy,w,h);g.drawImage(b,...r,810+dx,y+dy,w,h);g.font='20px sans-serif';g.fillText(pairs[i][0]+' — 4AF',10,y+340);g.fillText('4B — cùng camera / cùng vùng cắt',820,y+340);}return c.toDataURL('image/jpeg',.94);
  },{before:beforeImages.map(data),after:afterImages.map(data),pairs});fs.writeFileSync(path.join(out,'B3_truoc_sau.jpg'),Buffer.from(url.split(',')[1],'base64'));
  await page.close();
}
