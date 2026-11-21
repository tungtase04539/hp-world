// The sheet uses the same geometry, canvas atlas, and night shader as the playable river.
import fs from 'node:fs';
import path from 'node:path';

export async function makeSheets(page,{destination,frames,views,shots,lite}){
  await page.goto(new URL('/review.html',page.url()).href);
  const write=(name,data)=>fs.writeFileSync(path.join(destination,name),Buffer.from(data.split(',')[1],'base64'));
  const kit=await page.evaluate(async()=>{
    const THREE=await import('three');
    const {PORT_FLEET,SHIP_TYPES}=await import('/js/lm/port_fleet_layout.js');
    const {makeShipPaint}=await import('/js/lm/port_fleet_paint.js');
    const {shipBuilder,drawPortShip,finishShipBatch}=await import('/js/lm/port_ship_kit.js');
    const night={value:0},paint=makeShipPaint(3,night);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
    const cw=540,ch=235;renderer.setSize(cw,ch,false);renderer.setClearColor(0,0);
    const sheet=document.createElement('canvas'),left=210,top=124,margin=32,rowH=ch+12;
    sheet.width=left+4*cw+margin;sheet.height=top+7*rowH+margin;
    const g=sheet.getContext('2d');
    g.fillStyle='#f2ede2';g.fillRect(0,0,sheet.width,sheet.height);
    function text(t,x,y,size,bold=false,ink='#233c42'){g.fillStyle=ink;g.font=(bold?'600 ':'')+size+'px system-ui';g.fillText(t,x,y);}
    text('Đội tàu sông Cấm',margin,53,39,true);
    text('Bảy kiểu tàu  ·  Kích thước ghi theo mét  ·  Mỗi hàng dùng cùng một khung tỷ lệ',margin,85,18);
    for(const [i,label] of ['Mạn phải  ·  ngày','Góc 3/4 phía mũi  ·  ngày','Mạn phải  ·  đêm','Góc 3/4 phía mũi  ·  đêm'].entries())text(label,left+cw*i+15,top-13,17,true);
    const scene=new THREE.Scene(),hemi=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight(),rim=new THREE.DirectionalLight();
    scene.add(hemi,sun,rim);sun.position.set(28,46,36);rim.position.set(-40,17,-24);
    let row=0;
    for(const [key,type] of Object.entries(SHIP_TYPES)){
      const s=PORT_FLEET.find(v=>v.type===key),b=shipBuilder(paint);drawPortShip(b,s,2);
      const m=finishShipBatch(b,paint,'portrait');scene.add(m);m.geometry.computeBoundingBox();
      const bb=m.geometry.boundingBox,centre=bb.getCenter(new THREE.Vector3()),y=top+row*rowH;
      const label=type.label.replace('Sà lan có tàu đẩy','Sà lan + tàu đẩy');
      const words=label.split(' '); let lines=[''];
      for(const w of words){g.font='600 22px system-ui';if(g.measureText((lines.at(-1)+' '+w).trim()).width>left-margin-9)lines.push(w);else lines[lines.length-1]=(lines.at(-1)+' '+w).trim();}
      lines.forEach((line,j)=>text(line,margin,y+ch*.43+j*26,22,true));
      text(s.length+' × '+s.beam+' m',margin,y+ch*.43+lines.length*26+5,19);
      // Use the projected mesh for framing. Slender vessels and tall cranes keep their true proportions.
      const wide=cw/ch, cameras=[new THREE.Vector3(.025,.105,1),new THREE.Vector3(.89,.51,1.05)].map(dir=>{
        const c=new THREE.OrthographicCamera(-1,1,1,-1,.1,1500);
        c.position.copy(centre).addScaledVector(dir.normalize(),s.length*3);c.lookAt(centre);c.updateMatrixWorld(true);
        const attr=m.geometry.attributes.position,p=new THREE.Vector3();let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
        for(let n=0;n<attr.count;n++){p.fromBufferAttribute(attr,n).applyMatrix4(c.matrixWorldInverse);xmin=Math.min(xmin,p.x);xmax=Math.max(xmax,p.x);ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y);}
        return {c,xmin,xmax,ymin,ymax,half:Math.max((xmax-xmin)/wide,ymax-ymin)*.56};
      });
      const half=Math.max(...cameras.map(c=>c.half));
      for(let j=0;j<4;j++){
        const dark=j>=2, x=left+j*cw, view=cameras[j%2], c=view.c;
        const midX=(view.xmin+view.xmax)/2,midY=(view.ymin+view.ymax)/2;
        c.left=midX-half*wide;c.right=midX+half*wide;c.top=midY+half;c.bottom=midY-half;c.updateProjectionMatrix();
        night.value=dark?1:0;
        hemi.color.setHex(dark?0x99b4d8:0xf2f8ff);hemi.groundColor.setHex(dark?0x425866:0xcac1af);hemi.intensity=dark?.56:1.60;
        sun.color.setHex(dark?0xa0bfed:0xffe8bf);sun.intensity=dark?.62:2.25;
        rim.color.setHex(dark?0x99c4d5:0xffe3af);rim.intensity=dark?.42:1;
        renderer.toneMappingExposure=dark?.92:1.12;renderer.render(scene,c);
        const gradient=g.createLinearGradient(0,y,0,y+ch);
        gradient.addColorStop(0,dark?'#101e32':'#d9dfdc');gradient.addColorStop(.72,dark?'#233c4d':'#e9e8da');gradient.addColorStop(1,dark?'#182c37':'#c6d0c9');
        g.fillStyle=gradient;g.fillRect(x,y,cw-3,ch);g.drawImage(renderer.domElement,x,y,cw-3,ch);
      }
      scene.remove(m);m.geometry.dispose();row++;
    }
    paint.map.dispose();paint.emissiveMap.dispose();paint.dispose();renderer.dispose();
    return sheet.toDataURL('image/jpeg',.93);
  });
  write('kit_sheet.jpg',kit);
  const chart=await page.evaluate(async()=>{
    const {PORT_FLEET,QUAY_CRANES,BEN_BINH_PASSAGE,hullParts,hullRing}=await import('/js/lm/port_fleet_layout.js');
    const {WATER_ALL,ROADS_DT,BRIDGE_WAYS}=await import('/js/terrain.js');
    const transit=(await fetch('/content/v2/transit.json').then(r=>r.json())).ferry.route;
    const cv=document.createElement('canvas');cv.width=1980;cv.height=1170;
    const g=cv.getContext('2d'),w=cv.width,h=cv.height;
    g.fillStyle='#f4efe4';g.fillRect(0,0,w,h);
    function text(t,x,y,size,weight=400,color='#253d41',align='left'){
      g.font=weight+' '+size+'px system-ui';g.fillStyle=color;g.textAlign=align;g.fillText(t,x,y);g.textAlign='left';
    }
    text('Bố trí đội tàu sông Cấm',46,61,43,650);text('Bến Bính  —  Hoàng Diệu  /  Hải Phòng',47,96,22);
    text('8 tàu hàng   ·   11 tàu và thuyền phục vụ',w-46,82,23,600,'#3a575a','right');
    const x0=42,y0=126,mw=w-84,mh=710,scale=1.38;
    const project=([x,z])=>[x0+(x+565)*scale,y0+(z+1405)*scale];
    function trace(pts){g.beginPath();pts.map(project).forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));}
    function line(pts,col,width,dash=[]){trace(pts);g.setLineDash(dash);g.strokeStyle=col;g.lineWidth=width;g.stroke();g.setLineDash([]);}
    g.save();g.beginPath();g.rect(x0,y0,mw,mh);g.clip();
    g.fillStyle='#dedac6';g.fillRect(x0,y0,mw,mh);
    for(const r of ROADS_DT){if(!r.pts.some(([x,z])=>x>-650&&x<880&&z<-840&&z>-1460))continue;line(r.pts,'#c8bda8',3);}
    for(const water of WATER_ALL){trace(water.pts);g.closePath();g.fillStyle='#8cbbc0';g.fill();g.strokeStyle='#688f90';g.lineWidth=1.5;g.stroke();}
    for(const b of BRIDGE_WAYS.filter(q=>q.kind==='span'||q.kind==='ramp')){
      line(b.pts,'#f2e3bc',Math.max(5,b.w*scale));line(b.pts,'#8c7564',1);
    }
    // The play limit is a circle around the opera, in the same world metres as the hulls.
    const arc=[];for(let x=-570;x<=832;x+=4)arc.push([x,-Math.sqrt(1588**2-x*x)]);
    line(arc,'#8c6854',2,[8,6]);
    line(transit,'#f8f2d9',6);line(transit,'#356d84',2,[7,4]);
    line(BEN_BINH_PASSAGE,'#d6ebe0',4);line(BEN_BINH_PASSAGE,'#33786b',2,[12,7]);
    const [lx,ly]=project(BEN_BINH_PASSAGE[0]);
    g.beginPath();g.arc(lx,ly,4,0,Math.PI*2);g.fillStyle='#33786b';g.fill();
    const pier=[[-24,-994],[-24,-1010]];line(pier,'#745a43',8);
    g.textAlign='center';
    const colors={feeder:'#a95a38',cargo:'#405f72',tug:'#a87930',barge:'#70624e',pilot:'#bd663e',ferry:'#45795d',fishing:'#82544c'};
    for(const s of PORT_FLEET)for(const p of hullParts(s)){
      trace(hullRing(s,p));g.closePath();g.fillStyle=colors[s.type];g.fill();g.strokeStyle='#253e42';g.lineWidth=1.8;g.stroke();
    }
    for(const [x,z] of QUAY_CRANES){
      const [a,c]=project([x,z]);g.fillStyle='#644830';g.fillRect(a-3,c-5,6,10);
      g.beginPath();g.moveTo(a,c-5);g.lineTo(a-10,c-21);g.lineTo(a-22,c-10);g.strokeStyle='#644830';g.lineWidth=3;g.stroke();
    }
    const refs=[['Bến gỗ Bến Bính',-24,-1006,-17,62],['Đường đò Bến Bính',-270,-1075,-70,-95],['Cầu Hoàng Văn Thụ',-55,-1184,-48,-48],['Kè Hoàng Diệu',150,-986,98,72]];
    for(const [txt,x,z,dx,dy] of refs){
      const [a,c]=project([x,z]);g.strokeStyle='#536868';g.lineWidth=1.3;g.beginPath();g.moveTo(a,c);g.lineTo(a+dx,c+dy);g.stroke();
      text(txt,a+dx,c+dy+(dy>0?18:-6),16,600,'#33474a','center');
    }
    const offsets=[[0,26],[0,29],[0,28],[0,-24],[0,-27],[0,30],[0,-25],[0,-27],[-6,-22],[5,26],[12,-22],[0,-24],[-2,25],[0,24],[0,25],[0,-25],[0,25],[21,22],[-5,-22]];
    PORT_FLEET.forEach((s,i)=>{
      const [a,c]=project([s.x,s.z]),[dx,dy]=offsets[i],mx=a+dx,my=c+dy;
      g.strokeStyle='#385153';g.lineWidth=1.3;g.beginPath();g.moveTo(a,c);g.lineTo(mx,my);g.stroke();
      g.fillStyle='#f5f0df';g.fillRect(mx-21,my-11,42,22);text(s.id,mx,my+5,15,700,'#243f43','center');
    });
    const [bx,by]=project([-535,-1360]);text('B',bx,by-20,17,700,'#34585a','center');
    g.beginPath();g.moveTo(bx,by-13);g.lineTo(bx+7,by+12);g.lineTo(bx,by+6);g.lineTo(bx-7,by+12);g.closePath();g.fillStyle='#34585a';g.fill();
    text('BỜ BẮC  ·  THỦY NGUYÊN',715,238,17,600,'#656e5f','center');
    text('SÔNG CẤM',1320,485,23,600,'#497679','center');
    line([[-530,-914],[-430,-914]],'#33494a',3);text('100 m',project([-480,-914])[0],project([-480,-914])[1]-7,15,550,'#33494a','center');
    g.restore();g.strokeStyle='#8d9c91';g.lineWidth=1;g.strokeRect(x0,y0,mw,mh);
    text('Vị trí và loại tàu',46,890,28,620);
    for(const [x,ink,label] of [[815,'#356d84','Tuyến đò Bến Bính'],[1170,'#33786b','Lối ra sông cho thuyền người chơi']]){
      g.beginPath();g.moveTo(x,883);g.lineTo(x+53,883);g.strokeStyle=ink;g.lineWidth=3;g.setLineDash([10,5]);g.stroke();g.setLineDash([]);
      text(label,x+66,890,18,500);
    }
    for(let i=0;i<PORT_FLEET.length;i++){
      const s=PORT_FLEET[i],col=Math.floor(i/5),row=i%5, x=48+col*479,y=934+row*41;
      g.fillStyle=colors[s.type];g.fillRect(x,y-14,9,15);text(s.id,x+18,y,19,650);
      text(s.label,x+77,y,18);text(s.length+' m',x+401,y,18,500,'#536566','right');
    }
    return cv.toDataURL('image/jpeg',.94);
  });
  write('layout_topdown.jpg',chart);
  const cells=shots.map(s=>({...s,image:'data:image/jpeg;base64,'+fs.readFileSync(path.join(frames,s.file)).toString('base64')}));
  const result=await page.evaluate(async({cells,views,lite})=>{
    const cv=document.createElement('canvas'),tileW=880,tileH=495,gap=10,margin=38,nameW=188;
    cv.width=2*tileW+nameW+2*margin+gap;cv.height=130+6*(tileH+gap)+435+margin;
    const g=cv.getContext('2d');g.fillStyle='#16292f';g.fillRect(0,0,cv.width,cv.height);
    function text(s,x,y,px,bold=false,col='#f3ecdb'){g.fillStyle=col;g.font=(bold?'600 ':'')+px+'px system-ui';g.fillText(s,x,y);}
    text('Sông Cấm nhìn từ thành phố',margin,57,40,true);text('Ảnh trong game  ·  Cùng sáu góc máy ở hai thời điểm',margin,91,20,false,'#c6d4cf');
    const left=margin+nameW; text('17:36   Chạng vạng',left,119,21,true);text('21:00   Ban đêm',left+tileW+gap,119,21,true);
    async function draw(cell,x,y,w,h){
      const img=new Image();img.src=cell.image;await img.decode();g.drawImage(img,x,y,w,h);
    }
    for(let i=0;i<views.length;i++){
      const v=views[i],y=130+i*(tileH+gap);
      const words=v.name.split(' ');let line='',lines=[];
      g.font='600 23px system-ui';
      for(const w of words){if(g.measureText((line+' '+w).trim()).width>nameW-18){lines.push(line);line=w;}else line=(line+' '+w).trim();}lines.push(line);
      lines.forEach((t,j)=>text(t,margin,y+tileH/2+j*28,23,true));text('TIER 3',margin,y+tileH/2+lines.length*28+9,15,false,'#acbfbb');
      for(const [j,time] of [17.6,21].entries())await draw(cells.find(c=>c.tier===3&&c.key===v.key&&c.hour===time),left+j*(tileW+gap),y,tileW,tileH);
    }
    const small=cells.find(c=>c.tier===1),y=130+6*(tileH+gap);
    await draw(small,left,y,880,406);text('Bến Bính',margin,y+183,22,true);text('TIER 1  ·  17:36',margin,y+218,16,false,'#acbfbb');
    const x=left+tileW+gap+58;
    text('Chi phí vẽ đội tàu trên TIER 1',x,y+129,29,true);
    text(lite.dusk.fleetCalls+' lượt vẽ ở góc bến Bính',x,y+187,24);
    text(lite.fullField.fleetCalls+' lượt vẽ khi thấy cả 19 tàu',x,y+235,24);
    text(lite.dusk.width+' × '+lite.dusk.height+' px  ·  Chrome / Metal trên Mac',x,y+290,18,false,'#acbfbb');
    return cv.toDataURL('image/jpeg',.93);
  },{cells,views,lite});
  write('views.jpg',result);
}
