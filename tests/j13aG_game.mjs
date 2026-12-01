// J13aG real-game visual proof. Requires the box's lite assets and installed Chromium/Playwright.
// node tests/j13aG_game.mjs --profile portrait|landscape|pc [--out /work/evidence/j13aG]
// QA effect playback uses a legal engine-validated sequence; it does not submit authority moves.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {newGame,play} from '../js/shared/xiangqi.js';
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1];};
const root=fileURLToPath(new URL('../',import.meta.url)),out=arg('out','/work/evidence/j13aG'),profile=arg('profile','portrait');
const profiles={portrait:{width:390,height:844,dpr:3,touch:true,table:'chess-opera',hour:12},landscape:{width:844,height:390,dpr:3,touch:true,table:'chess-opera',hour:12},pc:{width:1280,height:720,dpr:1,touch:false,table:'chess-lake',hour:21}};
const config=profiles[profile],directoryOnly=process.argv.includes('--directory-only');assert.ok(config,'unknown profile');
const sequence=[[64,1],[0,1],[70,7],[8,7],[56,47],[19,22],[87,71],[22,58],[47,38],[25,43],[38,29]];
let engine=newGame();const captures={red:0,black:0};
for(const [from,to]of sequence){if(engine.board[to])captures[engine.turn]++;engine=play(engine,from,to,engine.ply+1);}assert.deepEqual(captures,{red:3,black:3});play(engine,58,62,engine.ply+1);
fs.mkdirSync(path.join(out,'shots'),{recursive:true});
const summary={profile,config,sequence:directoryOnly?[]:sequence,captures:directoryOnly?null:captures,playback:directoryOnly?'Directory only; no board moves.':'QA FX for an engine-validated legal sequence; authority remains at the opening position.',phase:'launch',checks:[],shots:[],pageerrors:[],consoleErrors:[],requestFailures:[],httpErrors:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,profile+(directoryOnly?'-directory':'')+'-summary.json'),JSON.stringify(summary,null,2)+'\n');
const phase=name=>{summary.phase=name;save();console.log(profile+': '+name);};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),filename=path.resolve(root,'.'+pathname);
  if(!filename.startsWith(root)){res.writeHead(403).end();return;}
  fs.stat(filename,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(filename).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio','--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-address=127.0.0.1','--remote-debugging-port=9222'],timeout:180000});
const watchdog=setTimeout(()=>{summary.error='20 minute watchdog';save();void browser.close();process.exitCode=3;},20*60*1000);
try{
  const context=await browser.newContext({viewport:{width:config.width,height:config.height},deviceScaleFactor:config.dpr,hasTouch:config.touch,isMobile:config.touch,serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(300000);
  page.on('pageerror',e=>summary.pageerrors.push(e.message));page.on('console',m=>{if(m.type()==='error')summary.consoleErrors.push(m.text().slice(0,600));});
  page.on('requestfailed',r=>{const error=r.failure()?.errorText;if(!/ERR_ABORTED/.test(error||''))summary.requestFailures.push({url:r.url(),error});});
  page.on('response',r=>{if(r.status()>=400)summary.httpErrors.push({url:r.url(),status:r.status()});});
  const frames=async(n=2)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},n);
  const shot=async name=>{phase('shot '+name);const file='shots/'+profile+'-'+name+'.png';assert.equal(await page.getByRole('button',{name:'Vẫn chơi màn hình dọc',exact:true}).isVisible(),false,'orientation sheet must be dismissed');await frames();await page.screenshot({path:path.join(out,file),timeout:300000});summary.shots.push(file);save();};
  phase('load');await page.goto(origin+`/index.html?quality=lite&qa=1&qaTier=1&aq=0&labels=0&time=${config.hour}&timefreeze=1`,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
  phase('enter');await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const s=document.getElementById('mpSolo');if(s&&!s.disabled&&!s.classList.contains('hidden')&&getComputedStyle(s).display!=='none')s.click();else document.getElementById('startBtn').click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  const portraitChoice=page.getByRole('button',{name:'Vẫn chơi màn hình dọc',exact:true});
  if(await portraitChoice.isVisible())await portraitChoice.click();
  await page.waitForFunction(()=>window.__hp?.board3d);
  summary.device=await page.evaluate(()=>{__hp.pinQuality(true);return {tier:__hp.tier,gpu:__hp.gpu,dpr:devicePixelRatio,rendererRatio:__hp.renderer.getPixelRatio()};});
  if(!directoryOnly){
  phase('sit');summary.sit=await page.evaluate(async table=>__hp.board3d.sit(table),config.table);assert.equal(summary.sit.state,'choosing');
  await page.evaluate(()=>document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click());
  await page.waitForFunction(()=>__hp.board3d.state().phase==='playing');await frames(3);
  phase('six captures');summary.playbackIds=await page.evaluate(sequence=>{
    const api=__hp.board3d,pieces=new Map(api.state().snapshot.pieces.map(p=>[p.cell,{...p}])),log=[];
    for(const [from,to]of sequence){const mover=pieces.get(from),victim=pieces.get(to);api.fx(victim?'capture':'move',{from,to,pieceId:mover.id,capture:victim?{pieceId:victim.id,cell:to}:null});api.freezeFx(901);pieces.delete(from);pieces.set(to,{...mover,cell:to});log.push({from,to,mover:mover.id,victim:victim?.id||null});}
    window.__j13agPieces=[...pieces.values()];return log;
  },sequence);await frames(3);
  summary.rows=await page.evaluate(()=>{
    const root=__hp.scene.getObjectByName('board3d_session'),body=root.getObjectByName('xq-bodies'),mat=new __hp.THREE.Matrix4(),rows=[];
    for(let i=0;i<body.count;i++){body.getMatrixAt(i,mat);if(Math.abs(Math.abs(mat.elements[14])-.44)<1e-5)rows.push({slot:i,x:mat.elements[12],y:mat.elements[13],z:mat.elements[14],clearanceMm:(Math.abs(mat.elements[14])-.36-2*.034)*1000});}
    return rows;
  });assert.equal(summary.rows.filter(p=>p.z>0).length,3);assert.equal(summary.rows.filter(p=>p.z<0).length,3);assert.ok(summary.rows.every(p=>p.clearanceMm>=6));
  await shot('captures');
  phase('Việt');await page.getByRole('button',{name:'Hán · Việt',exact:true}).click();await frames(2);
  summary.labelMode=await page.evaluate(()=>localStorage.getItem('hp3d.chess.labels.v1'));assert.equal(summary.labelMode,'viet');
  await shot('viet');
  phase('dust');await page.evaluate(()=>{
    const api=__hp.board3d,m=window.__j13agPieces.find(p=>p.cell===58),v=window.__j13agPieces.find(p=>p.cell===62);api.fx('capture',{pieceId:m.id,from:m.cell,to:v.cell,capture:{pieceId:v.id,cell:v.cell}});api.freezeFx(450);
  });await frames();summary.dust=await page.evaluate(()=>{const dust=__hp.scene.getObjectByName('board3d_fx').children.find(o=>o.instanceMatrix?.count===16),matrix=new __hp.THREE.Matrix4(),particles=[];for(let i=0;i<dust.count;i++){dust.getMatrixAt(i,matrix);particles.push([matrix.elements[12],matrix.elements[13],matrix.elements[14]]);}return {atMs:450,from:58,to:62,count:dust.count,visible:dust.visible,opacity:dust.material.opacity,particles};});assert.equal(summary.dust.visible,true);assert.equal(summary.dust.opacity,.640625);await shot('dust');
  if(process.argv.includes('--dust-pixels')){
    phase('dust pixel proof');const clip=await page.evaluate(()=>{const dust=__hp.scene.getObjectByName('board3d_fx').children.find(o=>o.instanceMatrix?.count===16),m=new __hp.THREE.Matrix4(),v=new __hp.THREE.Vector3(),points=[];for(let i=0;i<dust.count;i++){dust.getMatrixAt(i,m);v.setFromMatrixPosition(m).applyMatrix4(dust.matrixWorld).project(__hp.camera);points.push({x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2});}const x=Math.max(0,Math.floor(Math.min(...points.map(p=>p.x))-12)),y=Math.max(0,Math.floor(Math.min(...points.map(p=>p.y))-12));return {x,y,width:Math.min(innerWidth-x,Math.ceil(Math.max(...points.map(p=>p.x))+12-x)),height:Math.min(innerHeight-y,Math.ceil(Math.max(...points.map(p=>p.y))+12-y))};});
    const withDust=await page.screenshot({clip,path:path.join(out,'shots/'+profile+'-dust-detail.png')});
    await page.evaluate(()=>__hp.scene.getObjectByName('board3d_fx').children.find(o=>o.instanceMatrix?.count===16).layers.set(31));await frames();
    const withoutDust=await page.screenshot({clip,path:path.join(out,'shots/'+profile+'-dust-hidden-detail.png')});
    await page.evaluate(()=>__hp.scene.getObjectByName('board3d_fx').children.find(o=>o.instanceMatrix?.count===16).layers.set(0));
    summary.dustPixels=await page.evaluate(async({a,b})=>{const images=await Promise.all([a,b].map(async data=>{const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return {width:c.width,height:c.height,data:ctx.getImageData(0,0,c.width,c.height).data};}));let changed=0,maxDelta=0;for(let i=0;i<images[0].data.length;i+=4){const d=Math.max(...[0,1,2].map(k=>Math.abs(images[0].data[i+k]-images[1].data[i+k])));if(d>2)changed++;maxDelta=Math.max(d,maxDelta);}return {width:images[0].width,height:images[0].height,changed,maxDelta};},{a:withDust.toString('base64'),b:withoutDust.toString('base64')});summary.dustPixels.clip=clip;save();assert.ok(summary.dustPixels.changed>=20,'dust must change rendered pixels outside the disc');
  }
  if(profile==='landscape'){
    phase('options');await page.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();
    summary.options=await page.evaluate(()=>{const sheet=document.querySelector('.b3-options');sheet.scrollTop=sheet.scrollHeight;const button=sheet.querySelector('.b3-sheet-actions button'),s=sheet.getBoundingClientRect(),b=button.getBoundingClientRect();return {top:s.top,bottom:s.bottom,height:s.height,maxHeight:getComputedStyle(sheet).maxHeight,scrollTop:sheet.scrollTop,scrollHeight:sheet.scrollHeight,clientHeight:sheet.clientHeight,resign:{top:b.top,bottom:b.bottom,visible:b.top>=s.top&&b.bottom<=s.bottom,text:button.textContent,disabled:button.disabled}};});
    assert.equal(summary.options.top,12);assert.equal(summary.options.maxHeight,'366px');assert.ok(summary.options.resign.visible);assert.equal(summary.options.resign.disabled,false);await shot('options-bottom');
  }
  }
  if(profile!=='landscape'||directoryOnly){
    phase('directory');await page.evaluate(async()=>{__hp.board3d.stand();const {openPhone}=await import('/js/phone/registry.js');openPhone('activities',{activity:'ban-co'});});await page.waitForSelector('.a4-board-row');
    const full=page.getByRole('button',{name:'Đầy',exact:true});if(await full.isVisible())await full.click();
    await page.locator('.a4-board-row').first().scrollIntoViewIfNeeded();await frames();
    summary.directory=await page.evaluate(()=>[...document.querySelectorAll('.a4-board-row')].map(row=>{const n=row.querySelector('strong'),sub=row.querySelector('small'),b=row.querySelector('button'),r=b.getBoundingClientRect(),d=row.querySelector('.a4-board-distance');return {name:n.textContent,nameHeight:n.getBoundingClientRect().height,nameLineHeight:parseFloat(getComputedStyle(n).lineHeight),nowrap:getComputedStyle(n).whiteSpace,subHeight:sub.getBoundingClientRect().height,subLineHeight:parseFloat(getComputedStyle(sub).lineHeight),button:{width:r.width,height:r.height,visible:r.top>=0&&r.bottom<=innerHeight,label:b.getAttribute('aria-label'),foreground:getComputedStyle(b).color,background:getComputedStyle(b).backgroundColor},distance:{weight:getComputedStyle(d).fontWeight,size:getComputedStyle(d).fontSize}};}));
    for(const row of summary.directory){assert.equal(row.nowrap,'nowrap');assert.ok(row.nameHeight<=row.nameLineHeight+.1);assert.ok(row.subHeight<=row.subLineHeight+.1);assert.equal(row.button.width,44);assert.equal(row.button.height,32);assert.ok(row.button.visible);assert.equal(row.button.label,'Chỉ đường tới '+row.name);}
    await shot('directory');
  }
  phase('check network');summary.assetFetch=await page.evaluate(()=>{const last=new Map();for(const e of __hp.assetFetchLog?.()||[])if(e.url)last.set(e.url,e);return {urls:last.size,failed:[...last.values()].filter(e=>e.error)};});
  assert.deepEqual(summary.pageerrors,[]);assert.deepEqual(summary.consoleErrors,[]);assert.deepEqual(summary.requestFailures,[]);assert.deepEqual(summary.httpErrors,[]);assert.deepEqual(summary.assetFetch.failed,[]);summary.pass=true;phase('done');
}catch(error){summary.error=error.stack;process.exitCode=1;save();console.error(error);}finally{clearTimeout(watchdog);save();await browser.close();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({profile,pass:summary.pass,phase:summary.phase,shots:summary.shots,error:summary.error}));
