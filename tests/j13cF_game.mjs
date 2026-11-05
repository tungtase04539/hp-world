// CPU Chromium functional/visual proof; never a performance benchmark.
// --base <commit> serves that revision's act3d/CSS without changing the checkout.
// J13cF: --profile portrait|landscape|pc [--only lake|opera] [--tier 1|3]
// A valid 13-ply sequence captures exactly three each, including the dark Queen.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import * as chess from '../js/shared/chess_rules.js';
import {probeChessPNG} from './fixtures/j13cF_pixels.mjs';
import {probeChessAO} from './fixtures/j13cF_ao.mjs';
import {cropPNG} from './fixtures/j13cF_png.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const gpu=process.argv.includes('--gpu');
const root=path.resolve(arg('root','.')),out=arg('out','/work/evidence/j13cF'),profile=arg('profile','pc'),base=arg('base',''),only=arg('only','');
const profiles={portrait:{width:390,height:844,dpr:3,touch:true},landscape:{width:844,height:390,dpr:3,touch:true},pc:{width:1280,height:720,dpr:1,touch:false}};
const config=profiles[profile],tier=+arg('tier',profile==='pc'?'3':'1');assert.ok(config);
const prefix=(base?'base-':'')+profile+'-t'+tier,summary={base:base||null,profile,config,tier,phase:'launch',shots:[],cases:[],pageerrors:[],errors:[],requests:[],assetRemaps:[],sourceHashes:{},pass:false,passMeaning:'functional and body/rim diagnostics; strict whole-mask gate is j13cF_acceptance.mjs',contrastChecks:[]};
fs.mkdirSync(path.join(out,'shots'),{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,prefix+'-summary.json'),JSON.stringify(summary,null,2)+'\n');
const phase=s=>{summary.phase=s;save();console.log(prefix+': '+s);};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg','.ico':'image/x-icon'};
const oldFiles=new Map();
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1),file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(base&&(/^(js\/act3d\/|css\/ui3\/board3d.css$)/.test(rel))){
    try{if(!oldFiles.has(rel))oldFiles.set(rel,execFileSync('git',['show',base+':'+rel],{cwd:root,maxBuffer:2e6}));res.writeHead(200,{'Content-Type':mime[path.extname(file)]});summary.sourceHashes[rel]=createHash('sha256').update(oldFiles.get(rel)).digest('hex');res.end(oldFiles.get(rel));}catch{res.writeHead(404).end();}return;
  }
  // The box only ships lite GLBs/audio/horizon. TIER3 still uses its real geometry, shadows
  // and post pipeline. Explicit, logged server substitution is QA-only.
  let served=file;
  if(!gpu&&tier>=2&&rel.startsWith('assets/')){
    const lite=path.resolve(root,rel.replace(/^assets\//,'assets_lite/'));
    if(fs.existsSync(lite)){served=lite;if(!summary.assetRemaps.includes(rel))summary.assetRemaps.push(rel);}
  }
  fs.stat(served,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(served)]||'application/octet-stream','Cache-Control':'no-store'});if(/^(js\/act3d\/|css\/ui3\/board3d.css$)/.test(rel)){const data=fs.readFileSync(served);summary.sourceHashes[rel]=createHash('sha256').update(data).digest('hex');res.end(data);}else fs.createReadStream(served).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
