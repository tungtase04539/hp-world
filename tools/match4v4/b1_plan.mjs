#!/usr/bin/env node
// Local B1 review overlay on the production game renderer. Never writes game art.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {acquireGpu,gpuChromeArgs} from '../qa/gpulock.mjs';
import {PW_URL} from '../qa/pw.mjs';
import {FIELD,toWorld,PITCH,DUGOUTS,NOTICEBOARD,SLOTS,TUG,PENALTY,EXIT,CAMERAS} from '../../js/shared/match4v4/field.js';
import {exteriorPlan} from '../../js/lm/lachtray_exterior.js';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const option=(argv,key,fallback)=>{const i=argv.indexOf(key);return i<0?fallback:argv[i+1];};
const entry=(id,vi,p,size,why,yaw=p.yaw??FIELD.th)=>({id,vi,u:p.u,d:p.d,x:p.x,z:p.z,size,yaw,why});
export function inventory() {
  const items=[];
  for(const d of DUGOUTS){
    items.push(entry('cabin-'+d.team,d.team===0?'Cabin Đội Đỏ':'Cabin Đội Xanh',d,{length:d.length,depth:d.depth,height:d.height},'Dùng mái che hiện có; màu đội chờ chủ sân duyệt.'));
    for(const s of d.seats)items.push(entry('seat-'+s.index,(s.team===0?'Đỏ ':'Xanh ')+(s.seat+1)+(s.captain?' · đội trưởng':''),s,{width:.78,depth:.6},'Bốn ghế sẵn có gần hầm nhất; ghế đầu là đội trưởng.'));
  }
  items.push(entry('guide','Bảng hướng dẫn',NOTICEBOARD,{width:NOTICEBOARD.width,depth:NOTICEBOARD.depth,height:NOTICEBOARD.height},'Bên phải hầm, cách mép cửa 2,9 m; quay ra lối đi phía sân.'));
  for(const p of EXIT)items.push(entry('exit-'+p.team,'Điểm rời trận '+(p.team+1),p,{radius:.6},'Trả người chơi về lối đi cạnh cabin.'));
  for(const s of SLOTS)items.push(entry('slot-'+s.slot,'Nửa sân '+(s.slot+1),s.centre,{length:PITCH.halfLength,width:PITCH.halfWidth*2},'Tối đa hai trận; nửa u<0 / u>0.'));
  for(const t of TUG){
    items.push(entry('tug-'+t.slot,'Kéo Co · nửa '+(t.slot+1),t.centre,{length:22,width:8,rope:16,winningOffset:2},'Dây dọc trục sân, bốn người mỗi phía, cách nhau 1,3 m.'));
    for(const s of t.teams.flat())items.push(entry('tug-'+t.slot+'-stand-'+s.index,'Chỗ kéo '+(s.team===0?'Đỏ ':'Xanh ')+(s.seat+1),s,{radius:.45},'Bắt đầu cách tâm dây 3 m.'));
  }
  for(const p of PENALTY){
    items.push(entry('goal-'+p.slot,'Khung thành '+(p.slot+1),p.goal,{width:7.32,height:2.44,netDepth:2},'Miệng 7,32 × 2,44 m; lưới sâu 2 m, chỉ là lớp duyệt.'));
    items.push(entry('area-'+p.slot,'Vòng cấm '+(p.slot+1),p.goal,{depth:16.5,width:40.32},'Phương án (a) và (b); vòng cầu môn 5,5 × 18,32 m.'));
    items.push(entry('mark-'+p.slot,'Chấm 11 m · '+(p.slot+1),p.mark,{radius:.11,distance:11,arcRadius:9.15},'Cách chính giữa khung thành 11 m; cung chỉ ngoài vòng cấm.'));
    for(const [name,q] of [['kicker',p.kicker],['keeper',p.keeper],...p.waiting.map((q,i)=>['wait-'+i,q])])items.push(entry('penalty-'+p.slot+'-'+name,name==='kicker'?'Người sút':name==='keeper'?'Thủ môn':'Người chờ',q,{radius:.45},'Người chờ ngoài hình chữ nhật chơi.'));
  }
  for(const c of CAMERAS)for(const [name,a] of [['tug',c.tug],['penalty-behind',c.penalty.behind],['penalty-side',c.penalty.side]])items.push(entry('camera-'+c.slot+'-'+name,'Máy quay '+(name==='tug'?'Kéo Co':name==='penalty-behind'?'sau người sút':'bên khán đài W'),a.eye,{height:a.eye.y,target:a.target},'Điểm nhìn phía W / sau người sút; ngoài chân tường khán đài.'));
  const [x,z]=exteriorPlan().gate.centre,dx=x-FIELD.x,dz=z-FIELD.z;
  items.push(entry('main-gate','Cổng chính hiện có',{x,z,u:dx*Math.cos(FIELD.th)-dz*Math.sin(FIELD.th),d:dx*Math.sin(FIELD.th)+dz*Math.cos(FIELD.th)},{width:26},'Mốc xuất phát kiểm đường đi bộ.'));
  items.push(entry('tunnel','Cửa hầm hiện có',{u:0,d:46,...toWorld(0,46)},{width:5,height:2.8},'Có mặt kín phía sau; chưa chứng minh được hành lang từ cổng xuyên khán đài.'));
  return items.map((p,i)=>({...p,pin:i+1}));
}

