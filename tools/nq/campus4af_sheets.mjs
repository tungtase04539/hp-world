import fs from 'node:fs';
import path from 'node:path';
import {derivePlan} from './plan_from_v2b.mjs';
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
    const data=JSON.parse(fs.readFileSync(new URL('./data/nq_plan_v2b.min.json',import.meta.url)));
    const outlines=await page.evaluate(async({a,b})=>{const T=await import('/lib/three.module.js'),{SITE}=await import('/js/nq/site.js'),cam=__hp._aerialCam,project=P=>P.map(p=>{const v=new T.Vector3(p[0],2.1,p[1]).project(cam);return [(v.x+1)*800,(1-v.y)*600];});const event=[['E3',SITE.stage],['E1',SITE.photo],['E2',SITE.board],['E4',SITE.stalls[0]],['E5',SITE.stalls[1]],['E6',SITE.plant]].map(([id,q])=>{const t=q.yaw*Math.PI/180,c=Math.cos(t),s=Math.sin(t),P=q.ring??[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]].map(([x,z])=>[q.x+x*c+z*s,q.z-x*s+z*c]);return {id,points:project(P)};});return {wide:Object.entries(a.elements).filter(([id,q])=>q.poly&&!/^E\d/.test(id)).map(([id,q])=>({id,points:project(q.poly)})),event,original:Object.entries(b.elements).filter(([id,q])=>q.poly&&['D7','D8','J1','J2','Y1'].includes(id)).map(([id,q])=>({id,points:project(q.poly)}))};},{a:derivePlan(data),b:derivePlan(data,1)});
    fs.writeFileSync(path.join(E,'owner-outlines.json'),JSON.stringify(outlines,null,2)+'\n');
    // These are additional poses. cameras.json remains byte-for-byte frozen.
    const views=[
      {id:'G1_bo_sung',camera:[-185,6.2,273.1],target:[-199,4.2,274.6],hFOV:80,caption:'Cổng chính: vòm giữa, hai cánh mở vào sân, hai vòm đi bộ.'},
      {id:'D8_D4_bo_sung',camera:[-201,4.5,295],target:[-208,6.5,310],hFOV:85,hideIds:['D4'],caption:'Góc bổ sung: ẩn riêng D4 trong ảnh này để thấy hồi D8 và lối sau.'},
      {id:'D9_bo_sung',camera:[-218,6,239],target:[-248,8,236],hFOV:110,caption:'Góc lùi và nâng máy: đủ bốn hàng cửa D1 và dốc D9.'},
      {id:'D7_soffit',camera:[-225,4,265],target:[-250,6,255],hFOV:85,caption:'D7: vòm hiên kết thúc dưới soffit; góc xiên cũ nhìn từ trong phòng.'},
      {id:'tren_cao_1',camera:[-164,47,278],target:[-230,1,268],hFOV:104,caption:'Toàn trường từ phía đông Mê Linh, cao khoảng 45 m, nhìn tây tây bắc.'},
      {id:'tren_cao_2',camera:[-190,47,201],target:[-240,0,260],hFOV:100,caption:'Toàn trường từ góc Nguyễn Đức Cảnh – Mê Linh, cao khoảng 45 m, nhìn tây nam.'},
    ];
    fs.mkdirSync(path.join(E,'frames/context'),{recursive:true});
    for(const row of views){
      await page.setViewportSize({width:1600,height:1000});
      await page.evaluate(async row=>{const T=await import('/lib/three.module.js'),hp=__hp,c=new T.PerspectiveCamera(2*Math.atan(Math.tan(row.hFOV*Math.PI/360)/(1.6))*180/Math.PI,1.6,.08,16000);hp.teleport(row.camera[0],row.camera[2],0,.1,.1);c.position.set(...row.camera);c.lookAt(...row.target);c.updateMatrixWorld(true);hp._aerialCam=c;hp.player.group.visible=false;hp.setTime(13.5/24);},row);
      if(row.hideIds){
        const hidden=await page.evaluate(async ids=>{
          // Worker metadata intentionally omits the Node-only feature ranges.
          // Select the rendered D4 triangles by its surveyed wall/loggia rings.
          const hp=__hp,T=await import('/lib/three.module.js'),{NQ_PLAN}=await import('/js/lm/thptnq_plan.js'),saved=[],counts=[];
          const rings=ids.flatMap(id=>[NQ_PLAN.elements[id].poly,NQ_PLAN.elements[id].loggia].filter(Boolean));
          const near=(x,z,P)=>{let inside=false,d=Infinity;for(let i=0,j=P.length-1;i<P.length;j=i++){
            const a=P[j],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
            d=Math.min(d,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
          }return inside||d<.065;};
          hp.scene.updateMatrixWorld(true);hp.scene.traverse(mesh=>{
            if(!/^lmp_thptnq_/.test(mesh.name)||!mesh.geometry?.index)return;
            const index=mesh.geometry.index,p=mesh.geometry.attributes.position,v=new T.Vector3(),data=index.array.slice();let triangles=0;
            for(let i=0;i<index.count;i+=3){let x=0,y=0,z=0;for(let j=0;j<3;j++){v.fromBufferAttribute(p,data[i+j]).applyMatrix4(mesh.matrixWorld);x+=v.x/3;y+=v.y/3;z+=v.z/3;}
              if(y>2.1&&rings.some(P=>near(x,z,P))){index.array.fill(0,i,i+3);triangles++;}
            }
            if(triangles){saved.push({mesh,data});counts.push({mesh:mesh.name,triangles});index.needsUpdate=true;}
          });
          if(counts.reduce((n,r)=>n+r.triangles,0)<100)throw Error('capture-only D4 removal did not reach the rendered geometry');
          window.__nqcCaptureHidden=saved;return {ids,counts};
        },row.hideIds);
        fs.writeFileSync(path.join(E,'capture-hidden-'+row.id+'.json'),JSON.stringify(hidden,null,2)+'\n');
      }
      await page.waitForTimeout(300);
      await page.screenshot({path:path.join(E,'frames/context',row.id+'.jpg'),type:'jpeg',quality:94});
      if(row.hideIds)await page.evaluate(()=>{for(const {mesh,data}of window.__nqcCaptureHidden){mesh.geometry.index.array.set(data);mesh.geometry.index.needsUpdate=true;}delete window.__nqcCaptureHidden;});
    }
    fs.writeFileSync(path.join(E,'supplemental-cameras.json'),JSON.stringify({time:13.5,tier:3,rows:views},null,2)+'\n');

  }
}

