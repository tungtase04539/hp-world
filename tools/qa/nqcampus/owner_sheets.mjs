import fs from 'node:fs';
import path from 'node:path';
import {derivePlan} from '../../nq/plan_from_v2b.mjs';
export async function ownerFrames(page,E,tier){
  fs.mkdirSync(path.join(E,'frames/owner'),{recursive:true});
  const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json')));
  await page.setViewportSize({width:1600,height:1200});
  for(const row of cameras.rows){
    await page.evaluate(async row=>{
      const hp=__hp,T=await import('/lib/three.module.js'),d=row.dir*Math.PI/180,p=row.pitch*Math.PI/180;
      const c=new T.PerspectiveCamera(2*Math.atan(Math.tan(row.hFOV*Math.PI/360)/(4/3))*180/Math.PI,4/3,.08,16000);
      const [x,z]=row.camera;hp.teleport(x,z,0,.1,.1);c.position.set(x,3.6,z);c.lookAt(x+Math.sin(d)*Math.cos(p),3.6+Math.sin(p),z-Math.cos(d)*Math.cos(p));c.rotateZ(row.roll*Math.PI/180);c.updateMatrixWorld(true);hp._aerialCam=c;hp.player.group.visible=false;
    },row);
    await page.waitForTimeout(180);
    await page.screenshot({path:path.join(E,'frames/owner',`${row.id}_T${tier}.jpg`),type:'jpeg',quality:92});
  }
  if(tier===3){
    await page.evaluate(async()=>{const hp=__hp,T=await import('/lib/three.module.js'),c=new T.OrthographicCamera(-86.667,86.667,65,-65,.1,500);c.position.set(-240,180,276);c.up.set(0,0,-1);c.lookAt(-240,0,276);c.updateMatrixWorld(true);hp._aerialCam=c;});
    await page.waitForTimeout(200);
    await page.screenshot({path:path.join(E,'frames/owner/topdown.jpg'),type:'jpeg',quality:94});
    const data=JSON.parse(fs.readFileSync(new URL('../../nq/data/nq_plan_v2b.min.json',import.meta.url)));
    const outlines=await page.evaluate(async({a,b})=>{const T=await import('/lib/three.module.js'),{SITE}=await import('/js/nq/site.js'),cam=__hp._aerialCam,project=P=>P.map(p=>{const v=new T.Vector3(p[0],2.1,p[1]).project(cam);return [(v.x+1)*800,(1-v.y)*600];});const event=[['E3',SITE.stage],['E1',SITE.photo],['E2',SITE.board],['E4',SITE.stalls[0]],['E5',SITE.stalls[1]],['E6',SITE.plant]].map(([id,q])=>{const t=q.yaw*Math.PI/180,c=Math.cos(t),s=Math.sin(t),P=q.ring??[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]].map(([x,z])=>[q.x+x*c+z*s,q.z-x*s+z*c]);return {id,points:project(P)};});return {wide:Object.entries(a.elements).filter(([id,q])=>q.poly&&!/^E\d/.test(id)).map(([id,q])=>({id,points:project(q.poly)})),event,original:Object.entries(b.elements).filter(([id,q])=>q.poly&&['D7','D8','J1','J2','Y1'].includes(id)).map(([id,q])=>({id,points:project(q.poly)}))};},{a:derivePlan(data),b:derivePlan(data,1)});
    fs.writeFileSync(path.join(E,'owner-outlines.json'),JSON.stringify(outlines,null,2)+'\n');
  }
}