export async function serve(root=ROOT) {
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm'};
  const server=http.createServer((req,res)=>{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
    const file=path.resolve(root,rel);
    if(!file.startsWith(path.resolve(root)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {origin:'http://127.0.0.1:'+server.address().port,port:server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}

export async function renderPackage(out) {
  fs.mkdirSync(out,{recursive:true});
  const scratch=path.join(out,'tmp');fs.mkdirSync(scratch,{recursive:true});process.env.TMPDIR=scratch;
  const items=inventory(),write=(name,value)=>fs.writeFileSync(path.join(out,name),typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
  write('hang_muc.json',{schema:1,stage:'B1',approval:'pending',field:FIELD,pitch:PITCH,items,
    options:{a:'Chỉ hai vòng cấm, vòng cầu môn, chấm 11 m, cung và hai khung thành.',b:'Thêm biên sân, đường giữa sân, vòng tròn giữa sân (nét đứt).'}});
  const evidence={started:new Date().toISOString(),platform:process.platform,arch:process.arch,errors:[],consoleErrors:[],httpErrors:[],blockedExternal:[],views:[],
    sourceHashes:Object.fromEntries(['js/lm/svd_lachtray.js','js/lm/lachtray_exterior.js','js/lm/lachtray_materials.js','js/mapdata.js','js/shared/stand_zones.js','js/shared/match4v4/field.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(ROOT,f))).digest('hex')]))};
  let release,browser,host;
  try {
    release=await acquireGpu('LT4V4A0 owner B1 native Metal',20*60*1000);
    const {chromium}=await import(PW_URL);
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':chromium.executablePath()),headless:true,
      args:['--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[]),'--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    host=await serve();
    const context=await browser.newContext({viewport:{width:2400,height:1600},deviceScaleFactor:1,serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(host.origin+'/')||/^(blob|data):/.test(url))return route.continue();
      evidence.blockedExternal.push(new URL(url).origin);return route.abort();
    });
    const page=await context.newPage();page.setDefaultTimeout(120000);
    page.on('pageerror',e=>evidence.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')evidence.consoleErrors.push(m.text().slice(0,300));});
    page.on('response',r=>{if(r.status()>=400)evidence.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
    await page.goto(host.origin+'/index.html?qa=1&qaTier=3&quality=full&server=off&assetsrc=local&traffic=off&perfstatic=1&timefreeze=1&time=13:00&weather=clear&aq=0',{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__hp?.world?.lmProc,{timeout:240000});
    await page.evaluate(async()=>{
      const hp=window.__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.pinQuality(true);hp.setPR(1);
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      for(const el of document.body.children)if(el!==hp.renderer.domElement)el.style.display='none';
      hp.player.group.visible=false;
      await document.fonts.load('700 24px "Be Vietnam Pro"','Sân vận động Lạch Tray · Đội Đỏ · Đội Xanh');await document.fonts.ready;
    });
    evidence.boot=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,diag:__hp.diag()}));
    if(evidence.boot.tier!==3||!/Apple|Metal/i.test(evidence.boot.gpu)||/SwiftShader|software|llvmpipe/i.test(evidence.boot.gpu))throw Error('Native T3 Metal required: '+JSON.stringify(evidence.boot));
    console.log('B1_NATIVE '+JSON.stringify(evidence.boot));

    evidence.access=await page.evaluate(async({FIELD,DUGOUTS,NOTICEBOARD})=>{
      const hp=__hp,{exteriorPlan}=await import('/js/lm/lachtray_exterior.js'),{landOk}=await import('/js/shared/move.js');
      const {gate}=exteriorPlan(),c=Math.cos(FIELD.th),s=Math.sin(FIELD.th),world=(u,d)=>({x:FIELD.x+c*u+s*d,z:FIELD.z-s*u+c*d});
      const free=(x,z)=>{
        const y=hp.world.surfaceY(x,z,2),p={x,y:2,z};hp.world.resolveCollisions(p,.45);hp.world.decks.pushOutBelow(p,.45);
        return landOk(x,z)&&Math.abs(y-2)<.25&&Math.hypot(p.x-x,p.z-z)<.002;
      };
      const straight=[];
      for(let d=85;d>=43;d-=.25){const p=world(0,d);if(!free(p.x,p.z))straight.push({u:0,d,...p});}
      // Independent grid search uses the production world's collision methods,
      // without teleporting across any barrier. Four-neighbour .5 m ground graph.
      const step=.5,u0=-112,d0=-78,nu=449,nd=485,total=nu*nd;
      const states=new Uint8Array(total),parent=new Int32Array(total).fill(-1),queue=new Int32Array(total);
      const local=([x,z])=>({u:c*(x-FIELD.x)-s*(z-FIELD.z),d:s*(x-FIELD.x)+c*(z-FIELD.z)});
      const index=p=>Math.round((p.d-d0)/step)*nu+Math.round((p.u-u0)/step),point=i=>world(u0+i%nu*step,d0+Math.floor(i/nu)*step);
      const start=index(local(gate.centre));let head=0,tail=1;queue[0]=start;states[start]=1;
      const goals=[{id:'bowl',u:0,d:0},{id:'tunnel',u:0,d:46},...DUGOUTS.flatMap(d=>d.seats.map(s=>({...s,id:'seat-'+s.index}))),{...NOTICEBOARD.approach,id:'guide'}];
      const targets=new Set(goals.map(index));
      while(head<tail&&targets.size){const at=queue[head++];targets.delete(at);const x=at%nu,z=Math.floor(at/nu);
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<0||nx>=nu||nz<0||nz>=nd)continue;const n=nz*nu+nx;if(states[n])continue;const p=point(n);states[n]=free(p.x,p.z)?1:2;if(states[n]===1){parent[n]=at;queue[tail++]=n;}}
      }
      const routes=goals.map(g=>{
        const n=index(g);if(states[n]!==1)return {id:g.id,reachable:false};
        const nodes=[];for(let at=n;at>=0;at=parent[at]){nodes.push(point(at));if(at===start)break;}
        nodes.reverse();return {id:g.id,reachable:true,metres:(nodes.length-1)*step,nodes};
      });
      const T=hp.THREE,ray=new T.Raycaster(),a=world(0,48),b=world(0,44),stadiumMeshes=[];
      hp.scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('lmp_svd_lachtray'))stadiumMeshes.push(o);});
      ray.set(new T.Vector3(a.x,2.9,a.z),new T.Vector3(b.x-a.x,0,b.z-a.z).normalize());ray.far=4;
      const hits=ray.intersectObjects(stadiumMeshes,false).map(h=>({mesh:h.object.name,point:h.point.toArray(),distance:h.distance}));
      return {radius:.45,step,visited:head,gate:gate.centre,straightTunnel:{pass:straight.length===0,blocked:straight},routes,tunnelChestRay:hits};
    },{FIELD,DUGOUTS,NOTICEBOARD});
    write('access.json',evidence.access);
    console.log('B1_ACCESS '+JSON.stringify({straightTunnel:evidence.access.straightTunnel.pass,routes:evidence.access.routes.map(({nodes,...r})=>r),tunnelChestRay:evidence.access.tunnelChestRay}));
    const views=[{file:'mat_bang.jpg',u:0,d:37,half:145,title:'MẶT BẰNG 4v4 · LẠCH TRAY',type:'whole'},
      {file:'mat_bang_cabin.jpg',u:0,d:46,half:28,title:'CABIN · CỬA HẦM · BẢNG HƯỚNG DẪN',type:'cabin'},
      {file:'mat_bang_khung_thanh.jpg',u:-PITCH.halfLength+10,d:0,half:35,title:'KHUNG THÀNH · CHẤM 11 MÉT',type:'goal'}];
    for(const v of views){
      const p=toWorld(v.u,v.d);
      await page.evaluate(({x,z,half})=>{__hp.teleport(x,z,0,0,.1);__hp.aerial(x,z,half,550);}, {...p,half:v.half});
      await page.waitForTimeout(1800);
      const result=await page.evaluate(async({v,items,FIELD,PITCH,SLOTS,TUG,PENALTY,DUGOUTS,NOTICEBOARD,EXIT,CAMERAS,access})=>{
        const hp=__hp,T=hp.THREE,camera=hp._aerialCam;
        camera.up.set(-Math.sin(FIELD.th),0,-Math.cos(FIELD.th));camera.lookAt(camera.position.x,0,camera.position.z);
        const shift=(camera.right-camera.left)*265/2400;camera.left+=shift;camera.right+=shift;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
        // Render the real scene through its existing game renderer/composer.
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const old=document.getElementById('b1-overlay');old?.remove();
        for(const el of document.body.children)if(el!==hp.renderer.domElement)el.style.setProperty('display','none','important');
        const hide=document.getElementById('b1-hide-ui')||document.createElement('style');hide.id='b1-hide-ui';hide.textContent='body > :not(canvas):not(script):not(style) { display:none !important }';document.head.append(hide);
        const cv=document.createElement('canvas');cv.id='b1-overlay';cv.width=2400;cv.height=1600;cv.style='position:fixed;inset:0;z-index:2147483647;width:2400px;height:1600px;pointer-events:none';document.body.append(cv);
        const ctx=cv.getContext('2d'),project=(p,y=3)=>{const q=new T.Vector3(p.x,y,p.z).project(camera);return [(q.x+1)*1200,(1-q.y)*800];};
        const world=(u,d)=>({x:FIELD.x+Math.cos(FIELD.th)*u+Math.sin(FIELD.th)*d,z:FIELD.z-Math.sin(FIELD.th)*u+Math.cos(FIELD.th)*d});
        const line=(points,color,width=3,dash=[],close=false)=>{ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();points.forEach((p,i)=>{const q=project(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});if(close)ctx.closePath();ctx.stroke();ctx.restore();};
        const rect=(r,color,width=3,dash=[])=>line(r.corners,color,width,dash,true);
        const label=(text,x,y,color='#18323d',font='700 24px "Be Vietnam Pro", sans-serif')=>{ctx.font=font;ctx.fillStyle=color;ctx.fillText(text,x,y);};
        const circle=(p,r,color,width=3,dash=[],from=0,to=2*Math.PI)=>line(Array.from({length:97},(_,i)=>world(p.u+r*Math.cos(from+(to-from)*i/96),p.d+r*Math.sin(from+(to-from)*i/96))),color,width,dash);
        ctx.fillStyle='rgba(246,249,245,.96)';ctx.fillRect(0,0,2400,118);label(v.title,48,55);label('B1 · ĐỀ XUẤT CHỜ DUYỆT · T3 / METAL · CHỈ LỚP PHỦ ẢNH',48,93,'#56656b','500 23px "Be Vietnam Pro", sans-serif');
        ctx.save();ctx.beginPath();ctx.rect(0,118,1870,1482);ctx.clip();
        for(const s of SLOTS)rect(s,s.slot===0?'#ffb7a8':'#9ed7ff',3,[12,8]);
        // (a) solid white areas/marks/goals; (b) added full markings dashed.
        const full={corners:[world(-PITCH.halfLength,-PITCH.halfWidth),world(PITCH.halfLength,-PITCH.halfWidth),world(PITCH.halfLength,PITCH.halfWidth),world(-PITCH.halfLength,PITCH.halfWidth)]};
        rect(full,'white',3,[12,9]);line([world(0,-PITCH.halfWidth),world(0,PITCH.halfWidth)],'white',3,[12,9]);circle({u:0,d:0},9.15,'white',3,[12,9]);
        for(const p of PENALTY){
          rect(p.area,'white',4);rect(p.goalArea,'white',3);circle(p.mark,.22,'white',5);
          const a=Math.acos(5.5/9.15),from=p.side===-1?-a:Math.PI-a,to=p.side===-1?a:Math.PI+a;circle(p.mark,9.15,'white',3,[],from,to);
          line(p.goal.posts,'white',7);line([p.goal.posts[0],p.goal.net[0],p.goal.net[1],p.goal.posts[1]],'#e8f6fa',3);
          for(let d=-3.66;d<=3.66;d+=.6)line([world(p.goal.u,d),world(p.goal.u+p.side*2,d)],'#c4ebee',1.5);
          for(const w of p.waiting){const q=project(w);ctx.fillStyle=w.team===0?'#f16658':'#51b8ef';ctx.beginPath();ctx.arc(...q,5,0,Math.PI*2);ctx.fill();}
          for(const q of [p.kicker,p.keeper]){const xy=project(q);ctx.fillStyle='#ffec81';ctx.beginPath();ctx.arc(...xy,6,0,Math.PI*2);ctx.fill();}
        }
        for(const t of TUG){rect(t.play,'#ffd872',3);line([t.rope.a,t.rope.b],'#ffe3a5',7);for(const l of t.lines)line([l.a,l.b],'#ffd872',3);const q=project(t.marker);ctx.fillStyle='#ef5947';ctx.fillRect(q[0]-5,q[1]-8,10,16);
          for(const s of t.teams.flat()){const q=project(s);ctx.fillStyle=s.team===0?'#f35b4b':'#3bb4f2';ctx.beginPath();ctx.arc(...q,6,0,Math.PI*2);ctx.fill();}}
        for(const d of DUGOUTS)for(const s of d.seats){const r={corners:[[-.39,-.3],[.39,-.3],[.39,.3],[-.39,.3]].map(([u,z])=>world(s.u+u,s.d+z))};const q=r.corners.map(p=>project(p,3.6));ctx.fillStyle=s.team===0?'#ff473c':'#159eea';ctx.beginPath();q.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();}
        const board={corners:[[-1.6,-.125],[1.6,-.125],[1.6,.125],[-1.6,.125]].map(([u,d])=>world(NOTICEBOARD.u+u,NOTICEBOARD.d+d))};rect(board,'#ffe100',10);
        const tunnel=world(0,46),a=project(world(-2.5,46)),b=project(world(2.5,46));line([world(-2.5,46),world(2.5,46)],'#ffed77',5);label('Cửa hầm 5 m',(a[0]+b[0])/2-68,a[1]-18,'#fff1a6','700 20px "Be Vietnam Pro", sans-serif');
        for(const p of EXIT){const q=project(p);label('↗',q[0],q[1],'#c0ffca','700 32px sans-serif');}
        for(const cam of CAMERAS)for(const a of [cam.tug,cam.penalty.behind,cam.penalty.side]){const q=project(a.eye);ctx.fillStyle='#de9dff';ctx.fillRect(q[0]-8,q[1]-6,16,12);line([a.eye,a.target],'#de9dff',2,[5,7]);}
        if(v.type==='whole'){
          const route=access.routes.find(r=>r.id==='bowl');if(route?.reachable)line(route.nodes,'#7fffe2',3,[6,4]);
          const q=project(world(0,64));label('×',q[0]-12,q[1]+10,'#fff4a5','700 40px sans-serif');
        }
        const keyIds=v.type==='whole'?['cabin-0','cabin-1','guide','tug-0','tug-1','goal-0','goal-1','camera-0-tug','main-gate']:
          v.type==='cabin'?['cabin-0','cabin-1','seat-0','seat-4','guide','exit-0','exit-1']:['goal-0','area-0','mark-0','penalty-0-kicker','camera-0-penalty-behind'];
        for(const item of items.filter(p=>keyIds.includes(p.id))){const q=project(item,5);if(q[0]<20||q[0]>1845||q[1]<130||q[1]>1550)continue;
          const goalOffsets={'goal-0':[-42,0],'area-0':[45,-180],'mark-0':[0,-58],'penalty-0-kicker':[0,42],'camera-0-penalty-behind':[0,-55]};
          const delta=(v.type==='goal'&&goalOffsets[item.id])|| (item.id.startsWith('cabin-')?[0,-40]:item.id==='camera-0-tug'?[-45,38]:item.id==='guide'?[24,-22]:[0,0]),pin=[q[0]+delta[0],q[1]+delta[1]];
          if(delta.some(Boolean)){ctx.strokeStyle='#f8fbf8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...q);ctx.lineTo(...pin);ctx.stroke();}
          ctx.fillStyle='#f8fbf8';ctx.strokeStyle='#1a3942';ctx.lineWidth=2;ctx.beginPath();ctx.arc(pin[0],pin[1],18,0,Math.PI*2);ctx.fill();ctx.stroke();label(String(item.pin),pin[0]-String(item.pin).length*6,pin[1]+7);}
        ctx.restore();
        // The owner legend is HTML/canvas text, never SVG text elements.
        ctx.fillStyle='rgba(246,249,245,.96)';ctx.fillRect(1870,118,530,1482);
        let y=165;label('HẠNG MỤC ĐÁNH SỐ',1900,y);y+=45;
        for(const item of items.filter(p=>keyIds.includes(p.id))){label(item.pin+'. '+item.vi,1900,y,'#18323d','600 21px "Be Vietnam Pro", sans-serif');y+=37;}
        y+=28;for(const text of ['Đỏ / xanh: ghế và vị trí đội','Vàng: bảng hướng dẫn / Kéo Co','Tím: máy quay dự kiến','(a) Nét liền: hai vòng cấm,','cầu môn, chấm 11 m, cung, lưới','(b) Thêm nét đứt: biên sân,','giữa sân và vòng tròn giữa sân']){label(text,1900,y,'#435d63','500 20px "Be Vietnam Pro", sans-serif');y+=33;}
        y+=28;for(const text of ['Sân đo: 101,92 × 66,38 m','Khung: 7,32 × 2,44 m','Lưới: sâu 2,00 m','Vòng cấm: 16,50 × 40,32 m','Dây Kéo Co: 16 m','Vạch thắng: cách tâm 2 m','Ghế đầu: gần hầm, đội trưởng']){label(text,1900,y,'#435d63','500 20px "Be Vietnam Pro", sans-serif');y+=33;}
        y+=28;label(access.straightTunnel.pass?'Lối hầm: thông trên trục cổng':'Lối hầm: trục cổng bị khán đài chặn',1900,y,'#a24428','600 17px "Be Vietnam Pro", sans-serif');
        const scaleU=v.u-(v.type==='whole'?52:15),q=project(world(scaleU,v.d+v.half*.8)),q2=project(world(scaleU+10,v.d+v.half*.8));line([world(scaleU,v.d+v.half*.8),world(scaleU+10,v.d+v.half*.8)],'#fff',6);label('10 m',q[0],q[1]-12,'#fff');
        return {width:hp.renderer.domElement.width,height:hp.renderer.domElement.height,orthographic:camera.isOrthographicCamera,tier:hp.tier,gpu:hp.gpu,fullMarkings:'dashed',penaltyMarkings:'solid',scaleBarPixels:Math.abs(q2[0]-q[0])};
      },{v,items,FIELD,PITCH,SLOTS,TUG,PENALTY,DUGOUTS,NOTICEBOARD,EXIT,CAMERAS,access:evidence.access});
      await page.screenshot({path:path.join(out,v.file),type:'jpeg',quality:94});evidence.views.push({...v,...result});
      await page.evaluate(()=>document.getElementById('b1-overlay')?.remove());console.log('B1_IMAGE '+v.file);
    }
    write('tom_tat.txt',[
      'B1 · Mặt bằng 4v4 SVĐ Lạch Tray · Đề xuất chờ chủ sân duyệt.',
      'Ảnh trực giao từ game T3 / Metal; lớp phủ chỉ trong gói duyệt.',
      'Mặt sân đo 101,92 × 66,38 m; hai nửa sân, tối đa hai trận.',
      'Ghế 1 gần cửa hầm nhất là đội trưởng; bảng vàng bên phải hầm.',
      '(a) Chỉ hai vòng cấm, vòng cầu môn, chấm 11 m, cung và khung thành.',
      '(b) Thêm biên sân, giữa sân và vòng tròn giữa sân (nét đứt).',
      '1. Chủ sân chọn cabin u −23 là Đỏ, cabin u +23 là Xanh như đề xuất?',
      '2. Bảng hướng dẫn đặt bên phải hầm (u +7) hay chuyển sang trái?',
      '3. Chủ sân chọn vạch sân phương án (a) hay (b)?',
      '4. Chủ sân đồng ý đặt Kéo Co trên cả hai nửa sân?',
      'Lối hầm thẳng từ cổng bị khán đài W chặn; xem access.json và báo cáo.',
      'Chưa duyệt B1; chưa dựng khung, vạch, ghế màu hay bảng vào game.'
    ].join('\n')+'\n');
    if(evidence.errors.length)throw Error('Game page errors: '+evidence.errors.join('; '));
    evidence.complete=true;
  } finally {
    evidence.finished=new Date().toISOString();write('capture.json',evidence);
    try{await browser?.close();}finally{await host?.close();release?.();}
  }
  return evidence;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const out=path.resolve(option(process.argv.slice(2),'--out','/Users/macstudio/hp-world-work/jobs-out/LT4V4A0/owner/B1'));
  await renderPackage(out);
}
