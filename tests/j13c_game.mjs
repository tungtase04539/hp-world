// CPU Chromium functional/visual proof; never a performance benchmark.
// --base <commit> serves that revision's act3d/CSS without changing the checkout.
// --profile portrait|landscape|pc [--only chess-lake-night] [--tier 0|1|3]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import * as chess from '../js/shared/chess_rules.js';
import {newGame,play} from '../js/shared/xiangqi.js';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const root=path.resolve(arg('root','.')),out=arg('out','/work/evidence/j13c'),profile=arg('profile','pc'),base=arg('base',''),only=arg('only','');
const profiles={portrait:{width:390,height:844,dpr:3,touch:true},landscape:{width:844,height:390,dpr:3,touch:true},pc:{width:1280,height:720,dpr:1,touch:false}};
const config=profiles[profile],tier=+arg('tier',profile==='pc'?'3':'1');assert.ok(config);
const prefix=(base?'base-':'')+profile+'-t'+tier,summary={base:base||null,profile,config,tier,phase:'launch',shots:[],cases:[],pageerrors:[],errors:[],requests:[],assetRemaps:[],sourceHashes:{},pass:false};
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
  if(tier>=2&&rel.startsWith('assets/')){
    const lite=path.resolve(root,rel.replace(/^assets\//,'assets_lite/'));
    if(fs.existsSync(lite)){served=lite;if(!summary.assetRemaps.includes(rel))summary.assetRemaps.push(rel);}
  }
  fs.stat(served,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(served)]||'application/octet-stream','Cache-Control':'no-store'});if(/^(js\/act3d\/|css\/ui3\/board3d.css$)/.test(rel)){const data=fs.readFileSync(served);summary.sourceHashes[rel]=createHash('sha256').update(data).digest('hex');res.end(data);}else fs.createReadStream(served).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const xqSequence=[[64,1],[0,1],[70,7],[8,7],[56,47],[19,22],[87,71],[22,58],[47,38],[25,43],[38,29]];