function chessSequence(){
  const pos=chess.fromFEN(chess.START_FEN),moves=[],captured=[0,0];let seed=313;
  for(let ply=0;ply<160;ply++){
    const legal=chess.legalMoves(pos).filter(m=>!chess.promotion(m)&&!(m&chess.CASTLE)&&!(m&chess.EP));if(!legal.length)break;
    const captures=legal.filter(m=>m&chess.CAPTURE);seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const m=(captures.length?captures:legal)[seed%(captures.length||legal.length)];
    if(m&chess.CAPTURE)captured[pos.side===1?0:1]++;moves.push([chess.moveFrom(m),chess.moveTo(m)]);chess.make(pos,m);
    if(captured.every(n=>n>=3))return moves;
  }throw new Error('No capture fixture');
}
const sequences={chess:chessSequence()};summary.sequences=sequences;
let hostGame;
if(gpu){
  assert.equal(process.env.HPW_GPU,'dgpu');assert.equal(process.env.HPW_GPU_SLOTS,'1');
  const {openGame}=await import('../tools/qa/launch.mjs');
  hostGame=await openGame({port:server.address().port,quality:tier>=2?'full':'lite',viewport:{width:config.width,height:config.height},mobile:config.touch,deviceScaleFactor:config.dpr,blockServiceWorkers:true,
    extra:`&qaTier=${tier}&time=21&timefreeze=1&weather=clear&server=off`,initialStorage:{'hp3d.chess.labels.v1':'viet','hp3d.coach.enabled':'false'}});
}
const {chromium}=gpu?{}:await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const browser=gpu?hostGame.br:await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio','--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding'],timeout:180000});
const watchdog=setTimeout(()=>{summary.error='30 minute watchdog';save();void browser.close();process.exitCode=3;},30*60*1000);
try{
  if(gpu){assert.match(hostGame.gpu,/RTX 4060/);assert.equal(hostGame.tier,tier);const cdp=await browser.newBrowserCDPSession();summary.pids=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(p=>({id:p.id,type:p.type}));await cdp.detach();}
  const context=gpu?hostGame.ctx:await browser.newContext({viewport:{width:config.width,height:config.height},deviceScaleFactor:config.dpr,hasTouch:config.touch,isMobile:config.touch,serviceWorkers:'block'}),page=gpu?hostGame.pg:await context.newPage();page.setDefaultTimeout(300000);
  page.on('pageerror',e=>summary.pageerrors.push(e.message));page.on('console',m=>{if(m.type()==='error')summary.errors.push(m.text().slice(0,800));});
  page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))summary.requests.push({url:r.url(),error:r.failure()?.errorText});});
  page.on('response',r=>{if(r.status()>=400)summary.requests.push({url:r.url(),status:r.status()});});
  await context.addInitScript(()=>{localStorage.setItem('hp3d.chess.labels.v1','viet');localStorage.setItem('hp.audio.v1',JSON.stringify({muted:true,master:0,music:0,sfx:0,ambience:0}));});
  const frames=async(n=2)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},n);
  const shot=async name=>{const file='shots/'+prefix+'-'+name+'.png';const png=await page.screenshot({path:path.join(out,file),type:'png',timeout:300000});summary.shots.push(file);save();return {file,png};};
  if(!gpu){
  phase('load');await page.goto(origin+`/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&weather=clear&hlod=0&time=21&timefreeze=1`,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
  phase('enter');await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else document.getElementById('startBtn').click();});
  }
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'));
  const portraitChoice=page.getByRole('button',{name:'Vẫn chơi màn hình dọc',exact:true});if(await portraitChoice.isVisible())await portraitChoice.click();
  await page.waitForFunction(()=>window.__hp?.board3d);summary.device=await page.evaluate(()=>{__hp.pinQuality(true);return {tier:__hp.tier,gpu:__hp.gpu,dpr:devicePixelRatio,rendererRatio:__hp.renderer.getPixelRatio(),post:!!__hp.post.scenePass};});save();
  if(gpu){summary.host=true;console.log(JSON.stringify(summary.device));await page.evaluate(()=>{document.querySelector('[data-coach="resident.later"]')?.click();document.getElementById('rotateDismiss')?.click();});}
  if(gpu)await page.waitForTimeout(10000);
  for(const table of ['opera','lake']) {
    if(only && table!==only)continue;
    phase('chess-'+table+'-night');
    await page.evaluate(async table=>{__hp.board3d.stand();__hp.setTime(21/24);await __hp.board3d.sit('chess-'+table,{game:'chess'});},table);
    await page.evaluate(()=>document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click());
    await page.waitForFunction(()=>__hp.board3d.state().phase==='playing');await frames(3);
    if(gpu)await page.waitForTimeout(2500);
    const entry={table,probes:[],captured:[]};summary.cases.push(entry);save();
    if(gpu){entry.stats=await page.evaluate(()=>__hp.board3d.stats());entry.hud=await page.evaluate(()=>{
      const rows=[];for(const node of document.querySelectorAll('.board3d-hud .b3-player,.board3d-hud .b3-status')){
        const r=node.getBoundingClientRect();rows.push({className:node.className,text:node.textContent,visible:node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),x:r.x,y:r.y,width:r.width,height:r.height,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,scrollHeight:node.scrollHeight,clientHeight:node.clientHeight});
      }return rows;
    });}
    async function probe(name){
      phase(table+' '+name);await frames(3);if(gpu)await page.waitForTimeout(1200);const {file,png}=await shot(table+'-'+name);
      const measured=await page.evaluate(probeChessPNG,png.toString('base64'));
      if(gpu){const {probeChessDetail}=await import('../tools/qa/act1_chess_metrics.mjs');measured.detail=await page.evaluate(probeChessDetail,png.toString('base64'));}
      let stored=file,crop=null;
      if(name!=='initial'){
        const bounds=measured.pieces.map(p=>p.bounds),left=Math.floor(Math.min(...bounds.map(b=>b.minX))-8),top=Math.floor(Math.min(...bounds.map(b=>b.minY))-8),right=Math.ceil(Math.max(...bounds.map(b=>b.maxX))+8),bottom=Math.ceil(Math.max(...bounds.map(b=>b.maxY))+8);
        crop={x:left*config.dpr,y:top*config.dpr,width:(right-left)*config.dpr,height:(bottom-top)*config.dpr};stored=file.replace('.png','-crop.png');fs.writeFileSync(path.join(out,stored),cropPNG(png,crop));fs.unlinkSync(path.join(out,file));summary.shots[summary.shots.indexOf(file)]=stored;
      }
      entry.probes.push({name,file:stored,crop,...measured});save();
      console.log(JSON.stringify({table,name,pieces:measured.pieces.map(p=>({kind:p.kind,cell:p.cell,square:p.square,side:p.side,body:p.body?.rgb,all:p.silhouette?.contrast,core:p.body?.contrast,rim:p.rim?.contrast}))}));
    }
    await probe('initial');
    const playback=await page.evaluate(sequence=>{
      const api=__hp.board3d,pieces=new Map(api.state().snapshot.pieces.map(p=>[p.cell,{...p}])),log=[];
      for(const [from,to]of sequence){const mover=pieces.get(from),victim=pieces.get(to);if(!mover)throw new Error('Missing mover');api.fx(victim?'capture':'move',{from,to,pieceId:mover.id,capture:victim?{pieceId:victim.id,cell:to}:null});api.freezeFx(901);pieces.delete(from);pieces.set(to,{...mover,cell:to});log.push({from,to,mover:mover.id,victim:victim?.id||null});}return log;
    },sequences.chess);await frames(3);entry.playback=playback;
    entry.captureShot=(await shot(table+'-captures')).file;
    if(gpu){await page.evaluate(()=>__hp.setTime(10/24));await frames(4);entry.captureDayShot=(await shot(table+'-captures-day')).file;await page.evaluate(()=>__hp.setTime(21/24));await frames(4);}
    entry.captured=await page.evaluate(()=>{
      const T=__hp.THREE,group=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),board=group.parent,m=new T.Matrix4(),v=new T.Vector3(),ray=new T.Raycaster(),ndc=new T.Vector2(),world=new T.Vector3(),rows=[];
      const plane=new T.Plane(new T.Vector3(0,1,0),-board.parent.position.y);
      board.updateMatrixWorld(true);
      for(const mesh of group.children.filter(m=>m.isInstancedMesh&&/^[pnbrqk]$/.test(m.name)))for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);if(Math.abs(m.determinant())<1e-9||Math.abs(m.elements[14])<.32)continue;
        const row={kind:mesh.name,instance:i,centre:m.elements.slice(12,15),outsideFrame:0,outsideSlab:0,minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,maxSlabX:0,maxSlabZ:0};
        const pos=mesh.geometry.attributes.position;
        for(let j=0;j<pos.count;j++){
          v.fromBufferAttribute(pos,j).applyMatrix4(m).applyMatrix4(mesh.matrixWorld).project(__hp.camera);
          const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;row.minX=Math.min(row.minX,x);row.maxX=Math.max(row.maxX,x);row.minY=Math.min(row.minY,y);row.maxY=Math.max(row.maxY,y);
          if(Math.abs(v.x)>1||Math.abs(v.y)>1)row.outsideFrame++;
          ndc.set(v.x,v.y);ray.setFromCamera(ndc,__hp.camera);ray.ray.intersectPlane(plane,world);board.worldToLocal(world);
          row.maxSlabX=Math.max(row.maxSlabX,Math.abs(world.x));row.maxSlabZ=Math.max(row.maxSlabZ,Math.abs(world.z));
          if(Math.abs(world.x)>.6||Math.abs(world.z)>.475)row.outsideSlab++;
        }rows.push(row);
      }
      return {rows,aoStrength:__hp.post.AO.persp.strength,camera:__hp.board3d.state().camera};
    });save();
    // Identical sample cells in the two colour variants. All six types occur on
    // each square colour; swap the sides in a second pair to measure body separation.
    for(const square of ['dark','light'])for(const side of ['dark','light']){
      let fen=square==='dark'?'8/8/8/8/1r1q1k2/2p1n1b1/8/7K':'8/8/8/8/2r1q1k1/1p1n1b2/8/7K';
      if(side==='light')fen=fen.replace(/[a-zA-Z]/g,c=>c===c.toLowerCase()?c.toUpperCase():c.toLowerCase());
      await page.evaluate(async fen=>__hp.board3d.loadPosition({fen:fen+' w - - 0 1'}),fen);await probe(side+'-on-'+square);
    }
    for(const probe of entry.probes){
      for(const piece of probe.pieces.filter(p=>p.side==='dark'&&(probe.name==='initial'||probe.name.startsWith('dark-on-')))){
        const measured=piece.square==='dark'?piece.rim?.contrast:piece.silhouette?.contrast,minimum=piece.square==='dark'?3:2;
        summary.contrastChecks.push({table,probe:probe.name,kind:piece.kind,cell:piece.cell,square:piece.square,region:piece.square==='dark'?'grazing rim':'whole silhouette',measured,minimum,pass:Number.isFinite(measured)&&measured>=minimum});
      }
    }
    for(const square of ['dark','light']){
      const dark=entry.probes.find(p=>p.name==='dark-on-'+square).pieces.filter(p=>p.side==='dark'),light=entry.probes.find(p=>p.name==='light-on-'+square).pieces.filter(p=>p.side==='light');
      assert.equal(dark.length,6);assert.equal(light.length,6);
      for(const piece of dark){
        const peer=light.find(p=>p.cell===piece.cell&&p.kind===piece.kind),ratio=(peer.body.luminance+.05)/(piece.body.luminance+.05);
        summary.contrastChecks.push({table,probe:'side separation '+square,kind:piece.kind,cell:piece.cell,region:'facing body',measured:ratio,luminanceRatio:peer.body.luminance/piece.body.luminance,minimum:2,pass:ratio>=2});
      }
    }
    save();
    if(tier>=2){
      phase(table+' AO crops');await page.evaluate(async()=>__hp.board3d.loadPosition({fen:'4k3/8/8/8/3P4/2P5/8/4K3 w - - 0 1'}));
      entry.ao=[];const images=[];
      const lease=await page.evaluate(()=>__hp.post.AO.persp.strength);
      const strengths=gpu?[0,lease,lease]:[0,.72*.6,.72*.45];
      for(const [ai,strength] of strengths.entries()){
        await page.evaluate(s=>{__hp.post.AO.persp.strength=s;},strength);await frames(3);
        const {file,png}=await shot(table+'-ao-'+(gpu?['off','lease','repeat'][ai]:(strength===0?'off':strength===.72*.6?'before':'after')));entry.ao.push({strength,file});images.push(png.toString('base64'));save();
      }
      entry.aoProof=await page.evaluate(probeChessAO,gpu?{images}:images);
      if(gpu){entry.aoProof.strengths=strengths;entry.aoProof.darkness=entry.aoProof.off-entry.aoProof.before;}
      for(let i=0;i<3;i++){
        const file=entry.ao[i].file.replace('.png','-crop.png');fs.writeFileSync(path.join(out,file),Buffer.from(entry.aoProof.crops[i],'base64'));summary.shots.push(file);entry.ao[i].crop=file;
      }
      delete entry.aoProof.crops;for(const a of entry.ao){fs.unlinkSync(path.join(out,a.file));summary.shots=summary.shots.filter(f=>f!==a.file);a.file=null;}save();
      assert.ok(entry.aoProof.samples.length>=30);if(!gpu)assert.ok(entry.aoProof.reduction>=.15&&entry.aoProof.reduction<=.35,JSON.stringify({aoReduction:entry.aoProof.reduction}));
      await page.evaluate(s=>{__hp.post.AO.persp.strength=s;},gpu?lease:.72*(base?.6:.45));
    }
    if(gpu){
      await page.evaluate(async()=>__hp.board3d.loadPosition({fen:'rnbqkbnr/pppp1ppp/5n2/8/8/2N5/PPPPPPPP/R1BQKBNR w - - 0 1'}));
      for(const hour of [21,10]){await page.evaluate(h=>__hp.setTime(h/24),hour);await frames(4);await shot(table+'-knights-'+hour);}
    }
  }
  if(gpu){
    await page.evaluate(async()=>{__hp.board3d.stand();await __hp.board3d.sit('chess-opera',{game:'xiangqi'});});
    for(const hour of [21,10]){await page.evaluate(h=>__hp.setTime(h/24),hour);await frames(4);await shot('xiangqi-'+hour);}
    summary.bootErrors=hostGame.errors;summary.httpErrors=hostGame.failedResponses;
  }
  summary.aoAfterLeave=await page.evaluate(()=>{__hp.board3d.stand();return __hp.post.AO.persp.strength;});assert.equal(summary.aoAfterLeave,.72);
  summary.assetFetch=await page.evaluate(()=>{const last=new Map();for(const e of __hp.assetFetchLog?.()||[])if(e.url)last.set(e.url,e);return {urls:last.size,failed:[...last.values()].filter(e=>e.error)};});
  if(!base){assert.deepEqual(summary.contrastChecks.filter(c=>!c.pass),[]);for(const entry of summary.cases){assert.ok(entry.captured.rows.some(r=>r.kind==='q'));assert.equal(entry.captured.rows.length,6);assert.ok(entry.captured.rows.every(r=>r.outsideFrame===0&&r.outsideSlab===0));}}
  assert.deepEqual(summary.pageerrors,[]);assert.deepEqual(summary.errors,[]);assert.deepEqual(summary.requests,[]);assert.deepEqual(summary.assetFetch.failed,[]);summary.pass=true;phase('done');
}catch(error){summary.error=error.stack;process.exitCode=1;save();console.error(error);}finally{clearTimeout(watchdog);save();if(gpu)await hostGame.close();else await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({profile,pass:summary.pass,error:summary.error,shots:summary.shots.length}));
