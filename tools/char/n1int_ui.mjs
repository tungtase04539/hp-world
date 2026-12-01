// Fresh-profile entry/settings and actual keyboard-driven local player evidence.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {openGame,args} from '../qa/launch.mjs';
import {spawnSync} from 'node:child_process';
const quality=args().get('quality','full'),slot=process.env.HPW_GPU||'dgpu';
const root=fileURLToPath(new URL('../../',import.meta.url)),out='C:/Users/Admin/hp-world-work/char/n1int_shots';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}
  const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.glb':'model/gltf-binary'}[path.extname(p)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':type});fs.createReadStream(p).pipe(res);
});
let g;const result={quality,slot,states:{}};
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  if(port===9100||port===9101)throw new Error('Reserved port');
  g=await openGame({port,quality,start:false});
  result.tier=g.tier;result.gpu=g.gpu;
  const shot=async name=>g.pg.screenshot({path:path.join(out,`${slot}_${quality}_${name}.png`)});
  await g.pg.waitForFunction(()=>!document.getElementById('startBtn').classList.contains('loading'));
  await shot('first_choice');
  await g.pg.locator('#appearanceChoice [data-gender="female"]').click();
  await g.pg.locator('#startBtn').click();
  await g.pg.waitForTimeout(1400);
  await g.pg.keyboard.press('Escape');await g.pg.keyboard.press('Escape');
  await g.pg.evaluate(()=>window.__hp.teleport(0,60,0,.1,4));
  await g.pg.waitForTimeout(1200);
  await g.pg.locator('#btnAppearance').click();await shot('settings_female');
  await g.pg.locator('.appearance-modal [data-gender="male"]').click();
  await g.pg.waitForTimeout(600);
  result.saved=await g.pg.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.appearance.v1')));
  await g.cleanUI();
  const cdp=await g.ctx.newCDPSession(g.pg),frames=[],frameDir=path.join(out,`${slot}_${quality}_video_frames`);
  fs.mkdirSync(frameDir,{recursive:true});
  cdp.on('Page.screencastFrame',e=>{
    const name=`frame${String(frames.length).padStart(5,'0')}.jpg`;
    fs.writeFileSync(path.join(frameDir,name),Buffer.from(e.data,'base64'));
    frames.push({name,t:e.metadata.timestamp});
    cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:1280,maxHeight:720,everyNthFrame:2});
  for(const [name,keys] of [['local_idle',[]],['local_walk',['KeyW']],['local_run',['ShiftLeft','KeyW']]]){
    for(const key of keys)await g.pg.keyboard.down(key);
    await g.pg.waitForTimeout(900);await shot(name);
    result.states[name]=await g.pg.evaluate(()=>({status:window.__hp.player.n1Status(),pos:window.__hp.player.group.position.toArray(),statePos:window.__hp.pState.pos.toArray()}));
    for(const key of keys.reverse())await g.pg.keyboard.up(key);
  }
  // Releasing Shift while still moving must return to Walk at the game's actual 3 m/s.
  await g.pg.keyboard.down('KeyW');await g.pg.waitForTimeout(650);
  result.states.run_to_walk=await g.pg.evaluate(()=>window.__hp.player.n1Status());
  await g.pg.keyboard.up('KeyW');
  if(result.states.run_to_walk.clip!=='Walk')throw new Error('Run remained latched after Shift release');
  await cdp.send('Page.stopScreencast');
  if(frames.length<10)throw new Error('Insufficient motion video frames');
  const list=path.join(frameDir,'frames.txt');
  fs.writeFileSync(list,frames.map((f,i)=>`file '${f.name}'\nduration ${Math.max(.001,(frames[i+1]?.t||f.t+1/30)-f.t)}\n`).join(''));
  const video=path.join(out,`${slot}_${quality}_player_motion.mp4`);
  const encoded=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,'-c:v','libx264','-pix_fmt','yuv420p',video],{windowsHide:true,encoding:'utf8'});
  if(encoded.status!==0)throw new Error(`Video encoding failed: ${encoded.error||encoded.stderr}`);
  result.video={path:path.basename(video),frames:frames.length,seconds:frames.at(-1).t-frames[0].t};
  await g.pg.reload({waitUntil:'domcontentloaded'});
  await g.pg.waitForFunction(()=>!!window.__hp?.player);
  result.restored=await g.pg.evaluate(()=>({gender:window.__hp.player.gender,pressed:document.querySelector('#appearanceChoice [data-gender=male]').getAttribute('aria-pressed')}));
  if(result.restored.gender!=='male'||result.restored.pressed!=='true')throw new Error('Profile did not survive reload');
  result.errors=g.errors;
  if(result.errors.length || result.saved.gender!=='male' || result.states.local_walk.status.clip!=='Walk' || result.states.local_run.status.clip!=='Run')throw new Error('UI/local movement assertion failed');
}catch(e){result.failure=e.stack;process.exitCode=1;}
finally{await g?.close();await new Promise(resolve=>server.close(resolve));result.teardown={browserClosed:!g?.br.isConnected(),serverStopped:!server.listening};fs.writeFileSync(path.join(out,`${slot}_${quality}_ui.json`),JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