export async function composeSheets(browser,E){
  const out=path.join(E,'owner');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1200}});
  await page.setContent('<canvas id="c"></canvas>');
  const data=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
  const captions={N032:'Cổng vòm, bảng hai dòng; cánh mở vào sân, đi qua cửa giữa.',N037:'A3: 2 tầng, 9 nhịp; đồng hồ và bục nằm trên trục cổng.',N041:'Bục cao 0,8 m, 5 bậc trước; cột cờ tại góc nam của bục.',N042:'Bồn B3, cây T7; hành lang J1 và cầu thang ô số 3 của D7.',N039:'D8: hai tầng hiên vòm; ô thang phía đông và đầu bắc D4.',N079:'Giữ góc ảnh gốc; khung thứ ba ẩn riêng D4 để thấy hồi D8 và lối sau.',N075:'D3 hạ còn hai tầng suốt dãy; cửa bốn cánh, ba bậc đỏ và hồi nam.',N136:'Giữ góc ảnh gốc; khung thứ ba lùi và nâng máy để thấy đủ D1 và dốc D9.'};
  for(const [id,caption]of Object.entries(captions)){
    const extra={N079:'D8_D4_bo_sung',N136:'D9_bo_sung'}[id];
    const url=await page.evaluate(async({photo,t3,t1,third,id,caption})=>{
      const c=document.querySelector('#c');c.width=1600;c.height=third?900:720;const g=c.getContext('2d');g.fillStyle='#f6f2e9';g.fillRect(0,0,1600,c.height);
      const load=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;});
      const images=await Promise.all([photo,t3,t1,...(third?[third]:[])].map(load));
      g.fillStyle='#183e39';g.font='bold 26px sans-serif';g.fillText(id+' — Đối chiếu B2 sau chỉnh sửa',24,35);
      if(third){
        g.drawImage(images[0],0,60,520,390);g.drawImage(images[1],540,60,520,390);g.drawImage(images[3],1080,60,520,325);
        g.font='20px sans-serif';g.fillText('Ảnh chủ nhà — tư thế gốc',12,485);g.fillText('T3 — camera giữ nguyên',550,485);g.fillText('T3 — góc bổ sung không bị che',1085,420);
        g.drawImage(images[2],24,565,320,240);g.fillText('T1 — camera giữ nguyên',24,840);g.font='23px sans-serif';g.fillText(caption,24,530);
        g.fillText(id==='N079'?'Góc thứ ba: ẩn riêng D4 cho ảnh này; mô hình giữ nguyên.':'Góc thứ ba: lùi và nâng máy; không ẩn khối.',380,620);
        g.font='20px sans-serif';g.fillText('13:30 • Cùng khối tích; chỉ đổi góc ở khung thứ ba',380,665);
      }else{
        g.drawImage(images[0],0,60,650,487.5);g.drawImage(images[1],660,60,650,487.5);g.drawImage(images[2],1320,60,280,210);
        g.font='22px sans-serif';g.fillText('Ảnh chủ nhà',20,580);g.fillText('Trong game — T3',680,580);g.fillText('Game — T1',1330,304);g.font='23px sans-serif';g.fillText(caption,24,625);g.font='20px sans-serif';g.fillText('13:30 • Camera ảnh gốc đã đóng băng • Khối tích sau chỉnh sửa 4AF',24,675);
      }return c.toDataURL('image/jpeg',.92);
    },{photo:data(path.join(E,'photos',id+'.jpg')),t3:data(path.join(E,'frames/owner',id+'_T3.jpg')),t1:data(path.join(E,'frames/owner',id+'_T1.jpg')),third:extra?data(path.join(E,'frames/context',extra+'.jpg')):null,id,caption});
    fs.writeFileSync(path.join(out,'B2_'+id+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
  }
  for(const row of JSON.parse(fs.readFileSync(path.join(E,'supplemental-cameras.json'))).rows){
    const url=await page.evaluate(async({src,caption})=>{const c=document.querySelector('#c');c.width=1600;c.height=1060;const g=c.getContext('2d');g.fillStyle='#f6f2e9';g.fillRect(0,0,1600,1060);const im=await new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.src=src;});g.drawImage(im,0,0,1600,1000);g.fillStyle='#183e39';g.font='22px sans-serif';g.fillText(caption+'  13:30 • T3',20,1038);return c.toDataURL('image/jpeg',.94);},{src:data(path.join(E,'frames/context',row.id+'.jpg')),caption:row.caption});
    fs.writeFileSync(path.join(out,'B2_'+row.id+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
  }
  const top=await page.evaluate(async({src,outlines})=>{
    const c=document.querySelector('#c');c.width=1600;c.height=1400;const g=c.getContext('2d');g.fillStyle='#f6f2e9';g.fillRect(0,0,1600,1400);const i=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src;});g.drawImage(i,0,0);
    const draw=(rows,dash,colour,labels)=>{g.strokeStyle=colour;g.lineWidth=2;g.setLineDash(dash);for(const q of rows){g.beginPath();q.points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.stroke();if(labels){const p=q.points.reduce((s,p)=>s.map((v,i)=>v+p[i]/q.points.length),[0,0]);g.fillStyle='#ffffff';g.font='bold 16px sans-serif';g.fillText(q.id,...p);}}};
    draw(outlines.wide,[],'#16d7ee',true);draw(outlines.original,[8,6],'#ff8c36',false);draw(outlines.event,[],'#f8a0e8',true);g.setLineDash([]);g.fillStyle='#153a36';g.font='bold 28px sans-serif';g.fillText('B2 — Mặt bằng THPT Ngô Quyền • Phương án (c): nới sân trong lô cố định',25,1240);g.font='22px sans-serif';g.fillText('Xanh: KV_YARD = 1,0493 | Cam đứt: KV_YARD = 1 | Hồng: đồ sự kiện đã đặt lại',25,1280);g.font='20px sans-serif';g.fillText('D1 Hội trường • D2/D3 Nhà thể chất • D3 nam Phòng họp • D4 Toà làm việc',25,1325);g.fillText('D6/D7/D8 Phòng học • G1a Phòng bảo vệ • G1b Phòng tiếp dân • P1 Bục chào cờ',25,1360);return c.toDataURL('image/jpeg',.94);
  },{src:data(path.join(E,'frames/owner/topdown.jpg')),outlines:JSON.parse(fs.readFileSync(path.join(E,'owner-outlines.json')))});
  fs.writeFileSync(path.join(out,'B2_mat_bang.jpg'),Buffer.from(top.split(',')[1],'base64'));await page.close();
}