export async function composeSheets(browser,E){
  const out=path.join(E,'owner');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1200}});
  await page.setContent('<canvas id="c"></canvas>');
  const data=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
  const captions={N032:'Cổng 3 phần; cánh chính đóng, vào qua hai vòm đi bộ.',N037:'A3: 2 tầng, 9 nhịp; đồng hồ và bục nằm trên trục cổng.',N041:'Bục cao 0,8 m, 5 bậc trước; cột cờ tại góc nam của bục.',N042:'Bồn B3, cây T7; hành lang J1 và cầu thang ô số 3 của D7.',N039:'D8: hai tầng hiên vòm; ô thang phía đông và đầu bắc D4.',N079:'Góc cố định bị D4 che hồi D8/lối sau; xem ảnh bổ sung D8_D4.',N075:'Đầu nam D3 và cửa Phòng họp; khối lượng cần chủ nhà đối chiếu.',N136:'Góc cố định cắt tầng trên D1/dốc D9; xem ảnh bổ sung D9.'};
  for(const [id,caption]of Object.entries(captions)){
    const url=await page.evaluate(async({photo,t3,t1,id,caption})=>{
      const c=document.querySelector('#c');c.width=1600;c.height=720;const g=c.getContext('2d');g.fillStyle='#f6f2e9';g.fillRect(0,0,1600,720);
      const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src;});
      const images=await Promise.all([photo,t3,t1].map(load));g.drawImage(images[0],0,60,650,487.5);g.drawImage(images[1],660,60,650,487.5);g.drawImage(images[2],1320,60,280,210);
      g.fillStyle='#183e39';g.font='bold 26px sans-serif';g.fillText(id+' — Đối chiếu khối tích B2',24,35);g.font='22px sans-serif';g.fillText('Ảnh chủ nhà',20,580);g.fillText('Trong game — T3',680,580);g.fillText('Game — T1',1330,304);g.font='24px sans-serif';g.fillText(caption,24,625);g.font='20px sans-serif';g.fillText('13:30 • Cùng camera đã đóng băng • Chi tiết mặt đứng hoàn thiện ở B3 (4B)',24,675);return c.toDataURL('image/jpeg',.92);
    },{photo:data(path.join(E,'photos',id+'.jpg')),t3:data(path.join(E,'frames/owner',id+'_T3.jpg')),t1:data(path.join(E,'frames/owner',id+'_T1.jpg')),id,caption});
    fs.writeFileSync(path.join(out,'B2_'+id+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
  }
  const top=await page.evaluate(async({src,outlines})=>{
    const c=document.querySelector('#c');c.width=1600;c.height=1400;const g=c.getContext('2d');g.fillStyle='#f6f2e9';g.fillRect(0,0,1600,1400);const i=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src;});g.drawImage(i,0,0);
    const draw=(rows,dash,colour,labels)=>{g.strokeStyle=colour;g.lineWidth=2;g.setLineDash(dash);for(const q of rows){g.beginPath();q.points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.stroke();if(labels){const p=q.points.reduce((s,p)=>s.map((v,i)=>v+p[i]/q.points.length),[0,0]);g.fillStyle='#ffffff';g.font='bold 16px sans-serif';g.fillText(q.id,...p);}}};
    draw(outlines.wide,[],'#16d7ee',true);draw(outlines.original,[8,6],'#ff8c36',false);draw(outlines.event,[],'#f8a0e8',true);g.setLineDash([]);g.fillStyle='#153a36';g.font='bold 28px sans-serif';g.fillText('B2 — Mặt bằng THPT Ngô Quyền • Phương án (c): nới sân trong lô cố định',25,1240);g.font='22px sans-serif';g.fillText('Xanh: KV_YARD = 1,0493 | Cam đứt: KV_YARD = 1 | Hồng: đồ sự kiện đã đặt lại',25,1280);g.font='20px sans-serif';g.fillText('D1 Hội trường • D2/D3 Nhà thể chất • D3 nam Phòng họp • D4 Toà làm việc',25,1325);g.fillText('D6/D7/D8 Phòng học • G1a Phòng bảo vệ • G1b Phòng tiếp dân • P1 Bục chào cờ',25,1360);return c.toDataURL('image/jpeg',.94);
  },{src:data(path.join(E,'frames/owner/topdown.jpg')),outlines:JSON.parse(fs.readFileSync(path.join(E,'owner-outlines.json')))});
  fs.writeFileSync(path.join(out,'B2_mat_bang.jpg'),Buffer.from(top.split(',')[1],'base64'));await page.close();
}
