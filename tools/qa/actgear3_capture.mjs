// Owner review: real game, Metal/GPU lease, offline loopback, ephemeral port.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
const out=path.resolve(process.argv[2]||'E/owner');fs.mkdirSync(out,{recursive:true});
const report={method:'Real game, original procedural geometry, fixed eye 1.7m / time; HTML Vietnamese captions; localhost only',frames:[],errors:[],httpErrors:[],external:[]};
const server=await serveActivities({port:0});let game;
const save=()=>fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(report,null,2)+'\n');
async function boot({phone=false,preview=true}={}){
 game=await openGame({port:server.address().port,quality:phone?'lite':'full',mobile:phone,viewport:phone?{width:390,height:844}:{width:1280,height:720},deviceScaleFactor:phone?3:1,seed:314159,blockServiceWorkers:true,
  extra:'&assetsrc=pages&gearstall='+(preview?'1':'0')+'&qaTier='+(phone?1:3)+'&time=12&timefreeze=1&nq2011=0&schools2011=0',initialStorage:{'hp3d.coach.enabled':'off'},beforeNavigate:async p=>{
   await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1'&&u.port===String(server.address().port)||['data:','blob:'].includes(u.protocol))return r.continue();report.external.push(u.origin+u.pathname);return r.abort();});
  }});
 assert.ok(game.hpReadyMs,JSON.stringify(game.errors));assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|software|llvmpipe/i);
 await game.pg.evaluate(async()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();__hp.coach?.clear();});
 await game.pg.evaluate(()=>document.fonts.ready);await game.cleanUI();
 await game.pg.addStyleTag({content:'#coach-overlay,#resident-coach,.coach-tip,[data-coach-card],.resident-hint{display:none!important}'});
 await game.pg.waitForFunction(expected=>{const built=__hp.world.lmProc.built;return Object.hasOwn(built,'gear_kiosk')&&built.gear_kiosk.tris===expected;},phone?52:506,{timeout:120000});
}
async function close(){report.errors.push(...game.errors);report.httpErrors.push(...game.failedResponses);await game.close();game=null;save();}
async function shot(file,{stall,hour=12,distance=7,lateral=1.6,title,phone=false,closeup=false,wide=false}={}){
 const data=await game.pg.evaluate(async({stall,hour,distance,lateral,closeup,title,wide})=>{
  const {GEAR_KIOSK}=await import('/js/shared/life2_gear.js');const q=stall||GEAR_KIOSK,c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  __hp.setTime(hour/24);hp3dTheme.setMode(hour===12?'day':'night');__hp.teleport(q.x+s*(q.depth/2+1.7)+(closeup?c*2.6:0),q.z+c*(q.depth/2+1.7)-(closeup?s*2.6:0),q.yaw,.2,6);
  // Eye stays 1.7m above the local pavement. Keep the player aside for legible sign detail.
  const y=__hp.pState.pos.y;__hp._aerialCam=__hp.camera;
  __hp.camera.position.set(q.x+s*distance+c*lateral,y+1.7,q.z+c*distance-s*lateral);
  __hp.camera.lookAt(q.x+(wide?3:0),y+(closeup?2.2:1.25),q.z);__hp.camera.updateMatrixWorld();
  for(const el of document.querySelectorAll('[data-actgear3-caption]'))el.remove();
  const caption=document.createElement('div');caption.dataset.actgear3Caption='1';caption.textContent=title;
  Object.assign(caption.style,{position:'fixed',left:'12px',right:'12px',bottom:'12px',padding:'10px 14px',background:'#123c3cea',color:'#fff7e5',borderRadius:'9px',font:'700 17px "Be Vietnam Pro",sans-serif',zIndex:'2147483647',pointerEvents:'none'});document.body.append(caption);
  const colliders=__hp.world.colliders.filter(c=>Math.hypot(c.x-q.x,c.z-q.z)<12).map(({x,z,r})=>({x,z,r}));
  return {x:q.x,z:q.z,yaw:q.yaw,tier:__hp.tier,gpu:__hp.gpu,eyeHeight:1.7,eye:__hp.camera.position.toArray(),hour,colliders,kiosk:__hp.world.lmProc.built.gear_kiosk,preview:!!__hp.scene.getObjectByName('gear_stall_body')};
 },{stall,hour,distance,lateral,closeup,title,wide});
 await game.pg.waitForTimeout(1100);await game.pg.screenshot({path:path.join(out,file),quality:94,scale:'css'});
 report.frames.push({file,phone,...data});save();console.log('FRAME '+file);
}
async function board(page,file,html,width,height){
 const p=await game.ctx.newPage();await p.setViewportSize({width,height});await p.goto('http://127.0.0.1:'+server.address().port+'/content/v2/ui/gear_kiosk.json');
 await p.setContent('<link rel="stylesheet" href="http://127.0.0.1:'+server.address().port+'/css/ui3/fonts.css"><style>*{box-sizing:border-box}body{margin:0;padding:22px;background:#f4ecdb;color:#18423f;font:700 18px "Be Vietnam Pro",sans-serif}h1{font-size:30px;margin:0 0 14px}figure{margin:0;position:relative;background:#173e3d;border-radius:8px;overflow:hidden}img{width:100%;height:100%;object-fit:cover}figcaption{position:absolute;bottom:0;background:#173e3dee;color:#fff5df;padding:7px 12px;width:100%}</style>'+html);
 // Frames are private artifacts, loaded as bytes, never served outside loopback.
 for(const img of await p.locator('img[data-frame]').all()){const name=await img.getAttribute('data-frame');await img.evaluate((el,url)=>{el.src=url;},'data:image/jpeg;base64,'+fs.readFileSync(path.join(out,name)).toString('base64'));}
 await p.evaluate(()=>Promise.all([document.fonts.ready,...[...document.images].map(im=>im.decode())]));await p.screenshot({path:path.join(out,file),quality:95});await p.close();console.log('BOARD '+file);
}
try{
 await boot();const p=game.pg;
 const stalls=await p.evaluate(async()=>{const {GEAR_STALL_MASSING}=await import('/js/shared/life2_gear.js');return GEAR_STALL_MASSING;});
 const names=['Sông Tam Bạc','Nhà hát lớn','Sông Cấm','Sông Đào Hạ Lý','Hồ Tiên Nga','Hồ Bán Nguyệt','Hoàng Văn Thụ','Vườn hoa Tố Hữu','Sông Đào Hạ Lý'];
 await shot('B3_quay_tam_ngay.jpg',{title:'Quầy tạm Chợ Sắt · cạnh cổng thi công · T3 ngày'});
 await shot('B3_quay_tam_dem.jpg',{hour:21,title:'Quầy tạm Chợ Sắt · đèn biển và mái · T3 đêm'});
 await shot('B3_quay_tam_cong.jpg',{distance:12,lateral:3,wide:true,title:'Quầy tạm bên cổng thi công đóng · lối đi bộ liên tục phía trước'});
 await shot('B3_bien_can_canh.jpg',{distance:3.8,lateral:0,closeup:true,title:'Biển chung · Đồ câu · Diều · Cầu · không thương hiệu'});
 // Show the actual B2 envelope without changing production geometry or flags.
 await p.evaluate(()=>{const state=[];__hp.scene.traverse(o=>{if(o.isMesh&&o.material?.name?.startsWith('gear_kiosk')){state.push([o,o.material]);o.material=new __hp.THREE.MeshLambertMaterial({color:0x58a39a});}});globalThis.__actgear3Restore=()=>{for(const [o,m]of state){o.material.dispose();o.material=m;}};});
 await shot('B2_quay_tam_khoi.jpg',{distance:9,lateral:3,title:'B2 · khối quầy 3 × 2 m, cao 2,6 m · lối vỉa hè > 1,5 m'});
 await p.evaluate(()=>{__actgear3Restore();delete globalThis.__actgear3Restore;});
 for(const [i,stall]of stalls.entries())await shot('B2_S'+(i+1)+'_T3.jpg',{stall,title:'S'+(i+1)+' · '+names[i]+' · 2,4 × 1,6 × 2,4 m · B1 giữ nguyên'});
 await shot('B2_S1_dem.jpg',{stall:stalls[0],hour:21,title:'S1 · Sông Tam Bạc · T3 đêm · sạp chưa phát hành'});
 await p.setViewportSize({width:2160,height:1480});
 report.overlays=await p.evaluate(async names=>{
  const {drawBase,refreshPalette}=await import('/js/map2/render.js'),{GEAR_STALL_MASSING}=await import('/js/shared/life2_gear.js');
  __hp.setTime(.5);hp3dTheme.setMode('day');refreshPalette();
  const root=document.createElement('div');root.dataset.actgear3Map='1';Object.assign(root.style,{position:'fixed',inset:'0',background:'#f4ecdb',padding:'20px',zIndex:'2147483647',font:'700 20px "Be Vietnam Pro",sans-serif',color:'#18423f'});
  const title=document.createElement('h2');title.textContent='B1 → B2 · Mặt bằng từng sạp · tâm giữ nguyên (Δ 0,00 m)';root.append(title);
  const note=document.createElement('p');note.textContent='Chấm xanh: tâm B1 · Khối vàng: mái B2 2,4 × 1,6 m · Mũi tên: hướng quầy · Mỗi ô rộng 30 m';root.append(note);
  const grid=document.createElement('div');Object.assign(grid.style,{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'12px'});root.append(grid);document.body.append(root);
  for(const [i,m]of GEAR_STALL_MASSING.entries()){
   const panel=document.createElement('section'),label=document.createElement('div');label.textContent=m.b1+' · '+names[i]+' · cao '+m.height.toLocaleString('vi-VN')+' m';panel.append(label);
   const cv=document.createElement('canvas');cv.width=690;cv.height=370;cv.style.width='100%';panel.append(cv);grid.append(panel);const c=cv.getContext('2d'),scale=cv.width/30,pt=([x,z])=>[(x-m.x)*scale+cv.width/2,(z-m.z)*scale+cv.height/2];
   drawBase(c,cv.width,cv.height,m.x,m.z,30,Math.PI,true,'paper',false);
   c.fillStyle='#edb94099';c.strokeStyle='#94621c';c.lineWidth=3;c.beginPath();m.footprint.forEach((p,j)=>{const [x,y]=pt(p);j?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.fill();c.stroke();
   c.fillStyle='#087e83';c.beginPath();c.arc(cv.width/2,cv.height/2,5,0,Math.PI*2);c.fill();
   const dx=Math.sin(m.yaw),dz=Math.cos(m.yaw),ax=cv.width/2+dx*scale*3,az=cv.height/2+dz*scale*3;c.strokeStyle='#7c3426';c.beginPath();c.moveTo(cv.width/2,cv.height/2);c.lineTo(ax,az);c.stroke();
   c.fillStyle='#7c3426';c.beginPath();c.moveTo(ax+dx*10,az+dz*10);c.lineTo(ax-dx*5+dz*5,az-dz*5-dx*5);c.lineTo(ax-dx*5-dz*5,az-dz*5+dx*5);c.closePath();c.fill();
   c.strokeStyle='#18423f';c.lineWidth=4;c.beginPath();c.moveTo(24,cv.height-24);c.lineTo(24+5*scale,cv.height-24);c.stroke();
  }
  return GEAR_STALL_MASSING.map(m=>({id:m.id,delta:0,footprint:m.footprint,yaw:m.yaw}));
 },names);
 await p.screenshot({path:path.join(out,'B1_B2_chong_mat_bang.jpg'),quality:94});await p.evaluate(()=>document.querySelector('[data-actgear3-map]')?.remove());await p.setViewportSize({width:1280,height:720});
 // Runtime collision uses the installed solid, tested from all four faces.
 report.collision=await p.evaluate(async()=>{
  const {GEAR_KIOSK}=await import('/js/shared/life2_gear.js'),q=GEAR_KIOSK,w=__hp.world;
  const mass=w.lmMasses.find(m=>m.key==='gear_kiosk'),samples=[];
  for(const [x,z]of [[q.x,q.z],[q.x,q.z+.8],[q.x+1.3,q.z],[q.x-1.3,q.z],[q.x,q.z-.8]]){const p={x,z},r=w.resolveCollisions(p,.35);samples.push({x,z,result:r,pos:p});}
  const gates=[];for(let x=q.gate.x-2;x<=q.gate.x+2;x+=.5)gates.push({x,z:277.5,free:w.isFree(x,277.5,.35)});
  const campus=w.lmProc.built.thptnq;return {mass,samples,gates,colliders:w.colliders.filter(c=>Math.hypot(c.x-q.x,c.z-q.z)<8).map(({x,z,r})=>({x,z,r})),campus:campus?{tris:campus.tris,calls:campus.meshes}:null};
 });
 assert.ok(report.collision.mass);assert.ok(report.collision.samples.every(s=>Math.hypot(s.pos.x-s.x,s.pos.z-s.z)>.3),'installed kiosk pushes every inside sample out');assert.ok(report.collision.gates.every(s=>s.free),'gate approach clear');
 await close();await boot({phone:true,preview:true});
 await shot('B2_S1_dien_thoai.jpg',{stall:stalls[0],phone:true,distance:6,title:'S1 · xem trên điện thoại T1 · chỉ bản xem trước'});
 await board(game.pg,'B2_9_sap.jpg','<h1>B2 · Chín sạp nội đô — giữ nguyên mặt bằng B1, chưa phát hành</h1><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+stalls.map((s,i)=>'<figure style="height:365px"><img data-frame="B2_S'+(i+1)+'_T3.jpg"><figcaption>S'+(i+1)+' · '+names[i]+' · mắt 1,7 m / T3 ngày</figcaption></figure>').join('')+'</div><div style="display:grid;grid-template-columns:2fr 1fr;gap:12px;margin-top:12px;height:380px"><figure><img data-frame="B2_S1_dem.jpg"><figcaption>S1 · T3 đêm</figcaption></figure><figure><img style="object-fit:contain" data-frame="B2_S1_dien_thoai.jpg"><figcaption>S1 · điện thoại T1</figcaption></figure></div>',2160,1590);
 await close();await boot({phone:true,preview:false});
 await shot('B3_quay_tam_dien_thoai.jpg',{phone:true,distance:7,lateral:0,title:'Quầy tạm hoạt động mặc định · điện thoại T1'});
 assert.equal(report.frames.at(-1).preview,false,'default has kiosk and no nine-stall meshes');
 report.defaultShop=await game.pg.evaluate(async()=>{const {MARKET,gearShops}=await import('/js/shared/life2.js');__hp.teleport(MARKET.x,MARKET.z,0,.2,5);return {MARKET,shops:gearShops(),kiosk:__hp.world.lmProc.built.gear_kiosk};});
 await game.pg.keyboard.press('e');await game.pg.locator('.gear-panel[data-mode="shop"]').waitFor({timeout:10000});
 await game.pg.screenshot({path:path.join(out,'B3_quay_tam_mua_hang.jpg'),quality:94,scale:'css'});report.shopOpened=true;
 await close();assert.equal(report.errors.length+report.httpErrors.length,0,'clean local capture');report.ok=true;
}catch(e){report.failure=e.stack;console.error(e.stack);process.exitCode=1;if(game)await game.pg.screenshot({path:path.join(out,'failure.jpg'),quality:90}).catch(()=>{});}
finally{if(game)await close();save();await new Promise(r=>server.close(r));}