let xq=newGame();for(const [from,to]of xqSequence)xq=play(xq,from,to,xq.ply+1);
function chessSequence(){
  const pos=chess.fromFEN(chess.START_FEN),moves=[],captured=[0,0];let seed=31;
  for(let ply=0;ply<160;ply++){
    const legal=chess.legalMoves(pos).filter(m=>!chess.promotion(m)&&!(m&chess.CASTLE)&&!(m&chess.EP));if(!legal.length)break;
    const captures=legal.filter(m=>m&chess.CAPTURE);seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const m=(captures.length?captures:legal)[seed%(captures.length||legal.length)];
    if(m&chess.CAPTURE)captured[pos.side===1?0:1]++;moves.push([chess.moveFrom(m),chess.moveTo(m)]);chess.make(pos,m);
    if(captured.every(n=>n>=3))return moves;
  }throw new Error('No capture fixture');
}
const sequences={xiangqi:xqSequence,chess:chessSequence()};summary.sequences=sequences;
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio','--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding'],timeout:180000});
const watchdog=setTimeout(()=>{summary.error='30 minute watchdog';save();void browser.close();process.exitCode=3;},30*60*1000);
try{
  const context=await browser.newContext({viewport:{width:config.width,height:config.height},deviceScaleFactor:config.dpr,hasTouch:config.touch,isMobile:config.touch,serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(300000);
  page.on('pageerror',e=>summary.pageerrors.push(e.message));page.on('console',m=>{if(m.type()==='error')summary.errors.push(m.text().slice(0,800));});
  page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))summary.requests.push({url:r.url(),error:r.failure()?.errorText});});
  page.on('response',r=>{if(r.status()>=400)summary.requests.push({url:r.url(),status:r.status()});});
  await context.addInitScript(()=>{localStorage.setItem('hp3d.chess.labels.v1','viet');localStorage.setItem('hp.audio.v1',JSON.stringify({muted:true,master:0,music:0,sfx:0,ambience:0}));});
  const frames=async(n=2)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},n);
  const shot=async name=>{const file='shots/'+prefix+'-'+name+'.jpg';await page.screenshot({path:path.join(out,file),type:'jpeg',quality:88,timeout:300000});summary.shots.push(file);save();return file;};
  phase('load');await page.goto(origin+`/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&weather=clear&hlod=0&time=21&timefreeze=1`,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
  phase('enter');await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else document.getElementById('startBtn').click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'));
  const portraitChoice=page.getByRole('button',{name:'Vẫn chơi màn hình dọc',exact:true});if(await portraitChoice.isVisible())await portraitChoice.click();
  await page.waitForFunction(()=>window.__hp?.board3d);summary.device=await page.evaluate(()=>{__hp.pinQuality(true);return {tier:__hp.tier,gpu:__hp.gpu,dpr:devicePixelRatio,rendererRatio:__hp.renderer.getPixelRatio(),post:!!__hp.post.scenePass};});save();
  for(const table of ['opera','lake'])for(const time of ['day','night'])for(const game of ['xiangqi','chess']){
    const name=game+'-'+table+'-'+time;if(only&&name!==only)continue;phase(name);
    await page.evaluate(async({table,time,game})=>{__hp.board3d.stand();__hp.setTime(time==='day'?12/24:21/24);await __hp.board3d.sit('chess-'+table,{game});}, {table,time,game});
    await page.evaluate(()=>document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click());await page.waitForFunction(()=>__hp.board3d.state().phase==='playing');await frames(3);
    const playback=await page.evaluate(sequence=>{
      const api=__hp.board3d,pieces=new Map(api.state().snapshot.pieces.map(p=>[p.cell,{...p}])),log=[];
      for(const [from,to]of sequence){const mover=pieces.get(from),victim=pieces.get(to);if(!mover)throw new Error('Missing mover at '+from);api.fx(victim?'capture':'move',{from,to,pieceId:mover.id,capture:victim?{pieceId:victim.id,cell:to}:null});api.freezeFx(901);pieces.delete(from);pieces.set(to,{...mover,cell:to});log.push({from,to,mover:mover.id,victim:victim?.id||null});}
      window.__j13cPieces=[...pieces.values()];return log;
    },sequences[game]);await frames(3);
    const measured=await page.evaluate(game=>{
      const T=__hp.THREE,root=__hp.scene.getObjectByName('board3d_session'),camera=__hp.camera,m=new T.Matrix4(),v=new T.Vector3(),rows=[],outside=[];
      root.updateMatrixWorld(true);
      root.traverse(mesh=>{
        if(!mesh.isInstancedMesh||!(game==='xiangqi'?mesh.name==='xq-bodies':/^[pnbrqk]$/.test(mesh.name)))return;
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m);if(Math.abs(m.elements[14])<(game==='xiangqi'?.41:.32)||Math.abs(m.determinant())<1e-9)continue;
          const row={mesh:mesh.name,slot:i,x:m.elements[12],y:m.elements[13],z:m.elements[14],minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,visible:true};
          for(let a=mesh;a;a=a.parent)row.visible&&=a.visible;
          const p=mesh.geometry.attributes.position;
          for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyMatrix4(m).applyMatrix4(mesh.matrixWorld).project(camera);const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;row.minX=Math.min(row.minX,x);row.maxX=Math.max(row.maxX,x);row.minY=Math.min(row.minY,y);row.maxY=Math.max(row.maxY,y);}
          rows.push(row);if(row.minX<0||row.minY<0||row.maxX>innerWidth||row.maxY>innerHeight||!row.visible)outside.push(row);
        }
      });
      const pill=document.querySelector('.b3-own'),label=pill.querySelector('.b3-player'),r=pill.getBoundingClientRect(),l=label.getBoundingClientRect();
      return {rows,outside,aoStrength:__hp.post.AO.persp.strength,camera:__hp.board3d.state().camera,pill:{text:label.textContent,width:r.width,labelWidth:l.width,scrollWidth:label.scrollWidth,clientWidth:label.clientWidth,right:l.right,edge:r.right,clipped:label.scrollWidth>label.clientWidth+1||l.right>r.right},labelMode:localStorage.getItem('hp3d.chess.labels.v1')};
    },game);
    const entry={name,...measured,playback};summary.cases.push(entry);save();entry.shot=await shot(name);
    if(!base&&tier>=2)assert.ok(Math.abs(measured.aoStrength-(game==='chess'?.72*.6:.72))<1e-9);
    assert.ok(measured.rows.length>=6,'six captured pieces must be visible');if(!base)assert.deepEqual(measured.outside,[]);
    if(game==='chess'&&profile==='landscape'){
      await page.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();
      entry.options=await page.evaluate(()=>{const s=document.querySelector('.b3-options');s.scrollTop=s.scrollHeight;const r=s.getBoundingClientRect(),b=s.querySelector('.b3-sheet-actions button').getBoundingClientRect();return {top:r.top,bottom:r.bottom,scrollTop:s.scrollTop,resignVisible:b.top>=r.top&&b.bottom<=r.bottom};});
      assert.ok(entry.options.resignVisible);assert.ok(entry.options.top>=0&&entry.options.bottom<=config.height);await shot(name+'-options');await page.evaluate(()=>document.querySelector('.b3-options .b3-icon').click());
    }
    if(game==='chess'&&table==='lake'&&time==='night'){
      phase('night contrast probe');await page.evaluate(async()=>__hp.board3d.loadPosition({fen:'8/8/8/8/1r1q1k2/2p1n1b1/8/7K w - - 0 1'}));await frames(3);
      const png=await page.screenshot({type:'png',timeout:300000});
      const pixelsFile='shots/'+prefix+'-chess-lake-night-contrast-pixels.png';fs.writeFileSync(path.join(out,pixelsFile),png);entry.contrastPixels=pixelsFile;summary.shots.push(pixelsFile);save();
      entry.contrast=await page.evaluate(async b64=>{
        const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,cv.width,cv.height).data;
        const T=__hp.THREE,group=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),board=group.parent,v=new T.Vector3(),rc=new T.Raycaster(),ndc=new T.Vector2(),m=new T.Matrix4(),box=new T.Box3(),results=[];
        const luminance=(x,y)=>{const i=(Math.max(0,Math.min(cv.height-1,Math.floor(y*devicePixelRatio)))*cv.width+Math.max(0,Math.min(cv.width-1,Math.floor(x*devicePixelRatio))))*4;return [0,1,2].reduce((s,k)=>{const c=pixels[i+k]/255;return s+[.2126,.7152,.0722][k]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0);};
        const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
        const meshes=group.children.filter(m=>m.isInstancedMesh&&!m.name.startsWith('board-flying')),colour=new T.Color();
        for(const pawn of meshes)for(let instance=0;instance<pawn.count;instance++){
          pawn.getColorAt(instance,colour);pawn.getMatrixAt(instance,m);if(Math.abs(m.determinant())<1e-9||colour.r*.2126+colour.g*.7152+colour.b*.0722>.15)continue;
          box.copy(pawn.geometry.boundingBox).applyMatrix4(m);const x0=box.min.x,z0=m.elements[14],xs=[],ys=[];
          for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){v.set(x,y,z);board.localToWorld(v);v.project(__hp.camera);xs.push((v.x+1)*innerWidth/2);ys.push((1-v.y)*innerHeight/2);}
          const body=[],background=[];
          for(let y=Math.floor(Math.min(...ys))-3;y<=Math.ceil(Math.max(...ys))+3;y++)for(let x=Math.floor(Math.min(...xs))-5;x<=Math.ceil(Math.max(...xs))+5;x++){
            ndc.set((x+.5)/innerWidth*2-1,1-(y+.5)/innerHeight*2);rc.setFromCamera(ndc,__hp.camera);const hits=rc.intersectObjects(meshes,false);
            if(hits.length&&hits[0].object===pawn&&hits[0].instanceId===instance){body.push(luminance(x+.5,y+.5));continue;}if(hits.length)continue;
            const plane=new T.Plane(new T.Vector3(0,1,0),-board.getWorldPosition(new T.Vector3()).y);if(!rc.ray.intersectPlane(plane,v))continue;board.worldToLocal(v);
            if(Math.abs(v.x-m.elements[12])<.035&&Math.abs(v.z-z0)<.035)background.push(luminance(x+.5,y+.5));
          }
          const piece=median(body),square=median(background);results.push({kind:pawn.name,instance,bodyPixels:body.length,squarePixels:background.length,piece,square,ratio:(Math.max(piece,square)+.05)/(Math.min(piece,square)+.05)});
        }return results;
      },png.toString('base64'));
      entry.contrastShot=await shot('chess-lake-night-contrast');save();if(!base)assert.ok(entry.contrast.every(p=>p.ratio>=3),'rendered dark pieces must reach 3:1 on dark squares');
      if(tier>=2&&!base){
        phase('AO on a light square');
        await page.evaluate(async()=>__hp.board3d.loadPosition({fen:'4k3/8/8/8/8/8/2P5/4K3 w - - 0 1'}));
        const images=[];
        for(const strength of [0,.72,.72*.6]){
          await page.evaluate(s=>{__hp.post.AO.persp.strength=s;},strength);await frames(3);
          const pixels=await page.screenshot({type:'png',timeout:300000});images.push(pixels.toString('base64'));const file='shots/'+prefix+'-ao-'+(strength===0?'off':strength===.72?'before':'after')+'.png';fs.writeFileSync(path.join(out,file),pixels);summary.shots.push(file);save();
        }
        entry.aoProof=await page.evaluate(async images=>{
          const data=await Promise.all(images.map(async png=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);return {width:c.width,pixels:g.getImageData(0,0,c.width,c.height).data};}));
          const T=__hp.THREE,group=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),board=group.parent,v=new T.Vector3(),ndc=new T.Vector2(),ray=new T.Raycaster(),seen=new Set(),samples=[];
          const meshes=group.children.filter(m=>m.isInstancedMesh&&!m.name.startsWith('board-flying'));
          const lum=(image,x,y)=>{const i=(y*image.width+x)*4;return [0,1,2].reduce((s,k)=>{const c=image.pixels[i+k]/255;return s+[.2126,.7152,.0722][k]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0);};
          // A predeclared annulus around c2, wholly on its light square. Reject
          // any ray hitting a piece; only the board's AO is measured.
          for(let radius=.021;radius<=.034;radius+=.002)for(let a=0;a<64;a++){
            v.set(-.1125+radius*Math.cos(a*Math.PI/32),.0015,.1875+radius*Math.sin(a*Math.PI/32));board.localToWorld(v);v.project(__hp.camera);ndc.set(v.x,v.y);ray.setFromCamera(ndc,__hp.camera);if(ray.intersectObjects(meshes,false).length)continue;
            const x=Math.round((v.x+1)*innerWidth/2*devicePixelRatio),y=Math.round((1-v.y)*innerHeight/2*devicePixelRatio),key=x+','+y;if(seen.has(key))continue;seen.add(key);samples.push(data.map(im=>lum(im,x,y)));
          }
          const average=index=>samples.reduce((s,p)=>s+p[index],0)/samples.length,unoccluded=average(0),before=average(1),after=average(2);
          return {square:'c2 (light)',samples:samples.length,luminances:samples,strengthBefore:.72,strengthAfter:.432,unoccluded,before,after,reduction:1-(unoccluded-after)/(unoccluded-before)};
        },images);save();
        assert.ok(entry.aoProof.samples>=30);assert.ok(entry.aoProof.reduction>=.3&&entry.aoProof.reduction<=.55,JSON.stringify(entry.aoProof));
        await shot('chess-lake-night-ao');
      }
    }
  }
  if(tier===0){
    for(const game of ['xiangqi','chess']){
      await page.evaluate(async game=>{__hp.board3d.stand();await __hp.board3d.sit('chess-lake',{game});document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click();},game);
      await page.waitForFunction(()=>__hp.board3d.state().phase==='playing');await frames();
      for(const effect of ['draw','lose']){
        phase('tier0 '+game+' '+effect);await page.evaluate(effect=>{__hp.board3d.fx(effect);__hp.board3d.freezeFx(effect==='draw'?450:800);},effect);await frames();
        const chip=await page.locator('.b3-effect-word').evaluate(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,visible:!e.hidden&&getComputedStyle(e).display!=='none',left:r.left,right:r.right,top:r.top,bottom:r.bottom};});
        assert.match(chip.text,effect==='draw'?/Hoà/:/Thua/);assert.ok(chip.visible&&chip.left>=0&&chip.top>=0&&chip.right<=config.width&&chip.bottom<=config.height);
        const file=await shot('tier0-'+game+'-'+effect);summary.cases.push({game,effect,chip,shot:file});
      }
    }
  }
  summary.aoAfterLeave=await page.evaluate(()=>{__hp.board3d.stand();return __hp.post.AO.persp.strength;});assert.equal(summary.aoAfterLeave,.72);
  summary.assetFetch=await page.evaluate(()=>{const last=new Map();for(const e of __hp.assetFetchLog?.()||[])if(e.url)last.set(e.url,e);return {urls:last.size,failed:[...last.values()].filter(e=>e.error)};});
  assert.deepEqual(summary.pageerrors,[]);assert.deepEqual(summary.errors,[]);assert.deepEqual(summary.requests,[]);assert.deepEqual(summary.assetFetch.failed,[]);summary.pass=true;phase('done');
}catch(error){summary.error=error.stack;process.exitCode=1;save();console.error(error);}finally{clearTimeout(watchdog);save();await browser.close();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({profile,pass:summary.pass,error:summary.error,shots:summary.shots.length}));
